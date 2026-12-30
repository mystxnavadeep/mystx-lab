// Local axes point towards the wrist (+X), index knuckle (+Y) and camera (+Z).
// The left hand mirrors this frame. Dimensions are in bench units before scaling.
import { clamp, mix, ease } from './motion.js'

const rad = Math.PI / 180
const lengths = [
  [0.117, 0.078, 0.068],
  [0.125, 0.086, 0.071],
  [0.116, 0.079, 0.068],
  [0.087, 0.057, 0.058],
  [0.113, 0.092, 0.084],
]
const widths = [0.034, 0.036, 0.033, 0.029, 0.042]

// Three revolute joints per digit. Flexion is relative to the preceding bone.
// Elevation allows the curled fingers to converge towards the centre of the palm.
export function chain(index, base, bends, elevation) {
  let heading = 0
  const points = [base]
  for (let i = 0; i < 3; i++) {
    heading += rad * bends[i]
    const pitch = elevation[i] * rad
    const [x, y, z] = points[i]
    const radius = lengths[index][i] * Math.cos(pitch)
    points.push([
      x - Math.cos(heading) * radius,
      y + lengths[index][i] * Math.sin(pitch),
      z + Math.sin(heading) * radius,
    ])
  }
  return { points, radius: widths[index], bends }
}

export function gripPose(kind, { reach = 1, size = 1, press = 0, angle = 0, spin = 0 } = {}) {
  const fingers = []
  const valve = kind === 'valve'
  const pipette = kind === 'pipette'
  const wide = kind === 'bottle' || kind === 'wash' || kind === 'waste'
  const diameter = { bottle: 0.292, wash: 0.26, waste: 0.345, funnel: 0.22 }
  const radius = (diameter[kind] || 0.127) / (2 * size)
  const close = ease(0.39, 0.94, reach)
  const tension = press * 0.8 + spin * 0.45
  const wrist = valve ? 0.014 : wide ? radius - 0.052 : 0.034
  // Allow the valve pads to follow the lever while the wrist rolls less than the shaft.
  const roll = angle * 0.68
  for (let i = 0; i < 4; i++) {
    const y = [0.096, 0.031, -0.034, -0.095][i]
    // Each knuckle precedes its distal joints. Close the supporting
    // fingers first and let the thumb oppose the index last.
    const delay = 0.32 - i * 0.056
    const flex = ease(delay, delay + 0.49, reach)
    const middle = ease(delay + 0.095, delay + 0.6, reach)
    const tipFlex = ease(delay + 0.18, delay + 0.68, reach)
    const free = valve && i > 0
    const r =
      kind === 'flask'
        ? [0.066, 0.081, 0.107, 0.133][i] / size
        : pipette
          ? [0.066, 0.041, 0.03, 0.023][i] / size
          : radius
    const open = clamp((r - 0.068) / 0.105)
    let base = [0.124 + wrist + i * 0.006, y, -0.002 - open * 0.04 + i * 0.004]
    let bends = [-51 - open * 6, 54 - open * 23, 62 - open * 24]
    let elevation = [10 - i * 3, -6 + i, -14 + i * 2]
    if (kind === 'flask') {
      base[0] -= 0.068 - i * 0.003
      bends = [-50 - i * 2, 50 - i * 3, 56 - i * 4]
      elevation = [9 - i * 3, -3, -10 + i]
    }
    if (wide) {
      base[0] -= 0.048
      bends = [-57, 47, 38]
    }
    if (pipette || kind === 'probe') {
      base[0] -= 0.052
      bends = i === 0 ? [-52, 60, 60] : [-45, 57, 70]
      elevation = [7 - i * 4, -8 - i * 2, -25]
      if (i === 0) {
        base[1] -= press * 0.014
        elevation = [16 - 8 * press, -4 - 7 * press, -16]
      }
    }
    if (valve && !free) {
      base = [0.189, 0.084, 0.009]
      bends = [-36 + 6 * press, 25 + 7 * press, 58 + 13 * press]
      elevation = [17 + 6 * press, -20 - 4 * press, -47 - 8 * press]
    }
    if (free) {
      base = [0.173 + i * 0.016, y, 0.005]
      bends = [-60 + 6 * press, 92 + 6 * press, 82 + 5 * press]
      elevation = [-18 - i * 3, -42 + i, -10 + i * 2]
    }
    let target
    if (valve && !free) {
      const z = -0.045 / size,
        h = 0.008 / size
      target = [-0.007, h * Math.cos(roll) - z * Math.sin(roll), h * Math.sin(roll) + z * Math.cos(roll)]
    } else if (!free) {
      // Anchor the middle phalanx tangent to the far wall. The little finger
      // sits on the shoulder of the flask, where the radius is greater.
      const posed = chain(i, base, bends, elevation).points
      const desired = -r - widths[i] * 0.88
      base[2] += desired - Math.max(posed[1][2], posed[2][2])
      if (kind === 'flask' && i === 3) base[2] -= 0.008
      if (pipette && i > 0) base[2] -= 0.01
    }
    if (target) {
      const tip = chain(i, base, bends, elevation).points[3]
      base = base.map((n, j) => n + target[j] - tip[j])
    }
    fingers.push(
      chain(
        i,
        base,
        [
          mix(-63 + 5 * i, bends[0] + (valve ? 0 : tension * 2), flex),
          mix(17 + 3 * i, bends[1] + (valve ? 0 : tension * 3), middle),
          mix(10 + 2 * i, bends[2] + (valve ? 0 : tension * 4), tipFlex),
        ],
        elevation.map((v) => v * flex + (1 - flex) * (9 - 6 * i)),
      ),
    )
  }

  // Opposable thumb. Solve the base of the three-link chain back from the
  // contact pad, then open the joints as the hand approaches or releases.
  const touch = valve
    ? [
        -0.009,
        (0.018 * Math.cos(roll) - 0.044 * Math.sin(roll)) / size,
        (0.018 * Math.sin(roll) + 0.044 * Math.cos(roll)) / size,
      ]
    : pipette
      ? [-0.012, 0.088 - press * 0.031, (0.099 - press * 0.009) / size]
      : [-0.026, 0.055 + tension * 0.009, kind === 'probe' ? 0.054 : radius + 0.046]
  const curl = [26 - 7 * tension, -37, -9 - 5 * tension]
  const lift = [2, 33, 8].map((n) => n + (valve ? -8 * angle : pipette ? 8 - press * 3 : -3))
  const tip = chain(4, [0, 0, 0], curl, lift).points[3]
  const start = touch.map((n, i) => n - tip[i])
  const thumb = chain(
    4,
    start,
    curl.map((a, i) =>
      mix([48, -7, -5][i], a, i === 0 ? close : ease(0.4 + i * 0.06, 0.94 + i * 0.03, reach)),
    ),
    lift,
  )
  return { fingers, thumb }
}
