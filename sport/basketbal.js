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

export class Hoops extends Round {
  constructor(...args) {
    super('basketbal', ...args)
    this.reset()
  }
  reset() {
    const random = this.random()
    this.hoop = { x: 8.53 - random() * 1.83, y: 2.87 + random() * 0.82 }
    this.board = this.hoop.x + 1.01
    this.wind = this.index < 2 ? 0 : (random() > 0.5 ? 1 : -1) * (0.44 + 0.16 * this.index)
    this.touchedRim = this.touchedBoard = this.collected = false
    this.air = this.drop = 0
    // Zet de ster op een haalbare parabool, onafhankelijk van de wind.
    const apex = 5.1 + random() * 0.89
    const vy = Math.sqrt(2 * gravity * (apex - origin.y))
    const time = vy / gravity + Math.sqrt((2 * (apex - this.hoop.y)) / gravity)
    const vx = (this.hoop.x - origin.x) / time - (this.wind * time) / 2
    this.star = trajectory({ ...origin, vx, vy }, this.wind, time * (0.46 + random() * 0.2))
    this.aim(vx + (random() < 0.5 ? -0.83 : 0.83), apex - 0.38)
  }
  aim(vx, height) {
    if (this.phase !== 'ready') return
    this.vx = clamp(vx, 1.6, 8)
    this.height = clamp(height, 2.6, 6.37)
    this.ball = { ...origin, vx: this.vx, vy: Math.sqrt(2 * gravity * (this.height - origin.y)) }
  }
  shoot() {
    if (this.phase !== 'ready') return
    this.phase = 'flying'
    this.notify('throw')
  }
  move(dt) {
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
    const previous = this.ball
    const b = (this.ball = trajectory(previous, this.wind, dt))
    if (!this.collected && Math.hypot(b.x - this.star.x, b.y - this.star.y) < 0.48) {
      this.collected = true
      this.notify('star')
    }
    if (deflect(b, clamp(b.x, this.board, this.board + 0.15), clamp(b.y, y - 0.32, y + 1.72), radius, 0.7)) {
      this.touchedBoard = true
      this.notify('bounce')
    }
    for (const edge of [x - ring, x + ring]) {
      if (deflect(b, edge, y, radius + rim, 0.64)) {
        this.touchedRim = true
        this.notify('bounce')
      }
    }
    if (b.y <= y && previous.y > y && Math.abs(b.x - x) <= ring - radius) {
      b.vx = (x - b.x) * 2.8
      b.vy = -3
      const bonus = !this.touchedRim || this.touchedBoard
      return this.finish(
        this.touchedBoard ? 'Via het bord!' : this.touchedRim ? 'Raak!' : 'Swish!',
        100 + (bonus ? 50 : 0) + (this.collected ? 50 : 0),
      )
    }
    if (b.y < radius || b.x > 11 || b.x < -0.5 || this.air > 3.4) {
      const miss = this.touchedRim
        ? 'Op de rand!'
        : this.touchedBoard
          ? 'Via het bord mis'
          : this.height < y + 0.3
            ? 'Mik hoger'
            : b.x < x
              ? 'Te kort!'
              : 'Te ver!'
      this.finish(miss, 0, 1)
    }
  }
}
