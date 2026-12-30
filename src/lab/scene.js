import { Color, DirectionalLight, Fog, Group, HemisphereLight, Scene } from 'three'
import { builder } from './geometry'
import { furnish } from './fixtures'
import { DOOR, HEIGHT, walls } from './layout'

const white = 0xffffff,
  steel = 0xb4c1c2,
  dark = 0x3f4d51
const trim = 0x795541,
  oak = 0xe6ccb3

function shell(g) {
  const { box, frame, panel } = g
  panel(0, 0, -3.75, 17, 18.5, 'floor', 0, -Math.PI / 2)
  panel(0, HEIGHT, -3.75, 17, 18.5, 'ceiling', 0, Math.PI / 2)
  for (const x of [-6.94, -4.62, -2.32, 0, 2.32, 4.62, 6.94]) {
    for (let i = 0; i < 8; i++) {
      const z = 4.35 - i * 2.31
      if (Math.abs(x) > 6.5 && z < -1.6) continue
      box(x, HEIGHT - 0.017, z, 0.773, 0.034, 0.773, 0xc5c6c0)
      box(x, HEIGHT - 0.04, z, 0.729, 0.024, 0.729, 0xfffef8, 'plain')
    }
  }
  function wall(width) {
    box(0, HEIGHT / 2, 0, width, HEIGHT, 0.18, white, 'wall')
    for (const side of [-1, 1]) {
      box(0, 0.08, side * 0.099, width, 0.16, 0.035, 0x626567)
      box(0, 1.03, side * 0.093, width, 0.028, 0.018, 0xc4c0ac)
      box(0, HEIGHT - 0.05, side * 0.09, width, 0.1, 0.17, 0xe5dfce)
    }
  }
  for (const [x, z, ex, ez] of walls) {
    frame((x + ex) / 2, 0, (z + ez) / 2, Math.atan2(z - ez, ex - x), () => {
      wall(Math.hypot(ex - x, ez - z) + 0.022)
    })
  }

  function framed(x, y, z, w, h, material) {
    panel(x + 0.014, y - 0.044, 0.095, (w + 0.11) * 1.26, (h + 0.11) * 1.36, 'shadow')
    box(x, y, z, w + 0.11, h + 0.11, 0.082, dark)
    box(x, y, z + 0.046, w + 0.078, h + 0.078, 0.025, steel, 'metal')
    panel(x, y, z + 0.061, w, h, material)
  }
  for (const s of [-1, 1]) {
    frame(3.325 * s, 0, -0.8, Math.atan2(1.6 * s, 2.45), () => {
      framed(0, 1.72, 0.131, 2.18, 1.385, s === -1 ? 'notices' : 'department')
    })
    // Closed classroom alcoves on either end of the corridor.
    frame(s * 5.58, 0, -1.6, 0, () => {
      box(0, 1.32, 0.12, 1.42, 2.64, 0.16, trim, 'oak')
      box(0, 1.29, 0.203, 1.28, 2.56, 0.044, oak, 'oak')
      box(0, 1.76, 0.233, 0.828, 1, 0.03, dark)
      box(0, 1.76, 0.252, 0.78, 0.948, 0.02, 0xa3bdc1, 'shiny')
      box(0.48, 1.06, 0.27, 0.16, 0.034, 0.067, steel, 'metal')
    })
    framed(s * 7.27, 1.82, -1.461, 1.55, 1, 'elements')
  }
  function windows(count, width) {
    const size = width / count
    // Continuous panoramic view behind the mullions.
    panel(0, 2.05, 0.119, width, 2.02, 'campus')
    for (let i = 0; i < count; i++) {
      const x = size * (i - (count - 1) / 2)
      for (const y of [1.036, 2.57, 3.04]) box(x, y, 0.166, size, 0.065, 0.087, 0xf7f7ee)
      for (const s of [-1, 0, 1]) box(x + (s * size) / 3, 2.05, 0.157, 0.042, 2.06, 0.079, 0xe8e8df)
      box(x, 1.01, 0.218, size, 0.076, 0.27, 0xe1dfd4)
    }
    for (let i = 0; i <= count; i++) {
      const x = size * (i - count / 2)
      box(x, 2.04, 0.15, 0.29, 2.25, 0.2, 0xf8f2e6)
      for (const s of [-1, 1]) box(x + s * 0.175, 2.048, 0.158, 0.074, 2.081, 0.139, white)
    }
  }
  frame(-6.5, 0, -7.25, Math.PI / 2, () => windows(3, 10.44))
  for (const s of [-1, 1]) frame(s * 8.5, 0, 1.9, (-s * Math.PI) / 2, () => windows(2, 5.5))
  frame(0, 0, 5.5, Math.PI, () => windows(5, 15.85))
}

