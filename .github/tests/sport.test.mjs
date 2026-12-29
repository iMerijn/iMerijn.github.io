import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { day, key, Scores, ids, sports, medal, readScore, matchLink, newSeries } from '../../sport/series.js'
import { Trampoline } from '../../sport/trampoline.js'
import { Penalties, flight } from '../../sport/voetbal.js'
import { Hoops, origin, gravity } from '../../sport/basketbal.js'
import { Pool, rotate, flow, adjustment } from '../../sport/zwembad.js'

const date = '2026-12-29'
const step = 1 / 120
function advance(round) {
  const phase = round.phase
  for (let i = 0; i < 500; i++) {
    round.update(step)
    if (round.phase !== phase) return
  }
  assert.fail('Geen overgang na ' + phase)
}

test('Sportdag · de datum wisselt om middernacht in Nederland, ook in de zomertijd', () => {
  assert.equal(day(new Date('2026-06-07T21:59:59Z')), '2026-06-07')
  assert.equal(day(new Date('2026-06-07T22:00:00Z')), '2026-06-08')
  assert.equal(day(new Date('2026-12-28T23:00:00Z')), date)
})

test('Sportdag · één record per onderdeel, nulpunten tellen en een oude ronde wist vandaag niet', () => {
  const map = new Map()
  const scores = new Scores(() => ({ getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) }))
  assert.equal(scores.summary(date).next, 'trampoline')
  assert.equal(scores.save('trampoline', date, 0, date), false)
  assert.equal(scores.save('voetbal', date, 1300, date), true)
  scores.save('voetbal', date, 1000, date)
  scores.save('voetbal', '2026-12-28', 1500, date)
  assert.deepEqual(scores.get('voetbal', date), { best: 1500, today: 1300 })
  assert.equal(scores.summary(date).count, 2)
  assert.equal(scores.summary(date).next, 'basketbal')
  assert.equal(scores.summary(date).medals, 3)
  assert.equal(scores.summary('2026-12-30').count, 0)
  assert.deepEqual([...map.keys()], [key + '.trampoline', key + '.voetbal'])
  for (const id of ids) scores.save(id, date, sports[id].goals[2], date)
  assert.equal(scores.summary(date).medals, 12)
})

test('Sportdag · geblokkeerde of beschadigde opslag staat geen ronde in de weg', () => {
  const blocked = () => {
    throw Error('Niet beschikbaar')
  }
  for (const getStorage of [blocked, () => ({ getItem: () => null, setItem: blocked })]) {
    const scores = new Scores(getStorage)
    scores.save('zwembad', date, 1400, date)
    assert.equal(scores.get('zwembad', date).best, 1400)
    assert.equal(scores.offline, true)
  }
  for (const raw of [null, 'null', '{', '{"best":-5}', '{"best":"300"}', '{"best":1e16}'])
    assert.deepEqual(readScore(raw, date), { best: null, today: null })
})

test('Sportdag · iedere speler krijgt dezelfde reeks, ongeacht wachttijd en eerdere pogingen', () => {
  for (const Game of [Trampoline, Penalties, Hoops, Pool]) {
    const a = new Game(date),
      b = new Game(date)
    for (let i = 0; i < sports[a.id].stages; i++) {
      for (let j = 0; j < 320; j++) a.update(step)
      a.index = b.index = i
      a.chain = i
      a.reset()
      b.reset()
      for (const prop of ['target', 'request', 'targetX', 'targetY', 'wall', 'hoop', 'wind', 'star', 'board']) {
        assert.deepEqual(a[prop], b[prop], prop)
      }
    }
  }
})

test('Trampoline · een tik is geen salto, een misser verbreekt de reeks en loslaten remt af', () => {
  const r = new Trampoline(date)
  r.spin(1)
  r.update(step)
  r.spin(0)
  advance(r)
  assert.equal(r.score, 0)
  advance(r)
  r.spin(-1)
  for (let i = 0; i < 92; i++) r.update(step)
  const prediction = r.stop
  r.spin(0)
  advance(r)
  assert.ok(Math.abs(prediction - r.angle) < 0.002)
  assert.equal(r.chain, 1)
  advance(r)
  r.spin(1)
  for (let i = 0; i < 140; i++) r.update(step)
  r.spin(0)
  advance(r)
  assert.equal(r.chain, 0)
})

