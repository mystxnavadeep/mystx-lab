// Metres. The centre of the entrance is the origin. Forward is negative Z.
export const HEIGHT = 3.5
export const EYE = 1.57
export const DOOR = 1.08 // half-width
export const benches = [-4.65, -8.35].flatMap((z) =>
  [-2.48, 2.48].map((x) => ({ x, z, w: 2.88, d: 1.48 })),
)
export const counters = [
  { x: -6, z: -7.4, w: 0.94, d: 9.6 },
  { x: 6, z: -7.4, w: 0.94, d: 9.6 },
  { x: 0, z: -12.5, w: 9.84, d: 0.92 },
]
export const plants = [-1, 1].flatMap((side) => [
  { x: 1.82 * side, z: 0.62, w: 0.49, d: 0.49 },
  { x: 7.36 * side, z: 4.7, w: 0.49, d: 0.49 },
])
const boxes = [...benches, ...counters, ...plants]
export const walls = [
  [-8.5, 5.5, 8.5, 5.5],
  [-6.5, -13, 6.5, -13],
  ...[-1, 1].flatMap((s) => [
    [s * DOOR, 0, s * 2.1, 0],
    [s * 2.1, 0, s * 4.55, -1.6],
    [s * 4.55, -1.6, s * 8.5, -1.6],
    [s * 8.5, -1.6, s * 8.5, 5.5],
    [s * 6.5, -1.6, s * 6.5, -13],
  ]),
]
const radius = 0.31
const clamp = (n, min, max) => Math.max(min, Math.min(n, max))

// Push a circular footprint out of each solid along the contact normal.
// Small substeps prevent crossing narrow obstacles on a slow frame.
function repel(p, x, z, min) {
  const dx = p.x - x,
    dz = p.z - z
  const distance = Math.hypot(dx, dz)
  if (distance >= min || distance === 0) return
  p.x += dx * (min / distance - 1)
  p.z += dz * (min / distance - 1)
}

function wall(p, x, z, x2, z2) {
  const dx = x2 - x,
    dz = z2 - z
  const t = clamp(((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz), 0, 1)
  repel(p, x + dx * t, z + dz * t, radius + 0.09)
}

export function move(p, dx, dz, open) {
  const steps = Math.ceil(Math.hypot(dx, dz) / 0.1)
  for (let i = 0; i < steps; i++) {
    p.x += dx / steps
    p.z += dz / steps
    for (let iteration = 0; iteration < 2; iteration++) {
      for (const b of boxes)
        repel(
          p,
          clamp(p.x, b.x - b.w / 2, b.x + b.w / 2),
          clamp(p.z, b.z - b.d / 2, b.z + b.d / 2),
          radius,
        )
      for (const w of walls) wall(p, ...w)
      if (open) {
        wall(p, -DOOR, 0, -DOOR, -DOOR)
        wall(p, DOOR, 0, DOOR, -DOOR)
      } else wall(p, -DOOR, 0, DOOR, 0)
    }
  }
}

export function spawn(aspect) {
  return { x: 0, z: clamp(2.26 / aspect, 3.31, 4.82), yaw: 0, pitch: -0.008 }
}

export function nearDoor(p) {
  return (
    Math.abs(p.x) < 1.48 &&
    p.z > 0 &&
    p.z < 4.98 &&
    Math.cos(p.yaw - Math.atan2(p.x, p.z)) > 0.45 &&
    Math.abs(p.pitch) < 1
  )
}

export const duration = 4.6
function ease(t) {
  const n = clamp(t, 0, 1)
  return n * n * (3 - 2 * n)
}

export function entry(t, from) {
  const align = ease(t / 1.48)
  const push = ease((t - 1.15) / 2.17)
  const through = ease((t - 2.02) / (duration - 2.02))
  return {
    x: from.x * (1 - align),
    z: from.z * (1 - align) + 0.96 * align - 3.1 * through,
    yaw: Math.atan2(Math.sin(from.yaw), Math.cos(from.yaw)) * (1 - align),
    pitch: from.pitch * (1 - align) - 0.074 * align - 0.085 * Math.sin(push * Math.PI),
    angle: (push * Math.PI) / 2,
    reach: ease((t - 0.69) / 0.73) - ease((t - 1.67) / 1.24),
  }
}
