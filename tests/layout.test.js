import test from 'node:test'
import assert from 'node:assert/strict'
import { benches, counters, DOOR, duration, entry, move, nearDoor, spawn } from '../src/lab/layout.js'

test('desktop, tablet and phone starts have an unobstructed door prompt', () => {
  for (const aspect of [2.5, 1.8, 1, 0.72, 0.49, 0.35]) {
    const p = spawn(aspect)
    assert.ok(nearDoor(p))
    assert.ok(!nearDoor({ ...p, yaw: Math.PI }))
    assert.ok(!nearDoor({ ...p, x: 5 }))
    assert.ok(!nearDoor({ ...p, z: 5.1 }))
  }
})

test('closed doors and corridor edges block large movement steps', () => {
  const p = spawn(2)
  move(p, 0, -20, false)
  assert.ok(p.z >= 0.399)
  move(p, 0, 20, false)
  assert.ok(p.z <= 5.11)
  move(p, 0, -3, false)
  move(p, -20, 0, false)
  assert.ok(p.x >= -8.11 && p.x < -8)
  move(p, 22, 0, false)
  assert.ok(p.x <= 8.11 && p.x > 8)
  move(p, 0, -30, false)
  assert.ok(p.z > -1.21)
})

test('door animation eases open before crossing and ends in the centre aisle', () => {
  const start = { ...spawn(0.49), x: 1, yaw: Math.PI * 2 + 0.1 }
  let angle = 0
  for (let i = 0; i <= 460; i++) {
    const pose = entry(i / 100, start)
    assert.ok(pose.angle >= angle && pose.angle <= Math.PI / 2)
    assert.ok(pose.angle - angle < 0.012)
    if (pose.z <= 0.31) assert.ok(DOOR * (1 - Math.cos(pose.angle)) > 0.31)
    angle = pose.angle
  }
  const end = entry(duration, start)
  assert.equal(end.angle, Math.PI / 2)
  assert.equal(end.x, 0)
  assert.ok(end.z < -2)
  assert.equal(end.reach, 0)
})

test('all work islands block movement on four sides, without sticking to edges', () => {
  for (const { x, z, w, d } of benches) {
    for (const side of [-1, 1]) {
      const p = { x: x + side * (w / 2 + 0.67), z }
      move(p, -side * 10, 0, true)
      assert.ok((p.x - x) * side > w / 2 + 0.3)
      move(p, -side, 0.35, true)
      assert.ok(p.z > z + 0.34)
      const q = { x, z: z + side * (d / 2 + 0.67) }
      move(q, 0, -side * 10, true)
      assert.ok((q.z - z) * side > d / 2 + 0.3)
    }
  }
})

test('open doors allow a round trip, worktops and door leaves stay solid', () => {
  const p = spawn(2)
  move(p, 0, -30, true)
  const back = counters[2]
  assert.ok(p.z > back.z + back.d / 2 + 0.3 && p.z < -11.7)
  move(p, 0, 11, true)
  move(p, 4, 0, true)
  assert.ok(p.x < DOOR - 0.36)
  move(p, -p.x, 8, true)
  assert.ok(p.z > 5)
})
