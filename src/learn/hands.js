import * as T from 'three'
import { mix, ease } from './motion'
import { gripPose } from './grip'

// Sweep a succession of elliptical sections along a bone, using transported
// frames. Width and depth vary independently at wrists, knuckles and pads.
const vec = (...args) => new T.Vector3(...args)
function sweep(parent, material, sections, sides = 15, pad = 0) {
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
      uv.push(i / rows, pad ? 0.5 + 0.49 * pad * Math.sin((2 * Math.PI * j) / sides) : j / sides)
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
      if (pad) a.set(0, 1, 0)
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
      float start = 0.735 + 0.133 * side;
      float end = 0.924 - 0.091 * side;
      float d = min(min(u - start, end - u), (v - 0.817) * 0.4);
      float aa = clamp(fwidth(d), 0.002, 0.03);
      float plate = smoothstep(-aa, aa, d);
      float edge = smoothstep(end - 0.026, end - 0.016, u);
      float moon = 1.0 - smoothstep(start, start + 0.054, u + 0.23 * side);
      vec3 bed = mix(vec3(0.87, 0.418, 0.33), vec3(0.98, 0.75, 0.608), edge + 0.37 * moon);
      bed *= 0.975 - 1.22 * side;
      float joint = min(abs(u - 0.417), abs(u - 0.68));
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

// Skin crosses the three rotating joints without seams. Slight changes in
// radius and local colour suggest the folds either side of each knuckle.
const profile = [
  [-0.72, 0.03, 0.9],
  [-0.4, 1.04, 0.98],
  [-0.12, 1.15, 1],
  [0, 1.11, 1.015],
  [0.28, 1, 0.986],
  [0.62, 0.924, 1],
  [0.82, 0.934, 0.98],
  [0.94, 0.98, 0.947],
  [1, 1, 1.04],
  [1.09, 0.948, 0.95],
  [1.23, 0.906, 0.99],
  [1.57, 0.85, 1],
  [1.88, 0.865, 0.962],
  [2, 0.886, 1.025],
  [2.12, 0.825, 0.975],
  [2.45, 0.81, 1.015],
  [2.66, 0.77, 0.995],
  [2.85, 0.64, 0.984],
  [2.96, 0.401, 0.962],
  [3, 0.015, 0.96],
]

function digit(hand, skin, thumb) {
  const shape = profile.map(([distance, radius, tint]) => [distance, 0, 0, radius, radius, tint])
  const { deform, mesh } = sweep(hand, skin, shape, 16, thumb ? -1 : 1)
  const normal = vec()
  return ({ points, radius }, bridge) => {
    profile.forEach(([u, w], i) => {
      const k = Math.max(0, Math.min(2, Math.floor(u)))
      const start = points[k],
        end = points[k + 1]
      const p = shape[i]
      for (let j = 0; j < 3; j++) {
        p[j] = u < 0 ? mix(start[j], bridge[j], -u * 1.295) : mix(start[j], end[j], u - k)
      }
      p[3] = radius * w
      p[4] = p[3] * (thumb ? 1.06 : 0.99)
      if (thumb && u < 1) {
        p[3] *= 1.95 - 0.92 * Math.max(u, 0)
        p[4] *= 1.41 - 0.38 * Math.max(u, 0)
        if (u < 0) p[2] += 0.012 * u
      }
    })
    deform(shape)
    if (thumb) {
      // Blend the thenar eminence into the palm at the base of the thumb.
      const normals = mesh.geometry.attributes.normal
      const towardPalm = vec()
      const vertices = mesh.geometry.attributes.position
      for (let i = 0; i < 21 * 16; i++) {
        const f = 1 - ease(9, 21, Math.floor(i / 16))
        const height = vertices.getY(i) + 0.02
        towardPalm.set(-0.55, height * 4.2, 0.83).normalize()
        normal.fromBufferAttribute(normals, i).lerp(towardPalm, f).normalize()
        normals.setXYZ(i, normal.x, normal.y, normal.z)
      }
      normals.needsUpdate = true
    }
  }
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
    const palmData = [
      [0.454, -0.066, 0.254, 0.082, 0.066, 0.79],
      [0.4, -0.056, 0.225, 0.09, 0.071, 0.99],
      [0.35, -0.039, 0.186, 0.099, 0.078, 0.99],
      [0.301, -0.024, 0.143, 0.119, 0.081, 1.01],
      [0.245, -0.01, 0.09, 0.127, 0.074, 1],
      [0.188, -0.005, 0.043, 0.126, 0.068, 0.987],
      [0.15, 0, 0.01, 0.126, 0.055, 0.946],
      [0.127, 0, -0.012, 0.093, 0.038, 0.876],
      [0.114, 0, -0.021, 0.004, 0.003, 0.77],
    ]
    const palm = sweep(hand, skin, palmData, 32)
    // Continue the wrist past the base of the hand to a slim rolled cuff.
    sweep(
      hand,
      skin,
      [
        [0.349, -0.04, 0.181, 0.088, 0.07],
        [0.414, -0.058, 0.231, 0.091, 0.074],
        [0.455, -0.068, 0.258, 0.086, 0.071],
        [0.493, -0.082, 0.284, 0.089, 0.074],
        [0.542, -0.091, 0.31, 0.089, 0.079, 0.82],
      ],
      20,
    )
    const forearm = ([x, y, z, ...dims]) => [x + 0.118, y - 0.036, z + 0.078, ...dims]
    const fingers = Array.from({ length: 5 }, (_, i) => digit(hand, digitSkin, i === 4))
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
      root.position.set(x + side * (1 - reach) * 0.72, mix(0.25, y, reach), z + (1 - reach) * 1.55)
      hand.rotation.set(turn, 0, tilt)
      hand.scale.setScalar(size)
      const key = [kind, size, reach, press, angle, Math.round(spin * 8)].join('/')
      if (key !== lastPose) {
        lastPose = key
        const pose = gripPose(kind, { reach, size, press, angle, spin: Math.round(spin * 8) / 8 })
        const mid = pose.fingers[1].points[0]
        const offset = mid[0] - 0.15
        const depth = mid[2] - 0.01
        palm.deform(
          palmData.map(([a, b, c, ...dims], i) => {
            const weight = ease(1, 6, i)
            return [a + offset * weight, b, c + depth * weight, ...dims]
          }),
        )
        // Low ridges from the wrist to the four metacarpals.
        const surface = palm.mesh.geometry
        const pts = surface.attributes.position
        for (let i = 0; i < pts.count; i++) {
          const u = Math.floor(i / 32) / 24
          const angle = ((i % 32) * Math.PI) / 16
          if (angle < Math.PI) continue
          const ridges = Math.cos(4 * Math.PI * Math.cos(angle))
          const lift = ease(0.09, 0.53, u) * (1 - ease(0.68, 0.91, u))
          pts.setZ(i, pts.getZ(i) + 0.004 * ridges * lift * Math.sin(angle))
        }
        surface.computeVertexNormals()
        pose.fingers.forEach((joint, i) => {
          fingers[i](joint, [0.278 + offset * 0.6, joint.points[0][1] * 0.88, 0.115 + depth * 0.55])
        })
        fingers[4](pose.thumb, [0.385, -0.038, 0.198])
      }
      const sleeveKey = [size, turn, tilt, mobile, Math.min(0.92, root.position.y)].join('/')
      if (lastSleeve === sleeveKey) return
      lastSleeve = sleeveKey
      for (let i = 0; i < path.length; i++) {
        const s = path[i],
          rest = sections[i]
        point.fromArray(rest).multiplyScalar(size).applyEuler(hand.rotation)
        const blend = ease(3, 13, i)
        const exit = mobile ? 1.26 : 1.09
        s[0] = mix(point.x, rest[0] * exit, blend)
        s[1] = mix(
          point.y,
          Math.max(0.18 - root.position.y, rest[1] - Math.min(0.92, root.position.y) * 0.18),
          blend,
        )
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
