import test from 'node:test'
import assert from 'node:assert/strict'
import { bestPair, colour, endpoint, evaluate, fadeTime, molarity } from '../src/learn/chemistry.js'
import { Experiment, newUnknown } from '../src/learn/experiment.js'
import { steps, teacher, questions } from '../src/learn/teacher.js'

const approx = (got, expected) => assert.ok(Math.abs(got - expected) < 1e-8, got + ' != ' + expected)
function use(r, n = 1) {
  for (let i = 0; i < n; i++) r.act('item', steps[r.step].item)
}
function prepare(r) {
  use(r, 5)
  r.act('read', 0)
  use(r, 3)
  r.tick(4.01)
  assert.equal(r.step, 9)
}
function titrate(r) {
  r.act('Swirl')
  r.act('Open')
  r.tick(35)
  assert.equal(r.step, 10)
  r.act('Slow')
  r.tick(33)
  assert.equal(r.volume, 19.95)
  r.act('Drop')
  assert.equal(r.volume, 20)
  assert.equal(r.flow, 'Close')
  assert.equal(r.step, 11)
}
function observe(r, shift = 0) {
  prepare(r)
  titrate(r)
  if (shift > 0.05) {
    r.tick(1.5)
    r.act('Drop')
  }
  r.tick(36)
  r.act('read', 20 + shift)
}
test('2:5 reaction consumes 0.0004000 mol KMnO4 for 20 mL of 0.0500 M oxalic acid', () => {
  approx(endpoint(0.02), 20)
  approx(endpoint(0.018), 22.2222222222)
  approx(endpoint(0.022), 18.1818181818)
  approx(molarity(16), 0.025)
  approx(molarity(25), 0.016)
  for (let i = 0; i < 100; i++) {
    const m = newUnknown()
    assert.ok(m >= 0.018 && m <= 0.022)
    approx(molarity(endpoint(m)), m)
  }
})
test('colours change with equivalence and excess for each unknown', () => {
  for (const m of [0.018, 0.01995, 0.02, 0.022]) {
    const v = endpoint(m)
    assert.equal(colour(v - 0.05, m), 'clear')
    assert.equal(colour(v, m), 'pink')
    assert.equal(colour(v + 0.05, m), 'pink')
    assert.equal(colour(v + 0.1, m), 'overshot')
    assert.equal(colour(v + 2, m), 'overshot')
  }
  assert.ok(fadeTime(0, 0.02) > fadeTime(10, 0.02))
  assert.ok(fadeTime(19.95, 0.02) > fadeTime(10, 0.02))
})
test('concordance includes the exact 0.10 mL boundary and compares nonadjacent trials', () => {
  const pair = (...titres) => bestPair(titres.map((titre) => ({ titre })))
  assert.equal(pair(20), null)
  assert.equal(pair(20, 20.1).concordant, true)
  assert.equal(pair(19.99, 20.1).concordant, false)
  const best = pair(20, 20.2, 19.95)
  assert.deepEqual(best.trials, [1, 3])
  approx(best.mean, 19.975)
})
test('a result must satisfy both the measured-titre calculation and true-value tolerance', () => {
  assert.equal(evaluate(0.02, 20, 0.02).correct, true)
  assert.equal(evaluate(0.02, 20.04, 0.02).correct, true)
  assert.equal(evaluate(0.02, 19.9, 0.02).methodOK, false)
  assert.equal(evaluate(0.02, 20, 0.021).trueOK, false)
  assert.equal(evaluate(0.05, 20, 0.02).correct, false)
  approx(evaluate(0.019, 20, 0.02).accuracy, 95)
})
test('out-of-order rinses, funnel, mistaken readings and cold sample are corrected before proceeding', () => {
  const r = new Experiment(0.02)
  for (let i = 0; i < 3; i++) {
    r.act('item', 'heater')
    assert.equal(r.log.at(-1).code, 'rinse-' + i)
    assert.equal(r.step, i)
    use(r)
  }
  use(r)
  r.act('read', 0)
  assert.equal(r.log.at(-1).code, 'funnel')
  use(r)
  r.act('read', 3)
  assert.equal(r.log.at(-1).code, 'reading')
  r.act('read', r.start)
  use(r, 2)
  r.act('Drop')
  assert.equal(r.log.at(-1).code, 'cold')
  assert.equal(r.drops, 0)
  use(r)
  r.tick(3)
  assert.equal(r.temperature, 55)
  r.tick(1)
  assert.equal(r.temperature, 65)
  assert.equal(r.step, 9)
})
test('open, slow, single, close and mixing work independently of frame rate', () => {
  const r = new Experiment(0.02)
  prepare(r)
  r.act('Drop')
  r.tick(4)
  assert.ok(r.unmixed > 0)
  r.act('Swirl')
  r.tick(2.5)
  assert.equal(r.unmixed, 0)
  r.act('Open')
  for (let i = 0; i < 240; i++) r.tick(1 / 60)
  assert.equal(r.drops, 49)
  r.act('Slow')
  r.tick(1)
  assert.equal(r.drops, 51)
  r.act('Close')
  r.tick(4)
  assert.equal(r.volume, 2.55)
  r.act('read', r.reading)
  assert.equal(r.log.at(-1).code, 'early')
})
test('overshoot is possible, recorded, and retry keeps the unknown', () => {
  const r = new Experiment(0.0198)
  prepare(r)
  r.act('Swirl')
  r.act('Open')
  r.tick(90)
  assert.equal(r.colour, 'overshot')
  assert.equal(r.flow, 'Close')
  assert.equal(r.log.at(-1).code, 'excess')
  r.act('redo')
  assert.equal(r.step, 0)
  assert.equal(r.truth, 0.0198)
  assert.equal(r.volume, 0)
  assert.equal(r.rows.length, 0)
  assert.equal(r.attempt, 2)
})
test('the 30 s hold requires mixing, no new drops, closed tap and continuous swirling', () => {
  const r = new Experiment(0.02)
  prepare(r)
  titrate(r)
  r.tick(29.9)
  assert.equal(r.step, 11)
  r.act('Swirl')
  r.tick(60)
  assert.equal(r.hold, 0)
  r.act('Swirl')
  r.tick(3)
  r.act('Drop')
  assert.equal(r.hold, 0)
  r.tick(30)
  assert.equal(r.step, 11)
  r.tick(2)
  assert.equal(r.step, 12)
  assert.equal(r.hold, 30)
  assert.equal(r.zoom, true)
})
test('two trials populate the table and produce a complete, timestamped result', () => {
  const r = new Experiment(0.02)
  observe(r)
  assert.equal(r.page, 'observations')
  r.act('nextTrial')
  observe(r, 0.04)
  assert.deepEqual(
    r.rows.map((row) => row.titre),
    [20, 20.04],
  )
  assert.equal(r.page, 'calculate')
  r.act('calculate', 0.02)
  assert.equal(r.result.correct, true)
  assert.equal(r.page, 'complete')
  assert.equal(r.log.at(-1).trial, 2)
  assert.ok(
    r.log.every(
      (e, i) => e.sequence === i + 1 && e.runId === r.runId && Number.isFinite(Date.parse(e.at)),
    ),
  )
  assert.equal(r.log.filter((e) => e.action === 'drop').length, 800)
})
test('nonconcordant titres trigger another trial and the closest two are used', () => {
  const r = new Experiment(0.02)
  for (const delta of [-0.05, 0.1, 0.08]) {
    observe(r, delta)
    if (delta !== 0.08) {
      assert.equal(r.page, 'observations')
      r.act('nextTrial')
    }
  }
  assert.equal(r.page, 'calculate')
  assert.deepEqual(r.pair.trials, [2, 3])
  r.act('calculate', 0.05)
  assert.equal(r.result.correct, false)
  assert.equal(r.log.at(-2).code, 'calculation')
})
test('the four-trial limit flags a provisional result if no pair qualifies', () => {
  const r = new Experiment(0.02)
  // Simulate an imported table of outlying readings to exercise this guard.
  r.rows = [{ titre: 19.5 }, { titre: 19.65 }, { titre: 19.8 }]
  observe(r)
  assert.equal(r.page, 'calculate')
  assert.equal(r.pair.concordant, false)
  r.act('nextTrial')
  assert.equal(r.page, 'calculate')
  assert.equal(r.rows.length, 4)
})
test('teacher explains all 13 steps and answers the four preset doubts', async () => {
  assert.equal(steps.length, 13)
  for (const [step, entry] of steps.entries())
    assert.equal(await teacher.answer('Why?', { step }), entry.why)
  assert.equal(questions.length, 4)
  for (const [q, a] of questions) assert.equal(await teacher.answer(q, {}), a)
  assert.match(steps[2].why, /extra, unmeasured moles/)
})
test('concordance with an earlier outlier can resolve on the last allowed reading', () => {
  const r = new Experiment(0.02)
  r.rows = [{ initial: 0, final: 19.8, titre: 19.8 }]
  observe(r, -0.05)
  r.act('nextTrial')
  observe(r, 0.1)
  assert.deepEqual(
    r.rows.map((row) => row.titre),
    [19.8, 19.95, 20.1],
  )
  assert.equal(r.page, 'observations')
  r.act('nextTrial')
  observe(r)
  assert.equal(r.page, 'calculate')
  assert.deepEqual(r.pair.trials, [2, 4])
  approx(r.pair.mean, 19.975)
  r.act('calculate', 0.02)
  assert.equal(r.result.correct, true)
  assert.equal(r.log.at(-1).trial, 4)
})

test('the student must record exactly zero on the first trial, a retry and a repeat', () => {
  const r = new Experiment(0.02)
  const check = () => {
    use(r, 5)
    assert.equal(r.reading, 0)
    assert.equal(r.initial, null)
    for (const input of [0.01, 0.05, -0.01, NaN]) {
      r.act('read', input)
      assert.equal(r.step, 5)
      assert.equal(r.initial, null)
    }
    r.act('read', 0)
    assert.equal(r.initial, 0)
    use(r, 3)
    r.tick(4.01)
  }
  check()
  r.act('Swirl')
  r.act('Open')
  r.tick(97)
  assert.equal(r.overshot, true)
  r.act('redo')
  check()
  titrate(r)
  r.tick(36)
  r.act('read', 20)
  assert.deepEqual(r.rows, [{ initial: 0, final: 20, titre: 20 }])
  r.act('nextTrial')
  check()
})
