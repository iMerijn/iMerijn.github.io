import { Round, clamp } from './series.js'

export const goal = { half: 3, bar: 2.62, radius: 0.14 }
export const wallDepth = 0.68
export const flight = 0.72

export class Penalties extends Round {
  constructor(...args) {
    super('voetbal', ...args)
    this.reset()
  }
  reset() {
    const random = this.random()
    this.side = random() < 0.5 ? 1 : -1
    this.phaseOffset = random() * Math.PI * 2
    this.targetX = this.side * (2.34 - random() * 0.52)
    this.targetY = [0.78, 1.99, 1.3, 0.64, 2.06, 1.2, 1.86][this.index]
    this.wall = this.index >= 2 ? this.targetX * wallDepth : null
    this.x = 0
    this.y = 1.34
    this.curl = 0
    this.u = this.bounce = 0
    this.outcome = ''
    this.keeper = this.keeperAt(0)
    this.star = this.starAt(0)
    this.ball = this.path(0)
  }
  starAt(t) {
    return {
      x: this.targetX,
      y: this.targetY + (this.index < 4 ? 0 : 0.36 * Math.sin(t * 2.2 + this.phaseOffset)),
    }
  }
  keeperAt(t) {
    return Math.sin(t * (1.2 + this.index * 0.15) + this.phaseOffset) * (1.05 + this.index * 0.15)
  }
  aim(x, y) {
    if (this.phase !== 'ready') return
    this.x = clamp(x, -3.48, 3.48)
    this.y = clamp(y, goal.radius, 3.18)
  }
  path(u) {
    const arc = 4 * u * (1 - u)
    return { x: u * this.x + arc * this.curl * 1.05, y: goal.radius + u * (this.y - goal.radius) + 0.58 * arc, u }
  }
  kick() {
    if (this.phase !== 'ready') return
    this.phase = 'flying'
    this.start = this.time
    this.notify('kick')
  }
  hitWall() {
    const p = this.path(wallDepth)
    return this.wall !== null && Math.abs(p.x - this.wall) < 0.54 && p.y < 2.08
  }
  resolve() {
    const x = Math.abs(this.x)
    const near = Math.abs(this.x - this.keeper)
    const star = Math.hypot(this.x - this.star.x, this.y - this.star.y) <= 0.43
    if (x > goal.half + 0.1 || this.y > goal.bar + 0.1)
      return this.end('miss', this.y > goal.bar ? 'Over!' : 'Naast!')
    if (x > goal.half - 0.1 || this.y > goal.bar - 0.1)
      return this.end('post', this.y > goal.bar - 0.1 ? 'Op de lat!' : 'Op de paal!')
    if ((near < 0.57 && this.y < 2.02) || (near < 0.97 && Math.abs(this.y - 1.22) < 0.46))
      return this.end('save', 'Gered!')
    this.end('goal', star ? 'In de ster!' : 'Goal!', star ? 200 : 100)
  }
  end(outcome, label, points = 0) {
    this.outcome = outcome
    this.impact = this.ball
    this.finish(label, points)
  }
  move(dt) {
    if (this.phase === 'feedback') {
      const t = (this.bounce += dt)
      const { x, y, u } = this.impact
      const scored = this.outcome === 'goal'
      const miss = this.outcome === 'miss'
      this.ball = {
        x: x + (scored ? -0.12 : 0.4) * this.side * t,
        y: Math.max(goal.radius, y + (scored ? 0 : 1.5) * t - 5 * t * t),
        u: u + (miss ? t : scored ? 0.14 * Math.sin(Math.min(t * 6, 2.7)) : -0.55 * t),
      }
      return
    }
    this.star = this.starAt(this.time)
    this.keeper = this.keeperAt(this.time)
    if (this.phase !== 'flying') return
    this.u = Math.min(1, (this.time - this.start) / flight)
    // De keeper zet een laatste stap in de richting van het schot.
    this.keeper += clamp(this.x - this.keeper, -0.42, 0.42) * this.u ** 3
    if (this.u >= wallDepth && this.hitWall()) {
      this.ball = this.path(wallDepth)
      return this.end('wall', 'Kies effect!')
    }
    this.ball = this.path(this.u)
    if (this.u === 1) this.resolve()
  }
}
