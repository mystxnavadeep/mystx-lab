import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Experiment } from '../src/learn/experiment.js'
import { dropMotion, prepSeconds, prepPoseTime } from '../src/learn/motion.js'
import { gripPose } from '../src/learn/grip.js'
import { handSurface } from '../src/learn/handSurface.js'
import { steps } from '../src/learn/teacher.js'

function ready(truth = 0.02) {
  const run = new Experiment(truth)
  for (let i = 0; i < 9; i++) {
    if (i === 5) run.act('read', run.reading)
    else run.act('item', steps[i].item)
  }
  run.tick(4)
  run.act('Swirl')
  return run
}

test('each rinse can be skipped once, with a reason in the log and no skipped measurements', () => {
  const r = new Experiment()
  for (let i = 0; i < 3; i++) {
    r.act('skip')
    assert.equal(r.step, i + 1)
    assert.deepEqual(
      r.log.slice(-2).map((e) => e.action),
      ['mistake', 'step'],
    )
    assert.equal(r.log.at(-2).code, 'rinse-' + i)
    assert.ok(r.log.at(-2).message)
  }
  r.act('skip')
  assert.equal(r.step, 3)
  assert.deepEqual(r.skipped, [0, 1, 2])
})
test('camera cycles independently, stays on the flask until the final reading, and recenters', () => {
  const r = ready()
  for (const next of ['burette', 'flask', 'bench', 'burette']) {
    r.act('zoom')
    assert.equal(r.view, next)
  }
  r.act('recenter')
  assert.equal(r.view, 'bench')
  r.act('zoom')
  r.act('zoom')
  r.act('Open')
  r.tick(62.5)
  assert.equal(r.view, 'flask')
  assert.equal(r.volume, 20)
  r.act('Close')
  r.tick(34)
  assert.equal(r.view, 'burette')
  assert.equal(r.step, 12)
})
test('all flow controls allow four seconds to stop at pink, even at off-grid equivalence', () => {
  for (const concentration of [0.018, 0.01992, 0.02, 0.022]) {
    for (const mode of ['Open', 'Slow', 'rate']) {
      const r = ready(concentration)
      r.act(mode, 12)
      for (let i = 0; i < 2500 && r.step < 11; i++) r.tick(0.125)
      assert.equal(r.colour, 'pink')
      assert.equal(r.rate, 0.5)
      r.tick(3.86)
      assert.equal(r.colour, 'pink')
      r.tick(0.15)
      assert.equal(r.colour, 'overshot')
      assert.equal(r.rate, 0)
    }
  }
})
test('Drop shuts off flow and a double tap cannot dispense a second drop', () => {
  const r = ready()
  r.act('Open')
  r.tick(60.5)
  assert.equal(r.volume, 19.95)
  r.act('Drop')
  r.tick(0.13)
  r.act('Drop')
  r.tick(1.5)
  assert.equal(r.rate, 0)
  assert.equal(r.volume, 20)
  assert.equal(r.colour, 'pink')
  assert.equal(r.log.filter((e) => e.action === 'drop' && e.source === 'single').length, 1)
  r.act('Drop')
  assert.equal(r.volume, 20.05)
})
test('a bead forms before free fall, then reaches the liquid before the next tap', () => {
  const drop = (t) => dropMotion(t, 0.31, true)
  assert.ok(drop(0.1).swell > drop(0).swell)
  assert.equal(drop(0).height, drop(0.1).height)
  assert.ok(drop(0.27).height < drop(0.19).height)
  const { impact } = drop(0)
  assert.ok(impact > 0.25 && impact < 0.72)
  assert.ok(Math.abs(drop(impact).height - 0.31) < 1e-9)
  assert.ok(drop(impact + 0.1).since > 0)
})
test('all five digits flex across three joints without stretching the bones', () => {
  const length = (a, b) => Math.hypot(...a.map((n, i) => n - b[i]))
  for (const kind of ['valve', 'flask', 'bottle', 'pipette']) {
    const pose = (reach) => {
      const g = gripPose(kind, { reach, size: 0.82 })
      return [...g.fingers, g.thumb]
    }
    const open = pose(0.1)
    pose(1).forEach((closed, i) => {
      const pts = closed.points,
        rest = open[i].points
      assert.equal(pts.length, 4)
      for (let j = 0; j < 3; j++) {
        assert.notEqual(closed.bends[j], open[i].bends[j])
        assert.ok(Math.abs(length(pts[j], pts[j + 1]) - length(rest[j], rest[j + 1])) < 1e-8)
      }
    })
  }
})

test('thumb and index follow the valve through the turn on both screen sizes', () => {
  for (const size of [0.82, 0.956]) {
    const neutral = gripPose('valve', { size })
    for (const angle of [0.26, 0.61, 0.95, 1.12]) {
      const { fingers, thumb } = gripPose('valve', { angle, size, press: angle * 0.59 })
      for (const [i, digit] of [fingers[0], thumb].entries()) {
        const [, y, z] = digit.points[3]
        // Rotate the pad back into the lever's local frame.
        const roll = angle * 0.68
        const contact = size * (z * Math.cos(roll) - y * Math.sin(roll))
        assert.ok(Math.abs(contact - (i ? 0.044 : -0.045)) < 1e-6)
        assert.notDeepEqual(digit.bends, (i ? neutral.thumb : neutral.fingers[0]).bends)
      }
    }
  }
})

test('hand skin is a closed surface with finite positions and normals throughout each grip', () => {
  const { geometry, deform } = handSurface()
  const { array: triangles } = geometry.index
  const sides = new Set()
  for (let i = 0; i < triangles.length; i++) {
    const a = triangles[i],
      b = triangles[i % 3 === 2 ? i - 2 : i + 1]
    sides.add(a + ',' + b)
  }
  assert.equal(sides.size, triangles.length)
  for (const edge of sides) assert.ok(sides.has(edge.split(',').reverse().join(',')))
  for (const kind of ['valve', 'pipette', 'flask', 'wash', 'bottle', 'funnel', 'waste', 'probe']) {
    for (const reach of [0, 0.31, 0.65, 0.81, 1]) {
      deform(gripPose(kind, { size: 0.82, reach, angle: reach, press: 0.6 * reach, spin: reach }))
      for (const attribute of Object.values(geometry.attributes))
        assert.ok(attribute.array.every(Number.isFinite))
      assert.ok(geometry.boundingSphere.radius < 0.8)
    }
  }
  geometry.dispose()
})
test('the fingertip curls after the proximal joint and each transfer follows a continuous timeline', () => {
  const finger = (reach) => gripPose('flask', { reach }).fingers[0].bends
  assert.notEqual(finger(0.46)[0], finger(0)[0])
  assert.equal(finger(0.46)[2], finger(0)[2])
  for (const key of Object.keys(prepSeconds)) {
    let last = 0
    for (let i = 0; i <= 500; i++) {
      const time = prepPoseTime(+key, i / 500)
      assert.ok(time >= last && time - last < 0.01)
      last = time
    }
    assert.equal(last, 1)
  }
})
