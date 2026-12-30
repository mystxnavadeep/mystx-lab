import { makeHands } from './hands'
import { flaskFluid } from './fluids'
import { finish, walnut } from './finish'
import { clamp, mix, ease, pulse, pipettePath, inlet, prepPoseTime, returnFunnel } from './motion'
import { MAX_RATE } from './experiment.js'
import * as T from 'three'

function texture(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 2
  return map
}

function label(c, w, h, title, caption, accent) {
  c.fillStyle = '#fffdf6'
  c.fillRect(0, 0, w, h)
  c.fillStyle = accent
  c.fillRect(0, 0, w, 21)
  c.fillStyle = '#12273a'
  c.textAlign = 'center'
  c.font = 'bold 64px Arial'
  c.fillText(title, w / 2, 88, w - 10)
  c.font = 'bold 34px Arial'
  c.fillText(caption, w / 2, 132, w - 14)
}

const graduation = 0.022
const zero = 2.07
export const level = (reading) => zero - graduation * reading

function fineScale(c, reading) {
  c.clearRect(0, 0, 800, 1000)
  c.fillStyle = '#f6fcffec'
  c.fillRect(460, 0, 340, 1000)
  const mid = Math.round(reading * 100)
  for (let i = 0; i <= 500; i++) {
    const y = 500 + ((i * 10 - mid) * graduation * 10000) / 100
    if (y < 0 || y > 1000) continue
    c.fillStyle = '#192f45'
    c.fillRect(462, y - 1.1, i % 10 === 0 ? 145 : i % 5 === 0 ? 100 : 65, 2.2)
    if (i % 5 === 0) {
      c.font = 'bold 46px Arial'
      c.textAlign = 'right'
      c.fillText((i / 10).toFixed(1), 785, y + 16)
    }
  }
  c.strokeStyle = '#e84951'
  c.lineWidth = 4
  c.setLineDash([18, 10])
  c.beginPath()
  c.moveTo(0, 500)
  c.lineTo(800, 500)
  c.stroke()
  c.setLineDash([])
}

