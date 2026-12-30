import * as T from 'three'
import { clamp, mix } from './motion'

// Sweep a succession of elliptical sections along a bone, using transported
// frames. Width and depth vary independently at wrists, knuckles and pads.
const vec = (...args) => new T.Vector3(...args)
function sweep(parent, material, sections, sides = 15, axis = vec(0, 1, 0)) {
  const geo = new T.BufferGeometry()
  const rows = (sections.length - 1) * 3,
    indices = [],
    uv = [],
    rgb = []
  const vertices = new T.BufferAttribute(new Float32Array((rows + 1) * sides * 3), 3)
  for (let i = 0; i <= rows; i++) {
    const s = Math.min(sections.length - 2, Math.floor(i / 3)),
      u = i / 3 - s
    const tint = mix(sections[s][5] ?? 1, sections[s + 1][5] ?? 1, u)
    for (let j = 0; j < sides; j++) {
      uv.push(i / rows, j / sides)
      const v = tint * (0.91 + 0.09 * Math.cos((j * 2 * Math.PI) / sides))
      rgb.push(v, v * v, v * v)
      if (i) {
        const a = i * sides + j,
          b = i * sides + ((j + 1) % sides)
        indices.push(a - sides, b - sides, a, a, b - sides, b)
      }
    }
  }
  geo.setIndex(indices)
  geo.setAttribute('position', vertices)
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const mesh = new T.Mesh(geo, material)
  parent.add(mesh)
  const path = new T.CatmullRomCurve3(
    sections.map((p) => vec(...p.slice(0, 3))),
    false,
    'catmullrom',
    0.4,
  )
  const p = vec(),
    dir = vec(),
    a = vec(),
    b = vec()
  function deform(data) {
    data.forEach((point, i) => path.points[i].fromArray(point))
    a.copy(axis)
    for (let i = 0; i <= rows; i++) {
      const s = Math.min(data.length - 2, Math.floor(i / 3)),
        u = i / 3 - s
      const w = mix(data[s][3], data[s + 1][3], u),
        h = mix(data[s][4], data[s + 1][4], u)
      path.getPoint(i / rows, p)
      path.getTangent(i / rows, dir)
      b.crossVectors(dir, a).normalize()
      a.crossVectors(b, dir).normalize()
      for (let j = 0; j < sides; j++) {
        const angle = (j * 2 * Math.PI) / sides,
          x = w * Math.cos(angle),
          y = h * Math.sin(angle)
        vertices.setXYZ(
          i * sides + j,
          p.x + a.x * x + b.x * y,
          p.y + a.y * x + b.y * y,
          p.z + a.z * x + b.z * y,
        )
      }
    }
    vertices.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
  }
  deform(sections)
  return { mesh, deform }
}

function fabric() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')
  c.fillStyle = '#304962'
  c.fillRect(0, 0, 256, 256)
  for (let i = -260; i < 512; i += 3) {
    c.strokeStyle = i % 2 ? '#0b142568' : '#89a4bb55'
    c.beginPath()
    c.moveTo(i, 0)
    c.lineTo(i + 200, 256)
    c.stroke()
  }
  for (let i = 0; i < 11000; i++) {
    c.fillStyle = i % 2 ? '#c5e4f432' : '#161e3080'
    c.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(3, 2)
  return map
}

