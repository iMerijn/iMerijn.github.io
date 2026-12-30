import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { newRun, move, step, charge, chaseProgress, chaseTime, magnetTime } from '../../subway/run.js'
import {
  challenge, challengeHash, coach, daily, dailyLength, dailyRecord, endless, practice, result, routeRandom, today,
} from '../../subway/routes.js'
import { newDuel, nextLeg, finishLeg, duelScore, readDuel, raceLabel } from '../../subway/duel.js'
import { ahead, groundAt, maxSpeed, startSpeed, ramp } from '../../subway/course.js'

function advance(run, distance, events = []) {
  while (run.distance < distance && !run.crash) step(run, 1 / 90, (event) => events.push(event))
  return events
}

function laneWith(...items) {
  const run = newRun()
  run.items = items.map(([kind, at, lane = 0]) => ({ kind, lane, at, y: 0 }))
  run.next = 1000
  run.decks = []
  return run
}

test('Tobi blijft weg tot de eerste kleine misser en pakt de speler na de tweede', () => {
  const run = newRun()
  assert.equal(run.speed, startSpeed)
  advance(run, 33)
  assert.equal(run.pressure, 0)
  assert.equal(chaseProgress(run), 0)
  assert.deepEqual(advance(run, 35), ['stumble'])
  assert.ok(run.pressure > chaseTime - 0.1 && run.speed < startSpeed)
  advance(run, 37)
  assert.ok(chaseProgress(run) > 0 && chaseProgress(run) < 1)
  advance(run, 45)
  assert.equal(chaseProgress(run), 1)
  const events = advance(run, 80)
  assert.equal(run.crash, 'gate')
  assert.equal(chaseProgress(run), 1)
  assert.equal(Math.floor(run.distance), 60)
  assert.equal(events.at(-1), 'crash')
  const snapshot = JSON.stringify(run)
  assert.equal(move(run, 'left'), false)
  step(run, 0.01, () => assert.fail())
  assert.equal(JSON.stringify(run), snapshot)
  assert.equal(chaseProgress(newRun()), 0)
})

test('De hoge route beloont springen, glijden en sturen met een magneet en een trampolinesprong', () => {
  const run = newRun()
  advance(run, 29)
  assert.ok(move(run, 'up'))
  assert.ok(!move(run, 'up'))
  advance(run, 55)
  move(run, 'down')
  advance(run, 70)
  move(run, 'left')
  assert.ok(!move(run, 'left'))
  advance(run, 71)
  assert.ok(run.tobiX < 0 && run.tobiX > run.x)
  advance(run, 82)
  assert.ok(run.floor > 1 && run.floor < ramp.rise)
  assert.equal(run.floor, run.height)
  const events = advance(run, 93)
  assert.equal(run.height, ramp.rise)
  assert.equal(run.pressure, 0)
  assert.equal(run.streak, 2)
  assert.ok(run.magnet > magnetTime - 0.25)
  advance(run, 128, events)
  assert.equal(run.crash, null)
  assert.equal(run.x, -1)
  assert.ok(run.boost && run.height > 6)
  assert.ok(events.includes('magnet') && events.includes('bounce'))
  const skip = { ...run, items: structuredClone(run.items) }
  assert.ok(move(run, 'right'))
  advance(run, 145, events)
  const skipped = advance(skip, 145)
  assert.ok(!skipped.includes('hoop'))
  assert.equal(skip.pressure, 0)
  assert.equal(skip.crash, null)
  assert.ok(events.includes('hoop') && events.includes('land'))
  assert.equal(run.floor, 0)
  assert.equal(run.pressure, 0)
  assert.equal(run.coins, skip.coins + 10)
  assert.ok(run.coins >= charge && run.shield)
})

test('De benedenroute is bereikbaar zonder door de steiger te lopen', () => {
  const run = newRun()
  move(run, 'right')
  advance(run, 41)
  move(run, 'left')
  advance(run, 56)
  move(run, 'down')
  advance(run, 68)
  move(run, 'right')
  advance(run, 81)
  move(run, 'up')
  advance(run, 95)
  move(run, 'left')
  advance(run, 101)
  assert.equal(move(run, 'left'), false)
  assert.equal(groundAt(run, -1, 101), ramp.rise)
  advance(run, 104)
  move(run, 'down')
  advance(run, 144)
  assert.equal(run.pressure, 0)
  assert.equal(run.crash, null)
  assert.equal(run.height, 0)
  assert.equal(run.magnet, 0)
})

