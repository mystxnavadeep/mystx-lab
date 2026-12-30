import { makeRoom } from '../lab/scene'
import * as T from 'three'
import { buildBench, level } from './apparatus'
import { pulse } from './motion'
import { steps } from './teacher'

export function createBench(canvas, marker, run, act) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.localClippingEnabled = true
  const scene = new T.Scene()
  // Reproject the room from exactly the student's pose. Cache only while
  // the eye is still, so drop and fluid frames don't redraw all cabinets.
  const room = makeRoom(() => {
    dirty = backgroundDirty = true
  }, true)
  const roomCamera = new T.PerspectiveCamera(54, 1, 0.03, 49)
  const renderTarget = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  scene.background = renderTarget.texture
  const optic = canvas.parentElement.querySelector('.optic')
  let backgroundDirty = true,
    moving = false
  const prior = new T.Matrix4()
  const camera = new T.PerspectiveCamera(54, 1, 0.012, 20)
  const light = new T.DirectionalLight(0xfff7ed, 2.2)
  light.position.set(-5, 6, 3)
  const side = new T.DirectionalLight(0xe2faff, 1.18)
  side.position.set(5, 4, -2)
  scene.add(light, side, new T.HemisphereLight(0xfffdf8, 0xe1b99e, 1.43))
  const bench = buildBench(scene)
  let view = 'bench',
    transition = 1,
    burette = 0,
    flask = 0,
    fromBurette = 0,
    fromFlask = 0,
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
        new T.Vector2((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height),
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
  const touch = matchMedia('(pointer:coarse)').matches
  const fullCap = touch ? 2 : 1.6
  const floor = touch ? 1.15 : 0.9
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
    const scale = Math.min(1.5, renderer.getPixelRatio(), 1480 / w)
    renderTarget.setSize(Math.round(w * scale), Math.round(h * scale))
    backgroundDirty = true
    const space = canvas.parentElement.querySelector('.bench-space')
    const free = space.clientWidth
    distance = Math.max(2.93, (2.7 * h) / Math.max(1, space.clientHeight), (3.02 * h) / Math.max(1, free))
    dirty = true
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  const pos = new T.Vector3()
  function draw(dt) {
    if (view !== run.view) {
      fromBurette = burette
      fromFlask = flask
      transition = 0
      view = run.view
    }
    if (!run.zoom && (sx || sy)) orbit(sx * dt * 0.85, sy * dt * 0.5)
    const m = run.motion
    const animating = m && m.progress < 1
    const filling = animating && (m.step === 0 || m.step === 3)
    const headroom = filling ? 1.05 : run.step === 4 ? 0.52 : run.step >= 9 ? -0.32 : 0
    if (extra !== headroom) {
      extra += (headroom - extra) * (1 - Math.exp(-dt * 9))
      if (Math.abs(headroom - extra) < 0.003) extra = headroom
      dirty = true
    }
    if (transition < 1) {
      transition = Math.min(1, transition + Math.min(0.1, dt) * 1.95)
      const smooth = transition ** 2 * (3 - 2 * transition)
      burette = T.MathUtils.lerp(fromBurette, Number(view === 'burette'), smooth)
      flask = T.MathUtils.lerp(fromFlask, Number(view === 'flask'), smooth)
      dirty = true
    }
    if (!run.active && !animating && !moving && cap !== fullCap && transition === 1) {
      cap = fullCap
      frames = span = 0
      resize()
    }
    if (!moving && !dirty && !run.active && elapsed === run.elapsed) return
    if ((run.active || animating || moving) && dt > 0 && dt < 0.55 && cap > floor) {
      frames++
      span += dt
      if (frames === 14) {
        if (span / frames > 1 / 29) {
          cap = Math.max(floor, Math.min(cap, renderer.getPixelRatio()) * 0.8)
          resize()
        }
        frames = span = 0
      }
    }
    elapsed = run.elapsed
    const t = burette + flask
    moving = bench.update(run, burette, Math.min(dt, 0.15), canvas.clientWidth <= 960)
    camera.fov = 54 - 16 * t
    camera.updateProjectionMatrix()
    const tilt = 0.168 + pitch * 0.65
    // Lean in on the active vessel during the transfer, then return to
    // the same eye position. Never pan the worktop or move the apparatus.
    const pip = m?.step === 1 || m?.step === 6
    const wash = m?.step === 2
    const pourAcid = m?.step === 7
    const focusAction =
      (pip || wash || pourAcid) && animating
        ? pulse(0.14, pip ? 0.31 : 0.29, wash ? 0.5 : 0.75, wash ? 0.67 : 0.94, m.progress) * (1 - t)
        : 0
    const aimX = focusAction * (pip ? 0.39 : 0.635)
    const targetDistance = Math.max(pip ? 2.37 : 2.02, (pip ? 1.92 : 1.68) / camera.aspect)
    const k =
      (1 - t) * T.MathUtils.lerp(distance + extra, Math.min(distance, targetDistance), focusAction)
    const near = Math.max(0.41, 0.053 + 0.269 / camera.aspect)
    const focus = run.step >= 4 ? level(run.reading) : 1.58
    // Follow the station the flask rests on, ignoring the tiny orbital motion
    // of swirling. A small backward arc clears the stopcock between close-ups.
    const [x, y, z] = bench.points.flask
    const range = Math.max(1.63, 1.06 / camera.aspect)
    const aimY =
      T.MathUtils.lerp(1.025 + extra * 0.32, pip ? 1.13 : 0.56, focusAction) * (1 - t) +
      burette * focus +
      flask * (y + 0.158)
    const arc = 2.5 * burette * flask
    camera.position.set(
      aimX + k * yaw * 0.4 + flask * x,
      aimY + k * Math.sin(tilt) + flask * range * 0.218,
      k * Math.cos(tilt) + near * burette + flask * (z + range) + arc,
    )
    camera.lookAt(aimX + flask * x - yaw * 0.73 * (1 - t), aimY - 0.49 * pitch * (1 - t), flask * z)
    camera.updateMatrixWorld()
    if (!prior.equals(camera.matrixWorld) || backgroundDirty) {
      prior.copy(camera.matrixWorld)
      roomCamera.position
        .copy(camera.position)
        .multiplyScalar(1 / 3)
        .add(new T.Vector3(-2.48, 0.965, -4.65))
      roomCamera.quaternion.copy(camera.quaternion)
      roomCamera.fov = camera.fov
      roomCamera.aspect = camera.aspect
      roomCamera.updateProjectionMatrix()
      renderer.setRenderTarget(renderTarget)
      renderer.render(room.scene, roomCamera)
      renderer.setRenderTarget(null)
      backgroundDirty = false
    }
    renderer.render(scene, camera)
    const target = bench.points[steps[run.step].item]
    pos.set(...target).project(camera)
    marker.style.left = (pos.x + 1) * 50 + '%'
    marker.style.top = (1 - pos.y) * 50 + '%'
    marker.hidden = !!(
      run.zoom ||
      transition < 1 ||
      m ||
      run.heating ||
      run.overshot ||
      (run.step >= 9 && run.step <= 11)
    )
    optic.hidden = !!(
      run.step < 4 ||
      m ||
      run.heating ||
      transition < 1 ||
      view === 'flask' ||
      (!run.zoom && run.step < 9)
    )
    if (!optic.hidden) {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      pos.set(0, level(run.reading), 0).project(camera)
      const ox = ((pos.x + 1) * w) / 2,
        oy = ((1 - pos.y) * h) / 2
      const free = canvas.parentElement.querySelector('.bench-space').clientWidth
      const size = Math.min(t ? 170 : 120, free * 0.264, h * 0.3)
      const x = Math.min((w + free) / 2 - size * 0.6 - 8, ox + size * (t ? 1.27 : 0.97))
      const y = clamp(oy, size * 0.56 + 9, h - size * 0.6 - 40)
      optic.style.cssText =
        'left:' +
        x +
        'px;top:' +
        y +
        'px;width:' +
        size +
        'px;height:' +
        size +
        'px;--length:' +
        Math.hypot(x - ox, y - oy) +
        'px;--angle:' +
        Math.atan2(oy - y, ox - x) +
        'rad'
    }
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
      room.dispose()
      renderTarget.dispose()
      renderer.dispose()
    },
  }
}
