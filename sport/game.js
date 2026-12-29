import { OfflineGame } from '../game/offline.js'
import { day, ids, sports, Scores, medal, medalNames, matchLink, newSeries } from './series.js'
import { events, cupLink, cupSeed, cupMenu, stars, starCount } from './beker.js'
import { attempts, exercises, coach } from './review.js'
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
const input = controls(stage, active, refresh, pause)
const offline = new OfflineGame(syncDownload, 'exit-sportdag.offline.')
let id, game, mode, player, first, date, challenge
let recap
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
  const total = scores.cupTotal()
  byId('cupStat').textContent = total ? total + ' / 36 ★' : '12 levels'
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

function updateMenu() {
  if (mode === 'home') homeScores()
  if (mode === 'cup') cupMenu(scores)
}

function description() {
  return game.level ? events[id][game.level - 1][1] : sports[id].tip
}

function display(next) {
  mode = body.dataset.mode = next
  const home = next === 'home',
    cup = next === 'cup',
    intro = next === 'intro'
  body.dataset.id = id ?? ''
  byId('home').hidden = !home
  byId('cupMenu').hidden = !cup
  byId('match').hidden = home || cup
  byId('feedback').hidden = true
  byId('back').hidden = next === 'playing'
  byId('back').href = home ? '/games/' : game?.level ? '#beker' : '#sportdag'
  byId('back').querySelector('span').textContent = home ? 'Arcade' : game?.level ? 'Beker' : 'Sportdag'
  byId('pause').hidden = next !== 'playing'
  byId('title').classList.toggle('sr', !intro)
  byId('hud').hidden = next !== 'playing'
  byId('intro').hidden = !intro
  byId('controls').hidden = next !== 'playing'
  for (const sport of ids) byId(sport).hidden = id !== sport
  byId('grid').hidden = home || intro || id !== 'zwembad'
  stage.canvas.setAttribute('aria-label', 'Speelveld')
  if (home || cup) updateMenu()
  else if (intro) {
    byId('title').textContent = sports[id].title
    byId('levels').hidden = !!game.level
    const tip = byId('tip')
    tip.textContent = description()
    if (game.level || challenge.seed) {
      const badge = document.createElement('b')
      badge.textContent = game.level
        ? 'Beker ' + game.level + ' · ' + events[id][game.level - 1][0]
        : challenge.target == null
          ? 'Vrije reeks'
          : 'Uitdaging · haal ' + challenge.target + ' punten'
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

function seed() {
  return challenge.level ? cupSeed(challenge.level) : (challenge.seed ?? day())
}

function route() {
  input.stop()
  recap = null
  if (panel.open) panel.close()
  const from = id
  const level = game?.level
  challenge = matchLink(location.hash)
  id = challenge.id
  const cup = location.hash === '#beker'
  const title = cup ? 'EXIT Beker' : id ? sports[id].title : 'EXIT Sportdag'
  status.textContent = title
  document.title = title + (id ? ' · EXIT Sportdag' : ' · DNSSEC Arcade')
  player = 0
  game = id ? new models[id](seed(), undefined, challenge.level) : null
  remaining = 0
  window.scrollTo(0, 0)
  display(id ? 'intro' : cup ? 'cup' : 'home')
  if (cup && from) document.querySelector('#events a[href="' + cupLink(from, level || 1) + '"]').focus()
}

function start(who = 0) {
  input.stop()
  recap = null
  if (who !== 2) date = seed()
  if (panel.open) panel.close()
  player = who
  remaining = 0
  game = new models[id](date, notify, challenge.level)
  status.textContent = sports[id].title + '. ' + description() + ' ' + sports[id].keys
  display('playing')
  input.focus()
}

function scoreboard(g) {
  byId('turnCount').textContent = sports[id].unit + ' ' + g.number + ' / ' + g.stages
  const track = byId('progress')
  track.hidden = g.practice
  if (g.practice) {
    byId('score').querySelector('b').textContent = 'Oefenen'
    byId('unit').textContent = ''
    byId('goal').hidden = true
    return
  }
  if (track.childElementCount !== g.stages)
    track.replaceChildren(...Array.from({ length: g.stages }, () => document.createElement('i')))
  for (let i = 0; i < g.stages; i++) {
    track.children[i].className =
      g.results[i] != null ? (g.results[i] ? 'hit' : 'miss') : i === g.index ? 'now' : ''
  }
  byId('unit').textContent = g.level ? ' sterren' : ' punten'
  byId('score').querySelector('b').textContent = g.level
    ? g.score + ' / 3'
    : !player && challenge.target != null
      ? g.score + ' / ' + challenge.target
      : g.score
  const goal = byId('goal')
  goal.hidden = player === 1 || (player === 0 && (challenge.target != null || !!g.level))
  if (!goal.hidden) {
    const rank = medal(id, g.score)
    goal.textContent =
      player === 2
        ? 'P1 · ' + first.score
        : rank === 3
          ? 'Goud!'
          : medalNames[rank + 1] + ' · ' + sports[id].goals[rank]
  }
}

function refresh() {
  if (!active()) return
  const g = game
  byId('feedback').hidden = g.phase !== 'feedback'
  scoreboard(g)
  let text
  if (id === 'trampoline') {
    const direction = g.target === 1 ? 'rechtsom' : 'linksom'
    const target = g.request + '× ' + direction
    if (g.suspended) text = 'Houd ' + (g.suspended > 0 ? 'rechts' : 'links') + ' vast om door te gaan'
    else if (g.reverse) text = target + ' · Wissel bij geel voor ' + g.reverse + '× terug'
    else if (g.level)
      text = (g.waiting ? 'Wissel! ' : g.anchor ? 'Nu ' : 'Precies ') + target + ' · Laat los bij groen'
    else text = 'Bonus voor ' + target + ' · Laat los bij groen'
  } else if (id === 'voetbal') {
    if (g.level === 1) text = 'Raak de ster · Ontwijk de keeper'
    else if (g.needsCurl) text = 'Kies Links of Rechts voor effect'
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
    if (g.phase === 'feedback') text = moves + (moves === 1 ? ' zet' : ' zetten') + ' · ★ ' + g.stars + ' / 3'
    else if (g.blocked !== null) text = 'Deze buis zit vast · Kies een andere'
    else if (g.overBudget) text = 'Te veel zetten · Kies Terug of herstel'
    else if (g.hint)
      text =
        'Tip · ' +
        Math.abs(g.hint.delta) +
        '× ' +
        (g.hint.delta > 0 ? 'rechtsom' : 'linksom') +
        ' op het gele vak'
    else if (g.connected && g.stars < 3)
      text = g.level
        ? 'Zoek alle sterren of vul zonder bekerster'
        : 'Nu vullen of doorspelen voor meer sterren?'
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
  if (g.phase === 'feedback' && g.id !== 'zwembad') {
    if (g.practice) text = 'Oefenpoging · Je uitslag blijft staan'
    else if (g.level)
      text = starCount(g.score) + ' uit ' + g.number + (g.number === 1 ? ' poging' : ' pogingen')
    else if (g.chain > 1) text = g.chain + ' op rij · +' + Math.min(g.chain - 1, 4) * 25 + ' reeksbonus'
    else if (!g.chain)
      text =
        g.number === g.stages
          ? 'Ronde klaar'
          : 'Volgende ' +
            (g.id === 'trampoline' ? 'sprong' : g.id === 'voetbal' ? 'penalty' : 'worp') +
            ' · ' +
            (g.number + 1) +
            ' van ' +
            g.stages
    else if (g.number === g.stages) text = 'Ronde klaar'
    else
      text = id === 'trampoline' ? 'Gelukt! Je volgende sprong is hoger' : 'Volgende treffer · +25 reeksbonus'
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
      amount.textContent = game.level ? '+1 ★' : '+' + data.points
      badge.append(amount)
    }
    status.textContent =
      data.text +
      '. ' +
      (game.level ? starCount(data.points) : data.points + ' punten') +
      '. Totaal ' +
      game.score +
      '.'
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
    if (name === 'resume') {
      refresh()
      animate()
    }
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
  if (game?.suspended) return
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
  active()?.suspend?.()
  input.stop()
  cancelAnimationFrame(frame)
  byId('heading').textContent = heading
  byId('panelClose').setAttribute(
    'aria-label',
    mode === 'review'
      ? 'Terug naar uitslag'
      : mode === 'result'
        ? game.level
          ? 'Naar de bekerlevels'
          : 'Naar alle spellen'
        : 'Sluiten',
  )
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
  if (mode === 'playing') {
    if (game.suspended) {
      refresh()
      status.textContent = byId('advice').textContent
      stage.draw()
    }
    input.focus()
  }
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
  const cup = mode === 'cup' || !!game?.level
  openPanel(id ? sports[id].title : cup ? 'EXIT Beker' : 'EXIT Sportdag')
  if (id) {
    const info = sports[id]
    if (game.level) text(events[id][game.level - 1][0], 'levelName')
    const list = document.createElement('ol')
    const rules = game.level ? [info.rules[0], events[id][game.level - 1][2]] : info.rules
    for (const rule of rules) {
      const li = document.createElement('li')
      li.textContent = rule
      list.append(li)
    }
    byId('content').append(list)
    text(info.keys)
    if (game.practice) text('Oefen zo vaak je wilt. Je uitslag blijft hetzelfde.')
    else if (!cup) {
      if (challenge.seed && challenge.seed !== day())
        text('Deze reeks telt alleen voor je eigen record. Speel de dagreeks voor de vierkamp.')
      else text('Na afloop kun je de reeks met je score delen of een nieuwe reeks kiezen.')
      text('Brons ' + info.goals[0] + '  ·  Zilver ' + info.goals[1] + '  ·  Goud ' + info.goals[2])
    }
  } else if (!cup) {
    text(
      'Elke dag om middernacht in Nederland begint een nieuwe vierkamp. Speel de vier spellen in je eigen volgorde. Je beste soloronde van vandaag telt.',
    )
    text('Brons is één ster, zilver is twee en goud is drie. Kun je alle twaalf sterren halen?')
  }
  if (cup)
    text(
      'Drie pogingen per level. Elke geslaagde opdracht levert één ster op. Je beste soloronde telt. Verzamel 36 sterren voor de EXIT Beker.',
    )
  text(
    'Speel een duel om de beurt op één scherm. Beide spelers krijgen dezelfde reeks. Alleen soloscores worden bewaard.',
  )
  text('P of Esc pauzeert. Met M schakel je het geluid in of uit.')
  action(mode === 'playing' ? 'Verder spelen' : 'Terug', closePanel, true)
  if (id && mode === 'intro' && !cup) {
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
  text(
    sports[id].title +
      ' · ' +
      byId('turnCount').textContent +
      ' · ' +
      (game.level ? starCount(game.score) : game.score + ' pt'),
  )
  if (game.level) text(description())
  if (player) text('Speler ' + player + ' is aan de beurt.')
  action('Verder spelen', closePanel, true)
  action('Spelregels', help)
  if (game.practice) {
    action('Poging opnieuw', () => practice(game.index))
    action('Kies een andere poging', chooseAttempt)
    action('Terug naar uitslag', resultPanel)
    showPanel()
    return
  }
  action(player ? 'Duel opnieuw starten' : 'Opnieuw beginnen', () => start(player ? 1 : 0))
  if (game.level) action('Naar de bekerlevels', '#beker')
  else action('Stoppen en naar Sportdag', '#sportdag')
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

function practice(index) {
  const next = recap.source.rehearse(index)
  if (!next) return
  input.stop()
  panel.close()
  remaining = 0
  game = next
  status.textContent = 'Oefenen · ' + sports[id].unit + ' ' + game.number + '. ' + description()
  display('playing')
  input.focus()
}

function chooseAttempt() {
  mode = body.dataset.mode = 'review'
  openPanel('Oefenen')
  text('Kies een poging. Je uitslag blijft hetzelfde.')
  exercises(byId('content'), recap.source, practice)
  action('Terug naar uitslag', resultPanel)
  showPanel()
  const missed = recap.source.results.indexOf(0)
  byId('content').querySelectorAll('button')[Math.max(missed, 0)]?.focus({ preventScroll: true })
}

function practiceResult() {
  mode = body.dataset.mode = 'review'
  const index = game.index
  const current = game.attempts[0]
  openPanel(current.text)
  const points = (n) => (game.level ? starCount(n) : n + ' pt')
  text('Oefening · ' + sports[id].unit + ' ' + game.number, 'levelName')
  values([
    ['In je ronde', points(recap.source.results[index])],
    ['Nu', points(current.points)],
  ])
  text(coach(game))
  action('Nog eens oefenen', () => practice(index), true)
  action('Kies een andere poging', chooseAttempt)
  action('Terug naar uitslag', resultPanel)
  showPanel()
}

function cupResult() {
  const { level, score } = game
  const newStars = recap.award
  const best = scores.stars(id, level)
  const total = scores.cupTotal()
  const perfect = score === 3
  const won = total === 36 && newStars > 0
  openPanel(won ? 'Beker gewonnen!' : perfect ? 'Foutloos!' : score ? starCount(score) + '!' : 'Bijna!')
  const row = stars(score)
  row.classList.add('resultStars')
  if (won) {
    const trophy = document.querySelector('#cupLink svg').cloneNode(true)
    trophy.classList.add('award')
    byId('content').append(trophy)
  }
  byId('content').append(row)
  text(sports[id].title + ' · ' + events[id][level - 1][0], 'levelName')
  text('Beste score ' + best + '/3 · EXIT Beker ' + total + '/36')
  if (!perfect) text(events[id][level - 1][2])
  const next = level < 3 && !won ? cupLink(id, level + 1) : '#beker'
  const label = next === '#beker' ? 'Bekijk de beker' : 'Naar level ' + (level + 1)
  if (perfect) action(label, next, true)
  action('Opnieuw', () => start(), !perfect)
  if (!perfect) action(label, next)
  if (won) {
    copyButton(
      [
        'EXIT Beker · 36/36 sterren',
        'Ik heb alle twaalf levels foutloos gespeeld. Lukt het jou ook?',
        location.origin + '/sport/#beker',
      ].join('\n'),
      'Kopieer bekeruitslag',
    )
    return
  }
  copyButton(
    [
      'EXIT Beker · ' + sports[id].title + ' · ' + events[id][level - 1][0],
      'Ik haalde ' + starCount(score) + '. Lukt het jou om alle drie te pakken?',
      location.origin + '/sport/' + cupLink(id, level),
    ].join('\n'),
    'Kopieer uitdaging',
  )
}

function endRound() {
  byId('feedback').hidden = true
  if (game.practice) return practiceResult()
  // Eén keer bewaren, alleen bij het afronden van de echte soloronde.
  if (!player) {
    const award = game.level ? scores.earn(id, game.level, game.score) : scores.save(id, date, game.score)
    recap = { source: game, award }
  }
  resultPanel()
}

function resultPanel() {
  if (game.practice) {
    input.stop()
    game = recap.source
    byId('feedback').hidden = true
    scoreboard(game)
    stage.show(game, false)
  }
  mode = body.dataset.mode = 'result'
  const result = game.score
  const name = sports[id].title + (game.level ? ' · ' + events[id][game.level - 1][0] : '')
  const points = (n) => (game.level ? starCount(n) : n + ' punten')
  if (player === 1) {
    first = { id, level: game.level, score: result, results: game.results }
    openPanel('Geef het scherm door')
    text('Speler 1 · ' + points(result))
    text('Speler 2, jij speelt dezelfde reeks. De hoogste score wint.')
    action('Start speler 2', () => start(2), true)
  } else if (player === 2) {
    openPanel(first.score === result ? 'Gelijkspel!' : 'Speler ' + (first.score > result ? 1 : 2) + ' wint!')
    text(name + ' · Duel')
    values([
      ['Speler 1', points(first.score)],
      ['Speler 2', points(result)],
    ])
    attempts(byId('content'), first, 1)
    attempts(byId('content'), game, 2)
    action('Nog een duel', () => start(1), true)
    if (!game.level) action('Nieuwe reeks', newSeries(id, date))
    copyButton(
      [
        'EXIT Sportdag · ' + name,
        first.score + ' – ' + result + (game.level ? ' sterren' : ' punten'),
        location.origin +
          '/sport/' +
          (game.level
            ? cupLink(id, game.level)
            : '#' + id + '/' + date + '/' + Math.max(first.score, result)),
      ].join('\n'),
    )
  } else if (game.level) {
    cupResult()
  } else {
    const record = recap.award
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
    attempts(byId('content'), game)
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
  const train = player ? null : action('Oefenen', chooseAttempt)
  const leave = game.level
    ? !byId('actions').querySelector('a[href$="#beker"]')
      ? action('Alle bekerlevels', '#beker')
      : null
    : action('Alle spellen', '#sportdag')
  if (train && leave) {
    const row = document.createElement('div')
    row.className = 'replay'
    byId('actions').append(row)
    row.append(train, leave)
  }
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
  if (mode === 'review') resultPanel()
  else if (mode === 'result') location.hash = game.level ? 'beker' : 'sportdag'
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
    } else if (mode === 'intro' || mode === 'cup') location.hash = game?.level ? 'beker' : 'sportdag'
  }
  if (mode === 'intro' && (e.code === 'Space' || e.code === 'Enter') && !e.target.closest('button,a')) {
    e.preventDefault()
    start()
  }
})
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  else if (mode === 'home' || mode === 'cup') updateMenu()
  else animate()
})
window.addEventListener('pageshow', updateMenu)
window.addEventListener('storage', updateMenu)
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
