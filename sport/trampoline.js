import { Round, clamp } from './series.js'

export const safe = 0.16
const brake = 16
// De getallen zijn het aantal salto's per richting. In een wisselsprong
// begint de terugweg altijd met een nieuwe invoer van de speler.
const routines = [
  [[1], [1], [2]],
  [
    [1, 1],
    [1, 1],
    [1, 1],
  ],
  [
    [2, 1],
    [1, 2],
    [2, 1],
  ],
]

export class Trampoline extends Round {
  constructor(...args) {
    super('trampoline', ...args)
    this.reset()
  }
  reset() {
    this.target = this.random()() < 0.5 ? -1 : 1
    const routine = routines[this.level - 1]?.[this.index]
    this.request = routine?.[0] ?? (this.index >= 2 && this.index % 2 === 0 ? 2 : 1)
    this.reverse = routine?.[1] ?? 0
    this.waiting = this.cued = false
    this.suspended = 0
    this.anchor = 0
    this.duration = this.level ? [0, 2.26, 2.63, 3.13][this.level] : Math.min(2.49, 1.86 + 0.23 * this.chain)
    this.speed = this.angle = this.hold = this.air = 0
    this.landing = 0
  }
  spin(direction) {
    if (this.phase === 'ready' && direction) {
      this.phase = 'flying'
      this.notify('jump')
    }
    if (this.phase !== 'flying') return
    if (this.waiting && direction !== this.target) return
    if (this.suspended && !direction) return
    const wake = this.suspended || this.waiting
    this.suspended = 0
    this.waiting = false
    this.hold = Math.sign(direction)
    if (wake) this.notify('resume')
  }
  suspend() {
    if (this.phase !== 'flying' || this.suspended) return
    this.suspended = this.hold || (this.waiting ? this.target : 0)
    this.hold = 0
  }
  // Hoek in omwentelingen. De wijzer voorspelt waar de robot uitkomt
  // als de speler nú loslaat, inclusief de korte uitloop bij het strekken.
  get stop() {
    const t = Math.min(this.duration - this.air, Math.abs(this.speed) / brake)
    return this.angle + this.speed * t - (Math.sign(this.speed) * brake * t * t) / 2
  }
  get height() {
    const t = this.air / this.duration
    return 4 * t * (1 - t) * Math.min(1, (this.duration / 2.49) ** 2)
  }
  get progress() {
    return (this.stop - this.anchor) * this.target
  }
  get onTarget() {
    const count = this.level ? this.progress : Math.abs(this.progress)
    return (
      !this.reverse &&
      Math.abs(count - Math.round(count)) <= safe &&
      (this.level ? Math.round(count) === this.request : Math.round(count) >= this.request)
    )
  }
  move(dt) {
    if (this.suspended) return
    if (this.phase === 'feedback') {
      this.landing += dt
      this.angle += (Math.round(this.angle) - this.angle) * Math.min(1, dt * 12)
      return
    }
    if (this.phase !== 'flying') return
    dt = Math.min(dt, this.duration - this.air)
    this.air += dt
    const to = this.hold * (this.level === 1 ? 1.1 : 1.31)
    const previous = this.speed
    this.speed += clamp(to - this.speed, -brake * dt, brake * dt)
    this.angle += ((previous + this.speed) * dt) / 2
    if (this.reverse && this.progress >= this.request) {
      this.anchor = this.angle = this.request * this.target
      this.hold = this.speed = 0
      this.waiting = true
      this.target *= -1
      this.request = this.reverse
      this.reverse = 0
      this.notify('switch')
    }
    if (this.onTarget && !this.cued && this.hold) this.notify('zone')
    this.cued = this.onTarget
    if (this.air < this.duration) return
    const turns = Math.round(this.angle - this.anchor)
    const error = Math.abs(turns + this.anchor - this.angle)
    this.speed = this.hold = 0
    if (this.level) {
      if (this.reverse || this.waiting) return this.finish(this.waiting ? 'Wissel eerder' : 'Draai door', 0)
      if (turns * this.target < 0) return this.finish('Andere kant op', 0)
      if (!this.onTarget)
        return this.finish(this.progress > this.request ? 'Laat eerder los' : 'Nog iets verder', 0)
      return this.finish(this.anchor ? 'Mooie wissel!' : 'Precies goed!', 1)
    }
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
