import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { newRun, move, step, charge, chaseTime, startSpeed, maxSpeed } from '../../subway/run.js'

function advance(run, distance, events = []) {
  while (run.distance < distance && !run.crash) step(run, 1 / 90, (event) => events.push(event))
  return events
}

test('Bij de eerste botsing loopt Tobi in, bij de tweede pakt hij de speler', () => {
  const run = newRun()
  assert.equal(run.speed, 16)
  advance(run, 37)
  const initialGap = run.gap
  assert.deepEqual(advance(run, 39), ['stumble'])
  assert.ok(run.pressure > chaseTime - 0.1 && run.speed < startSpeed)
  advance(run, 50)
  assert.ok(run.gap < initialGap - 1)
  const events = advance(run, 80)
  assert.equal(run.crash, 'gate')
  assert.equal(Math.floor(run.distance), 68)
  assert.equal(run.coins, 15)
  assert.equal(events.at(-1), 'crash')
  const snapshot = structuredClone(run)
  assert.equal(move(run, 'left'), false)
  step(run, 0.01, () => assert.fail())
  assert.deepEqual(run, snapshot)
})

test('Introductie is speelbaar met één sprong, één glijbeweging en één baanwissel', () => {
  const run = newRun()
  advance(run, 27)
  assert.ok(move(run, 'up'))
  assert.ok(!move(run, 'up'))
  advance(run, 57)
  move(run, 'down')
  advance(run, 75)
  move(run, 'left')
  assert.ok(!move(run, 'left'))
  advance(run, 76)
  assert.ok(run.tobiX < 0 && run.tobiX > run.x)
  const events = advance(run, 136)
  assert.equal(run.crash, null)
  assert.equal(run.pressure, 0)
  assert.equal(run.x, -1)
  assert.ok(run.tobiX < -0.99)
  assert.equal(run.coins, charge)
  assert.ok(run.shield && run.boost && run.height > 3)
  assert.ok(events.includes('shield') && events.includes('bounce'))
  advance(run, 151)
  assert.ok(run.coins > charge)
  assert.equal(run.pressure, 0)
})

test('Het schild vangt een botsing op zonder Tobi dichterbij te laten komen', () => {
  const run = newRun()
  run.shield = true
  const events = advance(run, 70)
  assert.ok(events.includes('save'))
  assert.equal(run.shield, false)
  assert.equal(run.crash, null)
  assert.ok(run.pressure > 0)
  assert.equal(events.filter((x) => x === 'stumble').length, 1)
})

test('Na vijf seconden zonder nieuwe botsing ben je Tobi weer voor', () => {
  const run = newRun()
  advance(run, 45)
  assert.ok(run.pressure > 0)
  move(run, 'left')
  advance(run, 127)
  assert.equal(run.pressure, 0)
  assert.equal(run.crash, null)
  assert.ok(run.gap > 2)
})

test('Met de trampoline schud je Tobi direct af', () => {
  const run = newRun()
  advance(run, 32)
  move(run, 'up')
  advance(run, 75)
  assert.ok(run.pressure > 0)
  move(run, 'left')
  advance(run, 127)
  assert.ok(run.pressure > 0)
  advance(run, 130)
  assert.ok(run.boost)
  assert.equal(run.pressure, 0)
  assert.equal(run.crash, null)
})

test('Een sprong helpt niet tegen een stapel dozen', () => {
  const run = newRun()
  move(run, 'left')
  advance(run, 33)
  move(run, 'up')
  assert.ok(advance(run, 41).includes('stumble'))
})

test('Een speler kan ook op topsnelheid alle rijen 10 km lang zonder botsingen passeren', (t) => {
  let seed = 374
  t.mock.method(Math, 'random', () => (seed = (seed * 16807) % 2147483647) / 2147483647)
  const run = newRun()
  let last = 0,
    count = 0
  while (run.distance < 10000) {
    const next = run.items.find((item) => item.kind !== 'coin' && item.at > last)
    assert.ok(next)
    if (next.at - run.distance < 14) {
      const row = run.items.filter((item) => item.at === next.at && item.kind !== 'bounce')
      const lane = [0, -1, 1].find((x) => row.every((item) => item.lane !== x))
      assert.notEqual(lane, undefined)
      while (lane !== run.lane) assert.ok(move(run, lane < run.lane ? 'left' : 'right'))
      last = next.at
      count++
    }
    step(run, 1 / 90, (event) => assert.ok(['coin', 'shield', 'bounce'].includes(event), event))
    assert.ok(run.items.length < 55)
    assert.equal(run.crash, null)
  }
  assert.ok(count > 340)
  assert.equal(run.speed, maxSpeed)
  assert.equal(maxSpeed, 30)
})

test('De pagina laadt het lokale beeldmerk en alle spelmodules met de Pages-versie', () => {
  const read = (file) => readFileSync(new URL('../../subway/' + file, import.meta.url), 'utf8')
  const html = read('index.html')
  assert.match(html, /id="brand" src="\.\/exit-toys\.svg\?v=dev"/)
  assert.match(read('exit-toys.svg'), /#638C1C/i)
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1])
  for (const name of ['game.js', 'run.js', 'park.js', 'actors.js', 'models.js', 'scenery.js']) {
    for (const [, path] of read(name).matchAll(/from ['"](\.\/[^'"]+)['"]/g)) {
      if (!path.includes('vendor/')) assert.equal(imports[path], path + '?v=dev')
    }
  }
})
