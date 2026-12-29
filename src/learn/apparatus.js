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

function wood(c, w, h) {
  c.fillStyle = '#af7751'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 3500; i++) {
    const y = Math.random() * h
    const x = Math.random() * w
    c.strokeStyle = i % 2 ? '#67362418' : '#efc89b21'
    c.lineWidth = Math.random() * 2
    c.beginPath()
    c.moveTo(x - 410, y)
    c.bezierCurveTo(x, y - 4, x + 260, y + 9, x + 440, y + 1)
    c.stroke()
  }
  for (let i = 0; i < h; i += 128) {
    c.fillStyle = '#4c2b221f'
    c.fillRect(0, i, w, 2)
    c.fillStyle = '#fff4ce25'
    c.fillRect(0, i + 2, w, 1)
  }
  const light = c.createLinearGradient(0, 0, w, h)
  light.addColorStop(0, '#fff4df75')
  light.addColorStop(0.54, '#fff2d603')
  light.addColorStop(1, '#4a21155c')
  c.fillStyle = light
  c.fillRect(0, 0, w, h)
}

// A thin clear shell. Use edge reflections instead of a per-object transmission pass.
function glass() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec4 p = modelViewMatrix * vec4(position,1.);
        n = normalize(normalMatrix * normal);
        eye = -p.xyz;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 eye;
      void main(){
        vec3 norm=normalize(n);
        vec3 V=normalize(eye);
        float edge=pow(1.-abs(dot(norm,V)),2.);
        vec3 ray=reflect(-V,norm);
        float rim=pow(max(0.,1.-abs(ray.x+.91)*4.),3.);
        float strips=pow(max(0.,1.-abs(ray.x-.68)*6.),2.);
        float side=pow(1.-abs(dot(norm,V)),.6);
        vec3 tint=mix(vec3(.72,.89,.95),vec3(.12,.30,.35),side);
        gl_FragColor=vec4(mix(tint,vec3(1.),min(1.,rim+strips+edge)),min(.94,.12+side*.32+edge*.57+rim*.9+strips*.72));
      }`,
  })
}

function label(c, w, h, title, caption, accent) {
  c.fillStyle = '#fffdf6'
  c.fillRect(0, 0, w, h)
  c.fillStyle = accent
  c.fillRect(0, 0, w, 21)
  c.fillStyle = '#12273a'
  c.textAlign = 'center'
  c.font = 'bold 56px Arial'
  c.fillText(title, w / 2, 88, w - 10)
  c.font = 'bold 27px Arial'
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
  const clear = glass()
  const steel = matte(0x9babb4, { specular: 0xeeeeee, shininess: 50 })
  const graphite = matte(0x22313c)
  const ivory = matte(0xf6f5ef)
  const red = matte(0xb42738)
  const purple = matte(0x741099, { specular: 0xe6aff9, shininess: 20 })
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
  const surface = texture(1024, 1024, wood)
  surface.wrapS = T.MirroredRepeatWrapping
  surface.repeat.x = 2
  surface.offset.x = 0.5
  box(
    scene,
    0,
    -0.094,
    0.48,
    9,
    0.18,
    3.57,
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
  const top = ring(burette, 0, 2.07, 0, 0.043, 0.0025, matte(0x451056))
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
  tube(tap, 0.106, 0, 0, 0.023, 0.065, steel).rotation.z = Math.PI / 2
  tube(tap, -0.102, 0, 0, 0.053, 0.015, red).rotation.z = Math.PI / 2
  const valve = box(tap, 0.147, 0, 0, 0.031, 0.147, 0.042, red)
  tube(tap, 0, -0.102, 0, 0.018, 0.137, clear)
  const tip = tube(tap, 0, -0.102, 0, 0.011, 0.137, purple)
  const drops = Array.from({ length: 4 }, () =>
    mesh(scene, new T.SphereGeometry(0.014, 10, 8), purple, 0, 0, 0),
  )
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
  shadow(flask, 0, 0.001, 0, 0.61, 0.49)
  const fluidMat = matte(0xc3e0eb, {
    transparent: true,
    opacity: 0.51,
    depthWrite: false,
    specular: 0xfff7fa,
  })
  const liquid = mesh(flask, new T.CylinderGeometry(1, 1.25, 1, 40), fluidMat, 0, 0, 0)
  const liquidTop = ring(flask, 0, 0.12, 0, 0.139, 0.004, fluidMat)
  const streak = mesh(
    flask,
    new T.SphereGeometry(1, 12, 8),
    matte(0x9721ae, { transparent: true, opacity: 0.7, depthWrite: false }),
    0,
    0.16,
    0.065,
  )
  streak.renderOrder = 3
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
  tube(pipette, 0, 0.527, 0, 0.033, 0.102, matte(0x237ca0))
  ring(pipette, 0, -0.53, 0, 0.017, 0.003)
  shadow(scene, -0.27, 0.001, 0.44, 1.42, 0.146).rotation.z = -0.036
  const wash = group('wash', -0.817, 0, 0.162)
  shadow(wash, 0, 0.002, 0, 0.49, 0.42)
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
  const thermo = group('thermometer', -1.207, 0.228, -0.32)
  tube(thermo, 0, 0.391, 0, 0.022, 0.714, clear)
  tube(thermo, 0, 0.304, 0, 0.01, 0.546, red)
  tube(thermo, 0, 0.743, 0, 0.024, 0.052, graphite)
  const contents = []
  for (const [name, x, z, text, caption, cap, liquidMat] of [
    ['oxalic', 0.546, -0.292, 'H₂C₂O₄', '0.0500 M', graphite, water],
    ['sulfuric', 0.923, -0.235, 'H₂SO₄', 'DILUTE', red, water],
    ['permanganate', 1.269, -0.126, 'KMnO₄', 'UNKNOWN', graphite, purple],
  ]) {
    const bottle = group(name, x, 0, z)
    shadow(bottle, 0.022, 0.001, 0, 0.52, 0.45)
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
    tube(bottle, 0, 0.566, 0, 0.078, 0.087, cap)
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
    stopcock: [0.13, 0.85, 0],
    heater: [-1.14, 0.12, -0.1],
    pipette: [-0.27, 0.05, 0.44],
    permanganate: [1.269, 0.265, 0],
    sulfuric: [0.923, 0.265, -0.1],
    funnel: [0, 2.284, 0],
  }
  let previousTemp, previousReading
  function update(run, zoom) {
    const y = level(run.reading)
    const filled = run.step >= 4
    const time = run.elapsed,
      motion = run.swirl ? time * 6 : 0
    const rinse = run.wetUntil - time
    const rinsingTube = run.step === 1 && rinse > 0
    column.visible = tip.visible = filled || rinsingTube
    top.visible = filled && zoom < 0.8
    column.scale.y = y - 0.901
    column.position.y = (y + 0.901) / 2
    top.position.y = y
    if (rinsingTube) {
      column.scale.y = rinse * 1.2
      column.position.y = 0.901 + column.scale.y / 2
    }
    valve.rotation.x = run.flow === 'Open' ? Math.PI / 2 : run.flow === 'Slow' ? 0.68 : 0
    scale.visible = zoom < 0.8
    close.visible = zoom > 0.8 && filled
    if (close.visible && previousReading !== run.reading) {
      previousReading = run.reading
      fineScale(closeMap.image.getContext('2d'), run.reading)
      closeMap.needsUpdate = true
    }
    close.position.y = y
    points.meniscus[1] = y
    points.flask[1] = run.step === 11 ? 0.54 : 0.25
    if (run.step === 4) funnel.position.set(0, 2.024, 0)
    else funnel.position.set(0.486, 0, 0.253)
    const temp = Math.round(run.temperature)
    if (previousTemp !== temp) {
      previousTemp = temp
      const c = tempMap.image.getContext('2d')
      c.clearRect(0, 0, 256, 80)
      c.fillStyle = '#66f8ec'
      c.font = 'bold 64px monospace'
      c.fillText(temp + '°C', 34, 65)
      tempMap.needsUpdate = true
    }
    hot.material.emissive.setHex(run.heating ? 0xcd4010 : 0x000000)
    flask.position.set(
      run.heating ? -1.14 : Math.sin(motion) * 0.027,
      run.heating ? 0.224 : 0.115,
      run.heating ? -0.293 : Math.sin(motion * 2) * 0.013,
    )
    flask.rotation.z = 0.049 * Math.sin(motion)
    liquid.visible = liquidTop.visible = run.step >= 7 || (run.step === 3 && rinse > 0)
    const height = (run.step <= 7 ? 0.092 : 0.126) + run.volume * 0.0032
    const radius = 0.188 - (height - 0.08) * 0.42
    liquid.scale.set(radius, height, radius)
    liquid.position.y = 0.015 + height / 2
    liquidTop.scale.setScalar(radius / 0.139)
    liquidTop.position.y = 0.015 + height
    fluidMat.color.setHex(run.overshot ? 0x9e095d : run.colour === 'pink' ? 0xff97be : 0xc6e8f3)
    fluidMat.opacity = run.overshot ? 0.98 : run.colour === 'pink' ? 0.84 : 0.42
    streak.visible = run.unmixed > 0.001 && !run.overshot
    streak.scale.set(0.03 + run.unmixed * 0.052, 0.047, 0.042)
    streak.position.set(Math.sin(motion) * 0.041, height - 0.023, 0.083)
    streak.material.opacity = Math.min(0.84, run.unmixed * 3)
    drops.forEach((drop, i) => {
      const age = time - run.lastDrop + (run.flow === 'Open' ? i / 30 : i)
      drop.visible = age >= 0 && age < 0.165
      drop.position.y = 0.68 - 12 * age * age
      drop.scale.y = 1 + age * 3
    })
    pipette.rotation.z =
      -Math.PI / 2 +
      (rinse > 0 && [2, 7].includes(run.step) ? Math.sin((rinse / 0.8) * Math.PI) * 1.04 : 0)
    pipette.position.y = 0.051 + Math.cos(pipette.rotation.z) * 0.71
    const washMotion = run.step === 3 && rinse > 0 ? Math.sin((rinse / 0.8) * Math.PI) : 0
    wash.rotation.z = -0.63 * washMotion
    wash.position.y = 0.13 * washMotion
    wash.position.x = -0.817 + 0.35 * washMotion
    contents.forEach((o, i) => {
      o.scale.y = run.step >= [7, 8, 4][i] ? 0.26 : 0.342
      o.position.y = 0.021 + o.scale.y / 2
    })
  }
  return { points, update, targets }
}
