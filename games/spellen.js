import { readDuel, nextLeg } from '../subway/duel.js'
import { postKey, readPost, complete, sizes } from '../game/post.js'

import { catalog, players, duration } from './catalogus.js'
export { groups, catalog, players, duration } from './catalogus.js'

export function filterGames({ player, time, group, saved }, matches, has) {
  return catalog.filter(game =>
    (!player || game.who.includes(player)) && (!time || time === game.time) &&
    (!group || group === game.group) && (!saved || has(game.href)) &&
    matches(game.name, game.series, game.text, players[game.who], duration[game.time]))
}

export function bonus(read, session, date, trio) {
  const labels = {}
  const get = (key, source = read) => {
    try { return source(key) } catch { return null }
  }
  const parse = key => {
    try { return JSON.parse(get(key)) ?? {} } catch { return {} }
  }
  const best = (key, max) => {
    const row = parse(key)
    return row.date === date && Number.isInteger(row.best) && row.best >= 0 && row.best <= max ? row.best : null
  }
  const cards = [3, 4, 5].map(n => best('bj-trio-' + n, 3))
  if (cards.some(Boolean)) labels.cardHint = cards.reduce((a, n) => a + n, 0) + '/9 sterren'
  const relay = [1, 2, 3].map(n => best('exit-sportdag.v1.estafette.' + n, 4))
  if (relay.some(n => n !== null)) labels.relayHint = relay.reduce((a, n) => a + n, 0) + '/12 punten'
  const solo = sizes.map(n => readPost(get(postKey(n, false)), date, n, false)).filter(Boolean)
  const duo = sizes.map(n => readPost(get(postKey(n, true)), date, n, true)).filter(Boolean)
  if (solo.length || duo.length) {
    const done = sizes.filter(n => [...solo, ...duo].some(g => g.size === n && (g.best || complete(g)))).length
    labels.postHint = done ? done + '/3 bezorgd' : 'Ronde hervatten'
  }
  try {
    const duel = readDuel(JSON.parse(get('parkRun.duel', session)))
    if (duel) labels.duelHint = 'Speler ' + nextLeg(duel).player + ' is aan zet'
  } catch { /* Beschadigde sessie, laat de gewone link staan. */ }
  const today = parse('slopify_kelder').speldag
  const week = parse('slopify_spelweek')[date]
  const count = trio.filter(id => (Array.isArray(week) && week.includes(id)) ||
    (today?.datum === date && Array.isArray(today.gespeeld) && today.gespeeld.includes(id))).length
  if (count) labels.slopHint = count + '/3 gespeeld'
  return labels
}

// Sla uitsluitend de vier vinkjes per speeldag op. Een lege dag telt niet
// als een eerder bezoek. De onderliggende spelstanden zijn alleen-lezen.
export function weekData(raw, date, result) {
  let prev
  try { prev = JSON.parse(raw) } catch { /* Begin met een lege week. */ }
  const rows = [], keep = {}
  for (let i = 6; i >= 0; i--) {
    const key = new Date(Date.parse(date) - i * 86400000).toISOString().slice(0, 10)
    const old = prev?.[key]
    const before = typeof old === 'string' && /^[01]{4}$/.test(old) ? old : '0000'
    const mask = result.map(({ done }, j) => before[j] === '1' || (i === 0 && done) ? '1' : '0').join('')
    const n = mask.split('1').length - 1
    if (n) keep[key] = mask
    rows.push({ key, mask, n })
  }
  return { rows, json: JSON.stringify(keep) }
}
