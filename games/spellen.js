import { readDuel, nextLeg } from '../subway/duel.js'
import { postKey, readPost, complete, sizes } from '../game/post.js'

export const groups = {
  rush: ['Quote Rush', '/game/'],
  park: ['EXIT Park Run', '/subway/'],
  relay: ['EXIT Sportdag', '/sport/'],
  cards: ['Brainrot Blackjack', '/gokken/'],
  slop: ['Slopkelder', '/muziek/#/kelder/spel/']
}
export const duration = { kort: '± 5 min', lang: '10+ min', vrij: 'Vrije duur' }
export const players = { '1': 'Solo', '2': 'Samen', '12': 'Solo of samen' }

// De eerste vijf ingangen staan ook zonder JavaScript op de startpagina.
export const catalog = [
  ['rush', 'postkamer', 'Postkamer', '12', 'kort', 'Onthoud de enveloppen en maak de quotes af.'],
  ['park', 'parkduel', 'Parkduel', '2', 'kort', 'Race om de beurt op dezelfde baan of speel een toernooi.'],
  ['relay', 'estafette', 'Estafette', '12', 'kort', 'Vier proeven, één herkansing. Geef het scherm door.'],
  ['cards', 'trio21', 'Trio 21', '1', 'kort', 'Leg alle kaarten in groepjes van 21 zonder inzet.'],
  ['slop', 'trio', 'Dagtrio', '1', 'lang', 'Speel de drie keldergames van vandaag.'],
  ['relay', 'trampoline', 'Salto Show', '12', 'kort', 'Spring op de trampoline en land op tijd.'],
  ['relay', 'voetbal', 'Doelstrijd', '12', 'kort', 'Schiet zeven penalty’s en ontwijk de keeper.'],
  ['relay', 'basketbal', 'Basket Blitz', '12', 'kort', 'Mik zeven basketballen door de ring.'],
  ['relay', 'zwembad', 'Waterwissel', '12', 'kort', 'Draai de buizen en verbind het zwembad.'],
  ['relay', 'beker', 'EXIT Beker', '12', 'lang', 'Verdien 36 sterren in twaalf sportlevels.'],
  ['rush', 'levels', 'Avontuur', '1', 'vrij', 'Ren en spring door de werelden van Quote Rush.'],
  ['rush', 'dagrun', 'Dagrun', '1', 'lang', 'Haal de drie levels van de dagkaart.'],
  ['rush', 'tour', 'Brainrot Tour', '1', 'lang', 'Probeer de krachten van je held in twaalf extra levels.'],
  ['rush', 'cup', 'Arcadecup', '12', 'lang', 'Ga voor de beker in drie arena’s.'],
  ['rush', 'arena', 'Quote-arena', '12', 'kort', 'Spring naar het goede woord, solo of in het Kantoorduel.'],
  ['rush', 'race', 'Sprint', '12', 'kort', 'Race tegen elkaar of tegen de computer.'],
  ['rush', 'pareljacht', 'Pareljacht', '12', 'kort', 'Verzamel parels en ontwijk bommen in één minuut.'],
  ['rush', 'bazen', 'Bazenstrijd', '1', 'lang', 'Versla de eindbazen of oefen tegen één baas.'],
  ['rush', 'sterren', 'Sterrenjacht', '1', 'vrij', 'Pak de laatste sterren van je avontuur.'],
  ['rush', 'studio', 'Levelstudio', '1', 'vrij', 'Bouw een eigen baan en deel je ontwerp.'],
  ['park', '', 'Vrij rennen', '1', 'vrij', 'Ontwijk obstakels en verbeter je afstandsrecord.'],
  ['park', 'dagrit', 'Dagrit', '1', 'kort', 'Leg de 600 meter van de dagkaart af.'],
  ['park', 'oefenen', 'Oefenbaan', '1', 'kort', 'Probeer de besturing van de runner uit.'],
  ['cards', '', 'Vrij spel', '1', 'vrij', 'Kies de tafelregels en speel met nepcoins.'],
  ['cards', 'samenspelen', 'Samen spelen', '2', 'vrij', 'Speel met 2 tot 4 spelers, lokaal of online.'],
  ['cards', 'dagdeal', 'Dagdeal', '1', 'kort', 'Speel de vijf handen van de dagkaart.'],
  ['cards', 'sprint21', '21 Sprint', '1', 'kort', 'Maak in een minuut zo vaak mogelijk 21.'],
  ['cards', 'stapel21', 'Stapel 21', '1', 'lang', 'Verdeel een heel kaartspel over vier stapels.'],
  ['cards', 'dagstapel', 'Dagstapel', '1', 'lang', 'Voor iedereen dezelfde 52 kaarten.'],
  ['cards', 'kaartles', 'Kaartles', '1', 'kort', 'Leer wanneer je past of een kaart neemt.'],
  ['cards', 'tour', 'Blackjack Tour', '1', 'lang', 'Los achttien kaartpuzzels op.'],
  ['cards', 'bossrush', 'Boss Rush', '1', 'lang', 'Versla zes bazen met Ruil en Schild.'],
  ['cards', 'beker', 'Bekertoernooi', '12', 'lang', 'Versla je vrienden of de bots.'],
  ['cards', 'oefenen', 'Oefentafel', '1', 'vrij', 'Kies de kaarten en oefen je volgende zet.'],
  ['slop', 'echt', 'Echt of slop?', '1', 'kort', 'Herken de echte regels uit de nummers.'],
  ['slop', 'raad', 'Raad de slop', '1', 'kort', 'Herken een nummer aan één seconde muziek.'],
  ['slop', 'zin', 'Maak de zin af', '1', 'kort', 'Kies het ontbrekende woord.'],
  ['slop', 'koebelheld', 'Koebelheld', '1', 'kort', 'Tik twintig seconden op de maat.'],
  ['slop', 'bingo', 'Slopbingo', '1', 'vrij', 'Streep clichés af en haal vier op een rij.'],
  ['slop', 'gotchi', 'Slopgotchi', '1', 'vrij', 'Verzorg je huisdier en onthoud de Dierenrij.']
].map(([group, route, name, who, time, text]) => {
  const [series, path] = groups[group]
  const href = path + (route && group !== 'slop' ? '#' : '') + route
  return { group, href, series, name, who, time, text }
})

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
