import * as T from 'three'
import { clamp, dropHeight, flight, flaskRadius, spoutRadius, ease } from './motion'

// The top rings conform to the conical wall. The free surface is a shallow
// rotating wave plus a travelling ring at impact, with a capillary edge.
export function flaskFluid(scene, flask, purple, mesh, ring) {
  const segments = 40,
    layers = 15
  const shape = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(segments * layers * 3), 3)
  const color = new T.BufferAttribute(new Float32Array(segments * layers * 3), 3)
  const index = []
  for (let j = 1; j < layers; j++)
    for (let i = 0; i < segments; i++) {
      const a = j * segments + i,
        b = j * segments + ((i + 1) % segments)
      index.push(a - segments, b - segments, a, b - segments, b, a)
    }
  shape.setAttribute('position', position)
  shape.setAttribute('color', color)
  shape.setIndex(index)
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    specular: 0xc2ecff,
    shininess: 50,
    side: T.DoubleSide,
  })
  const pool = mesh(flask, shape, mat, 0, 0, 0)
  pool.renderOrder = 2
  pool.frustumCulled = false
  const highlight = new T.MeshBasicMaterial({
    color: 0xfffaff,
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
  })
  const ripple = ring(flask, 0, 0, 0, 0.1, 0.0028, highlight)
  ripple.renderOrder = 3
  const ball = new T.SphereGeometry(0.015, 12, 9)
  const drops = Array.from({ length: 8 }, () => mesh(scene, ball, purple, 0, 0, 0))
  const flecks = Array.from({ length: 5 }, () => mesh(flask, ball, purple, 0, 0, 0))
  const jet = mesh(scene, new T.CylinderGeometry(0.85, 1, 1, 10), purple, 0, 0, 0)
  const clear = new T.Color(0xc5e4eb),
    pink = new T.Color(0xff8bb2),
    dark = new T.Color(0xa40958),
    plume = new T.Color(0x741485),
    tint = new T.Color()
  return (run, volume, spin, phase, drip, draining) => {
    const h = 0.016 + volume * 0.00355
    const origin = 0.685,
      base = flask.position.y + h
    const transit = flight(origin - base)
    let since = Infinity
    for (let i = 0; i < drops.length; i++) {
      const drop = drops[i],
        age = run.elapsed - (run.recentDrops.at(-i - 1) ?? -10)
      const impact = age - transit
      if (impact >= 0) since = Math.min(since, impact)
      drop.visible = age < transit && run.rate < 10 && !draining
      if (drop.visible) {
        drop.position.y = dropHeight(origin, age)
        drop.scale.set(0.95, 1 + age * 3, 0.95)
      }
    }
    const fast = run.rate >= 10
    jet.visible = fast
    if (fast) {
      const radius = spoutRadius(run.rate)
      const length = Math.min(origin - base, (run.drops + 0.5) * 0.065)
      jet.position.y = origin - length / 2
      jet.scale.set(radius, length, radius)
    }
    const edge = flaskRadius(h),
      splash = since / 0.28
    const spread = ease(transit, transit + 0.53, run.elapsed - run.colourSince)
    const mixed = run.colour === 'clear' ? 0 : spread
    const purpleStrength =
      run.unmixed * clamp(1 - (run.elapsed - run.lastDrop < transit && run.drops === 1 ? 1 : 0))
    pool.visible = volume > 0.02
    ripple.visible = pool.visible && (splash < 1 || drip > 0)
    if (ripple.visible) {
      const f = drip > 0 ? (phase * 3) % 1 : splash
      ripple.scale.setScalar(0.15 + 1.15 * f)
      ripple.position.y = h + 0.009
      highlight.opacity = 0.72 * (1 - f)
    }
    flecks.forEach((o, i) => {
      o.visible = splash < 0.47 && !draining
      if (!o.visible) return
      const t = since * 1.6,
        a = i * 2.4
      o.position.set(
        Math.cos(a) * t * 0.67,
        h + t * (1.48 + i * 0.12) - t * t * 12,
        Math.sin(a) * t * 0.67,
      )
      o.scale.setScalar(0.28)
    })
    if (!pool.visible) return
    mat.opacity = 0.42 + 0.46 * mixed + 0.19 * purpleStrength
    for (let i = 0; i < segments; i++) {
      const angle = (i * Math.PI * 2) / segments
      const wave = Math.sin(angle - phase) * 0.014 * spin
      for (let j = 0; j < layers; j++) {
        const r = j < 5 ? 1 : (layers - 1 - j) / (layers - 5)
        const surf = j >= 5
        const climb = spin * (r * r - 0.48) * 0.024 + wave * r
        const crest = surf && splash < 1 ? 0.009 * (1 - splash) * Math.sin(18 * (r - splash)) : 0
        const y = 0.015 + (h - 0.015 + climb + 0.007 * r ** 12 + crest) * Math.min(1, j / 5)
        const radius = (surf ? edge : flaskRadius(y)) * r
        const k = j * segments + i
        position.setXYZ(k, Math.sin(angle) * radius, y, Math.cos(angle) * radius)
        const d = surf ? r : 1 + (5 - j) * 0.07
        const front = clamp(mixed * 2.6 - d * 1.4)
        const trail = Math.sin(angle * 2 - phase * 1.6 + d * 7 + j * 0.16)
        const stain = purpleStrength * (0.18 + 0.77 * Math.max(0, trail)) * (surf ? 1 : 0.58)
        tint
          .copy(clear)
          .lerp(run.overshot ? dark : pink, front)
          .lerp(plume, stain)
        tint.multiplyScalar(
          (j === 0 ? 0.48 : j === 5 ? 1.23 : 0.88) + 0.08 * Math.cos(angle * 3 + phase) * spin,
        )
        color.setXYZ(k, tint.r, tint.g, tint.b)
      }
    }
    position.needsUpdate = color.needsUpdate = true
    shape.computeVertexNormals()
  }
}
