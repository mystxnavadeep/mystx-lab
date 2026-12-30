import { CanvasTexture, RepeatWrapping, SRGBColorSpace, TextureLoader } from 'three'
import { benches, counters, plants, walls } from './layout'

function paint(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 2
  return texture
}

function noise(c, w, h, intensity) {
  const image = c.getImageData(0, 0, w, h)
  for (let i = 0; i < image.data.length; i += 4) {
    const d = (Math.random() - 0.5) * intensity
    for (let j = i; j < i + 3; j++) image.data[j] += d
  }
  c.putImageData(image, 0, 0)
}

function wall(c, w, h) {
  const fill = c.createLinearGradient(0, 0, 0, h)
  for (const [pos, color] of [
    [0, '#bfbaae'],
    [0.12, '#fff9e9'],
    [0.51, '#fffdf4'],
    [0.7, '#f1ead8'],
    [0.704, '#c4c3b5'],
    [0.99, '#9f9f98'],
  ])
    fill.addColorStop(pos, color)
  c.fillStyle = fill
  c.fillRect(0, 0, w, h)
  const edge = c.createLinearGradient(0, 0, w, 0)
  edge.addColorStop(0, '#55452f34')
  edge.addColorStop(0.13, '#f6f7ff08')
  edge.addColorStop(0.76, '#9292940c')
  edge.addColorStop(1, '#5c544a36')
  c.fillStyle = edge
  c.fillRect(0, 0, w, h)
  noise(c, w, h, 14)
}

// Prepaint the tile pattern, window light and contact shadows in world space.
// The floor is one opaque quad with no shadow maps or postprocessing passes.
function floor(c, w, h) {
  c.fillStyle = '#c7c2b7'
  c.fillRect(0, 0, w, h)
  c.save()
  c.scale(w / 17, h / 18.5)
  c.translate(8.5, 13)
  for (let x = -9.2; x < 9; x += 0.8)
    for (let z = -13; z < 6; z += 0.8) {
      c.fillStyle = 'rgba(255,249,235,' + (0.05 + Math.random() * 0.11) + ')'
      c.fillRect(x, z, 0.8, 0.8)
      const sheen = c.createLinearGradient(x, z, x + 0.69, z + 0.66)
      sheen.addColorStop(0, '#fffaf315')
      sheen.addColorStop(0.83, '#87766212')
      c.fillStyle = sheen
      c.fillRect(x, z, 0.8, 0.8)
      c.lineWidth = 0.012
      c.strokeStyle = '#968f82'
      c.strokeRect(x, z, 0.8, 0.8)
      c.strokeStyle = '#fff8'
      c.strokeRect(x + 0.01, z + 0.01, 0.78, 0.78)
    }
  c.save()
  c.transform(1, 0.28, 0, 1, 0, 0)
  for (let i = 0; i < 3; i++) {
    const z = -10.7 + i * 3.35
    const beam = c.createLinearGradient(-6, 0, 2, 0)
    beam.addColorStop(0, '#fff6d9b0')
    beam.addColorStop(1, '#fffef100')
    c.fillStyle = beam
    for (let b = 0; b < 3; b++) c.fillRect(-6, z + b * 0.85, 8, 0.78)
  }
  c.restore()
  for (const [x, z, dx, dz] of walls) {
    c.beginPath()
    c.moveTo(x, z)
    c.lineTo(dx, dz)
    for (const [thick, blur] of [
      [0.23, 36],
      [0.08, 9],
    ]) {
      c.lineWidth = thick
      c.shadowBlur = blur
      c.strokeStyle = '#44362e88'
      c.shadowColor = '#291e15'
      c.stroke()
    }
  }
  for (const item of [...benches, ...counters, ...plants]) {
    const { x, z, w: width, d } = item
    for (const blur of [38, 16]) {
      c.shadowBlur = blur
      c.shadowColor = '#241709ec'
      c.fillStyle = '#493d32b0'
      if (plants.includes(item)) {
        c.beginPath()
        c.arc(x, z, 0.171, 0, 2 * Math.PI)
        c.fill()
      } else c.fillRect(x - width / 2 + 0.104, z - d / 2 + 0.104, width - 0.208, d - 0.208)
    }
  }
  c.restore()
  noise(c, w, h, 21)
}