export function makeHands(scene) {
  const skin = new T.MeshPhongMaterial({
    color: 0xdda180,
    vertexColors: true,
    specular: 0x241b16,
    shininess: 18,
  })
  // Fine local shading, stable in object space as the wrist moves.
  skin.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 localSkin;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlocalSkin=position;',
      )
    shader.fragmentShader =
      'varying vec3 localSkin;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    vec3 cell=floor(localSkin*490.);
    float pore=fract(sin(dot(cell,vec3(31.9,27.1,55.3)))*947.29);
    diffuseColor.rgb*=.959+.082*pore;
   `,
      )
  }
  const nail = new T.MeshPhongMaterial({ color: 0xf0b49d, specular: 0x7f6557, shininess: 37 })
  const cloth = new T.MeshPhongMaterial({
    map: fabric(),
    vertexColors: true,
    shininess: 4,
    specular: 0x111720,
  })
  const trim = new T.MeshLambertMaterial({ color: 0xaabac2, vertexColors: true })
  const nailGeo = new T.SphereGeometry(1, 14, 9)
  function arm(side) {
    const root = new T.Group(),
      hand = new T.Group()
    root.scale.x = side
    root.add(hand)
    scene.add(root)
    // Palm from wrist to metacarpals.
    sweep(
      hand,
      skin,
      [
        [0.467, -0.085, 0.33, 0.092, 0.069, 0.74],
        [0.415, -0.065, 0.287, 0.106, 0.081, 0.93],
        [0.362, -0.04, 0.212, 0.122, 0.088],
        [0.295, -0.019, 0.137, 0.147, 0.094],
        [0.23, 0, 0.075, 0.158, 0.086],
        [0.176, 0.006, 0.023, 0.153, 0.075, 0.99],
        [0.135, 0.01, -0.006, 0.119, 0.061, 0.93],
        [0.101, 0.01, -0.039, 0.022, 0.02, 0.74],
      ],
      24,
    )
    const fingers = []
    for (let i = 0; i < 4; i++) {
      const y = 0.12 - i * 0.075,
        r = [0.039, 0.04, 0.037, 0.032][i]
      const reach = [0.085, 0.102, 0.088, 0.048][i]
      const finger = sweep(hand, skin, [
        [0.222, y * 0.85, 0.054, r * 0.93, r * 1.48, 0.86],
        [0.159, y, 0.004, r * 1.07, r * 1.15, 1.04],
        [0.107, y + 0.006, -0.062, r * 0.95, r, 0.96],
        [0.075, y + 0.007, -0.095, r, r, 1.02],
        [0.022, y, -0.114, r * 0.9, r * 0.87, 0.91],
        [-reach * 0.41, y - 0.012, -0.102, r * 0.85, r * 0.88, 1],
        [-reach, y - 0.024, -0.056, r * 0.81, r * 0.8, 0.94],
        [-reach - 0.008, y - 0.026, -0.031, r * 0.68, r * 0.7, 0.99],
        [-reach - 0.009, y - 0.025, -0.019, 0.005, 0.004, 0.96],
      ])
      fingers.push(finger.mesh)
    }
    const thumb = new T.Group()
    hand.add(thumb)
    sweep(
      thumb,
      skin,
      [
        [0.364, -0.033, 0.208, 0.057, 0.052, 0.9],
        [0.28, -0.046, 0.176, 0.092, 0.074],
        [0.206, -0.036, 0.153, 0.075, 0.066],
        [0.13, 0.01, 0.149, 0.055, 0.053],
        [0.078, 0.045, 0.137, 0.052, 0.049, 1.02],
        [0.05, 0.058, 0.126, 0.045, 0.047, 0.96],
        [0.015, 0.072, 0.117, 0.045, 0.04, 1.03],
        [-0.023, 0.083, 0.112, 0.042, 0.038],
        [-0.046, 0.085, 0.11, 0.031, 0.029],
        [-0.058, 0.086, 0.11, 0.004, 0.005],
      ],
      18,
    )
    const tn = new T.Mesh(nailGeo, nail)
    thumb.add(tn)
    tn.position.set(-0.01, 0.083, 0.149)
    tn.scale.set(0.037, 0.026, 0.006)
    tn.rotation.z = -0.26
    tn.rotation.y = -0.2
    const sleeveData = [
      [0.396, -0.06, 0.278, 0.112, 0.093],
      [0.419, -0.075, 0.304, 0.122, 0.106],
      [0.444, -0.08, 0.324, 0.129, 0.118],
      [0.511, -0.108, 0.386, 0.136, 0.127, 0.85],
      [0.54, -0.115, 0.421, 0.155, 0.146],
      [0.58, -0.127, 0.47, 0.155, 0.143, 0.83],
      [0.62, -0.14, 0.53, 0.17, 0.16],
      [0.728, -0.183, 0.695, 0.177, 0.17],
      [0.759, -0.21, 0.766, 0.175, 0.17, 0.82],
      [0.844, -0.26, 0.887, 0.19, 0.182],
      [1.01, -0.36, 1.18, 0.221, 0.202],
      [1.19, -0.54, 1.52, 0.243, 0.231],
      [1.42, -0.72, 1.98, 0.25, 0.24],
      [1.65, -1.35, 2.42, 0.26, 0.25],
      [2.18, -2.1, 3.28, 0.29, 0.28],
      [2.62, -3, 4.43, 0.33, 0.32],
    ]
    const sleeve = sweep(root, cloth, sleeveData, 22)
    sweep(
      hand,
      trim,
      [
        [0.37, -0.05, 0.237, 0.11, 0.093],
        [0.38, -0.052, 0.253, 0.116, 0.098],
        [0.407, -0.071, 0.305, 0.119, 0.103],
      ],
      22,
    )
    const sections = sleeveData.map((p) => p.slice())
    const point = vec()
    root.visible = false
    return (
      x,
      y,
      z,
      { size = 1, turn = 0, press = 0, reach = 1, spread = 0, tilt = 0, pinch = 0 } = {},
    ) => {
      root.visible = reach > 0
      if (!root.visible) return
      root.position.set(x + side * (1 - reach) * 0.72, mix(0.25, y, reach), z + (1 - reach) * 1.55)
      hand.rotation.set(turn, 0, tilt)
      hand.scale.set(size, size, size)
      thumb.position.set(
        0.02 * spread,
        -press * 0.034 - 0.045 * pinch,
        0.071 * spread - 0.018 * press - 0.026 * pinch,
      )
      for (const [i, finger] of fingers.entries()) {
        finger.position.z = -spread * 0.064 + 0.035 * pinch
        finger.position.x = 0.018 * pinch
        finger.rotation.y = (i > 0 ? 0.27 : 0.05) * pinch
        finger.rotation.z = (i === 0 ? 0.035 : -0.03) * pinch
      }
      for (let i = 0; i < sections.length; i++) {
        const s = sections[i],
          rest = sleeveData[i]
        point.fromArray(rest).multiplyScalar(size).applyEuler(hand.rotation)
        const bend = clamp((i - 2) / 9)
        s[0] = mix(point.x, rest[0], bend)
        s[1] = mix(point.y, Math.max(0.266 - root.position.y, rest[1] - y * 0.36), bend)
        s[2] = mix(point.z, rest[2], bend)
        s[3] = rest[3] * size
        s[4] = rest[4] * size
      }
      sleeve.deform(sections)
    }
  }
  return { left: arm(-1), right: arm(1) }
}