function entrance(g) {
  const { box, panel, cylinder } = g
  box(0, 3.065, 0, 2.19, 0.87, 0.18, 0xf5f0df)
  panel(0, 3.031, 0.099, 2.34, 0.561, 'shadow')
  for (const s of [-1, 1]) {
    panel(s * 1.509, 1.348, 0.093, 0.198, 0.342, 'shadow')
    panel(s * 1.12, 1.32, 0.092, 0.32, 3.66, 'shadow')
  }
  panel(0, 2.683, 0.096, 2.934, 0.28, 'shadow')
  box(0, HEIGHT - 0.05, 0, 2.19, 0.1, 0.35, 0xede9dd)
  for (const s of [-1, 1]) {
    box(s * (DOOR + 0.066), 1.356, 0, 0.146, 2.712, 0.287, trim, 'oak')
    box(s * (DOOR + 0.132), 1.36, 0.143, 0.035, 2.727, 0.027, 0x67422c)
    for (const y of [0.23, 1.28, 2.36]) cylinder(s * DOOR, y, 0.065, 0.024, 0.145, steel, 'metal')
  }
  box(0, 2.662, 0, 2.387, 0.132, 0.283, trim, 'oak')
  box(0, 2.739, 0.129, 2.452, 0.037, 0.062, 0x6c462d)
  box(0, 0.012, 0, 2.16, 0.024, 0.229, steel, 'metal')
  box(0, 3.053, 0.132, 1.91, 0.368, 0.085, 0x9fa9a8, 'metal')
  panel(0, 3.053, 0.176, 1.866, 0.331, 'sign')
  for (const s of [-1, 1]) {
    box(s * 1.51, 1.36, 0.11, 0.132, 0.218, 0.059, 0x9e9a91)
    box(s * 1.51, 1.36, 0.146, 0.113, 0.198, 0.025, 0xfdfbf3)
    box(s * 1.51, 1.38, 0.165, 0.063, 0.081, 0.019, 0xdedcd4)
  }
}

function doorLeaf(g, side) {
  const { box, cylinder } = g
  const center = (-side * DOOR) / 2
  for (const offset of [-0.469, 0.469]) box(center + offset, 1.299, 0, 0.136, 2.566, 0.105, oak, 'oak')
  for (const [y, h] of [
    [0.385, 0.729],
    [0.794, 0.09],
    [2.498, 0.166],
  ]) {
    box(center, y, 0, 0.81, h, 0.105, oak, 'oak')
  }
  for (const s of [-1, 1]) {
    box(center, 0.409, s * 0.055, 0.759, 0.584, 0.028, trim, 'oak')
    box(center, 0.409, s * 0.072, 0.705, 0.535, 0.017, oak, 'oak')
    const handle = center - side * 0.379
    box(handle, 1.144, s * 0.07, 0.088, 0.501, 0.024, dark, 'metal')
    cylinder(handle, 1.144, s * 0.153, 0.022, 0.428, steel, 'metal')
    for (const y of [0.96, 1.328])
      cylinder(handle, y, s * 0.114, 0.018, 0.089, steel, 'metal', Math.PI / 2)
    for (const offset of [-0.4, 0.4])
      box(center + offset, 1.632, s * 0.052, 0.023, 1.59, 0.021, 0x64472f)
  }
  box(center, 1.624, 0, 0.79, 1.573, 0.009, 0xacd8ea, 'glass')
  box(center, 1.01, 0, 0.79, 0.342, 0.012, 0xb5cace, 'frosted')
  for (const y of [1.21, 1.25]) box(center, y, 0, 0.79, 0.018, 0.012, 0xe9f5f5, 'frosted')
  box(center + side * 0.314, 2.487, 0.079, 0.32, 0.083, 0.082, steel, 'metal')
}

export function makeRoom(onReady, station = false) {
  const scene = new Scene()
  scene.background = new Color(0xf6f6ef)
  scene.fog = new Fog(0xfff9ec, 5, 39)
  scene.add(new HemisphereLight(0xfffdfa, 0xefe8e0, 2.25))
  const daylight = new DirectionalLight(0xfff9ef, 1.65)
  daylight.position.set(-5, 7, 3)
  const fill = new DirectionalLight(0xe9f6ff, 0.67)
  fill.position.set(3, 3, -4)
  scene.add(daylight, fill)
  const g = builder(onReady)
  g.batch(scene, () => {
    shell(g)
    entrance(g)
    furnish(g, station)
  })
  const doors = [-1, 1].map((side) => {
    const door = new Group()
    door.position.x = side * DOOR
    g.batch(door, () => doorLeaf(g, side))
    scene.add(door)
    return door
  })
  const dispose = g.finish()
  return {
    scene,
    dispose,
    open(angle) {
      doors[0].rotation.y = angle
      doors[1].rotation.y = -angle
    },
  }
}
