import test from 'node:test'
import assert from 'node:assert/strict'
import { Scores, ids } from '../../sport/series.js'
import { Trampoline } from '../../sport/trampoline.js'
import { Penalties } from '../../sport/voetbal.js'
import { Hoops } from '../../sport/basketbal.js'
import { Pool } from '../../sport/zwembad.js'
import {
  relay, relayRoute, readRelay, storeRelay, assignment, prepareLeg, scoreLeg, advanceRelay, count, canRetry
} from '../../sport/estafette.js'

const date = '2026-12-29'
const models = [Trampoline, Penalties, Hoops, Pool]
const memory = () => {
  const map = new Map()
  return new Scores(() => ({ setItem: (k, v) => map.set(k, v), getItem: k => map.get(k) }))
}

test('Estafette · alle vier sporten, drie circuits en telkens één opdracht uit de reeks', () => {
  for (const level of [1, 2, 3]) {
    const variations = ids.map(() => new Set())
    for (const day of ['2026-12-29', '2026-12-30', '2026-12-31']) {
      let state = relay(level, day)
      for (const [i, Model] of models.entries()) {
        const task = assignment(state)
        assert.equal(task.id, ids[i])
        variations[i].add(task.index)
        const model = prepareLeg(state, new Model(task.seed, undefined, level))
        assert.equal(model.index, task.index)
        if (model instanceof Penalties) model.end('goal', 'test', 1)
        else model.finish('test', 1)
        model.update(2)
        assert.equal(model.phase, 'done')
        assert.deepEqual(model.results, [1])
        state = scoreLeg(state, model.score)
        assert.equal(advanceRelay(state, true), state)
        assert.deepEqual(assignment(state), task)
        if (i < ids.length - 1) state = advanceRelay(state)
      }
      assert.equal(state.best, 4)
      assert.equal(count(state), 4)
      assert.equal(count(advanceRelay(state)), 0)
    }
    assert.ok(variations.every(set => set.size === 3))
  }
})

test('Estafette · na een misser krijg je één herkansing op exact dezelfde etappe', () => {
  let state = relay(2, date)
  const first = assignment(state)
  state = scoreLeg(state, 0)
  assert.ok(canRetry(state))
  assert.equal(scoreLeg(state, 1), state)
  state = advanceRelay(state, true)
  assert.deepEqual(assignment(state), first)
  assert.deepEqual(state.hits, [])
  state = scoreLeg(state, 0)
  assert.equal(canRetry(state), false)
  assert.equal(advanceRelay(state, true), state)
  assert.equal(assignment(advanceRelay(state)).stage, 1)
})

test('Estafette · hervatten na een etappe, dagrecord, middernacht en gescheiden standen', () => {
  const scores = memory()
  let state = relay(3, date)
  for (const hit of [1, 1, 1, 0]) {
    state = storeRelay(scores, scoreLeg(advanceRelay(state), hit), date)
    assert.deepEqual(readRelay(scores, 3, date), state)
  }
  assert.equal(state.best, 3)
  assert.equal(readRelay(scores, 1, date).best, null)
  const perfect = storeRelay(scores, scoreLeg(advanceRelay(state, true), 1), date)
  assert.equal(perfect.best, 4)
  assert.equal(storeRelay(scores, advanceRelay(state), date).best, 4)
  assert.equal(scores.cupTotal(), 0)
  assert.equal(scores.summary(date).count, 0)
  const tomorrow = '2026-12-30'
  assert.equal(readRelay(scores, 3, tomorrow).best, null)
  const next = storeRelay(scores, scoreLeg(relay(3, tomorrow), 0), tomorrow)
  storeRelay(scores, perfect, tomorrow)
  assert.deepEqual(readRelay(scores, 3, tomorrow), next)
})

test('Estafette · ongeldige links en beschadigde opslag worden overgeslagen', () => {
  for (const hash of ['#estafette/0', '#estafette/4', '#estafette/1/2', '#beker']) assert.equal(relayRoute(hash), null)
  assert.equal(relayRoute('#estafette/2'), 2)
  const scores = memory()
  const fresh = relay(2, date)
  for (const bad of [{ hits: [4] }, { review: true }, { best: -1 }, { hits: [0, 0, 0, 1] }, { level: 1 }, { retry: 'nee' }]) {
    scores.write('estafette.2', JSON.stringify({ ...fresh, ...bad }))
    assert.deepEqual(readRelay(scores, 2, date), fresh)
  }
  const blocked = new Scores(() => { throw new Error('geen toegang') })
  storeRelay(blocked, scoreLeg(fresh, 1), date)
  assert.deepEqual(readRelay(blocked, 2, date).hits, [1])
  assert.ok(blocked.offline)
})
