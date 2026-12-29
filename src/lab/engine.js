import { PerspectiveCamera, WebGLRenderer } from 'three'
import { doorSound } from '../sound'
import { duration, entry, EYE, move, nearDoor, spawn } from './layout'
import { makeRoom } from './scene'

const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
export function createEngine(canvas, hands, onView) {
  const mobile = matchMedia('(pointer: coarse)').matches
  const renderer = new WebGLRenderer({
    canvas,
    antialias: !mobile && navigator.hardwareConcurrency > 6 && window.devicePixelRatio < 1.5,
    alpha: false,
    powerPreference: 'low-power',
  })
  const camera = new PerspectiveCamera(68, 1, 0.045, 45)
  camera.rotation.order = 'YXZ'
  const events = new AbortController()
  function listen(element, event, handler) {
    element.addEventListener(event, handler, { signal: events.signal })
  }

  const keys = new Set()
  let stickX = 0,
    stickY = 0,
    pointer = null
  let p,
    from,
    open = false,
    entering = false,
    hub = false,
    paused = false
  let previous = '',
    clock = 0,
    step = 0,
    sound,
    animation,
    lastFrame = 0
  const pixelCap = mobile ? 1.2 : 1.5
  let movingCap = pixelCap,
    reduced = false
  let timedFrames = 0,
    elapsed = 0,
    bob = 0
  let dirty = true,
    moved = false
  const room = makeRoom(() => {
    dirty = true
  })
  const mouseLocked = () => document.pointerLockElement === canvas
  const interactive = () => !(entering || paused || hub)
  const clearInput = () => {
    pointer = null
    keys.clear()
    stickX = stickY = 0
  }
  function release() {
    clearInput()
    if (mouseLocked()) document.exitPointerLock()
  }
  function view() {
    const corridor = p.z > 0
    const near = !open && !entering && nearDoor(p)
    const locked = mouseLocked()
    const key = [open, entering, hub, corridor, near, locked].join()
    if (key === previous) return
    previous = key
    onView({ open, entering, hub, corridor, near, locked })
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    // Also limit total fill rate on large desktop displays.
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, reduced ? movingCap : pixelCap, Math.sqrt(1920000 / (w * h))),
    )
    renderer.setSize(w, h, false)
    if (p && !moved && !open && !entering) p = spawn(camera.aspect)
    dirty = true
  }
  function reset() {
    release()
    sound?.()
    sound = undefined
    bob = 0
    open = entering = hub = moved = false
    clock = step = 0
    p = spawn(camera.aspect)
    room.open(0)
    dirty = true
    view()
  }
  function interact() {
    if (!interactive() || open || !nearDoor(p)) return
    release()
    entering = true
    clock = 0
    from = { ...p }
    view()
  }
  function modes(show) {
    if (!open || paused) return
    release()
    hub = show
    view()
  }
  function look(dx, dy, multiplier) {
    if (!interactive()) return
    p.yaw -= dx * multiplier
    p.pitch = clamp(p.pitch - dy * multiplier, -1.28, 1.22)
    dirty = moved = true
  }
  listen(window, 'keydown', (event) => {
    if (paused || event.altKey || event.metaKey || event.ctrlKey) return
    if (event.code === 'KeyM' && !event.repeat) modes(!hub)
    if (event.code === 'Escape' && hub) modes(false)
    if (!interactive()) return
    if (event.code === 'KeyE' && !event.repeat) interact()
    if (['KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(event.code)) keys.add(event.code)
  })
  listen(window, 'keyup', (event) => keys.delete(event.code))
  listen(window, 'blur', clearInput)
  listen(document, 'visibilitychange', () => {
    clearInput()
    lastFrame = 0
  })
  listen(document, 'pointerlockchange', () => {
    if (!interactive() && mouseLocked()) release()
    view()
  })
  listen(document, 'mousemove', (e) => {
    if (mouseLocked()) look(e.movementX, e.movementY, 0.0025)
  })
  listen(canvas, 'pointerdown', (e) => {
    if (!interactive() || pointer || e.button !== 0) return
    if (mouseLocked()) {
      interact()
      return
    }
    if (e.pointerType === 'touch' && e.clientX < canvas.clientWidth * 0.38) return
    canvas.setPointerCapture(e.pointerId)
    pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: 0 }
  })
  listen(canvas, 'pointermove', (e) => {
    if (!pointer || pointer.id !== e.pointerId) return
    const dx = e.clientX - pointer.x,
      dy = e.clientY - pointer.y
    pointer.dragged += Math.abs(dx) + Math.abs(dy)
    pointer.x = e.clientX
    pointer.y = e.clientY
    look(dx, dy, e.pointerType === 'mouse' ? 0.004 : 0.006)
  })
  listen(canvas, 'pointerup', (e) => {
    if (e.pointerId !== pointer?.id) return
    if (e.pointerType === 'mouse' && pointer.dragged < 4 && canvas.requestPointerLock) {
      // Embeds may disallow pointer lock. Drag-look works in either case.
      try {
        canvas.requestPointerLock()?.catch(() => {})
      } catch {
        /* drag fallback */
      }
    }
    pointer = null
  })
  listen(canvas, 'lostpointercapture', (e) => {
    if (e.pointerId === pointer?.id) pointer = null
  })
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  reset()

  let lastDraw = 0
  function tick(now) {
    animation = requestAnimationFrame(tick)
    const delta = lastFrame ? (now - lastFrame) / 1000 : 0
    lastFrame = now
    const dt = Math.min(0.16, delta)
    let reach = 0,
      walking = false
    if (!paused && entering) {
      clock += Math.min(delta, 0.55)
      if (clock >= 1.15 && !sound) sound = doorSound() || (() => {})
      const pose = entry(clock, from)
      p = pose
      reach = pose.reach
      room.open(pose.angle)
      walking = clock < 1.31 || clock > 2.1
      if (clock >= duration) {
        open = hub = true
        entering = walking = false
      }
      dirty = true
    } else if (interactive()) {
      const x = Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + stickX
      const z = Number(keys.has('KeyS')) - Number(keys.has('KeyW')) + stickY
      const distance = Math.hypot(x, z)
      if (distance > 0.045) {
        const speed = (dt * 2.44) / Math.max(1, distance)
        const sin = Math.sin(p.yaw),
          cos = Math.cos(p.yaw)
        const oldX = p.x,
          oldZ = p.z
        move(p, (x * cos + z * sin) * speed, (z * cos - x * sin) * speed, open)
        walking = Math.hypot(oldX - p.x, oldZ - p.z) > 0.0001
        dirty = moved = true
      }
    }
    if (!paused && (walking || bob > 0)) {
      if (walking) step += dt * 8.4
      bob = clamp(bob + (walking ? 1 : -1) * dt * 6, 0, 1)
      dirty = true
    }
    // Stop submitting frames at rest, including when mode cards are on screen.
    if (!dirty) {
      timedFrames = elapsed = 0
      if (!reduced || now - lastDraw < 220) return
      reduced = false
      resize()
    } else if (delta > 0 && delta < 1 && movingCap > 0.55) {
      // Reduce resolution during motion if the device misses its frame budget.
      // Restore the crisp still view after the player stops.
      timedFrames++
      elapsed += delta
      if (timedFrames >= 8) {
        if (elapsed / timedFrames > 1 / 29) {
          movingCap = Math.max(
            0.55,
            Math.min(movingCap, renderer.getPixelRatio()) *
              (elapsed / timedFrames > 1 / 15 ? 0.65 : 0.82),
          )
          reduced = true
          resize()
        }
        timedFrames = elapsed = 0
      }
    } else if (!reduced && movingCap < pixelCap) {
      reduced = true
      resize()
    }
    lastDraw = now
    camera.position.set(p.x, EYE + Math.sin(step * 2) * 0.017 * bob, p.z)
    camera.rotation.y = p.yaw
    camera.rotation.x = p.pitch
    hands.style.setProperty('--stride', Math.sin(step) * bob * 1.8 + '%')
    hands.style.setProperty('--lift', Math.cos(step * 2) * bob * 1.6 + '%')
    hands.style.setProperty('--reach', reach)
    renderer.render(room.scene, camera)
    view()
    dirty = false
  }
  animation = requestAnimationFrame(tick)
  return {
    interact,
    modes,
    reset,
    stick(x, y) {
      stickX = x
      stickY = y
    },
    pause(flag) {
      paused = flag
      if (flag) release()
    },
    dispose() {
      cancelAnimationFrame(animation)
      observer.disconnect()
      events.abort()
      sound?.()
      release()
      room.dispose()
      renderer.dispose()
    },
  }
}
