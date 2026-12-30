import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Experiment } from '../src/learn/experiment.js'
import { pipettePath, dropHeight, flight, spoutRadius, inlet } from '../src/learn/motion.js'
import { steps } from '../src/learn/teacher.js'
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' vs ' + b)
function ready() {
  const r = new Experiment(0.02)
  while (r.step < 8) {
    if (r.step === 5) r.act('read', r.start)
    else r.act('item', steps[r.step].item)
  }
  r.act('item', 'heater')
  r.tick(4)
  r.act('Swirl')
  return r
}
test('pipette reaches stock solution and the 20 mL mark, then drains at the flask and touches off', () => {
  const draw = pipettePath(0.4, false)
  near(draw.x, 0.546)
  near(draw.z, -0.292)
  assert.ok(draw.y - 0.54 < 0.35 && draw.y - 0.54 > 0.02)
  assert.ok(draw.fill > 0 && draw.fill < 1)
  near(pipettePath(0.5, false).fill, 1)
  const transfer = pipettePath(0.7, false)
  near(transfer.x, 0.51)
  near(transfer.z, 0.245)
  assert.ok(transfer.stream > 0 && transfer.y - 0.54 < 0.5)
  near(transfer.fill + transfer.release, 1)
  const end = pipettePath(0.76, false)
  near(end.fill, 0)
  near(end.release, 1)
  near(end.x - 0.51, 0.042)
  near(pipettePath(1, false).angle, -Math.PI / 2)
})
test('tip and bulb clear the worktop through both pipetting sequences', () => {
  for (const rinse of [true, false]) {
    for (let i = 0; i <= 1000; i++) {
      const p = pipettePath(i / 1000, rinse)
      assert.ok(p.y - 0.54 * Math.cos(p.angle) > 0.009)
      assert.ok(p.y + 0.6 * Math.cos(p.angle) >= 0.069)
      assert.ok(p.fill >= 0 && p.fill <= 1)
    }
  }
})
test('fall accelerates with gravity and reaches the liquid earlier as the flask fills', () => {
  const low = flight(0.685 - 0.235),
    high = flight(0.685 - 0.315)
  assert.ok(high < low)
  near(dropHeight(0.685, low), 0.235)
  near(dropHeight(0.685, high), 0.315)
  near(0.685 - dropHeight(0.685, low / 2), 0.45 / 4)
  assert.ok(spoutRadius(28) > spoutRadius(12))
  near(inlet(0.2), 0)
  near(inlet(0.5), 1)
  near(inlet(0.8), 0)
})
test('slider rate changes retain partial drops and closed tap delivers nothing', () => {
  const r = ready()
  r.act('rate', 1)
  r.tick(0.5)
  assert.equal(r.drops, 0)
  r.act('rate', 5)
  r.tick(0.1)
  assert.equal(r.drops, 1)
  r.act('rate', 120)
  r.tick(1)
  assert.equal(r.drops, 13)
  assert.equal(r.rate, 12)
  r.act('rate', 0)
  r.tick(1)
  assert.equal(r.volume, 0.65)
  assert.equal(r.rate, 0)
  assert.equal(r.log.filter((e) => e.action === 'rate').length, 4)
  assert.equal(r.recentDrops.length, 12)
})
test('slider respects preparation gates and can overshoot and reset to a clean trial', () => {
  const r = new Experiment(0.02)
  r.act('rate', 12)
  r.tick(1)
  assert.equal(r.drops, 0)
  const run = ready()
  run.act('rate', 17)
  run.tick(90)
  assert.ok(run.overshot)
  assert.equal(run.rate, 0)
  run.act('redo')
  assert.equal(run.recentDrops.length, 0)
  assert.equal(run.drops, 0)
})