test('Een frontale botsing met dozen of een bus beëindigt de run direct, ook tijdens een achtervolging', () => {
  for (const kind of ['boxes', 'van']) {
    for (const shield of [true, false]) {
      for (const pressure of [0, 3]) {
        const run = laneWith([kind, 6])
        run.shield = shield
        run.pressure = pressure
        move(run, 'up')
        assert.deepEqual(advance(run, 12), ['crash'])
        assert.equal(run.crash, kind)
        assert.equal(run.pressure, 0)
        assert.equal(chaseProgress(run), 0)
      }
    }
  }
})

test('Bal en bus naderen de speler en kruisen de baan op de geplande afstand', () => {
  const run = laneWith(['ball', 20], ['van', 20, 1])
  for (const item of run.items) {
    assert.ok(ahead(item, 0) > 20)
    assert.equal(ahead(item, 20), 0)
    assert.ok(ahead(item, 21) < -1)
  }
  assert.ok(advance(run, 21).includes('stumble'))
  assert.ok(run.pressure > 0)
})

test('Het schild vangt één lichte botsing op zonder achtervolging', () => {
  const run = newRun()
  run.shield = true
  const events = advance(run, 45)
  assert.ok(events.includes('save'))
  assert.equal(run.shield, false)
  assert.equal(chaseProgress(run), 0)
  assert.equal(run.pressure, 0)
  advance(run, 65, events)
  assert.equal(run.crash, null)
  assert.ok(run.pressure > 0)
  assert.equal(events.filter((x) => x === 'stumble').length, 1)
})

test('Tobi verdwijnt na vijf seconden zonder tweede misser en kan daarna terugkomen', () => {
  const run = laneWith(['hurdle', 5], ['gate', 124])
  advance(run, 5)
  assert.ok(run.pressure > 0)
  for (let n = 0; n < 432; n++) step(run, 1 / 90, () => {})
  assert.ok(chaseProgress(run) > 0 && chaseProgress(run) < 1)
  for (let n = 0; n < 20; n++) step(run, 1 / 90, () => {})
  assert.equal(run.pressure, 0)
  assert.equal(chaseProgress(run), 0)
  assert.deepEqual(advance(run, 126), ['stumble'])
  assert.equal(run.crash, null)
})

test('Met de trampoline schud je Tobi direct af', () => {
  const run = newRun()
  advance(run, 29)
  move(run, 'up')
  advance(run, 68)
  assert.ok(run.pressure > 0)
  move(run, 'left')
  advance(run, 116)
  assert.ok(run.pressure > 0)
  advance(run, 119)
  assert.ok(run.boost)
  assert.equal(run.pressure, 0)
  assert.equal(chaseProgress(run), 0)
  assert.equal(run.crash, null)
})

test('Omlaag breekt een sprong af en een nét te vroege sprong wordt bij de landing uitgevoerd', () => {
  const run = laneWith(['gate', 9])
  move(run, 'up')
  advance(run, 5)
  move(run, 'down')
  advance(run, 10)
  assert.equal(run.height, 0)
  assert.ok(run.slide)
  assert.equal(run.streak, 1)
  move(run, 'up')
  assert.equal(run.slide, 0)
  advance(run, 20)
  assert.equal(move(run, 'up'), false)
  assert.ok(run.buffer > 0)
  const events = advance(run, 23)
  assert.deepEqual(events, ['land', 'up'])
  assert.ok(run.velocity > 0 && run.air)
})

test('Drie stunts verdubbelen munten tot een misser, de magneet trekt ook uit andere banen', () => {
  const run = laneWith(
    ['hurdle', 8],
    ['gate', 28],
    ['ball', 48],
    ['coin', 51],
    ['magnet', 52],
    ['coin', 55, -1],
    ['gate', 68],
    ['coin', 72, 1],
  )
  for (const [at, direction] of [
    [2, 'up'],
    [22, 'down'],
    [42, 'up'],
  ]) {
    advance(run, at)
    move(run, direction)
  }
  advance(run, 57)
  assert.equal(run.streak, 3)
  assert.equal(run.coins, 4)
  advance(run, 76)
  assert.equal(run.longest, 3)
  assert.equal(run.streak, 0)
  assert.equal(run.coins, 5)
  assert.ok(run.pressure)
  advance(run, 182)
  assert.equal(run.magnet, 0)
})

test('De geoefende speler krijgt verschillende openingsacties en gespiegelde schansen', () => {
  const variants = [0.1, 0.51, 0.88].map((n) => newRun(() => n, true))
  assert.equal(new Set(variants.map((r) => r.decks[0].lane)).size, 2)
  assert.equal(new Set(variants.map((r) => r.items.find((i) => i.lane === 0 && i.at === 35).kind)).size, 3)
})