function oak(c, w, h) {
  c.fillStyle = '#b88b66'
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 620; i++) {
    const x = Math.random() * w
    c.strokeStyle = i % 2 ? '#432d2016' : '#eee1b912'
    c.lineWidth = 0.4 + Math.random() * 1.7
    c.beginPath()
    c.moveTo(x, 0)
    c.bezierCurveTo(x - 5, h * 0.33, x + 9, h * 0.47, x + 3, h)
    c.stroke()
  }
  for (let i = 0; i < 16; i++) {
    const x = (i * w) / 15
    c.fillStyle = '#50280829'
    c.fillRect(x, 0, 1, h)
    c.fillStyle = '#fff0d128'
    c.fillRect(x + 1, 0, 1, h)
  }
  noise(c, w, h, 21)
}

// Cabinet bevels and the soft shade under each worktop/shelf are baked once.
function paintPanel(c, w, h) {
  const fill = c.createLinearGradient(0, 0, 0, h)
  for (const [p, color] of [
    [0, '#97999a'],
    [0.18, '#d6d6d1'],
    [0.7, '#fffef8'],
    [1, '#dfded8'],
  ]) {
    fill.addColorStop(p, color)
  }
  c.fillStyle = fill
  c.fillRect(0, 0, w, h)
  c.strokeStyle = '#222a315c'
  c.lineWidth = 3
  c.strokeRect(0, 0, w, h)
  c.strokeStyle = '#ffffff73'
  c.lineWidth = 2
  c.strokeRect(3, 3, w - 6, h - 6)
  noise(c, w, h, 7)
}

function softShadow(c, w, h) {
  c.shadowBlur = 17
  c.shadowColor = '#130d0a92'
  c.fillStyle = '#291805aa'
  c.fillRect(33, 33, w - 66, h - 66)
}