test('Doelstrijd · keeper, lat, uit en trainingspop zijn verschillende uitkomsten', () => {
  for (const [x, y, outcome] of [
    [0, 1, 'save'],
    [3, 1, 'post'],
    [2, 2.61, 'post'],
    [3.4, 1, 'miss'],
  ]) {
    const r = new Penalties(date)
    r.phaseOffset = -flight * 1.2
    r.aim(x, y)
    r.kick()
    r.aim(2, 2)
    advance(r)
    assert.equal(r.outcome, outcome)
    assert.equal(r.score, 0)
  }
  const r = new Penalties(date)
  r.index = 3
  r.reset()
  r.aim(r.targetX, r.targetY)
  assert.equal(r.hitWall(), true)
  r.curl = 1
  assert.equal(r.hitWall(), false)
  r.curl = 0
  r.kick()
  advance(r)
  assert.equal(r.outcome, 'wall')
})

test('Basket Blitz · de bal stuitert tegen het bord en dezelfde worp telt nooit dubbel', () => {
  const r = new Hoops(date)
  r.shoot()
  r.ball = { x: r.board - 0.27, y: r.hoop.y + 0.85, vx: 4, vy: -2 }
  r.update(step)
  assert.ok(r.touchedBoard && r.ball.vx < 0)
  r.ball = { x: r.hoop.x, y: r.hoop.y + 0.02, vx: 0, vy: -4 }
  r.update(step)
  assert.equal(r.score, 150)
  advance(r)
  assert.deepEqual(r.results, [150])
  r.aim(1.6, 2.6)
  r.shoot()
  advance(r)
  assert.equal(r.score, 150)
  assert.equal(r.chain, 0)
})

test('Waterwissel · draaien, terug, tip, losse buizen en een kortere verbinding', () => {
  const p = new Pool(date)
  const tiles = p.board.tiles.slice()
  p.turn(p.cursor)
  p.undo()
  assert.deepEqual(p.board.tiles, tiles)
  p.guide()
  assert.equal(p.hint.index, p.board.start)
  assert.equal(p.helped, true)
  assert.equal(rotate(3, -1), 9)
  assert.deepEqual(flow({ n: 2, start: 0, exit: 3, tiles: [10, 10, 10, 10] }).wet, [0, 1])
  p.board = { tiles: [10, 5, 3, 6], n: 2, start: 0, exit: 1, par: 1, stars: [2, 3] }
  p.turn(1)
  assert.ok(p.connected)
  assert.equal(p.phase, 'ready')
  p.complete()
  p.complete()
  assert.equal(p.score, 150)
})

