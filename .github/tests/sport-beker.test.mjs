import test from 'node:test'
import assert from 'node:assert/strict'
import { ids, matchLink, Scores } from '../../sport/series.js'
import { Trampoline } from '../../sport/trampoline.js'
import { Penalties, flight, wallDepth } from '../../sport/voetbal.js'
import { Hoops } from '../../sport/basketbal.js'
import { Pool, rotate } from '../../sport/zwembad.js'

const dt = 1 / 120
function until(game, done) {
  for (let i = 0; i < 600 && !done(); i++) game.update(dt)
  assert.ok(done(), game.id + ' ' + game.level + ' ' + game.number)
}

test('Beker · geldige levels, losse records en geen punten in de vierkamp', () => {
  const values = new Map()
  const scores = new Scores(() => ({ getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) }))
  for (const id of ids) {
    for (const level of [1, 2, 3]) {
      assert.deepEqual(matchLink('#' + id + '/beker/' + level), { id, level })
      assert.equal(scores.earn(id, level, 2), 2)
      assert.equal(scores.earn(id, level, 1), 0)
      assert.equal(scores.earn(id, level, 3), 1)
      assert.equal(scores.earn(id, level, 4), 0)
    }
  }
  assert.equal(scores.cupTotal(), 36)
  assert.equal(scores.summary('2027-01-02').count, 0)
  for (const path of ['4', '3/1', '2.3', '02', '-1', ''])
    assert.deepEqual(matchLink('#voetbal/beker/' + path), { id: 'voetbal' })
})

test('Salto Show · de loslaatpiep wacht op de gevraagde dubbele salto', () => {
  const signals = []
  const g = new Trampoline('2027-01-02', (name) => signals.push(name))
  g.index = 2
  g.reset()
  g.spin(g.target)
  until(g, () => g.progress > 1)
  assert.equal(g.onTarget, false)
  assert.deepEqual(signals, ['jump'])
  until(g, () => g.onTarget)
  assert.deepEqual(signals, ['jump', 'zone'])
  g.spin(0)
  until(g, () => g.phase === 'feedback')
  assert.ok(g.score >= 250)
})

test('Salto Show · alle wisselsprongen lukken na een reactietijd van 350 ms', () => {
  for (const level of [1, 2, 3]) {
    const g = new Trampoline('beker' + level, undefined, level)
    for (let i = 0; i < 3; i++) {
      const first = g.target
      g.spin(first)
      if (g.reverse) {
        until(g, () => g.waiting)
        g.spin(first)
        for (let j = 0; j < 42; j++) g.update(dt)
        assert.ok(g.waiting && g.target === -first)
        g.spin(g.target)
      }
      until(g, () => g.progress >= g.request)
      g.spin(0)
      until(g, () => g.results.length > i)
      assert.equal(g.results[i], 1)
      until(g, () => g.phase !== 'feedback')
    }
    assert.equal(g.phase, 'done')
    assert.equal(g.score, 3)
  }
  const missed = new Trampoline('beker2', undefined, 2)
  missed.spin(missed.target)
  until(missed, () => missed.phase === 'feedback')
  assert.equal(missed.score, 0)
})

test('Doelstrijd · hoge bal binnen bereik is geen gegarandeerd doelpunt', () => {
  const g = new Penalties('2026-03-11')
  g.aim(0, 2.45)
  g.phaseOffset = -flight * 1.2
  g.kick()
  until(g, () => g.phase === 'feedback')
  assert.ok(g.jump > 0.4)
  assert.equal(g.outcome, 'save')
  assert.equal(g.score, 0)
})

test('Doelstrijd · scoor in alle levels door een vrije opening, ook tussen bewegende poppen', () => {
  for (const level of [1, 2, 3]) {
    const g = new Penalties('beker' + level, undefined, level)
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 1200; j++) {
        const star = g.starAt(g.time + flight)
        g.aim(star.x, star.y)
        g.curl = g.gate ? -g.side : 0
        if (
          (!g.gate || g.inGate(g.gateAt(g.time + wallDepth * flight))) &&
          Math.abs(g.keeperAt(g.time + flight) - g.x) > 1.48
        )
          break
        g.update(dt)
      }
      g.kick()
      until(g, () => g.phase === 'feedback')
      assert.equal(g.outcome, 'goal')
      assert.equal(g.through, level > 1)
      assert.equal(g.score, i + 1)
      until(g, () => g.phase !== 'feedback')
    }
    assert.equal(g.phase, 'done')
  }
})

test('Doelstrijd · de bal moet echt door de ring én in het doel', () => {
  const g = new Penalties('beker2', undefined, 2)
  g.aim(-g.side * 2.7, 2.4)
  g.kick()
  until(g, () => g.phase === 'feedback')
  assert.equal(g.outcome, 'goal')
  assert.equal(g.score, 0)
  assert.equal(g.attempts[0].text, 'Ring gemist')
})

test('Doelstrijd · een recht schot door de ring mist het gevraagde effect in level twee', () => {
  const g = new Penalties('beker2', undefined, 2)
  g.aim(g.gate.x / wallDepth, g.targetY)
  until(g, () => Math.abs(g.keeperAt(g.time + flight) - g.x) > 1.6)
  assert.ok(g.needsCurl && g.inGate())
  g.kick()
  until(g, () => g.phase === 'feedback')
  assert.equal(g.outcome, 'goal')
  assert.equal(g.through, true)
  assert.equal(g.score, 0)
  assert.equal(g.attempts[0].text, 'Doelpunt zonder effect')
})

