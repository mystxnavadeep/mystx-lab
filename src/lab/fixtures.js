import { benches, counters, plants } from './layout'

const steel = 0x939fa0,
  dark = 0x35454c
const cap = [0x26313b, 0x21568a, 0xdcdbd1, 0x82422f]
const amber = [0x804226, 0x552912, 0x735336, 0xa7c2c5]
const liquid = [0x32adc4, 0x8866b1, 0x85bcc4, 0xd48939]

export function furnish(g, station = false) {
  const { add, box, cylinder, frame, shade, panel } = g

  function plant(x, z) {
    add('pot', x, 0.22, z, 0.47, 0.44, 0.47, 0xbf7857)
    cylinder(x, 0.421, z, 0.25, 0.065, 0xc98462)
    cylinder(x, 0.456, z, 0.224, 0.014, 0x463427)
    for (let i = 0; i < 17; i++) {
      const a = i * 2.4,
        l = 0.68 + 0.2 * Math.cos(i * 4),
        lean = 0.28 + (i % 6) * 0.17
      frame(x, 0.45, z, a, () => {
        add(
          'sphere',
          l * 0.46 * Math.sin(lean),
          l * 0.46 * Math.cos(lean),
          0,
          0.052,
          l,
          0.135,
          [0x597945, 0x3a603b, 0x709450, 0x2f5334][i % 4],
          'matte',
          0,
          0,
          -lean,
        )
      })
    }
  }
  for (const p of plants) plant(p.x, p.z)

  function bottle(x, y, z, i) {
    const h = [0.25, 0.205, 0.23][i % 3]
    const w = h * 0.46
    shade(x, y + 0.002, z, w * 2.2, w * 1.9)
    add('bottle', x, y, z, w, h, w, amber[i % 4], 'shiny')
    add('band', x, y + h * 0.41, z, w * 1.014, h * 0.38, w * 1.014, 0xf5eed7)
    add('band', x, y + h * 0.54, z, w * 1.022, h * 0.05, w * 1.022, i % 3 ? 0x428395 : 0xbb5041)
    cylinder(x, y + h, z, w * 0.32, h * 0.15, cap[i % 4])
  }
  function flask(x, y, z, i) {
    const w = 0.152,
      h = 0.264
    shade(x, y + 0.002, z, w * 2, w * 1.6)
    add('flask', x, y, z, w, h, w, 0x94d4ed, 'glass')
    cylinder(x, y + h, z, w * 0.19, 0.009, 0xb8d4db, 'metal')
    cylinder(x, y + 0.012, z, w * 0.47, 0.011, 0xc5d5d5, 'metal')
    if (i != null) add('pot', x, y + 0.06, z, 0.141, 0.092, 0.141, liquid[i % 4], 'shiny', Math.PI)
  }
  function tubeRack(x, y, z) {
    shade(x, y + 0.002, z, 0.75, 0.28)
    for (const dy of [0.018, 0.122]) box(x, y + dy, z, 0.47, 0.025, 0.125, 0xaa774a, 'oak')
    for (const s of [-1, 1]) box(x + s * 0.215, y + 0.087, z, 0.021, 0.16, 0.12, 0xb67c48)
    for (let i = 0; i < 6; i++) {
      const a = x + i * 0.065 - 0.162
      cylinder(a, y + 0.142, z, 0.019, 0.222, 0xc6eef8, 'glass')
      cylinder(a, y + 0.251, z, 0.022, 0.008, 0xdbedf3, 'metal')
      cylinder(a, y + 0.072, z, 0.016, 0.081, liquid[i % 4], 'shiny')
    }
  }
  function sink(x, y, z) {
    box(x, y + 0.006, z, 0.67, 0.012, 0.46, steel, 'metal')
    box(x, y + 0.014, z, 0.635, 0.009, 0.422, 0x26343b)
    cylinder(x, y + 0.192, z - 0.27, 0.019, 0.384, steel, 'metal')
    cylinder(x, y + 0.38, z - 0.14, 0.019, 0.28, steel, 'metal', Math.PI / 2)
    cylinder(x, y + 0.34, z, 0.019, 0.107, steel, 'metal')
    cylinder(x, y + 0.053, z - 0.27, 0.032, 0.105, steel, 'metal')
    box(x + 0.06, y + 0.095, z - 0.27, 0.12, 0.02, 0.026, steel, 'metal')
  }

  function cabinet(w, d, wood, drawers) {
    const count = Math.round(w / 0.5),
      dx = (w - 0.12) / count
    box(0, 0.115, 0, w - 0.22, 0.23, d - 0.2, 0x47514e)
    box(0, 0.514, 0, w - 0.105, 0.78, d - 0.11, 0xbcc3bf, 'cupboard')
    box(0, 0.924, 0, w, 0.08, d, wood ? 0xd5b393 : 0x46545b, wood ? 'oak' : 'shiny')
    box(0, 0.878, 0, w - 0.034, 0.025, d - 0.035, wood ? 0x835136 : 0x293136)
    for (const side of wood ? [0, Math.PI] : [0])
      frame(0, 0, 0, side, () => {
        for (let i = 0; i < count; i++) {
          const x = dx * (i - count / 2 + 0.5)
          const n = drawers && i % 4 === 0 ? 3 : 1
          const dz = d / 2
          for (let j = 0; j < n; j++) {
            const y = 0.139 + (0.72 * (j + 0.5)) / n
            box(x, y, dz - 0.044, dx - 0.011, 0.72 / n - 0.011, 0.051, 0xfafaf8, 'cupboard')
            const a = x + (n === 1 ? (i % 2 ? -1 : 1) * (dx / 2 - 0.062) : 0)
            const b = y + (n === 1 ? 0.17 : 0.04)
            box(a, b, dz + 0.015, n === 1 ? 0.017 : 0.155, n === 1 ? 0.16 : 0.017, 0.019, steel, 'metal')
            for (const s of [-1, 1])
              box(
                a + (n === 1 ? 0 : s * 0.07),
                b + (n === 1 ? s * 0.07 : 0),
                dz - 0.002,
                0.016,
                0.016,
                0.045,
                0x657073,
              )
          }
        }
      })
  }

  const surface = 0.965
  for (const { x, z, w, d } of benches)
    frame(x, 0, z, 0, () => {
      cabinet(w, d, true, false)
      if (station && x === -2.48 && z === -4.65) return
      const sign = Math.sign(x)
      sink(sign * 0.86, surface, 0.05)
      tubeRack(-sign * 0.69, surface, 0.24)
      flask(-0.21, surface, -0.32, x < 0 ? 0 : 1)
      flask(0.02, surface, -0.31)
      bottle(0.28, surface, -0.36, 2)
      bottle(0.43, surface, -0.36, 1)
      // Stand and clamp, purely decorative.
      box(-sign * 1.02, 0.992, -0.32, 0.34, 0.044, 0.24, dark)
      cylinder(-sign * 1.13, 1.42, -0.32, 0.015, 0.83, steel, 'metal')
      box(-sign * 1.01, 1.61, -0.32, 0.28, 0.018, 0.029, steel, 'metal')
      cylinder(-sign * 1.13, 1.61, -0.32, 0.034, 0.059, dark)
      cylinder(-sign * 0.9, 1.56, -0.32, 0.02, 0.71, 0x87ccdf, 'glass')
      for (const y of [1.28, 1.61, 1.91]) cylinder(-sign * 0.9, y, -0.32, 0.025, 0.017, steel, 'metal')
    })

  for (const { x, z, w, d } of counters) {
    const side = Math.sign(x)
    frame(x, 0, z, (-side * Math.PI) / 2, () => {
      cabinet(side ? d : w, side ? w : d, false, true)
      if (side === 1) {
        for (const center of [-3.13, 0, 3.13]) {
          for (const i of [-1, 1]) box(center + i * 1.495, 1.91, -0.18, 0.073, 1.85, 0.5, 0xdce4e2)
          for (let j = 0; j < 5; j++) {
            const y = 1.02 + j * 0.444
            box(center, y, -0.18, 3.04, 0.053, 0.5, 0x84969a, 'metal')
            if (j === 4) break
            box(center, y + 0.222, -0.392, 3.06, 0.444, 0.07, 0xabb4b1, 'cupboard')
            for (let i = 0; i < 10; i++) {
              const bx = center + (i - 4.5) * 0.265
              if (j === 2 || (center > 0 && j === 1)) flask(bx, y + 0.028, -0.119)
              else bottle(bx, y + 0.028, -0.12, Math.floor(i / 3) + j)
            }
          }
        }
      } else {
        for (const center of [-3.3, 0, 3.3]) {
          if (side || center !== 0) sink(center, surface, 0.06)
          for (let i = 0; i < 4; i++) bottle(center - 0.6 - i * 0.17, surface, -0.15, i)
          tubeRack(center + 0.72, surface, -0.12)
          flask(center + 1.2, surface, -0.03, 2)
        }
      }
    })
  }

  function poster(x, y, z, w, h, texture) {
    panel(x + 0.018, y - 0.033, z - 0.039, (w + 0.09) * 1.23, (h + 0.09) * 1.36, 'shadow')
    box(x, y, z, w + 0.09, h + 0.09, 0.087, 0x485755, 'metal')
    panel(x, y, z + 0.046, w, h, texture)
  }
  poster(0, 2.02, -12.86, 4.13, 1.72, 'board')
  poster(4.21, 2, -12.86, 2.16, 1.48, 'elements')
  poster(-4.21, 2, -12.86, 2.16, 1.42, 'department')
  box(0, 1.13, -12.76, 4.18, 0.05, 0.2, steel, 'metal')
  cylinder(0, 3.17, -12.83, 0.222, 0.06, dark, 'matte', Math.PI / 2)
  add('disk', 0, 3.17, -12.792, 0.397, 0.397, 1, 0xffffff, 'clock')
}