test('Sportdag · speel alle vier de onderdelen uit voor goud op 400 verschillende dagen', () => {
  for (let i = 0; i < 400; i++) {
    const seed = day(new Date(Date.UTC(2026, 0, i + 1)))
    const t = new Trampoline(seed)
    while (t.phase !== 'done') {
      t.spin(t.target)
      for (let j = 0; j < 183; j++) t.update(step)
      t.spin(0)
      advance(t)
      advance(t)
    }
    const p = new Pool(seed)
    while (p.phase !== 'done') {
      const { route, solution, tiles, stars, par } = p.board
      assert.equal(new Set(stars).size, 3)
      assert.ok(par > 0 && !p.connected)
      for (const idx of route) {
        const n = adjustment(tiles[idx], solution[idx])
        for (let j = 0; j < Math.abs(n); j++) p.turn(idx, Math.sign(n))
      }
      assert.equal(p.phase, 'feedback')
      assert.equal(p.history.length, par)
      assert.equal(p.stars, 3)
      advance(p)
    }
    assert.equal(p.score, 1400)
    const h = new Hoops(seed)
    while (h.phase !== 'done') {
      const apex = h.star.y + h.star.vy ** 2 / (2 * gravity)
      const vy = Math.sqrt(2 * gravity * (apex - origin.y))
      const time = vy / gravity + Math.sqrt((2 * (apex - h.hoop.y)) / gravity)
      h.aim((h.hoop.x - origin.x) / time - (h.wind * time) / 2, apex)
      h.shoot()
      advance(h)
      assert.equal(h.collected, true)
      assert.ok(h.results.at(-1) >= 150)
      advance(h)
    }
    const f = new Penalties(seed)
    while (f.phase !== 'done') {
      let j = 0
      while (Math.abs(f.keeperAt(f.time + flight) - f.targetX) < 1.5 && j++ < 1000) f.update(step)
      const star = f.starAt(f.time + flight)
      f.aim(star.x, star.y)
      f.curl = f.wall ? -f.side : 0
      f.kick()
      advance(f)
      assert.equal(f.outcome, 'goal')
      assert.ok(f.results.at(-1) >= 200)
      advance(f)
    }
    for (const game of [t, p, h, f]) {
      assert.equal(medal(game.id, game.score), 3)
      assert.equal(game.results.length, sports[game.id].stages)
    }
  }
})

test('Sportdag · links bevatten alleen het spel, een geldige reeks en een haalbaar doel', () => {
  const id = 'basketbal'
  assert.deepEqual(matchLink('#basketbal/2026-12-29/1100'), { id, seed: date, target: 1100 })
  assert.deepEqual(matchLink('#basketbal/r000000/0'), { id, seed: 'r000000', target: 0 })
  assert.deepEqual(matchLink('#voetbal/2024-02-29/1850'), { id: 'voetbal', seed: '2024-02-29', target: 1850 })
  assert.deepEqual(matchLink('#constructor/r000123/75'), {})
  for (const path of ['2026-02-29/100', 'r000005/9000', '2026-01-01/10', 'r000001/%3C', 'r000000/0/x']) {
    assert.deepEqual(matchLink('#basketbal/' + path), { id })
  }
  const link = newSeries(id, 'r123456')
  assert.match(link, /^#basketbal\/r\d{6}$/)
  assert.notEqual(matchLink(link).seed, 'r123456')
})

test('Een vrije reeks kan alleen het eigen record verbeteren', () => {
  const data = new Map()
  const scores = new Scores(() => ({ getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) }))
  scores.save('basketbal', 'r050601', 1400, date)
  assert.deepEqual(scores.get('basketbal', date), { best: 1400, today: null })
  scores.save('basketbal', date, 600, date)
  scores.save('basketbal', 'r131691', 1100, date)
  assert.deepEqual(scores.get('basketbal', date), { best: 1400, today: 600 })
})

test('De Pages-versie bereikt alle spelmodules, illustraties en stijlen van de Sportdag', () => {
  const root = new URL('../../sport/', import.meta.url)
  const read = (path) => readFileSync(new URL(path, root), 'utf8')
  const index = read('index.html')
  const map = JSON.parse(index.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]).imports
  const files = readdirSync(root)
  const arcade = read('../games/index.html')
  for (const name of files) {
    if (name === 'offline-worker.js') continue
    const path = './' + name
    if (name.endsWith('.js') && name !== 'game.js') {
      assert.equal(map[path], path + '?v=dev')
    } else if (/\.(?:webp|css|js)$/.test(name)) {
      assert.ok(index.includes(path + '?v=dev'), name)
    }
    if (name.endsWith('.webp')) assert.ok(arcade.includes('/sport/' + name + '?v=dev'))
    if (!name.endsWith('.js')) continue
    for (const [, dependency] of read(name).matchAll(/from ['"](\.\.?\/[^'"]+)['"]/g)) {
      assert.equal(map[dependency], dependency + '?v=dev', name + ' → ' + dependency)
      assert.ok(read(dependency).length)
    }
  }
  assert.ok(arcade.includes('../sport/series.js?v=dev'))
})
