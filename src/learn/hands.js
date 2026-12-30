import * as T from 'three'
import { mix, ease } from './motion'
import { handSurface } from './handSurface'
import { gripPose } from './grip'

// Sweep a succession of elliptical sections along a bone, using transported
// frames. Width and depth vary independently at wrists, knuckles and pads.
const vec = (...args) => new T.Vector3(...args)
function sweep(parent, material, sections, sides = 15) {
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
      const v = tint * (0.93 + 0.07 * Math.cos((j * 2 * Math.PI) / sides))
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
    a.set(0, 1, 0)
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

// Shade the nail on the curved distal surface itself. Using a signed
// radial coordinate prevents the nail from peeling away during a tight curl.
function digitMaterial(skin) {
  const material = skin.clone()
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float u = vMapUv.x / 1.5;
      float v = vMapUv.y;
      float side = 1.0 - v;
      float start = 0.73 + 0.21 * side;
      float end = 0.956 - 0.096 * side;
      float d = min(min(u - start, end - u), (v - 0.798) * 0.4);
      float aa = clamp(fwidth(d), 0.002, 0.03);
      float plate = smoothstep(-aa, aa, d);
      float edge = smoothstep(end - 0.026, end - 0.016, u);
      float moon = 1.0 - smoothstep(start, start + 0.054, u + 0.23 * side);
      vec3 bed = mix(vec3(0.87, 0.418, 0.33), vec3(0.98, 0.75, 0.608), edge + 0.37 * moon);
      bed *= 0.975 - 1.22 * side;
      float joint = min(abs(u - 0.33), abs(u - 0.664));
      float lines = 0.5 + 0.5 * cos(370.0 * u + v * 4.0);
      diffuseColor.rgb *= 1.0 - 0.105 * (1.0 - smoothstep(0.0, 0.045, joint)) * lines;
      diffuseColor.rgb *= 1.0 - 0.15 * (1.0 - smoothstep(0.0, 0.018, abs(d)));
      diffuseColor.rgb = mix(diffuseColor.rgb, bed, plate);
      `,
    )
  }
  return material
}

function skinMaterial() {
  // Object UVs keep pores and fine mottling on the moving skin. Mipmaps
  // naturally filter this detail when the fingers occupy only a few pixels.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')
  const img = c.createImageData(128, 128)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = Math.random() * 27 - (Math.random() < 0.055 ? 32 : 0)
    img.data.set([222 + n, 217 + n, 215 + n, 255], i)
  }
  c.putImageData(img, 0, 0)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(1.5, 1)
  return new T.MeshPhongMaterial({
    color: 0xe5a584,
    map,
    vertexColors: true,
    specular: 0x170d09,
    shininess: 11,
  })
}

export function makeHands(scene) {
  const skin = skinMaterial()
  const digitSkin = digitMaterial(skin)
  const cloth = new T.MeshPhongMaterial({
    map: fabric(),
    vertexColors: true,
    shininess: 5,
    specular: 0x10121a,
  })
  const trim = new T.MeshLambertMaterial({ color: 0x8195a1, vertexColors: true })
  function arm(side) {
    const root = new T.Group(),
      hand = new T.Group()
    root.scale.x = side
    root.add(hand)
    scene.add(root)
    const skinMesh = handSurface()
    hand.add(new T.Mesh(skinMesh.geometry, digitSkin))
    const forearm = ([x, y, z, ...dims]) => [x + 0.118, y - 0.036, z + 0.078, ...dims]

    const sections = [
      [0.396, -0.054, 0.217, 0.091, 0.079, 0.74],
      [0.407, -0.056, 0.226, 0.1, 0.088, 1],
      [0.435, -0.064, 0.245, 0.115, 0.101, 0.94],
      [0.451, -0.068, 0.258, 0.114, 0.101, 0.72],
      [0.469, -0.072, 0.27, 0.114, 0.101, 0.94],
      [0.507, -0.084, 0.297, 0.119, 0.106, 1.04],
      [0.531, -0.094, 0.312, 0.115, 0.102, 0.85],
      [0.553, -0.102, 0.329, 0.121, 0.11, 0.99],
      [0.648, -0.135, 0.389, 0.127, 0.118, 0.98],
      [0.686, -0.149, 0.414, 0.124, 0.116, 0.93],
      [0.735, -0.166, 0.445, 0.133, 0.122, 1],
      [0.904, -0.235, 0.541, 0.14, 0.131, 0.96],
      [1.18, -0.36, 0.782, 0.15, 0.139, 1],
      [1.46, -0.49, 1.091, 0.153, 0.142, 0.98],
      [1.79, -0.71, 1.52, 0.169, 0.156, 1],
      [2.28, -1.13, 2.44, 0.18, 0.176, 1],
      [3.2, -1.94, 3.95, 0.19, 0.184, 1],
    ]
    for (let i = 0; i < 12; i++) {
      const offset = forearm(sections[i])
      for (let j = 0; j < 3; j++) sections[i][j] = mix(offset[j], sections[i][j], ease(7, 12, i))
    }
    const sleeve = sweep(root, cloth, sections, 20)
    sweep(
      hand,
      trim,
      [
        [0.378, -0.048, 0.206, 0.097, 0.086],
        [0.384, -0.051, 0.21, 0.101, 0.092],
        [0.423, -0.061, 0.239, 0.105, 0.092],
      ].map(forearm),
      20,
    )
    let lastPose, lastSleeve
    const point = vec(),
      path = sections.map((p) => p.slice())
    return (
      x,
      y,
      z,
      { kind = 'flask', size = 1, reach = 1, press = 0, tilt = 0, turn = 0, angle = 0, spin = 0 } = {},
    ) => {
      root.visible = reach > 0
      if (!root.visible) return
      const mobile = hands.mobile
      size *= mobile ? 0.82 : 0.956
      // Approach in an arc. Slow the wrist before contact so the last
      // third of the movement is mostly finger flexion, not arm travel.
      const travel = 1 - (1 - reach) ** 2.15
      const arc = Math.sin(travel * Math.PI)
      root.position.set(
        x + side * (1 - travel) * 0.94,
        mix(0.18, y, travel) + 0.15 * arc,
        z + (1 - travel) * 1.34 + 0.14 * arc,
      )
      hand.rotation.set(turn - 0.18 * arc, 0.21 * arc, tilt - 0.25 * arc)
      hand.scale.setScalar(size)
      const key = [kind, size, reach, press, angle, spin].join('/')
      if (key !== lastPose) {
        lastPose = key
        skinMesh.deform(gripPose(kind, { reach, size, press, angle, spin }))
      }
      const sleeveKey = [size, turn, tilt, reach, mobile, Math.min(0.92, root.position.y)].join('/')
      if (lastSleeve === sleeveKey) return
      lastSleeve = sleeveKey
      for (let i = 0; i < path.length; i++) {
        const s = path[i],
          rest = sections[i]
        point.fromArray(rest).multiplyScalar(size).applyEuler(hand.rotation)
        const blend = ease(4, 15, i)
        const exit = mobile ? 1.26 : 1.09
        s[0] = mix(point.x, rest[0] * exit, blend)
        s[1] = mix(
          point.y,
          Math.max(0.18 - root.position.y, rest[1] - Math.min(0.92, root.position.y) * 0.18),
          blend,
        )
        // When lifting a bottle high, keep the upper forearm on a
        // shallow descent from the cuff instead of buckling at the wrist.
        if (i > 4 && tilt > 0.12) {
          const cuff = path[4]
          const dx = s[0] - cuff[0]
          const y = cuff[1] + 0.024 * Math.sin(Math.min(Math.PI, dx * 14)) - 0.56 * dx
          s[1] = mix(s[1], Math.max(0.14 - root.position.y, y), ease(0.12, 0.65, tilt) * ease(4, 8, i))
        }
        s[2] = mix(point.z, rest[2] * (mobile ? 0.88 : 1), blend)
        s[3] = rest[3] * size
        s[4] = rest[4] * size
      }
      sleeve.deform(path)
    }
  }
  const hands = { mobile: false, left: arm(-1), right: arm(1) }
  return hands
}
