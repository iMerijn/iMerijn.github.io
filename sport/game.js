import { OfflineGame } from '../game/offline.js'
import { day, ids, sports, Scores, medal, medalNames, matchLink, newSeries } from './series.js'
import { Trampoline } from './trampoline.js'
import { Penalties } from './voetbal.js'
import { Hoops } from './basketbal.js'
import { Pool } from './zwembad.js'
import { Effects } from './effects.js'
import { Stage } from './stage.js'
import { controls } from './controls.js'

const byId = (id) => document.getElementById(id)
const models = { trampoline: Trampoline, voetbal: Penalties, basketbal: Hoops, zwembad: Pool }
const body = document.body
const panel = byId('panel')
const status = byId('announce')
const scores = new Scores(() => localStorage)
const sfx = new Effects()
const stage = new Stage()
const input = controls(stage, active, refresh)
const offline = new OfflineGame(syncDownload, 'exit-sportdag.offline.')
let id, game, mode, player, first, date, challenge
let frame,
  previous,
  remaining = 0

function active() {
  return mode === 'playing' && !panel.open ? game : null
}
function setSound() {
  byId('sound').setAttribute('aria-pressed', String(sfx.enabled))
  byId('sound')
    .querySelector('use')
    .setAttribute('href', sfx.enabled ? '#audio' : '#mute')
}

function homeScores() {
  const summary = scores.summary(day())
  for (const row of summary.rows) {
    const link = document.querySelector('#library a[href="#' + row.id + '"]')
    const stat = link.querySelector('span')
    stat.dataset.label ??= stat.textContent
    const played = row.today !== null
    link.classList.toggle('played', played)
    stat.textContent = played
      ? medalNames[medal(row.id, row.today)] + ' · ' + row.today + ' pt'
      : stat.dataset.label
  }
  byId('standing').textContent =
    summary.count === 0
      ? 'Haal goud in alle vier de spellen.'
      : summary.count + ' van 4 gespeeld · ' + summary.medals + ' / 12 sterren'
}

function display(next) {
  mode = body.dataset.mode = next
  const home = next === 'home',
    intro = next === 'intro'
  body.dataset.id = id ?? ''
  byId('home').hidden = !home
  byId('match').hidden = home
  byId('feedback').hidden = true
  byId('back').hidden = !home && !intro
  byId('back').href = home ? '/games/' : '#sportdag'
  byId('back').querySelector('span').textContent = home ? 'Arcade' : 'Sportdag'
  byId('pause').hidden = home || intro
  byId('title').classList.toggle('sr', !intro)
  byId('hud').hidden = home || intro
  byId('intro').hidden = !intro
  byId('controls').hidden = home || intro
  for (const sport of ids) byId(sport).hidden = id !== sport
  byId('grid').hidden = home || intro || id !== 'zwembad'
  stage.canvas.setAttribute('aria-label', 'Speelveld')
  if (home) homeScores()
  else if (intro) {
    byId('title').textContent = sports[id].title
    const tip = byId('tip')
    tip.textContent = sports[id].tip
    if (challenge.seed) {
      const badge = document.createElement('b')
      badge.textContent =
        challenge.target == null ? 'Vrije reeks' : 'Uitdaging · haal ' + challenge.target + ' punten'
      tip.prepend(badge, document.createElement('br'))
    }
  } else {
    byId('player').hidden = player === 0
    byId('player').textContent = 'Speler ' + player
    refresh()
  }
  stage.show(game, intro)
  animate()
}

function route() {
  input.stop()
  if (panel.open) panel.close()
  challenge = matchLink(location.hash)
  id = challenge.id
  status.textContent = id ? sports[id].title : 'EXIT Sportdag'
  document.title = id ? sports[id].title + ' · EXIT Sportdag' : 'EXIT Sportdag · DNSSEC Arcade'
  player = 0
  game = id ? new models[id](challenge.seed ?? day()) : null
  remaining = 0
  window.scrollTo(0, 0)
  display(id ? 'intro' : 'home')
}

function start(who = 0) {
  input.stop()
  if (who !== 2) date = challenge.seed ?? day()
  if (panel.open) panel.close()
  player = who
  remaining = 0
  game = new models[id](date, notify)
  status.textContent = sports[id].title + '. ' + sports[id].tip + ' ' + sports[id].keys
  display('playing')
  input.focus()
}