export function buildBench(scene) {
  const matte = (color, extra = {}) => new T.MeshPhongMaterial({ color, shininess: 35, ...extra })
  const clear = finish()
  const steel = finish(true)
  const graphite = matte(0x22313c)
  const ivory = matte(0xf6f5ef)
  const red = matte(0xb42738)
  const purple = matte(0x590778, { specular: 0xe6aff9, shininess: 20 })
  const water = matte(0xbfe3ec, { transparent: true, opacity: 0.49, depthWrite: false })
  const rim = matte(0xcae1e6, { specular: 0xffffff, transparent: true, opacity: 0.84 })
  const targets = {}
  const boxGeo = new T.BoxGeometry()
  const planeGeo = new T.PlaneGeometry()
  const tubeGeo = new T.CylinderGeometry(1, 1, 1, 28)
  function put(parent, object, x, y, z) {
    parent.add(object)
    object.position.set(x, y, z)
    return object
  }
  function mesh(parent, shape, mat, x, y, z) {
    const o = put(parent, new T.Mesh(shape, mat), x, y, z)
    if (mat === clear) o.renderOrder = 4
    return o
  }
  function group(name, x, y, z) {
    const o = put(scene, new T.Group(), x, y, z)
    o.name = name
    targets[name] = o
    return o
  }
  function box(parent, x, y, z, w, h, d, mat) {
    const o = mesh(parent, boxGeo, mat, x, y, z)
    o.scale.set(w, h, d)
    return o
  }
  function tube(parent, x, y, z, r, h, mat) {
    const o = mesh(parent, tubeGeo, mat, x, y, z)
    o.scale.set(r, h, r)
    return o
  }
  function lathe(parent, points, mat) {
    return mesh(
      parent,
      new T.LatheGeometry(
        points.map(([x, y]) => new T.Vector2(x, y)),
        36,
      ),
      mat,
      0,
      0,
      0,
    )
  }
  function ring(parent, x, y, z, r, t = 0.006, mat = rim) {
    const o = mesh(parent, new T.TorusGeometry(r, t, 7, 36), mat, x, y, z)
    o.rotation.x = Math.PI / 2
    return o
  }
  const soft = texture(128, 128, (c) => {
    const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#241104c4')
    grad.addColorStop(0.55, '#2310055e')
    grad.addColorStop(1, '#23100500')
    c.fillStyle = grad
    c.fillRect(0, 0, 128, 128)
  })
  const shadowMaterial = new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false })
  function shadow(parent, x, y, z, w, d) {
    const o = mesh(parent, planeGeo, shadowMaterial, x, y, z)
    o.rotation.x = -Math.PI / 2
    o.scale.set(w, d, 1)
    return o
  }
  function decal(parent, x, y, z, w, h, map) {
    const o = mesh(
      parent,
      planeGeo,
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
      x,
      y,
      z,
    )
    o.scale.set(w, h, 1)
    o.renderOrder = 6
    return o
  }
  // Low oblique daylight casts a wide, penumbral shadow to the right.
  const cast = texture(256, 128, (c, w, h) => {
    c.filter = 'blur(7px)'
    c.fillStyle = '#38211763'
    c.beginPath()
    c.ellipse(w * 0.49, h * 0.53, w * 0.412, h * 0.233, 0, 0, Math.PI * 2)
    c.fill()
  })
  const softCast = new T.MeshBasicMaterial({ map: cast, transparent: true, depthWrite: false })
  function projected(x, z, w, d) {
    const o = mesh(scene, planeGeo, softCast, x, 0.001, z)
    o.scale.set(w, d, 1)
    o.rotation.x = -Math.PI / 2
    o.rotation.z = 0.33
    return o
  }
  projected(0.19, -0.131, 2.05, 1.36)
  projected(-0.97, -0.361, 1.05, 0.7)
  const surface = texture(1024, 960, walnut)
  surface.anisotropy = 4
  box(
    scene,
    0,
    -0.09,
    0,
    8.64,
    0.18,
    4.44,
    matte(0xffffff, { map: surface, shininess: 18, specular: 0x271e13 }),
  )
  shadow(scene, 0, 0.001, 0, 1.8, 1.1)
  box(scene, -0.11, 0.034, 0, 1.02, 0.068, 0.704, graphite)
  box(scene, 0, 0.089, 0, 0.68, 0.05, 0.63, ivory)
  tube(scene, -0.46, 1.08, 0, 0.026, 2.05, steel)
  tube(scene, -0.46, 0.102, 0, 0.052, 0.075, graphite)
  for (const y of [1.15, 1.86]) {
    tube(scene, -0.244, y, 0, 0.018, 0.444, steel).rotation.z = Math.PI / 2
    box(scene, -0.46, y, 0, 0.099, 0.084, 0.101, graphite)
    tube(scene, -0.46, y, 0.069, 0.027, 0.052, steel).rotation.x = Math.PI / 2
    ring(scene, 0, y, 0, 0.064, 0.013, graphite)
    box(scene, -0.065, y, 0, 0.063, 0.057, 0.045, steel)
  }
  const burette = group('burette', 0, 0, 0)
  tube(burette, 0, 1.529, 0, 0.051, 1.263, clear)
  ring(burette, 0, 2.162, 0, 0.051)
  const column = tube(burette, 0, 1.48, 0, 0.044, 1.1, purple)
  const top = lathe(
    burette,
    [
      [0.044, -0.008],
      [0.044, 0],
      [0.041, -0.001],
      [0.038, -0.003],
      [0.029, -0.004],
      [0, -0.004],
    ],
    purple,
  )
  const glint = ring(burette, 0, 2.07, 0, 0.042, 0.0011, matte(0xcf8acf))
  const ticks = texture(160, 2048, (c, w, h) => {
    for (let i = 0; i <= 100; i++) {
      c.fillStyle = '#293137'
      c.fillRect(95, (i * h) / 100, i % 10 ? 33 : 61, 2.6)
      if (i % 10 === 0) {
        c.fillStyle = '#ffffff'
        c.font = 'bold 42px Arial'
        c.fillText(i / 2, 12, Math.max(34, Math.min(h - 3, (i * h) / 100 + 13)))
      }
    }
  })
  const scale = decal(burette, 0, zero - 0.55, 0.052, 0.093, 1.1, ticks)
  const closeMap = texture(800, 1000, () => {})
  const close = decal(burette, 0, zero, 0.053, 0.08, 0.1, closeMap)
  const tap = group('stopcock', 0, 0.853, 0)
  tube(tap, 0, 0, 0, 0.051, 0.198, ivory).rotation.z = Math.PI / 2
  tube(tap, -0.106, 0, 0, 0.023, 0.065, steel).rotation.z = Math.PI / 2
  tube(tap, 0.102, 0, 0, 0.053, 0.015, red).rotation.z = Math.PI / 2
  const valve = box(tap, -0.147, 0, 0, 0.031, 0.147, 0.042, red)
  tube(tap, 0, -0.102, 0, 0.018, 0.137, clear)
  const tip = tube(tap, 0, -0.102, 0, 0.011, 0.137, purple)
  const funnel = group('funnel', 0.436, 0, 0.29)
  tube(funnel, 0, 0.104, 0, 0.016, 0.207, clear)
  lathe(
    funnel,
    [
      [0.016, 0.19],
      [0.151, 0.332],
    ],
    clear,
  )
  ring(funnel, 0, 0.332, 0, 0.151)
  const flask = group('flask', 0, 0.115, 0)
  lathe(
    flask,
    [
      [0, 0],
      [0.165, 0.001],
      [0.197, 0.018],
      [0.2, 0.049],
      [0.193, 0.093],
      [0.072, 0.374],
      [0.063, 0.405],
      [0.063, 0.485],
      [0.072, 0.502],
    ],
    clear,
  )
  ring(flask, 0, 0.502, 0, 0.069, 0.008)
  ring(flask, 0, 0.019, 0, 0.19, 0.006)
  const foot = shadow(scene, 0, 0.116, 0, 0.58, 0.48)
  const fluid = flaskFluid(scene, flask, purple, mesh, ring)
  for (let i = 0; i < 4; i++)
    box(flask, -0.033, 0.126 + i * 0.05, 0.177 - i * 0.021, i % 2 ? 0.04 : 0.07, 0.005, 0.004, ivory)
  const pipette = group('pipette', -0.27, 0.051, 0.44)
  pipette.rotation.z = -Math.PI / 2
  pipette.rotation.y = 0.036
  tube(pipette, 0, 0, 0, 0.019, 1.08, clear)
  lathe(
    pipette,
    [
      [0.019, -0.225],
      [0.051, -0.16],
      [0.051, 0.11],
      [0.019, 0.174],
    ],
    clear,
  )
  tube(pipette, 0, 0.306, 0, 0.021, 0.018, red)
  const rubber = matte(0x006284)
  tube(pipette, 0, 0.508, 0, 0.038, 0.122, rubber)
  const bulb = mesh(pipette, new T.SphereGeometry(1, 22, 14), rubber, 0, 0.602, 0)
  const filler = tube(pipette, 0, 0.685, 0, 0.025, 0.07, red)
  const pipLiquid = matte(0x5fc2d0, { transparent: true, opacity: 0.72, depthWrite: false })
  const pipColumn = tube(pipette, 0, 0, 0, 0.014, 1, pipLiquid)
  const pipBulb = mesh(pipette, new T.CylinderGeometry(0.044, 0.043, 1, 24), pipLiquid, 0, 0, 0)
  const pipLevel = ring(pipette, 0, 0, 0, 0.014, 0.003, matte(0x126e88))
  decal(
    pipette,
    0,
    0.022,
    0.052,
    0.1,
    0.046,
    texture(320, 160, (...a) => label(...a, '20 mL', 'TD', '#036889')),
  )

  ring(pipette, 0, -0.53, 0, 0.017, 0.003)
  const pipShadow = shadow(scene, -0.055, 0.001, 0.51, 1.58, 0.15)
  const wash = group('wash', -0.817, 0, 0.162)
  const washShadow = shadow(scene, 0, 0.002, 0, 0.49, 0.42)
  lathe(
    wash,
    [
      [0, 0],
      [0.126, 0.008],
      [0.131, 0.05],
      [0.131, 0.427],
      [0.121, 0.459],
      [0.051, 0.519],
      [0.051, 0.557],
    ],
    matte(0xc2e7ef, { transparent: true, opacity: 0.81 }),
  )
  tube(wash, 0, 0.56, 0, 0.063, 0.068, matte(0x0484a3))
  const spout = new T.CatmullRomCurve3([
    new T.Vector3(0, 0.59, 0),
    new T.Vector3(-0.022, 0.724, 0),
    new T.Vector3(-0.119, 0.76, 0),
    new T.Vector3(-0.21, 0.709, 0),
  ])
  mesh(wash, new T.TubeGeometry(spout, 16, 0.014, 8, false), ivory, 0, 0, 0)
  decal(
    wash,
    0,
    0.265,
    0.135,
    0.217,
    0.095,
    texture(320, 160, (...a) => label(...a, 'H₂O', 'DISTILLED', '#078dbe')),
  )
  const heater = group('heater', -1.14, 0, -0.293)
  shadow(heater, 0, 0.002, 0, 0.82, 0.6)
  box(heater, 0, 0.087, 0, 0.516, 0.174, 0.446, ivory)
  box(heater, 0, 0.091, 0.226, 0.463, 0.093, 0.018, graphite)
  const hot = tube(heater, 0, 0.197, 0, 0.209, 0.052, matte(0x374352))
  tube(heater, 0.153, 0.093, 0.246, 0.038, 0.036, steel).rotation.x = Math.PI / 2
  const tempMap = texture(256, 80, () => {})
  decal(heater, -0.071, 0.091, 0.241, 0.227, 0.077, tempMap)
  tube(heater, -0.196, 0.324, 0.003, 0.043, 0.22, steel)
  tube(heater, -0.196, 0.435, 0.003, 0.028, 0.003, graphite)
  const thermo = group('thermometer', -1.207, 0.228, -0.32)
  tube(thermo, 0, 0.391, 0, 0.022, 0.714, clear)
  tube(thermo, 0, 0.304, 0, 0.01, 0.546, red)
  tube(thermo, 0, 0.743, 0, 0.024, 0.052, graphite)
  const contents = [],
    bottles = []
  for (const [name, x, z, text, caption, cap, liquidMat] of [
    ['oxalic', 0.546, -0.292, 'H₂C₂O₄', '0.0500 M', graphite, water],
    ['sulfuric', 0.923, -0.235, 'H₂SO₄', 'DILUTE', red, water],
    ['permanganate', 1.269, -0.126, 'KMnO₄', 'UNKNOWN', graphite, purple],
  ]) {
    const bottle = group(name, x, 0, z)
    const shade = shadow(scene, x + 0.024, 0.002, z, 0.59, 0.45)
    lathe(
      bottle,
      [
        [0, 0.004],
        [0.128, 0.004],
        [0.146, 0.024],
        [0.146, 0.402],
        [0.142, 0.438],
        [0.122, 0.471],
        [0.062, 0.503],
        [0.062, 0.58],
      ],
      clear,
    )
    ring(bottle, 0, 0.017, 0, 0.138)
    const lid = tube(scene, x, 0.566, z, 0.078, 0.087, cap)
    ring(bottle, 0, 0.58, 0, 0.061, 0.005)
    ring(bottle, 0, 0.507, 0, 0.066, 0.006, cap)
    bottles.push({ bottle, lid, shade, x, z, cast: projected(x + 0.2, z - 0.06, 0.76, 0.43) })
    contents.push(tube(bottle, 0, 0.192, 0, 0.138, 0.342, liquidMat))
    decal(
      bottle,
      0,
      0.246,
      0.15,
      0.259,
      0.132,
      texture(320, 160, (...a) =>
        label(
          ...a,
          text,
          caption,
          name === 'permanganate' ? '#912ca3' : name === 'oxalic' ? '#047c87' : '#ad3b24',
        ),
      ),
    )
  }
  const points = {
    burette: [0, 1.56, 0],
    meniscus: [0, 2, 0],
    flask: [0, 0.25, 0],
    stopcock: [-0.145, 0.85, 0],
    heater: [-1.14, 0.12, -0.1],
    pipette: [-0.15, 0.07, 0.51],
    permanganate: [1.269, 0.265, 0],
    sulfuric: [0.923, 0.265, -0.1],
    funnel: [0, 2.284, 0],
  }
  const waste = new T.Group()
  scene.add(waste)
  lathe(
    waste,
    [
      [0, 0.002],
      [0.163, 0.002],
      [0.174, 0.012],
      [0.174, 0.282],
      [0.18, 0.29],
    ],
    clear,
  )
  ring(waste, 0, 0.29, 0, 0.178)
  decal(
    waste,
    0,
    0.136,
    0.18,
    0.234,
    0.097,
    texture(320, 160, (...a) => label(...a, 'RINSE', 'WASTE', '#bc490a')),
  )
  const residue = tube(
    waste,
    0,
    0.03,
    0,
    0.162,
    0.055,
    matte(0xa16bae, { transparent: true, opacity: 0.56 }),
  )
  const wasteShadow = shadow(scene, 0, 0, 0, 0.56, 0.47)
  const hands = makeHands(scene)
  const funnelFoot = shadow(scene, 0.91, 0.002, 0.24, 0.43, 0.32)
  // The funnel is parked inverted with its rim flat on the worktop.
  const pourJet = matte(0x80c5db, { transparent: true, opacity: 0.91, specular: 0xffffff })
  const jets = Array.from({ length: 3 }, () => tube(scene, 0, 0, 0, 1, 1, pourJet))
  const bead = mesh(scene, new T.SphereGeometry(0.016, 12, 10), pourJet, 0, 0, 0)
  const spoutPoint = new T.Vector3()
  function stream(index, x, y, z, bottom, r, mat = pourJet) {
    const o = jets[index]
    o.visible = r > 0.0001 && y > bottom
    if (!o.visible) return
    o.material = mat
    o.scale.set(r, y - bottom, r)
    o.position.set(x, (bottom + y) / 2, z)
  }
  const fillMap = texture(270, 80, () => {})
  const pipText = decal(pipette, 0.156, 0.294, 0.045, 0.245, 0.07, fillMap)
  // Moving free plane inside a bottle. Clip the liquid against a horizontal
  // world plane even as its container tips past the horizontal.
  for (const [i, o] of contents.entries()) {
    o.geometry = new T.LatheGeometry(
      [
        [0, 0.013],
        [0.138, 0.013],
        [0.138, 0.404],
        [0.128, 0.448],
        [0.054, 0.504],
        [0.054, 0.579],
        [0, 0.579],
      ].map((a) => new T.Vector2(...a)),
      30,
    )
    o.position.set(0, 0, 0)
    o.scale.setScalar(1)
    o.material = o.material.clone()
    o.material.side = T.DoubleSide
    o.material.forceSinglePass = true
    o.material.clippingPlanes = [new T.Plane(new T.Vector3(0, -1, 0), 0.36)]
    bottles[i].surface = tube(bottles[i].bottle, 0, 0.36, 0, 0.138, 0.002, i === 2 ? purple : water)
  }

  let previousTemp,
    previousReading,
    previousPip,
    spin = 0,
    valveAngle = 0,
    phase = 0,
    grip = 0
  function update(run, zoom, dt, mobile) {
    hands.mobile = mobile
    const m = run.motion,
      step = run.step,
      a = m?.step,
      t = prepPoseTime(a, m?.progress || 0)
    const filling = a === 0 || a === 3,
      acid = a === 7,
      pip = a === 1 || a === 6,
      washing = a === 2
    const prep = filling || acid
    const lift = prep ? pulse(0.14, 0.35, 0.72, 0.91, t) : 0
    const tilt = prep ? pulse(0.244, 0.375, 0.692, 0.8, t) * 1.98 : 0
    const pour = prep ? inlet(t) : 0
    const amount = prep ? ease(0.36, 0.69, t) : 0
    const rinse = a === 0,
      dose = step >= 9
    const time = run.elapsed
    const heat = run.heating ? (run.temperature - 25) / 40 : 0
    const pp = pipettePath(pip ? t : 0, a === 1)
    jets.forEach((o) => (o.visible = false))
    hands.left(0, 0, 0, { reach: 0 })
    hands.right(0, 0, 0, { reach: 0 })
    // Move and set down the funnel before turning the stock bottle.
    const returning = rinse && m.progress > 0.78
    const reposition = returning ? returnFunnel(m.progress) : t
    const place = returning
      ? 1 - ease(0.22, 0.76, reposition)
      : filling
        ? ease(0.035, 0.31, t)
        : a === 4
          ? 1 - ease(0.07, 0.74, t)
          : step === 4
            ? 1
            : 0
    const up = Math.sin(place * Math.PI)
    funnel.rotation.z = Math.PI * (1 - place)
    funnel.position.set(
      0.91 * (1 - place),
      mix(0.335, 2.024, place) + up * 0.94,
      0.24 * (1 - place) + 0.49 * up,
    )
    funnelFoot.visible = place < 0.03
    if (filling || a === 4) {
      const reach = returning
        ? pulse(0, 0.22, 0.76, 1, reposition)
        : filling
          ? pulse(0, 0.036, 0.309, 0.375, t)
          : pulse(0, 0.07, 0.74, 0.95, t)
      hands.left(
        funnel.position.x - 0.264 * Math.sin(funnel.rotation.z),
        funnel.position.y + 0.264 * Math.cos(funnel.rotation.z),
        funnel.position.z,
        { reach, kind: 'funnel', tilt: -0.32 * up },
      )
    }
    const flush = filling ? pulse(0.714, 0.75, 0.86, 0.9, t) : 0
    let fraction = step >= 4 ? 1 : 0
    if (filling) {
      fraction = rinse ? 0.28 * ease(0.4, 0.69, t) * (1 - ease(0.72, 0.89, t)) : ease(0.4, 0.72, t)
      if (flush > 0) stream(2, 0, 0.687, 0, 0.16, 0.009 * flush, purple)
      stream(1, 0, 2.325, 0, 0.9 + fraction * 1.15, pour * 0.012, purple)
    }
    const y =
      mix(0.901, level(run.reading), fraction) + (a === 3 ? 0.019 * pulse(0.57, 0.72, 0.74, 0.88, t) : 0)
    column.visible = top.visible = glint.visible = fraction > 0.001
    column.scale.y = Math.max(0.0001, y - 0.905)
    column.position.y = 0.901 + column.scale.y / 2
    tip.visible = step >= 4 || flush > 0.02 || (a === 3 && t > 0.76)
    top.position.y = y
    glint.position.y = y
    points.meniscus[1] = y
    const single = run.rate === 0 ? pulse(0, 0.15, 0.23, 0.48, time - run.lastSingle) : 0
    const turn = (Math.sqrt(run.rate / MAX_RATE) + single * 0.88 + flush) * 1.12
    valveAngle = mix(valveAngle, turn, 1 - Math.exp(-dt * 17))
    if (Math.abs(valveAngle - turn) < 0.001) valveAngle = turn
    valve.rotation.x = valveAngle
    scale.visible = zoom < 0.8
    close.visible = zoom >= 0.8 && step >= 4
    if (close.visible && previousReading !== run.reading) {
      previousReading = run.reading
      fineScale(closeMap.image.getContext('2d'), run.reading)
      closeMap.needsUpdate = true
    }
    close.position.y = y
    for (const [i, { bottle, lid, shade, x, z, surface }] of bottles.entries()) {
      const held = i === 2 ? filling : i === 1 ? acid : false
      const capOff = held || (i === 0 && pip) ? pulse(0.01, 0.13, 0.91, 0.998, t) : 0
      lid.position.set(
        x + 0.025 * capOff,
        mix(0.566, 0.044, capOff) + 0.46 * Math.sin(capOff * Math.PI),
        z - 0.385 * capOff,
      )
      lid.rotation.y = capOff * 4.5
      const angle = held ? tilt : 0
      const k = held ? lift : 0
      const lipX = acid ? 0.51 : 0,
        lipY = acid ? 0.772 : 2.545,
        lipZ = acid ? 0.245 : 0
      const bx = mix(x, lipX + 0.58 * Math.sin(angle), k)
      const by = mix(0, lipY - 0.58 * Math.cos(angle), k) + 0.3 * Math.sin(k * Math.PI)
      const bz = mix(z, lipZ, k) + 0.29 * Math.sin(k * Math.PI)
      bottle.rotation.z = angle
      bottle.position.set(bx, by, bz)
      const volumeLost =
        i === 2
          ? (step > 0 && !run.skipped.includes(0) ? 0.03 : 0) +
            (step >= 4 ? 0.11 : held ? amount * (rinse ? 0.03 : 0.11) : 0)
          : i === 1
            ? step >= 8
              ? 0.07
              : held
                ? 0.07 * amount
                : 0
            : step >= 7
              ? 0.09
              : a === 6
                ? 0.09 * ease(0.3, 0.46, t)
                : 0
      const height = 0.374 - volumeLost
      const freeHeight = mix(
        height * Math.cos(angle),
        0.58 * Math.cos(angle) + 0.022,
        ease(0.4, 1.92, angle),
      )
      contents[i].material.clippingPlanes[0].constant = by + freeHeight
      surface.visible = angle < 0.1
      surface.position.y = height
      bottles[i].cast.visible = shade.visible = k < 0.1
      if (held) {
        hands.right(bx - 0.256 * Math.sin(angle), by + 0.256 * Math.cos(angle), bz, {
          reach: pulse(0.03, 0.14, 0.91, 1, t),
          size: 1.06,
          kind: 'bottle',
          tilt: angle * 0.42,
          press: pour * 0.45,
        })
        stream(
          0,
          lipX,
          lipY + 0.01,
          lipZ,
          acid ? 0.089 : 2.304,
          pour * (acid ? 0.016 : 0.021),
          acid ? pourJet : purple,
        )
      }
    }
    // A 20 mL volumetric pipette with bulb, rising meniscus and rubber filler.
    pipette.position.set(pp.x, pp.y, pp.z)
    pipette.rotation.set(0, 0, pp.angle)
    bulb.scale.set(0.069, 0.086 - pp.squeeze * 0.03, 0.069)
    filler.position.y = 0.685 - pp.squeeze * 0.045
    pipShadow.visible = pp.y < 0.125
    const high = -0.535 + 0.841 * pp.fill
    pipColumn.visible = pipLevel.visible = pp.fill > 0.001
    pipColumn.position.y = (high - 0.535) / 2
    pipColumn.scale.y = high + 0.535
    pipLevel.position.y = high
    pipBulb.visible = high > -0.16
    pipBulb.scale.y = Math.max(0.001, Math.min(0.27, high + 0.16))
    pipBulb.position.y = -0.16 + pipBulb.scale.y / 2
    pipText.visible = pip && t > 0.28 && t < 0.76
    if (pipText.visible) {
      const value = (20 * pp.fill).toFixed(2)
      if (value !== previousPip) {
        const c = fillMap.image.getContext('2d')
        c.fillStyle = '#0b2a41'
        c.fillRect(0, 0, 270, 80)
        c.fillStyle = '#97ffff'
        c.font = 'bold 49px Arial'
        c.textAlign = 'center'
        c.fillText(value + ' mL', 135, 57)
        fillMap.needsUpdate = true
        previousPip = value
      }
    }
    if (pip) {
      hands.right(pp.x - 0.517 * Math.sin(pp.angle), pp.y + 0.517 * Math.cos(pp.angle), pp.z, {
        kind: 'pipette',
        size: 0.98,
        reach: pulse(0, 0.055, 0.96, 1, t),
        press: pp.squeeze,
        tilt: pp.angle * 0.25,
      })
      stream(0, pp.x, pp.y - 0.53, pp.z, a === 1 ? 0.154 : 0.065, 0.008 * pp.stream)
    }
    bead.visible = a === 6 && t > 0.74 && t < 0.769
    bead.position.set(pp.x, pp.y - 0.542, pp.z)
    // Water jet, rinse and drain.
    const washLift = washing ? pulse(0.05, 0.245, 0.42, 0.56, t) : 0
    const squirt = washing ? pulse(0.244, 0.265, 0.386, 0.419, t) : 0
    wash.rotation.order = 'ZXY'
    wash.rotation.set(0, 0, 0.42 * washLift)
    wash.position.set(
      mix(-1.34, 0.51 + 0.21 * Math.cos(0.42) + 0.709 * Math.sin(0.42), washLift),
      0.265 * washLift + 0.58 * Math.sin(Math.PI * washLift),
      mix(0.35, 0.245, washLift) + 0.72 * Math.sin(Math.PI * washLift),
    )
    washShadow.position.set(-1.33, 0.002, 0.35)
    washShadow.visible = washLift < 0.08
    if (washing) {
      spoutPoint.set(0, 0.29, 0).applyEuler(wash.rotation).add(wash.position)
      hands.right(spoutPoint.x, spoutPoint.y, spoutPoint.z, {
        reach: pulse(0, 0.05, 0.56, 0.59, t),
        kind: 'wash',
        tilt: 0.42 * washLift,
        size: 1.05,
        press: squirt,
      })
      spoutPoint.set(-0.21, 0.709, 0).applyEuler(wash.rotation).add(wash.position)
      stream(0, spoutPoint.x, spoutPoint.y, spoutPoint.z, 0.04, 0.017 * squirt)
    }
    const wasteMove = a === 4 ? ease(0.36, 0.92, t) : step >= 5 ? 1 : 0
    waste.position.set(
      -0.855 * wasteMove,
      0.115 * (1 - wasteMove) + 0.22 * Math.sin(wasteMove * Math.PI),
      0.094 + 0.07 * wasteMove + 0.58 * Math.sin(wasteMove * Math.PI),
    )
    wasteShadow.position.set(waste.position.x, waste.position.y + 0.002, waste.position.z)
    wasteShadow.visible = wasteMove === 0 || wasteMove === 1
    const rinsed = (index) => step > index && !run.skipped.includes(index)
    residue.scale.y =
      0.048 * (rinsed(0) ? 1 : rinse ? ease(0.72, 0.9, t) : 0) +
      0.035 * (rinsed(1) ? 1 : a === 1 ? pp.release : 0) +
      0.059 * (rinsed(2) ? 1 : washing ? ease(0.792, 0.877, t) : 0)
    residue.visible = residue.scale.y > 0.0001
    residue.material.color.setHex(rinsed(0) || rinse ? 0xa16bae : 0xbfe3ec)
    residue.position.y = residue.scale.y / 2 + 0.009
    if (a === 4)
      hands.right(waste.position.x, waste.position.y + 0.19, waste.position.z, {
        kind: 'waste',
        size: 1.08,
        reach: pulse(0.21, 0.36, 0.92, 1, t),
      })
    const temp = Math.round(run.temperature)
    if (temp !== previousTemp) {
      previousTemp = temp
      const c = tempMap.image.getContext('2d')
      c.clearRect(0, 0, 256, 80)
      c.fillStyle = '#66f8ec'
      c.font = 'bold 64px monospace'
      c.fillText(temp + '°C', 34, 65)
      tempMap.needsUpdate = true
    }
    hot.material.emissive.setHex(run.heating ? 0xc6390e : 0x000000)
    const toHeat = ease(0.055, 0.265, heat),
      back = ease(0.76, 0.985, heat)
    const drain = washing ? pulse(0.712, 0.788, 0.883, 0.965, t) : 0
    const angle = drain * 2.12

    const spinGoal =
      run.swirl || (washing && t > 0.635 && t < 0.712) || (acid && t > 0.8 && t < 0.95) ? 1 : 0
    spin = mix(spin, spinGoal, 1 - Math.exp(-7 * dt))
    if (Math.abs(spin - spinGoal) < 0.005) spin = spinGoal
    phase += dt * (spin * 5.25 + 1.25)
    const x = dose ? 0 : 0.51 - 1.65 * toHeat + 1.14 * back
    const z = dose
      ? 0
      : 0.245 -
        0.538 * toHeat +
        0.293 * back +
        0.79 * Math.sin(toHeat * Math.PI) +
        0.54 * Math.sin(back * Math.PI)
    const fy = dose
      ? 0.115
      : 0.224 * toHeat - 0.109 * back + 0.29 * (Math.sin(Math.PI * toHeat) + Math.sin(Math.PI * back))
    flask.position.set(
      x + 0.021 * spin * Math.cos(phase),
      fy + 0.022 * spin + drain * 0.86,
      z + 0.021 * spin * Math.sin(phase),
    )
    flask.rotation.z = angle + 0.038 * spin * Math.cos(phase)
    flask.rotation.x = 0.028 * spin * Math.sin(phase)
    foot.visible = !run.heating || (toHeat === 1 && back === 0)
    foot.position.set(x, fy + 0.002, z)
    points.flask = [x, fy + 0.216, z]
    const drainFlow = washing ? pulse(0.788, 0.804, 0.86, 0.883, t) : 0
    if (drainFlow)
      stream(
        1,
        x - 0.5 * Math.sin(angle),
        flask.position.y + 0.5 * Math.cos(angle),
        z,
        0.205,
        drainFlow * 0.015,
      )
    if (acid && t > 0.65) {
      spoutPoint.set(0, 0.38, 0).applyEuler(flask.rotation).add(flask.position)
      hands.left(spoutPoint.x, spoutPoint.y, spoutPoint.z, {
        reach: pulse(0.65, 0.785, 0.916, 1, t),
        size: 0.96,
        tilt: -flask.rotation.z,
        turn: flask.rotation.x,
      })
    }
    if (run.heating || (washing && t >= 0.59)) {
      const reach = washing
        ? pulse(0.59, 0.642, 0.962, 1, t)
        : Math.max(pulse(0, 0.055, 0.265, 0.334, heat), pulse(0.697, 0.76, 0.984, 1.02, heat))
      spoutPoint.set(0, 0.37, 0).applyEuler(flask.rotation).add(flask.position)
      hands.right(spoutPoint.x, spoutPoint.y, spoutPoint.z, {
        reach,
        tilt: angle * 0.26 + spin * 0.055 * Math.cos(phase),
        turn: flask.rotation.x,
        spin: spin * Math.sin(phase),
      })
    }
    // Tip must enter the flask from above, after the sample arrives.
    const dip = pulse(0.273, 0.359, 0.684, 0.751, heat)
    thermo.position.set(
      -1.335 + 0.195 * dip,
      0.225 + Math.sin(Math.PI * dip) * 0.58 + 0.036 * dip,
      -0.293,
    )
    if (run.heating && dip > 0)
      hands.left(thermo.position.x, thermo.position.y + 0.662, thermo.position.z, {
        reach: Math.min(1, dip * 5),
        kind: 'probe',
        size: 0.88,
      })
    // The sample hand settles first, followed by the valve hand.
    grip = dose ? clamp(grip + dt * (step < 12 ? 1 / 0.91 : -1 / 0.67)) : 0
    if (dose) {
      hands.left(-0.147, 0.853, 0, {
        kind: 'valve',
        reach: ease(0.16, 1, grip),
        turn: 0.32 * valveAngle,
        angle: valveAngle,
        press: valveAngle * 0.59,
        size: 1,
      })
      spoutPoint.set(0, 0.372, 0).applyEuler(flask.rotation).add(flask.position)
      hands.right(spoutPoint.x, spoutPoint.y, spoutPoint.z, {
        reach: ease(0, 0.81, grip),
        size: 1,
        spin: spin * Math.sin(phase),
        turn: spin * 0.093 * Math.sin(phase - 0.31),
        tilt: -0.055 + flask.rotation.z + spin * 0.044 * Math.cos(phase - 0.26),
      })
    } else if (filling && t > 0.6 && t < 0.998)
      hands.left(-0.15, 0.854, 0.001, {
        kind: 'valve',
        reach: pulse(0.6, 0.714, 0.9, 0.998, t),
        turn: 0.32 * valveAngle,
        angle: valveAngle,
        press: flush,
      })
    const volume =
      (step >= 7 ? 20 : a === 6 ? 20 * pp.release : 0) +
      (step >= 8 ? 10 : acid ? 10 * amount : 0) +
      run.volume +
      (washing ? 16 * pulse(0.25, 0.418, 0.792, 0.877, t) : 0)
    fluid(run, volume, spin, phase, Math.max(squirt, acid ? pour : 0, a === 6 ? pp.stream : 0), !dose)
    return (grip > 0 && grip < 1) || Math.abs(valveAngle - turn) > 0.004 || spin !== spinGoal
  }
  return { points, targets, update }
}
