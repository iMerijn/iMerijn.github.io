// Eén opdracht per toestel. De vier etappes putten uit dezelfde geteste
// oefeningen als de beker, maar hebben samen één tweede kans en een eigen stand.
import { ids, day } from './series.js'
import { cupSeed } from './beker.js'

export const circuits = ['Instap', 'Techniek', 'Topklasse']
const key = (level) => 'estafette.' + level
const points = (hits) => hits.reduce((n, hit) => n + hit, 0)
export const count = (state) => points(state.hits)
export const complete = (state) => state.hits.length === ids.length
export const canRetry = (state) => state.review && state.retry && state.hits.at(-1) === 0

export function relayRoute(hash) {
  const match = /^#estafette\/([123])$/.exec(hash)
  return match ? Number(match[1]) : null
}

export function relay(level, date = day(), best = null) {
  if (!Number.isInteger(level) || !circuits[level - 1]) throw new RangeError('Onbekend circuit')
  return { level, date, hits: [], review: false, retry: true, best }
}

export function assignment(state) {
  const stage = state.hits.length - Number(state.review)
  const dayNumber = Math.floor(Date.parse(state.date) / 86400000)
  // Iedere sport krijgt alle drie de opdrachten in elke periode van drie dagen.
  const index = (dayNumber + stage * 2 + state.level) % 3
  return { stage, id: ids[stage], level: state.level, index, seed: cupSeed(state.level) }
}

export function prepareLeg(state, model) {
  const task = assignment(state)
  if (model.id !== task.id || model.level !== task.level || model.date !== task.seed) {
    throw new Error('Verkeerde opdracht voor deze etappe')
  }
  model.relay = true
  model.index = task.index
  model.reset()
  return model
}

export function scoreLeg(state, hit) {
  if (state.review || complete(state) || (hit !== 0 && hit !== 1)) return state
  const hits = [...state.hits, hit]
  const best = hits.length === ids.length ? Math.max(state.best || 0, points(hits)) : state.best
  return { ...state, hits, review: true, best }
}

export function advanceRelay(state, retry = false) {
  if (!state.review) return state
  if (retry) {
    if (!canRetry(state)) return state
    return { ...state, hits: state.hits.slice(0, -1), retry: false, review: false }
  }
  return complete(state) ? relay(state.level, state.date, state.best) : { ...state, review: false }
}

export function readRelay(scores, level, date = day()) {
  const fresh = relay(level, date)
  try {
    const data = JSON.parse(scores.read(key(level)))
    if (!data || data.date !== date || data.level !== level) return fresh
    const { hits, review, retry, best } = data
    if (!Array.isArray(hits) || hits.some(n => n !== 0 && n !== 1) ||
        hits.length > ids.length || (!hits.length && review) || (hits.length === ids.length && !review) ||
        typeof review !== 'boolean' || typeof retry !== 'boolean' ||
        (best !== null && (!Number.isInteger(best) || best < 0 || best > ids.length))) return fresh
    return { ...fresh, hits, review, retry, best: hits.length === ids.length ? Math.max(points(hits), best || 0) : best }
  } catch { return fresh }
}

export function storeRelay(scores, state, date = day()) {
  // Een ronde van gisteren mag de nieuwe dag niet overschrijven.
  if (date !== state.date) return state
  const old = readRelay(scores, state.level, date)
  const best = old.best == null ? state.best : Math.max(state.best || 0, old.best)
  const result = { ...state, best }
  scores.write(key(state.level), JSON.stringify(result))
  return result
}
