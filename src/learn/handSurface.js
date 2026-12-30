import * as T from 'three'
import { ease, mix } from './motion.js'

// The palm, thumb web and all fingers share edges. Subdivide the same
// control cage in every pose. Compile the averaging weights just once.
function subdivision(count, faces) {
  const neighbors = Array.from({ length: count }, () => new Set())
  const touching = Array.from({ length: count }, () => [])
  const edges = new Map()
  const weights = Array.from({ length: count }, () => new Map())
  const add = (target, id, weight) => target.set(id, (target.get(id) || 0) + weight)
  const facePoints = faces.map((face) => {
    const sum = new Map()
    for (const i of face) {
      add(sum, i, 0.25)
      touching[i].push(face)
    }
    return weights.push(sum) - 1
  })
  const edgeId = (i, j, face) => {
    const key = Math.min(i, j) * count + Math.max(i, j)
    if (!edges.has(key)) {
      neighbors[i].add(j)
      neighbors[j].add(i)
      edges.set(
        key,
        weights.push(
          new Map([
            [i, 0.25],
            [j, 0.25],
          ]),
        ) - 1,
      )
    }
    const id = edges.get(key)
    for (const k of face) add(weights[id], k, 1 / 16)
    return id
  }
  const index = []
  faces.forEach((face, i) => {
    const sides = face.map((p, j) => edgeId(p, face[(j + 1) % 4], face))
    face.forEach((p, j) => {
      const before = sides[(j + 3) % 4]
      index.push(p, sides[j], facePoints[i], p, facePoints[i], before)
    })
  })
  neighbors.forEach((near, i) => {
    const n = near.size
    const w = weights[i]
    add(w, i, (n - 2) / n)
    for (const k of near) add(w, k, 1 / (n * n))
    for (const face of touching[i]) for (const k of face) add(w, k, 0.25 / (n * n))
  })
  const ids = [],
    coefficients = [],
    offset = [0]
  for (const row of weights) {
    for (const [k, v] of row) {
      ids.push(k)
      coefficients.push(v)
    }
    offset.push(ids.length)
  }
  function smooth(input, size, output = new Float32Array(weights.length * size)) {
    for (let i = 0; i < weights.length; i++) {
      for (let j = 0; j < size; j++) {
        let value = 0
        for (let k = offset[i]; k < offset[i + 1]; k++)
          value += input[ids[k] * size + j] * coefficients[k]
        output[i * size + j] = value
      }
    }
    return output
  }
  return { smooth, index }
}

// Longitudinal section, radius and warmth at each joint and fingertip.
const sections = [
  [0.16, 1.09, 1],
  [0.37, 1.025, 1],
  [0.67, 0.94, 0.998],
  [0.86, 0.945, 0.96],
  [1, 1.08, 1.04],
  [1.14, 0.95, 0.961],
  [1.39, 0.918, 1],
  [1.72, 0.89, 1],
  [1.89, 0.864, 0.962],
  [2, 0.945, 1.016],
  [2.15, 0.87, 0.965],
  [2.39, 0.86, 1],
  [2.67, 0.81, 1.01],
  [2.86, 0.71, 0.99],
  [2.957, 0.44, 0.987],
]
// Wrist to knuckles. The front has an opening for the base of the thumb.
const palm = [
  [0.564, -0.1, 0.334, 0.096, 0.081],
  [0.503, -0.082, 0.29, 0.096, 0.079],
  [0.461, -0.067, 0.259, 0.089, 0.073],
  [0.406, -0.055, 0.222, 0.094, 0.073],
  [0.354, -0.041, 0.183, 0.107, 0.079],
  [0.29, -0.027, 0.123, 0.124, 0.084],
  [0.24, -0.013, 0.073, 0.132, 0.076],
  [0.197, -0.004, 0.034, 0.137, 0.062],
]
const rim = [
  [0, 0],
  [0, 1],
  ...Array.from({ length: 9 }, (_, i) => [i, 2]),
  [8, 1],
  ...Array.from({ length: 8 }, (_, i) => [8 - i, 0]),
]
const octagon = [
  [0, 0],
  [0, 1],
  [0, 2],
  [1, 2],
  [2, 2],
  [2, 1],
  [2, 0],
  [1, 0],
]

