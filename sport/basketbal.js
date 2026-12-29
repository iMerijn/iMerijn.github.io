import { Round, clamp } from './series.js'

export const gravity = 11
export const radius = 0.265
export const ring = 0.67
export const rim = 0.058
export const origin = { x: 1.26, y: 1.1 }

// Vrije vlucht, in meters en seconden. Richtlijn en worp gebruiken dezelfde
// versnellingen. Na een botsing gaat de simulatie met een nieuwe snelheid verder.
export function trajectory(ball, wind, t) {
  return {
    x: ball.x + ball.vx * t + (wind * t * t) / 2,
    y: ball.y + ball.vy * t - (gravity * t * t) / 2,
    vx: ball.vx + wind * t,
    vy: ball.vy - gravity * t,
  }
}

function deflect(ball, x, y, r, restitution) {
  const dx = ball.x - x
  const dy = ball.y - y
  const d = Math.hypot(dx, dy)
  if (d >= r || d === 0) return false
  const nx = dx / d
  const ny = dy / d
  ball.x = x + nx * r
  ball.y = y + ny * r
  const dot = ball.vx * nx + ball.vy * ny
  if (dot >= 0) return false
  ball.vx -= (1 + restitution) * nx * dot
  ball.vy -= (1 + restitution) * ny * dot
  return true
}

// De stippellijn en de echte bal raken hetzelfde bord en dezelfde ring.
// Reken botsingen uit ten opzichte van de bewegende basket.
function step(previous, wind, hoop, lastY, dt) {
  const { x, y } = hoop
  const board = x + 1.01
  const b = trajectory(previous, wind, dt)
  const speed = (y - lastY) / dt
  b.vy -= speed
  const bank = deflect(b, clamp(b.x, board, board + 0.15), clamp(b.y, y - 0.32, y + 1.72), radius, 0.7)
  const left = deflect(b, x - ring, y, radius + rim, 0.64)
  const right = deflect(b, x + ring, y, radius + rim, 0.64)
  b.vy += speed
  const made = b.y <= y && previous.y > lastY && b.vy < 0 && Math.abs(b.x - x) <= ring - radius
  const out = b.y < radius || b.x > 11 || b.x < -0.5
  return { b, bank, edge: left || right, made, out }
}

export class Hoops extends Round {
  constructor(...args) {
    super('basketbal', ...args)
    this.reset()
  }
  reset() {
    const random = this.random()
    this.home = { x: 8.53 - random() * 1.83, y: 2.87 + random() * 0.82 }
    this.moving = this.level === 3
    this.hoop = this.hoopAt(0)
    this.board = this.hoop.x + 1.01
    this.wind = this.index < 2 ? 0 : (random() > 0.5 ? 1 : -1) * (0.44 + 0.16 * this.index)
    if (this.moving) this.wind = [0, -0.7, 1.05][this.index]
    this.touchedRim = this.touchedBoard = this.collected = this.made = false
    this.trail = []
    this.impact = null
    this.air = this.drop = 0
    // Zet de ster op een haalbare parabool, onafhankelijk van de wind.
    const apex = 5.1 + random() * 0.89
    const vy = Math.sqrt(2 * gravity * (apex - origin.y))
    const time = vy / gravity + Math.sqrt((2 * (apex - this.hoop.y)) / gravity)
    const vx = (this.hoop.x - origin.x) / time - (this.wind * time) / 2
    this.star = trajectory({ ...origin, vx, vy }, this.wind, time * (0.46 + random() * 0.2))
    const offset = this.level >= 2 ? -0.71 + this.index * 0.14 : random() < 0.5 ? -0.83 : 0.83
    this.aim(vx + offset, apex - 0.38)
  }
  hoopAt(time) {
    if (!this.moving) return this.home
    const phase = time * (1.42 + this.index * 0.38)
    return { x: this.home.x, y: this.home.y + Math.sin(phase) * 0.76 }
  }
  aim(vx, height) {
    if (this.phase !== 'ready') return
    this.vx = clamp(vx, 1.6, 8)
    this.height = clamp(height, 2.6, 6.37)
    this.ball = { ...origin, vx: this.vx, vy: Math.sqrt(2 * gravity * (this.height - origin.y)) }
    this.preview = null
  }
  saveAim() {
    return { vx: this.vx, height: this.height }
  }
  restoreAim({ vx, height }) {
    this.aim(vx, height)
  }
  guide() {
    if (this.preview && !this.moving) return this.preview
    const dots = []
    let b = this.ball,
      lastY = this.hoop.y,
      banked = false
    const dt = 1 / 120
    for (let i = 1; i <= 408; i++) {
      const hoop = this.hoopAt(this.time + i * dt)
      const next = step(b, this.wind, hoop, lastY, dt)
      b = next.b
      lastY = hoop.y
      if (next.bank) banked = true
      if (next.out) break
      if (!(i % 6) || next.bank || next.edge || next.made)
        dots.push({ x: b.x, y: b.y, banked, impact: next.bank || next.edge })
      if (next.made) break
    }
    this.preview = dots
    return dots
  }
  shoot() {
    if (this.phase !== 'ready') return
    this.phase = 'flying'
    this.notify('throw')
  }
  move(dt) {
    const lastY = this.hoop.y
    if (this.moving && this.phase !== 'feedback') this.hoop = this.hoopAt(this.time)
    if (this.phase === 'ready') return
    if (this.phase === 'feedback') {
      this.drop += dt
      this.ball = trajectory(this.ball, 0, dt)
      if (this.ball.y < radius) {
        this.ball.y = radius
        this.ball.vy = Math.abs(this.ball.vy) * 0.52
        this.ball.vx *= 0.94
      }
      return
    }
    const { x, y } = this.hoop
    this.air += dt
    const { b, bank, edge, made, out } = step(this.ball, this.wind, this.hoop, lastY, dt)
    this.trail.push(this.ball)
    if (this.trail.length > 22) this.trail.shift()
    this.ball = b
    if (!this.level && !this.collected && Math.hypot(b.x - this.star.x, b.y - this.star.y) < 0.48) {
      this.collected = true
      this.notify('star')
    }
    if (bank || edge) {
      this.impact = { x: b.x, y: b.y, time: this.time, bank }
      this.touchedBoard ||= bank
      this.touchedRim ||= edge
      this.notify('bounce')
    }
    if (made) {
      this.made = true
      b.vx = (x - b.x) * 2.8
      b.vy = -3
      if (this.level === 1 && (this.touchedBoard || this.touchedRim)) return this.finish('Raak, met stuit', 0)
      if (this.level === 2 && !this.touchedBoard) return this.finish('Raak, zonder bord', 0)
      const bonus = !this.touchedRim || this.touchedBoard
      return this.finish(
        this.touchedBoard ? 'Via het bord!' : this.touchedRim ? 'Raak!' : 'Swish!',
        100 + (bonus ? 50 : 0) + (this.collected ? 50 : 0),
      )
    }
    if (out || this.air > 3.4) {
      this.short = b.x < x
      const miss = this.touchedRim
        ? 'Op de rand!'
        : this.touchedBoard
          ? 'Via het bord mis'
          : this.height < y + 0.3
            ? 'Mik hoger'
            : this.short
              ? 'Te kort!'
              : 'Te ver!'
      this.finish(miss, 0, 1)
    }
  }
}
