import { Round, clamp } from './series.js'

export const safe = 0.16
const brake = 16

export class Trampoline extends Round {
  constructor(...args) {
    super('trampoline', ...args)
    this.reset()
  }
  reset() {
    this.target = this.random()() < 0.5 ? -1 : 1
    this.request = this.index >= 2 && this.index % 2 === 0 ? 2 : 1
    this.duration = 1.86 + 0.21 * Math.min(this.chain, 3)
    this.speed = this.angle = this.hold = this.air = 0
    this.landing = 0
  }
  spin(direction) {
    if (this.phase === 'ready' && direction) {
      this.phase = 'flying'
      this.notify('jump')
    }
    if (this.phase === 'flying') this.hold = Math.sign(direction)
  }
  // Hoek in omwentelingen. De wijzer voorspelt waar de robot uitkomt
  // als de speler nú loslaat, inclusief de korte uitloop bij het strekken.
  get stop() {
    const t = Math.min(this.duration - this.air, Math.abs(this.speed) / brake)
    return this.angle + this.speed * t - (Math.sign(this.speed) * brake * t * t) / 2
  }
  get height() {
    const t = this.air / this.duration
    return 4 * t * (1 - t) * (this.duration / 2.49) ** 2
  }
  move(dt) {
    if (this.phase === 'feedback') {
      this.landing += dt
      this.angle += (Math.round(this.angle) - this.angle) * Math.min(1, dt * 12)
      return
    }
    if (this.phase !== 'flying') return
    dt = Math.min(dt, this.duration - this.air)
    this.air += dt
    const to = this.hold * 1.31
    const previous = this.speed
    this.speed += clamp(to - this.speed, -brake * dt, brake * dt)
    this.angle += ((previous + this.speed) * dt) / 2
    if (this.air < this.duration) return
    const turns = Math.round(this.angle)
    const error = Math.abs(turns - this.angle)
    this.speed = this.hold = 0
    if (!turns) return this.finish('Draai iets langer', 0)
    if (error > safe)
      return this.finish(Math.abs(this.angle) > Math.abs(turns) ? 'Laat eerder los' : 'Nog iets verder', 0)
    const bonus = turns * this.target >= this.request
    const perfect = error <= 0.055
    const label = perfect
      ? 'Perfect!'
      : Math.abs(turns) >= 3
        ? 'Driedubbel!'
        : Math.abs(turns) === 2
          ? 'Dubbele salto!'
          : 'Salto!'
    this.finish(label + (bonus ? ' ★' : ''), Math.abs(turns) * 100 + (perfect ? 50 : 0) + (bonus ? 50 : 0))
  }
}