function cage() {
  const faces = [],
    colors = [],
    uv = []
  function vertex(tone = 1, u = 0, v = 0.5, warmth = 0) {
    uv.push(u, v)
    colors.push(tone, tone * (1 - warmth), tone * (1 - warmth * 1.22))
    return colors.length / 3 - 1
  }
  function join(a, b, gap = false) {
    a.forEach((id, i) => {
      if (gap && (i === 15 || i === 16)) return
      const j = (i + 1) % a.length
      faces.push([id, a[j], b[j], b[i]])
    })
  }
  function cap(ring, point, reverse = false) {
    for (let i = 0; i < ring.length; i += 2) {
      const q = [ring[i], ring[(i + 1) % ring.length], ring[(i + 2) % ring.length], point]
      faces.push(reverse ? q.reverse() : q)
    }
  }
  const wrist = vertex()
  const rows = palm.map((_, i) =>
    rim.map(([c, d]) =>
      i === 5 && c === 4 && d === 0
        ? -1
        : vertex(0.98 - (0.12 * c) / 8 + (d === 0 ? 0.035 : 0), i / 23, c / 9, i > 5 ? 0.065 : 0.018),
    ),
  )
  cap(rows[0], wrist, true)
  rows.slice(1).forEach((r, i) => join(rows[i], r, i === 4 || i === 5))
  const web = Array.from({ length: 9 }, (_, c) =>
    [0, 1, 2].map((d) =>
      c % 2 && d === 1 ? -1 : vertex((c % 2 ? 1.04 : 0.84) * (1 - (0.08 * c) / 8), 0.04, c / 9, 0.08),
    ),
  )
  join(
    rows.at(-1),
    rim.map(([c, d]) => web[c][d]),
  )
  const bases = Array.from({ length: 4 }, (_, i) => octagon.map(([c, d]) => web[2 * i + c][d]))
  bases.push(octagon.map(([c, d]) => rows[4 + d][17 - c]))
  const digits = bases.map((base, index) => {
    let prev = base
    const rings = sections.map(([u, , tone]) => {
      const ring = octagon.map((_, i) => {
        const radial = Math.sin(((i - 1) * Math.PI) / 4)
        const underside = index === 4 ? -radial : radial
        return vertex(
          tone * (0.939 + 0.061 * underside),
          u / 3,
          0.5 + 0.5 * underside,
          u > 2 ? 0.09 : Math.abs(u - Math.round(u)) < 0.15 ? 0.095 : 0.028,
        )
      })
      join(prev, ring)
      prev = ring
      return ring
    })
    const end = vertex(0.99, 1, 0.5, 0.08)
    cap(prev, end)
    return { rings, end }
  })
  const { smooth, index } = subdivision(colors.length / 3, faces)
  return {
    wrist,
    rows,
    web,
    digits,
    smooth,
    index,
    colors: smooth(colors, 3),
    uv: smooth(uv, 2),
    count: colors.length,
  }
}