test('Basket Blitz · elk bekerschot is met hele stappen op de pijltjes te scoren', () => {
  const keys = [
    [
      [-10, 1],
      [-11, 1],
      [18, 5],
    ],
    [
      [10, 7],
      [6, 8],
      [7, 2],
    ],
    [
      [12, 12],
      [11, 4],
      [0, 10],
    ],
  ]
  for (const level of [1, 2, 3]) {
    const g = new Hoops('beker' + level, undefined, level)
    for (const [x, y] of keys[level - 1]) {
      g.aim(g.vx + x * 0.045, g.height + y * 0.045)
      const before = { ...g.ball }
      const predicted = g.guide()
      assert.deepEqual(g.ball, before)
      assert.equal(g.touchedBoard, false)
      g.shoot()
      until(g, () => g.phase === 'feedback')
      assert.equal(g.results.at(-1), 1)
      if (level === 2) assert.ok(g.touchedBoard && predicted.some((p) => p.banked))
      if (level === 1) assert.ok(!g.touchedBoard && !g.touchedRim)
      const last = predicted.at(-1)
      assert.ok(Math.abs(last.x - g.ball.x) < 1e-6 && Math.abs(last.y - g.ball.y) < 1e-6)
      until(g, () => g.phase !== 'feedback')
    }
    assert.equal(g.score, 3)
  }
})

test('Basket Blitz · de bewegende ring volgt de klok en maakt het moment van gooien belangrijk', () => {
  const scores = []
  for (const wait of [0, 36]) {
    const g = new Hoops('beker3', undefined, 3)
    const start = g.hoop.y
    for (let i = 0; i < wait; i++) g.update(dt)
    assert.equal(start === g.hoop.y, wait === 0)
    g.aim(g.vx + 12 * 0.045, g.height + 12 * 0.045)
    g.shoot()
    until(g, () => g.phase === 'feedback')
    scores.push(g.score)
  }
  assert.deepEqual(scores, [1, 0])
})

test('Waterwissel · vaste buizen, gekoppelde paren, terugdraaien en herstel kosten geen extra zetten', () => {
  const g = new Pool('beker3', undefined, 3)
  const { tiles, locked, pairs } = g.board
  const [a, b] = pairs[0]
  const before = tiles.slice()
  g.turn(locked[0])
  assert.equal(g.history.length, 0)
  g.turn(a)
  assert.equal(tiles[a], rotate(before[a]))
  assert.equal(tiles[b], rotate(before[b], -1))
  assert.equal(g.history.length, 1)
  g.undo()
  assert.deepEqual(tiles, before)
  g.guide()
  g.turn(b, -1)
  const beforeReset = tiles.slice()
  g.restart()
  assert.deepEqual(g.board.tiles, before)
  assert.ok(g.helped)
  g.undo()
  assert.equal(g.history.length, 1)
  assert.deepEqual(g.board.tiles, beforeReset)
  g.undo()
  assert.deepEqual(g.board.tiles, before)
})

test('Waterwissel · negen bekerpuzzels met alle sterren binnen de zettenlimiet', () => {
  for (const level of [1, 2, 3]) {
    const g = new Pool('beker' + level, undefined, level)
    for (let i = 0; i < 3; i++) {
      const par = g.board.par
      assert.equal(g.leak.index, g.board.start)
      if (level === 3) {
        for (let j = 0; j <= par; j++) g.turn(g.board.start)
        assert.ok(g.overBudget)
        g.restart()
      }
      for (let j = 0; j < par && g.phase === 'ready'; j++) {
        g.guide()
        assert.ok(g.hint)
        g.turn(g.hint.index)
      }
      assert.equal(g.phase, 'feedback')
      assert.equal(g.leak, null)
      assert.equal(g.stars, 3)
      assert.equal(g.score, i + 1)
      until(g, () => g.phase !== 'feedback')
      assert.equal(g.previous, null)
    }
    assert.equal(g.phase, 'done')
  }
})

test('Salto Show · het maximale deelbare doel is ook echt te halen', () => {
  const jump = new Trampoline('2027-01-02')
  for (const turns of [2, 2, 3, 3, 3, 3]) {
    jump.spin(jump.target)
    until(jump, () => jump.progress >= turns - 0.01 || jump.phase !== 'flying')
    jump.spin(0)
    until(jump, () => jump.phase !== 'flying')
    until(jump, () => jump.phase !== 'feedback')
  }
  assert.equal(jump.score, 2550)
  assert.equal(matchLink('#trampoline/' + jump.date + '/' + jump.score).target, 2550)
  const lesson = jump.rehearse(3)
  assert.equal(lesson.chain, 3)
  assert.equal(lesson.duration, 2.49)
  lesson.spin(lesson.target)
  lesson.spin(0)
  until(lesson, () => lesson.phase === 'done')
  assert.equal(lesson.results.length, 1)
  assert.equal(jump.results.length, 6)
  assert.equal(jump.score, 2550)
  assert.equal(jump.rehearse(6), null)
  assert.equal(lesson.rehearse(0), null)
})

test('Oefenen · bewaar vizier, effect, werpboog en wind per poging', () => {
  for (const g of [new Penalties('beker2', undefined, 2), new Hoops('2027-02-11')]) {
    const aims = []
    while (g.phase !== 'done') {
      if (g.kick) {
        g.aim(g.targetX, g.targetY)
        g.curl = -g.side
        g.kick()
      } else {
        g.aim(3 + g.index * 0.12, 4.7 + g.index * 0.05)
        g.shoot()
      }
      aims.push([g.saveAim(), g.wind])
      until(g, () => g.phase === 'feedback')
      until(g, () => g.phase !== 'feedback')
    }
    for (const [i, [aim, wind]] of aims.entries()) {
      const rep = g.rehearse(i)
      assert.equal(rep.index, i)
      assert.equal(rep.level, g.level)
      assert.equal(rep.wind, wind)
      assert.deepEqual(rep.saveAim(), aim)
    }
  }
})