function followCoins(run, seed) {
  const done = new Set()
  let changes = 0,
    stunts = 0
  const clean = (event) => {
    assert.ok(
      !['crash', 'save', 'stumble'].includes(event),
      event + ' op ' + Math.round(run.distance) + ' m, route ' + seed,
    )
    if (event === 'trick') stunts++
  }
  while (run.distance < 10000 && !run.crash && !run.finished) {
    let next
    for (const item of run.items) {
      if (item.kind === 'coin' && item.at > run.distance + 1.6 && (!next || item.at < next.at)) next = item
    }
    if (next && next.lane !== run.lane && next.at < run.distance + run.speed * 0.315) {
      assert.ok(move(run, next.lane > run.lane ? 'right' : 'left'))
      changes++
    }
    const obstacle = run.items.find(
      (item) =>
        item.lane === run.lane &&
        !item.passed &&
        item.at > run.distance &&
        item.at - run.distance <= run.speed * 0.306 + 0.52 &&
        ['ball', 'hurdle', 'gate'].includes(item.kind),
    )
    if (obstacle && !done.has(obstacle)) {
      done.add(obstacle)
      assert.ok(move(run, obstacle.kind === 'gate' ? 'down' : 'up'))
    }
    for (let i = 0; i < 3; i++) step(run, 1 / 90, clean)
    assert.ok(run.items.length < 85 && run.decks.length <= 2)
    assert.equal(run.pressure, 0)
    assert.equal(chaseProgress(run), 0)
  }
  return { changes, stunts }
}

test('Volg het muntspoor op topsnelheid met echte stuur-, spring- en glijacties', () => {
  for (let seed = 1; seed <= 8; seed++) {
    let state = seed
    const run = newRun(
      () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296,
      seed % 2 === 0,
    )
    const { changes, stunts } = followCoins(run, seed)
    assert.ok(changes > 180 && stunts > 140)
    assert.equal(run.crash, null)
    assert.equal(run.speed, maxSpeed)
  }
})

test('De pagina laadt het lokale beeldmerk en alle spelmodules met de Pages-versie', () => {
  const read = (file) => readFileSync(new URL('../../subway/' + file, import.meta.url), 'utf8')
  const html = read('index.html')
  assert.match(html, /id="brand" src="\.\/exit-toys\.svg\?v=dev"/)
  assert.match(read('exit-toys.svg'), /#638C1C/i)
  const { imports } = JSON.parse(html.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1])
  for (const name of ['game.js', ...Object.keys(imports)]) {
    for (const [, path] of read(name).matchAll(/from ['"](\.\/[^'"]+)['"]/g)) {
      if (!path.includes('vendor/')) assert.equal(imports[path], path + '?v=dev')
    }
  }
})

test('Dagrit wisselt om lokale middernacht en alle drie sterren zijn op elke geteste route haalbaar', () => {
  assert.equal(today(new Date('2026-03-29T21:59Z')), '2026-03-29')
  assert.equal(today(new Date('2026-03-29T22:00Z')), '2026-03-30')
  const seeds = new Set()
  for (let d = 0; d < 60; d++) {
    const route = daily(today(new Date(Date.UTC(2026, 9, d))))
    seeds.add(route.seed)
    const run = newRun(routeRandom(route.seed), route.veteran, route)
    followCoins(run, route.date)
    assert.equal(run.finished, true)
    assert.equal(run.distance, dailyLength)
    assert.equal(result(run).stars, 3)
    assert.equal(move(run, 'up'), false)
    step(run, 1, () => assert.fail('Na de finish moet het spel stilstaan'))
  }
  assert.equal(seeds.size, 60)
})

test('Dagrit combineert geen losse doelen en bewaart de beste echte poging', () => {
  const date = '2026-12-25'
  const finish = { distance: dailyLength, coins: 120, hoops: 1 }
  let scores = dailyRecord(null, date, finish)
  scores = dailyRecord(scores, date, { ...finish, coins: 80, hoops: 3 })
  scores = dailyRecord(scores, date, { ...finish, distance: dailyLength - 1, coins: 270, hoops: 3 })
  assert.deepEqual(scores[date], { meters: 600, stars: 2, coins: 120, hoops: 1 })
  scores = dailyRecord(scores, date, { ...finish, coins: 101, hoops: 2 })
  assert.equal(scores[date].stars, 3)
  assert.deepEqual(dailyRecord({ [date]: null, x: -1 }), {})
})