let layout
export function handSurface() {
  layout ??= cage()
  const { wrist, rows, web, digits, smooth, index, colors, uv, count } = layout
  const controls = new Float32Array(count)
  const geometry = new T.BufferGeometry()
  const position = new T.BufferAttribute(new Float32Array(colors.length), 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  geometry.setIndex(index)
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.BufferAttribute(uv, 2))
  const set = (i, x, y, z) => {
    controls[i * 3] = x
    controls[i * 3 + 1] = y
    controls[i * 3 + 2] = z
  }
  const dir = new T.Vector3(),
    across = new T.Vector3(),
    up = new T.Vector3()
  function deform({ fingers, thumb }) {
    const mid = fingers[1].points[0]
    const offset = mid[0] - 0.15,
      depth = mid[2] - 0.01
    set(wrist, ...palm[0])
    palm.forEach(([x, y, z, width, thickness], i) => {
      const f = ease(3, 8, i)
      rim.forEach(([c, d], j) => {
        if (rows[i][j] < 0) return
        const a = (4 - c) / 4,
          b = 1 - d
        const bulge = (1 - 0.52 * a * a) * thickness + f * (c % 2 ? 0.006 : -0.003)
        const shift = i >= 4 && i <= 6 && d === 0 && c >= 3 && c <= 5 ? 0.016 : 0
        set(
          rows[i][j],
          x + offset * f - 0.51 * b * bulge,
          y + a * width * (d === 1 ? 1.055 : 1),
          z + depth * f + 0.86 * b * bulge + shift,
        )
      })
    })
    web.forEach((line, c) => {
      const a = fingers[Math.max(0, Math.floor((c - 1) / 2))].points[0]
      const b = fingers[Math.min(3, Math.floor(c / 2))].points[0]
      const y = (a[1] + b[1]) / 2 + (c === 0 ? 0.032 : c === 8 ? -0.028 : 0)
      const pad = c % 2 ? 0.048 : 0.031
      line.forEach(
        (id, j) =>
          id >= 0 &&
          set(id, (a[0] + b[0]) / 2 + 0.012 + (j - 1) * 0.012, y, (a[2] + b[2]) / 2 + (1 - j) * pad),
      )
    })
    digits.forEach(({ rings, end }, i) => {
      const { points: p, radius } = i === 4 ? thumb : fingers[i]
      const isThumb = i === 4
      for (let j = 0; j < rings.length; j++) {
        const [t, w] = sections[j]
        const k = Math.floor(t),
          f = t - k,
          a = p[k],
          b = p[k + 1]
        let x = mix(a[0], b[0], f),
          y = mix(a[1], b[1], f),
          z = mix(a[2], b[2], f)
        // Blend the fleshy base of the thumb into the palm. Its virtual
        // pivot is inside the hand even when the pad pinches a thin valve.
        const base = isThumb ? 1 - ease(0, 1.35, t) : 0
        if (base) {
          const u = Math.min(1, t)
          x = mix(x, mix(0.259 + offset * 0.36, p[1][0], u), base)
          y = mix(y, mix(-0.028, p[1][1], u), base)
          z = mix(z, mix(0.222 + depth * 0.36, Math.max(0.155, p[1][2]), u), base)
        }
        // Bisect each bend so inner folds stay soft and the outside of
        // the knuckle retains volume when neighboring bones rotate.
        const lo = Math.max(0, t - 0.44),
          hi = Math.min(3, t + 0.44)
        const low = Math.floor(lo),
          high = Math.min(2, Math.floor(hi))
        for (let n = 0; n < 3; n++)
          dir.setComponent(
            n,
            mix(p[high][n], p[high + 1][n], hi - high) - mix(p[low][n], p[low + 1][n], lo - low),
          )
        dir.normalize()
        if (base) {
          up.set(-1, 0, 0.34 - (1 - base) * 1.35)
          dir.lerp(up, base).normalize()
        }
        up.set(0, 1, 0)
        across.crossVectors(dir, up).normalize()
        up.crossVectors(across, dir)
        rings[j].forEach((id, l) => {
          const theta = ((l - 1) * Math.PI) / 4
          const A = Math.cos(theta) * radius * w * 1.11 * (1 + 0.32 * base)
          const B = Math.sin(theta) * radius * w * 1.06 * (1 + 0.23 * base)
          set(
            id,
            x + up.x * A + across.x * B,
            y + up.y * A + across.y * B,
            z + up.z * A + across.z * B + base * 0.009,
          )
        })
      }
      set(end, ...p[3])
    })
    smooth(controls, 3, position.array)
    position.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
  return { geometry, deform }
}
