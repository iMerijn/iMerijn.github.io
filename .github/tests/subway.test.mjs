import test from 'node:test'
import assert from 'node:assert/strict'
import { newRun, move, step, charge } from '../../subway/run.js'

function advance(run, distance, events = []) {
  while (run.distance < distance && !run.crash) step(run, 1 / 90, (event) => events.push(event))
  return events
}

test('Zonder invoer eindigt de run bij de eerste horde en blijft de uitslag staan', () => {
  const run = newRun()
  advance(run, 40)
  assert.equal(run.crash, 'hurdle')
  assert.equal(Math.floor(run.distance), 32)
  assert.equal(run.coins, 10)
  const snapshot = structuredClone(run)
  advance(run, 80)
  step(run, 0.01, () => assert.fail())
  assert.deepEqual(run, snapshot)
})

test('Introductie is speelbaar met één sprong, één glijbeweging en één baanwissel', () => {
  const run = newRun()
  advance(run, 28)
  assert.ok(move(run, 'up'))
  assert.ok(!move(run, 'up'))
  advance(run, 53)
  move(run, 'down')
  advance(run, 63)
  move(run, 'left')
  assert.ok(!move(run, 'left'))
  const events = advance(run, 113)
  assert.equal(run.crash, null)
  assert.equal(run.x, -1)
  assert.equal(run.coins, charge)
  assert.ok(run.shield && run.boost && run.height > 3)
  assert.ok(events.includes('shield') && events.includes('bounce'))
})

test('Het schild vangt één botsing op en de volgende telt weer', () => {
  const run = newRun()
  run.shield = true
  const events = advance(run, 70)
  assert.ok(events.includes('save'))
  assert.equal(run.shield, false)
  assert.equal(run.crash, 'gate')
})

test('Ook na 10 km ligt er in elke rij een doorgang en blijft het geheugen begrensd', () => {
  const run = newRun()
  const obstacles = new Set(['boxes', 'gate', 'hurdle'])
  const rows = new Map()
  while (run.distance < 10000) {
    run.grace = 1
    step(run, 1 / 60, () => {})
    assert.ok(!run.crash)
    assert.ok(run.items.length < 60)
    for (const item of run.items) {
      if (!obstacles.has(item.kind)) continue
      if (!rows.has(item.at)) rows.set(item.at, new Set())
      rows.get(item.at).add(item.lane)
    }
  }
  assert.ok(rows.size > 400)
  for (const lanes of rows.values()) assert.ok(lanes.size < 3)
  assert.equal(run.speed, 20)
})

test('Een sprong helpt niet tegen een stapel dozen', () => {
  const run = newRun()
  move(run, 'left')
  advance(run, 28)
  move(run, 'up')
  advance(run, 38)
  assert.equal(run.crash, 'boxes')
})