function notice(c, w, h, title) {
  c.fillStyle = '#926747'
  c.fillRect(0, 0, w, h)
  noise(c, w, h, 36)
  c.fillStyle = '#1e4955'
  c.fillRect(0, 0, w, 72)
  c.fillStyle = '#fff'
  c.font = 'bold 36px Arial'
  c.textAlign = 'center'
  c.fillText(title, w / 2, 49)
  const topics = [
    'Lab Safety',
    'Timetable',
    'Circular',
    'Science Club',
    'Practical Record',
    'Library',
    'Chemistry',
    'Notice',
  ]
  for (let i = 0; i < 8; i++) {
    const x = (i % 4) * 244 + 140,
      y = (i < 4 ? 219 : 498) + (i % 2 ? 13 : 0)
    c.save()
    c.translate(x, y)
    c.rotate((Math.random() - 0.5) * 0.12)
    c.fillStyle = '#22150770'
    c.fillRect(-96, -119, 200, 250)
    c.fillStyle = ['#fffbee', '#ede9dc', '#e8faff', '#ffefcc'][(i * 3) % 4]
    c.fillRect(-100, -124, 200, 250)
    c.fillStyle = i === 0 ? '#ad3e30' : '#23475b'
    c.font = 'bold 21px Arial'
    c.fillText(topics[i], 0, -81)
    for (let j = 0; j < 14; j++) {
      c.fillStyle = '#32465d99'
      c.fillRect(-77, -56 + j * 11, 11.4 + Math.random() * 1.76, 3.5)
    }
    c.fillStyle = i % 2 ? '#c3322a' : '#395777'
    c.beginPath()
    c.arc(0, -113, 6, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
}

function chalk(c, w, h) {
  c.fillStyle = '#204a42'
  c.fillRect(0, 0, w, h)
  noise(c, w, h, 15)
  c.fillStyle = '#fffef3'
  c.font = 'italic 52px Georgia'
  c.fillText('Department of Chemistry', 70, 95)
  c.fillRect(68, 116, 527, 2)
  c.font = 'italic 37px Georgia'
  c.fillText('Always wear safety goggles.', 72, 206)
  c.fillText('Keep your bench clean.', 72, 275)
  c.fillText('Wash your hands after lab.', 72, 344)
  c.strokeStyle = '#e8f5e8'
  c.lineWidth = 3
  c.beginPath()
  for (let i = 0; i <= 6; i++) {
    const a = (i * Math.PI) / 3
    c.lineTo(802 + 98 * Math.sin(a), 247 + 98 * Math.cos(a))
  }
  c.moveTo(802, 149)
  c.lineTo(802, 93)
  c.stroke()
  c.beginPath()
  c.arc(802, 247, 51, 0, Math.PI * 2)
  c.stroke()
  c.fillText('OH', 777, 78)
}

function periodic(c, w, h) {
  c.fillStyle = '#fafaf5'
  c.fillRect(0, 0, w, h)
  c.textAlign = 'center'
  c.font = 'bold 42px Arial'
  c.fillStyle = '#174459'
  c.fillText('Periodic Table of Elements', w / 2, 76)
  const elements =
    'H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Rf Db Sg Bh Hs Mt Ds Rg Cn Nh Fl Mc Lv Ts Og Ce Pr Nd Pm Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Th Pa U Np Pu Am Cm Bk Cf Es Fm Md No Lr'.split(
      ' ',
    )
  let index = 0
  for (let row = 0; row < 9; row++)
    for (let col = 0; col < 18; col++) {
      if (
        (!row && col > 0 && col < 17) ||
        (row < 3 && col >= 2 && col < 12) ||
        (row >= 7 && (col < 3 || col > 16))
      )
        continue
      const x = 28 + col * 54,
        y = 105 + row * 58 + (row >= 7 ? 28 : 0)
      c.fillStyle =
        row > 6
          ? '#eda8a0'
          : col < 2
            ? '#fedb81'
            : col < 12
              ? '#81bfc7'
              : col < 17
                ? '#a7d694'
                : '#ceaed7'
      c.fillRect(x, y, 51, 55)
      c.fillStyle = '#0a283e'
      c.font = 'bold 22px Arial'
      c.fillText(elements[index++], x + 25, y + 35)
    }
}

export function surfaces(onReady) {
  const ceiling = paint(256, 256, (c, w, h) => {
    c.fillStyle = '#ebe9e3'
    c.fillRect(0, 0, w, h)
    noise(c, w, h, 14)
    c.strokeStyle = '#b8b8af'
    c.lineWidth = 4
    c.strokeRect(0, 0, w, h)
  })
  ceiling.wrapS = ceiling.wrapT = RepeatWrapping
  ceiling.repeat.set(22, 24)
  const campus = new TextureLoader().load('/campus.webp', onReady)
  campus.colorSpace = SRGBColorSpace
  return {
    campus,
    ceiling,
    cupboard: paint(128, 192, paintPanel),
    shadow: paint(256, 192, softShadow),
    oak: paint(512, 512, oak),
    floor: paint(1536, 1664, floor),
    wall: paint(256, 512, wall),
    board: paint(1024, 440, chalk),
    elements: paint(1024, 700, periodic),
    notices: paint(1024, 656, (...args) => notice(...args, 'NOTICE BOARD')),
    department: paint(1024, 656, (...args) => notice(...args, 'LAB INFORMATION')),
    sign: paint(1024, 182, (c, w, h) => {
      c.fillStyle = '#10394d'
      c.fillRect(0, 0, w, h)
      c.strokeStyle = '#8edce7'
      c.lineWidth = 4
      c.strokeRect(9, 9, w - 18, h - 18)
      c.fillStyle = 'white'
      c.textAlign = 'center'
      c.font = 'bold 104px Arial'
      c.fillText('CHEMISTRY LAB', w / 2, 130)
    }),
    clock: paint(256, 256, (c) => {
      c.fillStyle = '#fffdf7'
      c.fillRect(0, 0, 256, 256)
      c.translate(128, 128)
      c.fillStyle = '#1b2c37'
      for (let i = 0; i < 12; i++) {
        c.fillRect(-3, -117, 6, 20)
        c.rotate(Math.PI / 6)
      }
      c.rotate(-1.05)
      c.fillRect(-6, -64, 12, 69)
      c.rotate(2.1)
      c.fillRect(-4, -90, 8, 98)
    }),
    shade: paint(128, 128, (c) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
      g.addColorStop(0, '#171108b0')
      g.addColorStop(0.5, '#291a0b68')
      g.addColorStop(1, '#26170a00')
      c.fillStyle = g
      c.fillRect(0, 0, 128, 128)
    }),
  }
}