function refresh() {
  if (!active()) return
  const g = game
  byId('feedback').hidden = g.phase !== 'feedback'
  byId('turnCount').textContent = sports[id].unit + ' ' + g.number + ' / ' + sports[id].stages
  byId('score').querySelector('b').textContent =
    !player && challenge.target != null ? g.score + ' / ' + challenge.target : g.score
  let text
  if (id === 'trampoline') {
    const direction = g.target === 1 ? 'rechtsom' : 'linksom'
    const target = g.request + '× ' + direction
    if (g.reverse) text = target + ' · Wissel bij geel voor ' + g.reverse + '× terug'
    else if (g.level) text = (g.anchor ? 'Wissel! ' : 'Precies ') + target + ' · Laat los bij groen'
    else text = 'Bonus voor ' + target + ' · Laat los bij groen'
  } else if (id === 'voetbal') {
    if (g.level === 1) text = 'Raak de ster · Ontwijk de keeper'
    else if (g.level === 2) text = 'Krul door de ring · Schiet bij groen'
    else if (g.level === 3) text = 'Door de opening · Laat los bij groen'
    else text = g.wall === null ? 'Tik in het doel · Mik op de ster' : 'Kies effect · Ontwijk het kruis'
  } else if (id === 'basketbal') {
    const goal = ['Sleep om te richten', 'Raak geen rand of bord', 'Scoor via het bord', 'Volg de ring'][
      g.level
    ]
    text = goal + ' · ' + (g.wind ? 'Wind naar ' + (g.wind > 0 ? 'rechts' : 'links') : 'Windstil')
  } else {
    const moves = g.history.length
    if (g.overBudget) text = 'Te veel zetten · Kies Terug of herstel'
    else if (g.hint)
      text =
        'Tip · ' +
        Math.abs(g.hint.delta) +
        '× ' +
        (g.hint.delta > 0 ? 'rechtsom' : 'linksom') +
        ' op het gele vak'
    else if (g.connected && g.stars < 3) text = 'Nu vullen of doorspelen voor meer sterren?'
    else
      text =
        'Zetten ' +
        moves +
        ' / ' +
        g.board.par +
        '   ·   ★ ' +
        g.stars +
        ' / 3' +
        (g.level > 1
          ? ' · ' + (g.board.pairs.length === 2 ? 'Paren A en B' : 'Paar A')
          : g.helped
            ? ' · Tip gebruikt'
            : '')
  }
  byId('advice').textContent = text
  stage.canvas.setAttribute('aria-label', sports[id].title + '. ' + text + '. ' + sports[id].keys)
  input.buttons()
  stage.dirty = true
}

function notify(name, data) {
  if (name === 'result') {
    input.stop()
    sfx.play(data.points ? 'point' : 'miss')
    if (data.points) stage.cheer()
    const badge = byId('feedback')
    badge.textContent = data.text
    if (data.points) {
      const amount = document.createElement('strong')
      amount.textContent = '+' + data.points
      badge.append(amount)
    }
    status.textContent = data.text + '. ' + data.points + ' punten. Totaal ' + game.score + '.'
    refresh()
  } else if (name === 'ready') {
    input.stop()
    const keepFocus = byId('grid').contains(document.activeElement)
    refresh()
    stage.layout()
    if (keepFocus) input.focus()
    status.textContent = byId('turnCount').textContent + '. ' + byId('advice').textContent
  } else {
    sfx.play(name)
    if (name === 'switch') {
      refresh()
      status.textContent = byId('advice').textContent
    }
    if (name === 'locked') status.textContent = 'Deze buis zit vast. Draai een andere buis.'
    if (name === 'hint')
      status.textContent =
        'Draai het gele vak ' +
        Math.abs(game.hint.delta) +
        ' keer ' +
        (game.hint.delta > 0 ? 'rechtsom' : 'linksom')
  }
}