test('De oefenbaan blijft spelen na missers en de instructies geven een foutloze route', () => {
  for (const follow of [true, false]) {
    const run = newRun(routeRandom(practice.seed), false, practice)
    for (let i = 0; i < 2500 && !run.finished; i++) {
      if (follow && i % 12 === 0) {
        const action = coach(run)
        if (action) move(run, action)
      }
      step(run, 1 / 90, () => {})
    }
    assert.equal(run.finished, true)
    assert.equal(run.mistakes === 0, follow)
    assert.equal(run.crash, null)
    if (follow) assert.ok(run.hoops >= 1)
  }
})

test('Duellink reproduceert ook de start van een beginner en weigert ongeldige doelen', () => {
  for (const best of [0, 900]) {
    const route = endless(best)
    const rival = challenge(challengeHash(route, 314.99))
    assert.equal(rival.target, 314)
    const start = (r) => newRun(routeRandom(r.seed), r.veteran, r).items
    assert.deepEqual(start(rival), start(route))
  }
  for (const hash of ['#race=-1-1-9', '#race=zzzzzzz-0-9', '#race=1-3-9', '#race=a-0-0', '#race=a-1-1.5'])
    assert.equal(challenge(hash), null)
})

test('Parkduel wisselt de startspeler en geeft beide spelers per ronde dezelfde volledige route', () => {
  for (const kind of ['short', 'long', 'series']) {
    let duel = newDuel(kind, 0xfffedabc)
    const players = [], courses = [], distances = []
    while (nextLeg(duel)) {
      const leg = nextLeg(duel)
      const run = newRun(routeRandom(leg.seed), leg.veteran, leg)
      players.push(leg.player)
      courses.push(leg.seed)
      distances.push(leg.end)
      const before = JSON.stringify(run.items)
      const { changes, stunts } = followCoins(run, leg.seed)
      assert.ok(run.finished)
      if (leg.rival) {
        const first = newRun(routeRandom(courses.at(-2)), true, leg)
        assert.equal(JSON.stringify(first.items), before)
        assert.deepEqual(followCoins(first, leg.seed), { changes, stunts })
        assert.deepEqual(leg.rival, { meters: leg.end, coins: run.coins, hoops: run.hoops })
      }
      duel = finishLeg(duel, run)
      if (nextLeg(duel)) assert.deepEqual(readDuel(JSON.parse(JSON.stringify(duel))), duel)
    }
    assert.deepEqual(players, kind === 'series' ? [1, 2, 2, 1, 1, 2] : [1, 2])
    assert.deepEqual(distances, kind === 'series' ? [300, 300, 450, 450, 600, 600] : kind === 'long' ? [600, 600] : [300, 300])
    assert.equal(new Set(courses).size, players.length / 2)
    assert.equal(duelScore(duel).won, 0)
    assert.equal(readDuel(duel), null)
  }
})

test('Afstand beslist een Parkduel, daarna munten en ringen. Een ronde kan ook gelijk eindigen', () => {
  let duel = newDuel('series', 0)
  const add = (distance, coins, hoops) => { duel = finishLeg(duel, { distance, coins, hoops, crash: 'gate' }) }
  add(91.4, 33, 2)
  assert.equal(duelScore(duel).won, null)
  assert.equal(raceLabel(nextLeg(duel), 90, 34, 3), 'Doel 91 m')
  assert.equal(raceLabel(nextLeg(duel), 91, 33, 2), 'Gelijk')
  assert.equal(raceLabel(nextLeg(duel), 92, 0, 0), 'Voorbij!')
  add(90.8, 41, 3)
  add(201, 57, 0)
  add(201, 56, 2)
  add(170, 45, 2)
  add(170, 45, 1)
  assert.deepEqual(duelScore(duel).points, [2, 1])
  assert.equal(duelScore(duel).won, 1)
  assert.equal(finishLeg(duel, { distance: 45, coins: 3, hoops: 0, crash: 'boxes' }), duel)
})

test('Beschadigde tussenstanden en onafgemaakte beurten tellen niet mee bij een duel', () => {
  const match = newDuel('short', 42)
  for (const state of [null, 8, [], match, { kind: 'test', seed: 1, turns: [] },
    { ...match, turns: [{}] }, { ...match, turns: [{ meters: 301, coins: 2, hoops: 2 }] },
    { ...match, turns: [{ meters: 78, coins: -1, hoops: 0 }] }]) assert.equal(readDuel(state), null)
  assert.equal(finishLeg(match, { distance: 0, coins: 0, hoops: 0 }), match)
  assert.throws(() => newDuel('long', -1))
})
