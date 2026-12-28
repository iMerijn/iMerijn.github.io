import { newRun, move, step, charge, chaseTime, advice } from './run.js'
import { createPark } from './park.js'

const el = (id) => document.getElementById(id)
const canvas = el('park'),
  panel = el('panel')
let finish = 0
let mode = 'menu',
  run = newRun(),
  park,
  previous = 0,
  time = 0,
  noticeUntil = 0,
  startedAt = 0
let sound = true,
  best = 0,
  audio
try {
  best = Number(localStorage.getItem('parkRun.best')) || 0
  sound = localStorage.getItem('parkRun.sound') !== 'off'
} catch {}
const format = (n) => Math.floor(n).toLocaleString('nl-NL') + ' m'
el('best').textContent = format(best)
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
      coin: [935, 1590, 0.093],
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
let lastMeters = -1,
  lastCoins = -1,
  lastShield = false
function hud() {
  const danger = !!run.pressure && !run.crash
  if (el('danger').hidden === danger) el('danger').hidden = !danger
  if (run.pressure) el('clock').style.transform = 'scaleX(' + run.pressure / chaseTime + ')'
  if (lastMeters !== Math.floor(run.distance)) {
    lastMeters = Math.floor(run.distance)
    el('meters').textContent = format(lastMeters)
  }
  if (lastCoins === run.coins && lastShield === run.shield) return
  lastCoins = run.coins
  lastShield = run.shield
  el('coins').textContent = run.coins
  el('charge').style.width = (run.shield ? 100 : (run.energy / charge) * 100) + '%'
  el('charge').parentElement.classList.toggle('ready', run.shield)
}
function show(next) {
  mode = next
  const menu = mode === 'menu' || mode === 'help'
  canvas.classList.toggle('play', !menu)
  panel.classList.toggle('finish', mode === 'over')
  for (const id of ['menu', 'back', 'record', 'help']) el(id).hidden = !menu
  for (const id of ['pause', 'stats']) el(id).hidden = menu || mode === 'over'
  if (mode === 'caught') {
    el('pause').hidden = true
    el('cue').hidden = true
    return
  }
  if (mode === 'play' || mode === 'menu') {
    dirty = true
    if (panel.open) panel.close()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    previous = performance.now()
    return
  }
  el('heading').textContent = { help: 'Hoe speel je?', pause: 'Pauze', over: 'Tobi heeft je!' }[mode]
  el('guide').hidden = mode === 'over'
  el('results').hidden = mode !== 'over'
  el('action').textContent = { help: 'Begrepen', pause: 'Verder', over: 'Opnieuw' }[mode]
  el('home').hidden = mode === 'help'
  if (mode === 'over') {
    const meters = Math.floor(run.distance)
    if (meters > best) {
      best = meters
      el('heading').textContent = 'Nieuw record!'
      el('best').textContent = format(best)
      try {
        localStorage.setItem('parkRun.best', best)
      } catch {}
    }
    el('score').textContent = format(meters)
    el('summary').textContent =
      run.coins + ' ' + (run.coins === 1 ? 'munt' : 'munten') + ' · Record ' + format(best)
    el('reason').textContent = advice[run.crash]
  }
  panel.showModal()
  panel.scrollTop = 0
  el('action').focus({ preventScroll: true })
}
function reset(next) {
  finish = 0
  swipe = null
  el('cue').hidden = true
  run = newRun()
  startedAt = time
  hud()
  show(next)
  if (next === 'play') {
    unlock()
    effect('click')
  }
}
function resume() {
  if (mode === 'over') reset('play')
  else show(mode === 'pause' ? 'play' : 'menu')
}
function signal(kind) {
  effect(kind)
  if (kind === 'stumble') el('cue').hidden = true
  if (kind === 'crash') {
    robotCall()
    return
  }
  park.burst(kind === 'coin' ? 5 : 21)
  if (kind === 'shield') message('Schild verdiend!')
  if (kind === 'save') message('Gered door je schild!')
  if (kind === 'bounce') el('cue').hidden = true
}
function play(direction) {
  if (mode === 'play' && move(run, direction)) {
    effect(direction)
    if (el('cue').dataset.hint === direction) el('cue').hidden = true
  }
}
el('start').onclick = () => reset('play')
el('help').onclick = () => show('help')
el('pause').onclick = () => show('pause')
el('action').onclick = resume
el('home').onclick = () => reset('menu')
panel.oncancel = (e) => {
  e.preventDefault()
  mode === 'over' ? reset('menu') : resume()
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
  if (mode === 'play') show('pause')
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
let swipe
canvas.onpointerdown = (e) => {
  if (mode !== 'play' || !e.isPrimary) return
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
  gesture(e)
  swipe = null
}
canvas.onpointercancel = () => {
  swipe = null
}
// Toon de actie pas als je hem direct kunt uitvoeren.
const hints = [
  [27, 38, '↑  Spring!', 'up', () => run.lane === 0 && !run.air],
  [57, 68, '↓  Glijd!', 'down', () => run.lane === 0 && !run.slide],
  [73, 94, '←  Naar de linkerbaan', 'left', () => run.lane !== -1],
  [103, 119, 'Trampoline links', '', () => true],
]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let dirty = true
function render(now) {
  requestAnimationFrame(render)
  const menu = mode === 'menu'
  if (!dirty && mode !== 'play' && mode !== 'caught' && (!menu || reduced.matches || now - previous < 32))
    return
  dirty = false
  const dt = Math.max(0, Math.min(0.08, (now - previous) / 1000))
  previous = now
  time += dt
  if (time > noticeUntil) el('cue').hidden = true
  if (mode === 'play') {
    let left = dt
    while (left > 0) {
      const slice = Math.min(left, 1 / 90)
      step(run, slice, signal)
      left -= slice
    }
    if (el('cue').hidden) {
      for (const [a, b, text, direction, needed] of hints) {
        if (run.distance >= a && run.distance < b && needed()) {
          message(text, (b - run.distance) / run.speed)
          el('cue').dataset.hint = direction
        }
      }
    }
    hud()
    if (run.crash) show('caught')
  }
  if (mode === 'caught') {
    finish = reduced.matches ? 1 : Math.min(1, finish + dt / 0.78)
    if (finish === 1) show('over')
  }
  park.draw(run, menu || mode === 'help', time - startedAt, dt, finish)
}
async function boot() {
  await Promise.all([el('brand').decode(), document.fonts.load('900 24px Outfit').catch(() => {})])
  park = createPark(canvas)
  window.addEventListener('resize', () => {
    park.resize()
    dirty = true
  })
  el('loading').hidden = true
  el('start').disabled = false
  requestAnimationFrame(render)
}
boot().catch((err) => {
  console.error(err)
  el('loading').hidden = false
  el('loading').textContent = 'Laden mislukt. Controleer of WebGL 2 aanstaat.'
})