// De simulatie loopt in vaste stappen. Gemiste tijd tijdens pauze telt niet mee.
function animate() {
  cancelAnimationFrame(frame)
  previous = performance.now()
  if (!document.hidden && !panel.open && (mode === 'playing' || (mode === 'intro' && !stage.reduced)))
    frame = requestAnimationFrame(loop)
}
function loop(now) {
  if (panel.open || document.hidden) return
  const elapsed = (now - previous) / 1000
  if (mode === 'intro' && elapsed < 1 / 30) {
    frame = requestAnimationFrame(loop)
    return
  }
  previous = now
  const dt = Math.max(0, Math.min(0.1, elapsed))
  if (mode === 'playing') {
    remaining += dt
    while (remaining >= 1 / 120 && game.phase !== 'done') {
      input.tick(1 / 120)
      game.update(1 / 120)
      remaining -= 1 / 120
    }
  }
  stage.tick(dt)
  if (game.phase === 'done') return endRound()
  frame = requestAnimationFrame(loop)
}

function openPanel(heading) {
  input.stop()
  cancelAnimationFrame(frame)
  byId('heading').textContent = heading
  byId('panelClose').setAttribute('aria-label', mode === 'result' ? 'Naar alle spellen' : 'Sluiten')
  byId('actions').replaceChildren()
  byId('content').replaceChildren()
  byId('download').hidden = true
  byId('notice').hidden = !scores.offline
}
function showPanel() {
  if (!panel.open) panel.showModal()
  panel.scrollTop = 0
  byId('actions').firstElementChild?.focus({ preventScroll: true })
}
function closePanel() {
  panel.close()
  if (mode === 'playing') input.focus()
  animate()
}
function text(value, cls = '') {
  const p = document.createElement('p')
  p.className = cls
  p.textContent = value
  byId('content').append(p)
}
function values(rows) {
  const list = document.createElement('div')
  list.className = 'values'
  for (const [name, value, mark] of rows) {
    const row = document.createElement('div')
    for (const [tag, data] of [
      ['b', name],
      ['span', value],
      ['strong', mark],
    ]) {
      if (data === undefined) continue
      const el = document.createElement(tag)
      el.textContent = data
      row.append(el)
    }
    list.append(row)
  }
  byId('content').append(list)
}
function action(label, fn, primary = false) {
  const el = document.createElement(typeof fn === 'string' ? 'a' : 'button')
  el.textContent = label
  el.className = 'action' + (primary ? ' green' : '')
  if (typeof fn === 'string') el.href = location.pathname + location.search + fn
  else el.onclick = fn
  byId('actions').append(el)
  return el
}

function syncDownload() {
  byId('offline').textContent = offline.enabled ? 'Offlinekopie verwijderen' : 'Bewaar voor offline spelen'
  byId('offline').disabled = offline.busy || !offline.supported
  byId('offlineStatus').textContent = offline.supported
    ? offline.message
    : 'Deze browser ondersteunt geen offlinekopie.'
}
function help() {
  openPanel(id ? sports[id].title : 'EXIT Sportdag')
  if (id) {
    const info = sports[id]
    const list = document.createElement('ol')
    for (const rule of info.rules) {
      const li = document.createElement('li')
      li.textContent = rule
      list.append(li)
    }
    byId('content').append(list)
    text(info.keys)
    if (challenge.seed && challenge.seed !== day())
      text('Deze reeks telt alleen voor je eigen record. Speel de dagreeks voor de vierkamp.')
    else text('Na afloop kun je de reeks met je score delen of een nieuwe reeks kiezen.')
    text('Brons ' + info.goals[0] + '  ·  Zilver ' + info.goals[1] + '  ·  Goud ' + info.goals[2])
  } else {
    text(
      'Elke dag om middernacht in Nederland begint een nieuwe vierkamp. Speel de vier spellen in je eigen volgorde. Je beste soloronde van vandaag telt.',
    )
    text('Brons is één ster, zilver is twee en goud is drie. Kun je alle twaalf sterren halen?')
  }
  text(
    'Speel een duel om de beurt op één scherm. Beide spelers krijgen dezelfde reeks. Alleen soloscores worden bewaard.',
  )
  text('P of Esc pauzeert. Met M schakel je het geluid in of uit.')
  action(mode === 'playing' ? 'Verder spelen' : 'Terug', closePanel, true)
  if (id && mode === 'intro') {
    action('Nieuwe vrije reeks', newSeries(id, challenge.seed))
    if (challenge.seed) action('Naar de dagreeks', '#' + id)
  }
  byId('download').hidden = false
  syncDownload()
  showPanel()
}

