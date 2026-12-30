import { newRun, move, step, charge, chaseTime, advice } from './run.js'
import { createPark } from './park.js'
import { OfflineGame } from '../game/offline.js'
import { routeRandom, daily, endless, practice, challenge, today, coach, hoopGoal } from './routes.js'
import { ParkDuel } from './duel-view.js'
import { raceLabel } from './duel.js'
import { ParkLog, format, invite } from './scoreboard.js'

const el = (id) => document.getElementById(id)
if (document.referrer.startsWith(location.origin + '/games/')) {
  el('back').href = '/games/'
  el('back').title = 'Alle games'
  el('back').setAttribute('aria-label', 'Terug naar alle games')
}

const canvas = el('park'),
  panel = el('panel')
let finish = 0,
  recordPassed = false
let mode = 'menu',
  run = newRun(),
  park,
  previous = 0,
  time = 0,
  noticeUntil = 0,
  startedAt = 0
const log = new ParkLog()
const duel = new ParkDuel()
const offline = new OfflineGame(syncDownload, 'park-run.offline.')
function syncDownload() {
  el('download').hidden = !offline.supported || mode !== 'help'
  el('offline').disabled = offline.busy
  el('offline').textContent = offline.enabled ? 'Offlinekopie verwijderen' : 'Bewaar voor offline spelen'
  el('cacheStatus').textContent = offline.message || (offline.enabled
    ? 'Je kunt Park Run zonder internet openen.'
    : 'Alle spelstanden van Park Run · minder dan 1 MB')
}
el('offline').onclick = () => offline.toggle()
let route = endless(log.best), countdown = 0
let sound = true,
  audio
try {
  el('padOn').checked = localStorage.getItem('parkRun.pad') === 'on'
  sound = localStorage.getItem('parkRun.sound') !== 'off'
} catch {}
el('padOn').onchange = () => {
  try {
    localStorage.setItem('parkRun.pad', el('padOn').checked ? 'on' : 'off')
  } catch {}
}
const marker = () => route.target ?? log.best
el('sound').setAttribute('aria-pressed', sound)
el('full').hidden = !document.fullscreenEnabled
function unlock() {
  if (!sound || !window.AudioContext) return
  audio ??= new AudioContext()
  if (audio.state === 'suspended') audio.resume().catch(() => {})
}
function effect(name) {
  if (!sound || !audio) return
  const [a, b, duration] =
    {
      coin: [935 + (run.coins % 4) * 27, 1590 + (run.coins % 4) * 47, 0.071],
      hoop: [540, 2240, 0.21],
      land: [103, 44, 0.095],
      magnet: [278, 1170, 0.19],
      record: [410, 1320, 0.26],
      up: [254, 668, 0.169],
      down: [293, 65, 0.14],
      crash: [190, 36, 0.42],
      stumble: [231, 66, 0.24],
      bounce: [240, 1373, 0.377],
      shield: [670, 1940, 0.316],
      save: [820, 260, 0.269],
      click: [360, 571, 0.091],
    }[name] || []
  if (!a) return
  const now = audio.currentTime,
    osc = audio.createOscillator(),
    gain = audio.createGain()
  osc.type = name === 'crash' ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(a, now)
  osc.frequency.exponentialRampToValueAtTime(b, now + duration)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(0.115, now + 0.009)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  osc.connect(gain).connect(audio.destination)
  osc.start(now)
  osc.stop(now + duration)
}
// Korte ruispuls voor het glijden, een passerend busje en een harde landing.
let noise
function whoosh(duration, volume) {
  if (!sound || !audio) return
  if (!noise) {
    noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const now = audio.currentTime
  const filter = audio.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(1600, now)
  filter.frequency.exponentialRampToValueAtTime(140, now + duration)
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(volume, now + duration * 0.19)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  const source = audio.createBufferSource()
  source.buffer = noise
  source.connect(filter).connect(gain).connect(audio.destination)
  source.start(now)
  source.stop(now + duration)
}
function robotCall() {
  if (!sound || !audio) return
  const t = audio.currentTime
  const tone = audio.createOscillator()
  const gain = audio.createGain()
  tone.frequency.setValueAtTime(652, t)
  tone.frequency.linearRampToValueAtTime(960, t + 0.061)
  tone.frequency.linearRampToValueAtTime(445, t + 0.3)
  for (let i = 0; i < 32; i++) gain.gain.setValueAtTime(i % 2 ? 0.025 : 0.043, t + i * 0.009)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.32)
  tone.connect(gain).connect(audio.destination)
  tone.start(t)
  tone.stop(t + 0.32)
}
function message(text, duration = 1.38) {
  el('cue').hidden = false
  el('cue').dataset.hint = ''
  el('cue').textContent = text
  noticeUntil = time + duration
}
let lastLane,
  lastMeters = -1,
  lastCoins = -1,
  lastShield = false,
  lastStreak = -1,
  lastMagnet = -1
