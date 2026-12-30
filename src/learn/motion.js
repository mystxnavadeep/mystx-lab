// Bench units are roughly 30 cm. Shared timeline functions for rig, fluids and HUD.
export const clamp = (n) => Math.max(0, Math.min(1, n))
export const mix = (a, b, t) => a + (b - a) * t
export function ease(a, b, t) {
  const f = clamp((t - a) / (b - a))
  return f * f * (3 - 2 * f)
}
export const pulse = (a, b, c, d, t) => ease(a, b, t) * (1 - ease(c, d, t))
export const prepSeconds = { 0: 4.8, 1: 4.4, 2: 4.5, 3: 4.6, 4: 1.65, 6: 5.6, 7: 3.9 }
export const gravity = 32.7
export function dropHeight(origin, age) {
  return origin - (gravity * age * age) / 2
}
export function flight(distance) {
  return Math.sqrt((2 * distance) / gravity)
}
export const spoutRadius = (rate) => 0.0025 + 0.009 * Math.sqrt(rate / 30)
export const inlet = (t) => ease(0.36, 0.4, t) * (1 - ease(0.662, 0.685, t))
export const flaskRadius = (y) => Math.min(0.19, 0.226 - 0.43 * y)
// Tip moves above the bottle lip before sliding over to the receiving vessel.
export function pipettePath(t, rinse) {
  const carry = ease(0.05, 0.24, t),
    back = ease(0.8, 0.96, t),
    lift = carry - back
  const draw = pulse(0.24, 0.3, 0.467, 0.531, t)
  const transfer = ease(0.53, 0.61, t) - back
  const outlet = pulse(0.612, 0.65, 0.756, 0.792, t)
  const intake = ease(0.31, 0.456, t),
    release = ease(0.656, 0.752, t)
  const touch = pulse(0.726, 0.756, 0.764, 0.789, t)
  return {
    x: mix(-0.15, 0.546, lift) + transfer * ((rinse ? 0.085 : 0.51) - 0.546) + touch * 0.042,
    y:
      0.071 +
      lift * 1.22 -
      0.458 * draw -
      outlet * (rinse ? 0.32 : 0.28) +
      0.29 * Math.sin(Math.PI * lift),
    z:
      mix(0.51, -0.292, lift) +
      transfer * ((rinse ? 0.177 : 0.245) + 0.292) +
      0.26 * Math.sin(Math.PI * lift),
    angle: (-(1 - lift) * Math.PI) / 2,
    fill: intake - release,
    release,
    stream: pulse(0.65, 0.664, 0.741, 0.757, t),
    squeeze: pulse(0.23, 0.3, 0.32, 0.45, t) + pulse(0.643, 0.668, 0.728, 0.754, t),
  }
}

// Stretch the viewing time of discrete drops, retaining a parabolic path.
// A pendant bead swells at the nozzle before it detaches.
export function dropMotion(age, surface, discrete) {
  const origin = 0.685
  const delay = discrete ? 0.11 : 0
  const speed = discrete ? 0.57 : 1
  const time = Math.max(0, age - delay) * speed
  const impact = delay + flight(Math.max(0, origin - surface)) / speed
  return {
    height: dropHeight(origin, time),
    swell: discrete ? 0.36 + 0.64 * ease(0, delay, age) : 1,
    impact,
    since: age - impact,
  }
}