function pause() {
  if (!active()) return
  openPanel('Pauze')
  text(sports[id].title + ' · ' + byId('turnCount').textContent + ' · ' + game.score + ' pt')
  if (player) text('Speler ' + player + ' is aan de beurt.')
  action('Verder spelen', closePanel, true)
  action('Spelregels', help)
  action(player ? 'Duel opnieuw starten' : 'Opnieuw beginnen', () => start(player ? 1 : 0))
  action('Stoppen en naar Sportdag', '#sportdag')
  showPanel()
}

function copyButton(summary, label = 'Kopieer score') {
  const copy = action(label, async () => {
    try {
      await navigator.clipboard.writeText(summary)
      copy.textContent = 'Gekopieerd!'
    } catch {
      let area = byId('content').querySelector('textarea')
      if (!area) {
        area = document.createElement('textarea')
        area.setAttribute('aria-label', 'Kopieer je score')
        area.readOnly = true
        area.value = summary
        byId('content').append(area)
      }
      copy.textContent = 'Kopieer de selectie'
      area.focus()
      area.select()
    }
  })
}

function ranking(records = false) {
  const now = day()
  const summary = scores.summary(now)
  openPanel('Mijn scores')
  const tabs = document.createElement('div')
  tabs.className = 'dates'
  for (const [index, name] of ['Vandaag', 'Records'].entries()) {
    const btn = document.createElement('button')
    btn.textContent = name
    btn.className = 'small'
    btn.setAttribute('aria-pressed', String(records === Boolean(index)))
    btn.onclick = () => {
      ranking(Boolean(index))
      byId('content').querySelector('.dates [aria-pressed=true]').focus({ preventScroll: true })
    }
    tabs.append(btn)
  }
  byId('content').append(tabs)
  if (records) {
    values(
      summary.rows.map(({ id, best }) => [
        sports[id].title,
        best === null ? 'Nog te spelen' : best + ' pt',
        best === null ? undefined : medalNames[medal(id, best)],
      ]),
    )
    text(
      'Je beste soloronde per spel, inclusief vrije reeksen en uitdagingen. Je records blijven in deze browser.',
    )
    action('Alle spellen', closePanel, true)
    showPanel()
    return
  }
  text(summary.count + ' van 4 gespeeld · ' + summary.medals + ' / 12 sterren')
  const rows = summary.rows.map((row) => [
    sports[row.id].title,
    row.today === null ? 'Nog te spelen' : row.today + ' pt',
    row.today === null ? undefined : medalNames[medal(row.id, row.today)],
  ])
  values(rows)
  text('Je beste soloronde per spel telt. Brons, zilver en goud zijn 1, 2 en 3 sterren waard.')
  if (summary.next) action('Speel ' + sports[summary.next].title, '#' + summary.next, true)
  if (summary.count)
    copyButton(
      [
        'EXIT Sportdag · ' + now + ' · ' + summary.medals + '/12 sterren',
        ...rows.map((row) => row.filter(Boolean).join(' · ')),
        location.origin + '/sport/',
      ].join('\n'),
    )
  action('Alle spellen', closePanel, !summary.next)
  showPanel()
}

