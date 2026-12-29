import * as T from 'three'
import { buildBench, level } from './apparatus'
import { steps } from './teacher'

export function createBench(canvas, marker, run, act) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: !matchMedia('(pointer:coarse)').matches,
    powerPreference: 'low-power',
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(54, 1, 0.012, 20)
  const light = new T.DirectionalLight(0xfff9ef, 2.15)
  light.position.set(-5, 6, 3)
  const side = new T.DirectionalLight(0xe2faff, 1.04)
  side.position.set(5, 4, -2)
  scene.add(light, side, new T.HemisphereLight(0xfffdf8, 0xf9e3d2, 1.75))
  const bench = buildBench(scene)
  let zoom = 0,
    yaw = 0,
    pitch = 0,
    sx = 0,
    sy = 0,
    dirty = true,
    pointer = null,
    elapsed = 0
  const controller = new AbortController()
  function listen(type, fn) {
    canvas.addEventListener(type, fn, { signal: controller.signal })
  }
  const clamp = T.MathUtils.clamp
  function orbit(dx, dy) {
    yaw = clamp(yaw + dx, -0.49, 0.49)
    pitch = clamp(pitch + dy, -0.12, 0.31)
    dirty = true
  }
  listen('pointerdown', (e) => {
    if (pointer || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, d: 0 }
  })
  listen('pointermove', (e) => {
    if (e.pointerId !== pointer?.id) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    pointer.x = e.clientX
    pointer.y = e.clientY
    pointer.d += Math.hypot(dx, dy)
    if (!run.zoom && pointer.d > 3) orbit(-dx * 0.004, dy * 0.003)
  })
  listen('lostpointercapture', () => {
    pointer = null
  })
  listen('pointerup', (e) => {
    if (e.pointerId !== pointer?.id) return
    if (pointer.d > 4) run.note('look', { yaw, pitch })
    else if (!run.zoom) {
      const r = canvas.getBoundingClientRect()
      const ray = new T.Raycaster()
      ray.setFromCamera(
        new T.Vector2(
          (2 * (e.clientX - r.left)) / r.width - 1,
          1 - (2 * (e.clientY - r.top)) / r.height,
        ),
        camera,
      )
      const hit = ray.intersectObjects(Object.values(bench.targets)).find((h) => h.object.visible)
      if (hit) {
        let o = hit.object
        while (o.parent !== scene) o = o.parent
        let name = o.name
        if (name === 'wash' && run.step === 2) name = 'flask'
        if (name === 'oxalic' && [1, 6].includes(run.step)) name = 'pipette'
        if (name === 'funnel' && run.step === 3) name = 'permanganate'
        if (name === 'thermometer' && run.step === 8) name = 'heater'
        if (name === 'burette' && [5, 12].includes(run.step)) name = 'meniscus'
        if (name === 'flask' && run.step >= 9) act('Swirl')
        else act('item', name)
      }
    }
    pointer = null
  })
  const fullCap = matchMedia('(pointer:coarse)').matches ? 1.35 : 1.5
  let cap = fullCap,
    frames = 0,
    span = 0
  let distance = 3,
    extra = 0
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, cap, Math.sqrt(1550000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    const space = canvas.parentElement.querySelector('.bench-space')
    const free = space.clientWidth
    distance = Math.max(
      2.93,
      (2.7 * h) / Math.max(1, space.clientHeight),
      (3.02 * h) / Math.max(1, free),
    )
    dirty = true
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  const pos = new T.Vector3()
  function draw(dt) {
    const aim = run.zoom ? 1 : 0
    if (!aim && (sx || sy)) orbit(sx * dt * 0.85, sy * dt * 0.5)
    const headroom = run.step === 4 ? 0.54 : 0
    if (extra !== headroom) {
      extra = clamp(extra + Math.sign(headroom - extra) * Math.min(0.08, dt) * 2.4, 0, 0.54)
      dirty = true
    }
    if (zoom !== aim) {
      zoom = clamp(zoom + Math.sign(aim - zoom) * Math.min(0.08, dt) * 1.95, 0, 1)
      dirty = true
    }
    if (!run.active && cap !== fullCap && zoom === aim) {
      cap = fullCap
      frames = span = 0
      resize()
    }
    if (!dirty && !run.active && elapsed === run.elapsed) return
    if (run.active && dt > 0 && dt < 0.55 && cap > 0.8) {
      frames++
      span += dt
      if (frames === 14) {
        if (span / frames > 1 / 29) {
          cap = Math.max(0.8, Math.min(cap, renderer.getPixelRatio()) * 0.8)
          resize()
        }
        frames = span = 0
      }
    }
    elapsed = run.elapsed
    const t = zoom ** 2 * (3 - 2 * zoom)
    bench.update(run, t)
    camera.fov = 54 - 16 * t
    camera.updateProjectionMatrix()
    const tilt = 0.252 + pitch,
      k = (distance + extra) * (1 - t)
    const near = Math.max(0.213, 0.053 + 0.145 / camera.aspect)
    const focus = run.step >= 4 ? level(run.reading) : 1.58
    camera.position.set(
      k * Math.sin(yaw) * Math.cos(tilt),
      (1 - t) * 1.045 + k * Math.sin(tilt) + t * focus,
      k * Math.cos(tilt) * Math.cos(yaw) + near * t,
    )
    camera.lookAt(0, 1.045 * (1 - t) + t * focus, 0)
    renderer.render(scene, camera)
    const target = bench.points[steps[run.step].item]
    pos.set(...target).project(camera)
    marker.style.left = (pos.x + 1) * 50 + '%'
    marker.style.top = (1 - pos.y) * 50 + '%'
    marker.hidden = !!(zoom || run.heating || run.overshot)
    canvas.parentElement.style.backgroundPosition = 50 - 25 * yaw + '% ' + (50 + pitch * 45) + '%'
    dirty = false
  }
  return {
    draw,
    invalidate() {
      dirty = true
    },
    center() {
      yaw = pitch = 0
      dirty = true
    },
    stick(x, y) {
      if (!x && !y) run.note('joystick', { yaw, pitch })
      sx = x
      sy = y
    },
    dispose() {
      observer.disconnect()
      controller.abort()
      const resources = new Set()
      scene.traverse((o) => {
        if (o.isMesh) {
          resources.add(o.geometry)
          resources.add(o.material)
          if (o.material.map) resources.add(o.material.map)
        }
      })
      resources.forEach((r) => r.dispose())
      renderer.dispose()
    },
  }
}