function hud() {
  if (lastLane !== run.lane) {
    lastLane = run.lane
    el('lane').dataset.index = run.lane + 1
    el('lane').firstElementChild.textContent = ['Linkerbaan', 'Middelste baan', 'Rechterbaan'][run.lane + 1]
  }
  const danger = !!run.pressure && !run.crash
  if (el('danger').hidden === danger) el('danger').hidden = !danger
  if (run.pressure) el('clock').style.transform = 'scaleX(' + run.pressure / chaseTime + ')'
  const magnet = Math.ceil(run.magnet)
  if (lastMagnet !== magnet) {
    lastMagnet = magnet
    el('magnet').hidden = !magnet
    el('timeLeft').textContent = magnet + ' s'
  }
  if (lastStreak !== run.streak) {
    lastStreak = run.streak
    el('combo').hidden = run.streak < 3
    el('streak').textContent = run.streak + ' stunts'
  }
  if (!recordPassed && !route.end && marker() > 0 && Math.floor(run.distance) > marker()) {
    recordPassed = true
    el('distance').classList.add('record')
    park.burst(26)
    effect('record')
  }
  if (lastMeters !== Math.floor(run.distance)) {
    lastMeters = Math.floor(run.distance)
    el('meters').textContent = format(lastMeters)
    const target = route.end ?? route.target
    if (target) {
      el('routeProgress').style.transform = 'scaleX(' + Math.min(1, lastMeters / target) + ')'
      el('progress').textContent = route.kind === 'duel' ? raceLabel(route, lastMeters, run.coins, run.hoops) :
        route.target && lastMeters > target ? 'Voorbij!' :
        format(target) + (route.kind === 'daily' ? ' · ' + run.hoops + '/' + hoopGoal + ' ringen' : '')
    }
  }
  if (lastCoins === run.coins && lastShield === run.shield) return
  lastCoins = run.coins
  lastShield = run.shield
  el('coins').textContent = run.coins
  const shield = el('charge').parentElement
  const energy = run.shield ? charge : run.energy
  el('charge').style.width = (energy / charge) * 100 + '%'
  shield.classList.toggle('ready', run.shield)
  shield.setAttribute('aria-valuemax', charge)
  shield.setAttribute('aria-valuenow', energy)
  shield.setAttribute('aria-valuetext', run.shield ? 'Schild klaar' : energy + ' van ' + charge + ' munten')
}
function show(next) {
  mode = next
  swipe = null
  const menu = ['menu', 'help', 'intro', 'records', 'duel'].includes(mode)
  const playing = mode === 'play'
  canvas.classList.toggle('play', !menu)
  const duelResult = mode === 'over' && route.kind === 'duel'
  panel.classList.toggle('finish', mode === 'over' && !duelResult)
  panel.classList.toggle('duel', mode === 'duel' || duelResult)
  el('duel-change').hidden = true
  for (const id of ['menu', 'back', 'record', 'help', 'duel']) el(id).hidden = !menu
  el('pause').hidden = !playing && mode !== 'count'
  el('stats').hidden = menu || mode === 'over'
  el('pad').hidden = !playing || !el('padOn').checked
  el('bonuses').classList.toggle('raised', !el('pad').hidden)
  el('target').hidden = !playing || route.kind === 'endless'
  el('count').hidden = mode !== 'count'
  el('danger').hidden = !playing || !run.pressure
  el('cue').hidden = true
  if (mode === 'caught') return
  if (playing || mode === 'menu' || mode === 'count') {
    dirty = true
    if (panel.open) panel.close()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    previous = performance.now()
    if (mode === 'menu') log.refresh()
    return
  }
  el('heading').textContent = {
    help: 'Hoe speel je?',
    pause: 'Pauze',
    over: run.pressure ? 'Tobi heeft je!' : 'Gebotst!',
  }[mode] || ''
  el('guide').hidden = mode !== 'help' && mode !== 'pause'
  syncDownload()
  el('results').hidden = mode !== 'over' || duelResult
  el('details').hidden = !['intro', 'records'].includes(mode)
  el('padChoice').hidden = ['records', 'over'].includes(mode)
  el('action').textContent = { help: 'Begrepen', pause: 'Verder', over: 'Opnieuw', intro: 'Start', records: 'Terug' }[mode]
  el('home').hidden = mode === 'help' || mode === 'records'
  el('share').hidden = el('link').hidden = true
  el('arcade').hidden = mode !== 'records' && !(mode === 'over' && route.kind === 'daily')
  if (!el('details').hidden) log.intro(route, mode === 'records')
  if (mode === 'duel' || duelResult) {
    el('details').hidden = false
    el('padChoice').hidden = false
    if (duelResult) duel.finish(run)
    else duel.open()
  } else if (mode === 'over') {
    el('reason').textContent = advice[run.crash] || ''
    log.finish(route, run)
    invite(route, run)
  }
  panel.showModal()
  panel.scrollTop = 0
  el('action').focus({ preventScroll: true })
}
function preview(selection) {
  route = selection
  show('intro')
}
function reset(next, selection = endless(log.best)) {
  finish = 0
  route = selection
  run = newRun(routeRandom(route.seed), route.veteran, route)
  recordPassed = false
  lastMeters = lastCoins = -1
  el('distance').classList.remove('record')
  el('routeName').textContent = { daily: 'Dagrit', practice: 'Oefenen', race: 'Duel' }[route.kind] || ''
  if (route.kind === 'duel') el('routeName').textContent = 'Speler ' + route.player
  el('duel-marker').hidden = !route.rival
  if (route.rival) el('duel-marker').style.left = 100 * route.rival.meters / route.end + '%'
  el('charge').parentElement.hidden = run.practice
  startedAt = time
  hud()
  show(next)
  if (next === 'play') {
    unlock()
    effect('click')
  }
}
function resume() {
  if (mode === 'pause') {
    countdown = 1.8
    el('count').textContent = '3'
    show('count')
  } else if (mode === 'duel' || (mode === 'over' && route.kind === 'duel')) {
    reset('play', duel.start())
  } else if (mode === 'over' || mode === 'intro') {
    if (route.kind === 'daily' && route.date !== today()) return preview(daily())
    reset('play', route.kind === 'endless' ? endless(log.best) : route)
  } else show('menu')
}
function signal(kind, obstacle) {
  if (kind === 'finish') {
    park.burst(38)
    return effect('record')
  }
  if (kind === 'lesson') {
    effect('stumble')
    return message({ hurdle: '↑  Spring over de horde', ball: '↑  Spring over de bal', gate: '↓  Glijd onder het doel' }[obstacle] || '↔  Wissel van baan', 0.65)
  }
  effect(kind)
  if (kind === 'stumble' || kind === 'crash') {
    el('cue').hidden = true
    if (run.pressure) robotCall()
    else whoosh(0.29, 0.28)
    if (!reduced.matches) el('impact').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380 })
    park.burst(24)
    return
  }
  if (kind === 'pass') return whoosh(0.31, 0.16)
  if (kind === 'land') {
    if (run.landing > 0.18) {
      whoosh(0.28, 0.15)
      park.burst(16)
    }
    return
  }
  if (kind === 'up') return
  if (kind === 'trick' && run.streak !== 3) return
  park.burst(kind === 'coin' ? 4 : 21)
  if (kind === 'hoop') {
    message('Ring! +10 munten', 0.67)
    if (!reduced.matches)
      el('coins').parentElement.animate(
        [{ transform: 'scale(1.25)', color: '#ffdc11' }, { transform: 'scale(1)' }],
        { duration: 350 },
      )
  }
  if (kind === 'trick') message('Dubbele munten!', 0.73)
  if (kind === 'save') message('Tobi-schild gebruikt', 0.71)
  if (kind === 'bounce') {
    whoosh(0.53, 0.12)
    el('cue').hidden = true
  }
}
function play(direction) {
  if (mode === 'play' && move(run, direction)) {
    effect(direction)
    if (direction === 'down') whoosh(0.27, 0.093)
    if (direction === 'left' || direction === 'right') whoosh(0.16, 0.061)
    if (el('cue').dataset.hint === direction) el('cue').hidden = true
  }
}
el('start').onclick = () => reset('play')
el('daily').onclick = () => preview(daily())
el('practice').onclick = () => preview(practice)
el('duel').onclick = () => show('duel')
el('record').onclick = () => show('records')
el('help').onclick = () => show('help')
el('pause').onclick = () => show('pause')
el('action').onclick = resume
el('home').onclick = () => reset('menu')
panel.oncancel = (e) => {
  e.preventDefault()
  if (mode === 'pause') resume()
  else reset('menu')
}
el('sound').onclick = () => {
  sound = !sound
  el('sound').setAttribute('aria-pressed', sound)
  try {
    localStorage.setItem('parkRun.sound', sound ? 'on' : 'off')
  } catch {}
  unlock()
  effect('click')
  el('sound').blur()
}
el('full').onclick = async () => {
  el('full').blur()
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    message('Volledig scherm niet beschikbaar')
  }
}
function pause() {
  if (mode === 'play' || mode === 'count') show('pause')
}
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
const directions = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  Space: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
}
window.addEventListener('keydown', (e) => {
  if (!park || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
  if ((e.code === 'Space' || e.code === 'Enter') && e.target.closest('button,a')) return
  if (e.code === 'KeyP' && mode === 'pause') return resume()
  if (panel.open) return
  if (e.code === 'KeyM') return el('sound').click()
  if (e.code === 'KeyF' && document.fullscreenEnabled) return el('full').click()
  if (e.code === 'Escape' || e.code === 'KeyP') return pause()
  if (mode === 'menu' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault()
    return reset('play')
  }
  if (mode === 'play' && directions[e.code]) {
    e.preventDefault()
    play(directions[e.code])
  }
})
for (const button of el('pad').querySelectorAll('button')) {
  button.onpointerdown = (event) => {
    if (event.button !== 0) return
    event.preventDefault()
    play(button.dataset.dir)
  }
  button.onclick = (event) => {
    // Chrome kan ook na een echte tik een click met detail 0 sturen.
    // Alleen een losse activering via het toetsenbord of hulpsoftware telt hier.
    if (!event.pointerType && event.detail === 0) play(button.dataset.dir)
  }
}
let swipe
canvas.onpointerdown = (e) => {
  if (mode !== 'play' || !e.isPrimary || e.button !== 0) return
  canvas.setPointerCapture(e.pointerId)
  swipe = e
}
function gesture(e) {
  if (!swipe || swipe.pointerId !== e.pointerId) return
  const x = e.clientX - swipe.clientX,
    y = e.clientY - swipe.clientY
  if (Math.max(Math.abs(x), Math.abs(y)) < 21) return
  play(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up')
  swipe = null
}
canvas.onpointermove = gesture
canvas.onpointerup = (e) => {
  if (e.pointerId !== swipe?.pointerId) return
  gesture(e)
  swipe = null
}
canvas.onpointercancel = (e) => {
  if (e.pointerId === swipe?.pointerId) swipe = null
}
// Toon de actie pas als je hem direct kunt uitvoeren.
const hints = [
  [24, 34, '↑  Spring!', 'up', () => run.lane === 0 && !run.air],
  [50, 60, '↓  Glijd!', 'down', () => run.lane === 0 && !run.slide],
  [63, 76, '←  Pak de schans', 'left', () => run.lane !== -1],
]
function showLesson() {
  const hint = coach(run)
  if (!hint || (el('cue').dataset.hint === hint && !el('cue').hidden)) return
  message({ up: '↑  Spring!', down: '↓  Glijd!', left: '←  Naar links', right: 'Naar rechts  →' }[hint], 0.42)
  el('cue').dataset.hint = hint
}

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let dirty = true
function render(now) {
  requestAnimationFrame(render)
  if (mode === 'count') {
    countdown -= Math.max(0, (now - previous) / 1000)
    previous = now
    if (countdown <= 0) show('play')
    else {
      const shown = String(Math.ceil(countdown / 0.6))
      if (el('count').textContent !== shown) el('count').textContent = shown
    }
  }
  const menu = mode === 'menu'
  if (!dirty && mode !== 'play' && mode !== 'caught' && (!menu || reduced.matches || now - previous < 32))
    return
  dirty = false
  const dt = Math.max(0, Math.min(0.08, (now - previous) / 1000))
  previous = now
  time += dt
  if (time > noticeUntil) el('cue').hidden = true
  if (mode === 'play') {
    let left = run.practice ? dt * 0.7 : dt
    while (left > 0) {
      const slice = Math.min(left, 1 / 90)
      step(run, slice, signal)
      left -= slice
    }
    if (run.practice) showLesson()
    else if (!run.veteran && el('cue').hidden && !run.crash) {
      for (const [a, b, text, direction, needed] of hints) {
        if (run.distance >= a && run.distance < b && needed()) {
          message(text, (b - run.distance) / run.speed)
          el('cue').dataset.hint = direction
        }
      }
    }
    hud()
    if (run.crash || run.finished) show('caught')
  }
  if (mode === 'caught') {
    finish = reduced.matches ? 1 : Math.min(1, finish + dt / (run.pressure ? 0.67 : 0.46))
    if (finish === 1) show('over')
  }
  park.draw(run, menu || ['help', 'intro', 'records', 'duel'].includes(mode), time - startedAt, dt, finish, marker())
}
function openRoute() {
  if (mode !== 'menu') return
  const hash = location.hash
  if (hash === '#dagrit') preview(daily())
  else if (hash === '#oefenen') preview(practice)
  else if (hash === '#parkduel') show('duel')
  else if (hash === '#records') show('records')
  else if (challenge(hash)) preview(challenge(hash))
  else if (hash.startsWith('#race=')) message('Ongeldige racelink')
}
async function boot() {
  await Promise.all([el('brand').decode(), document.fonts.load('900 24px Outfit').catch(() => {})])
  park = createPark(canvas)
  window.addEventListener('resize', () => {
    park.resize()
    dirty = true
  })
  el('loading').hidden = true
  for (const id of ['start', 'daily', 'practice', 'record', 'help', 'duel']) el(id).disabled = false
  window.addEventListener('hashchange', openRoute)
  openRoute()
  offline.check()
  requestAnimationFrame(render)
}
boot().catch((err) => {
  console.error(err)
  el('loading').hidden = false
  el('loading').textContent = 'Laden mislukt. Controleer of WebGL 2 aanstaat.'
})