function endRound() {
  mode = body.dataset.mode = 'result'
  byId('feedback').hidden = true
  const result = game.score
  const name = sports[id].title
  if (player === 1) {
    first = result
    openPanel('Geef het scherm door')
    text('Speler 1 · ' + first + ' punten')
    text('Speler 2, jij speelt dezelfde reeks. De hoogste score wint.')
    action('Start speler 2', () => start(2), true)
  } else if (player === 2) {
    openPanel(first === result ? 'Gelijkspel!' : 'Speler ' + (first > result ? 1 : 2) + ' wint!')
    text(name + ' · Duel')
    values([
      ['Speler 1', first + ' pt'],
      ['Speler 2', result + ' pt'],
    ])
    action('Nog een duel', () => start(1), true)
    action('Nieuwe reeks', newSeries(id, date))
    copyButton(
      [
        'EXIT Sportdag · ' + name,
        first + ' – ' + result + ' punten',
        location.origin + '/sport/#' + id + '/' + date + '/' + Math.max(first, result),
      ].join('\n'),
    )
  } else {
    const record = scores.save(id, date, result)
    const now = day()
    const summary = scores.summary(now)
    const level = medal(id, result)
    const target = challenge.target
    const achieved = result >= target
    openPanel(
      target != null
        ? achieved
          ? 'Gehaald!'
          : 'Doel gemist'
        : level
          ? medalNames[level] + '!'
          : 'Ronde klaar',
    )
    text(result + ' punten', 'total')
    const turns = document.createElement('ol')
    turns.className = 'attempts'
    turns.setAttribute('aria-label', 'Punten per poging')
    for (const [index, points] of game.results.entries()) {
      const number = document.createElement('li')
      number.textContent = points
      number.className = points ? 'made' : ''
      number.setAttribute('aria-label', sports[id].unit + ' ' + (index + 1) + ', ' + points + ' punten')
      turns.append(number)
    }
    byId('content').append(turns)
    const best = scores.get(id, now).best
    text(name + ' · ' + (record ? 'Nieuw record!' : 'Record ' + best + ' pt'))
    if (target != null) text('Doel ' + target + ' punten · ' + medalNames[level])
    else if (level < 3)
      text(
        'Nog ' +
          (sports[id].goals[level] - result) +
          ' punten voor ' +
          medalNames[level + 1].toLowerCase() +
          '.',
      )
    text('Vierkamp vandaag · ' + summary.count + '/4 gespeeld · ' + summary.medals + '/12 sterren')
    if (date !== now) text('Deze reeks telt alleen voor je persoonlijke record.')
    if (summary.next) action('Speel ' + sports[summary.next].title, '#' + summary.next, true)
    else
      action(
        'Bekijk de vierkamp',
        () => {
          location.hash = 'scores'
        },
        true,
      )
    const retry = action('Opnieuw', () => start())
    const fresh = action('Nieuwe reeks', newSeries(id, date))
    const row = document.createElement('div')
    row.className = 'replay'
    byId('actions').append(row)
    row.append(retry, fresh)
    copyButton(
      [
        'EXIT Sportdag · ' + name,
        'Haal jij ook ' + result + ' punten in deze reeks?',
        location.origin + '/sport/#' + id + '/' + date + '/' + result,
      ].join('\n'),
      'Kopieer uitdaging',
    )
  }
  action('Alle spellen', '#sportdag')
  showPanel()
}

byId('sound').onclick = () => {
  sfx.toggle()
  setSound()
}
byId('full').hidden = !document.fullscreenEnabled
byId('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    byId('full').hidden = true
  }
}
document.addEventListener('fullscreenchange', () => {
  byId('full').setAttribute('aria-pressed', String(!!document.fullscreenElement))
})
byId('start').onclick = () => start()
byId('duel').onclick = () => start(1)
byId('pause').onclick = pause
byId('help').onclick = help
byId('offline').onclick = () => offline.toggle()
byId('ranking').onclick = () => ranking()
byId('panelClose').onclick = panel.oncancel = (e) => {
  e.preventDefault()
  if (mode === 'result') location.hash = 'sportdag'
  else closePanel()
}

document.addEventListener('pointerdown', () => sfx.unlock())
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
  sfx.unlock()
  if (panel.open) {
    if (e.code === 'KeyP' && mode === 'playing') closePanel()
    return
  }
  if (e.code === 'KeyM') byId('sound').click()
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (active()) {
      e.preventDefault()
      pause()
    } else if (mode === 'intro') location.hash = 'sportdag'
  }
  if (mode === 'intro' && (e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,a')) {
    e.preventDefault()
    start()
  }
})
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  else if (mode === 'home') homeScores()
  else animate()
})
window.addEventListener('pageshow', () => {
  if (mode === 'home') homeScores()
})
window.addEventListener('storage', () => {
  if (mode === 'home') homeScores()
})
window.addEventListener('hashchange', () => {
  route()
  if (location.hash === '#scores') ranking()
})
setInterval(() => {
  if (mode === 'home' && !document.hidden) homeScores()
}, 30000)
route()
if (location.hash === '#scores') ranking()
setSound()
offline.check()
