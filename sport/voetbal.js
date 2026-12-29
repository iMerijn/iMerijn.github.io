import { Round, clamp } from './series.js'

export const goal = { half: 3, bar: 2.62, radius: 0.14 }
export const wallDepth = 0.68
export const flight = 0.72

function position(x, y, curl, u) {
  const arc = 4 * u * (1 - u)
  return { x: u * x + arc * curl * 1.05, y: goal.radius + u * (y - goal.radius) + 0.58 * arc, u }
}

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
    this.wall = (this.level ? this.level === 2 : this.index >= 2) ? this.targetX * wallDepth : null
    if (this.level >= 2) this.targetY = [0.8, 1.57, 1.16][this.index]
    this.x = 0
    this.y = 1.34
    this.curl = 0
    this.u = this.bounce = this.jump = 0
    this.outcome = ''
    this.through = false
    this.keeper = this.keeperAt(0)
    this.star = this.starAt(0)
    this.gate = this.gateAt(0)
    this.ball = this.path(0)
  }
  starAt(t) {
    const moving = this.level ? this.level === 1 && this.index > 0 : this.index >= 4
    return {
      x: this.targetX,
      y: this.targetY + (moving ? 0.36 * Math.sin(t * 2.2 + this.phaseOffset) : 0),
    }
  }
  keeperAt(t) {
    return Math.sin(t * (1.2 + this.index * 0.15) + this.phaseOffset) * (1.32 + this.index * 0.17)
  }
  gateAt(t) {
    if (this.level < 2) return null
    // Het midden van de ring ligt op een geldige boog naar het doel.
    const center = position(this.targetX, this.targetY, -this.side, wallDepth)
    if (this.level === 3) center.x += Math.sin(t * (1.28 + this.index * 0.32)) * 0.87
    return { ...center, radius: 0.48 - this.index * 0.04 }
  }
  posts(gate = this.gate) {
    if (this.level === 3) return [gate.x - 1.04, gate.x + 1.04]
    return this.wall === null ? [] : [this.wall]
  }
  aim(x, y) {
    if (this.phase !== 'ready') return
    this.x = clamp(x, -3.48, 3.48)
    this.y = clamp(y, goal.radius, 3.18)
  }
  saveAim() {
    return { x: this.x, y: this.y, curl: this.curl }
  }
  restoreAim({ x, y, curl }) {
    this.aim(x, y)
    this.curl = curl
  }
  path(u) {
    return position(this.x, this.y, this.curl, u)
  }
  kick() {
    if (this.phase !== 'ready') return
    this.phase = 'flying'
    this.start = this.time
    // De afzet wordt bij het schot bepaald, zodat de keeper niet plots
    // in de lucht verschijnt als hij op het laatste moment langsloopt.
    const gap = Math.abs(this.x - this.keeperAt(this.start + flight))
    this.lift = clamp(this.y - 1.7, 0, 0.62) * clamp((1.72 - gap) * 2.8, 0, 1)
    this.notify('kick')
  }
  hitWall(gate = this.gate) {
    const p = this.path(wallDepth)
    return p.y < 2.08 && this.posts(gate).some((x) => Math.abs(p.x - x) < 0.54)
  }
  inGate(gate = this.gate) {
    const p = this.path(wallDepth)
    return gate && Math.hypot(p.x - gate.x, p.y - gate.y) <= gate.radius
  }
  get needsCurl() {
    return this.level === 2 && this.curl === 0
  }
  resolve() {
    const x = Math.abs(this.x)
    const near = Math.abs(this.x - this.keeper)
    const star = Math.hypot(this.x - this.star.x, this.y - this.star.y) <= 0.43
    if (x > goal.half + 0.1 || this.y > goal.bar + 0.1)
      return this.end('miss', this.y > goal.bar ? 'Over!' : 'Naast!')
    if (x > goal.half - 0.1 || this.y > goal.bar - 0.1)
      return this.end('post', this.y > goal.bar - 0.1 ? 'Op de lat!' : 'Op de paal!')
    const height = this.y - this.jump
    if ((near < 0.57 && height < 2.02) || (near < 0.97 && Math.abs(height - 1.22) < 0.46))
      return this.end('save', this.jump > 0.25 ? 'Uit de lucht!' : 'Gered!')
    if (this.level === 1 && !star) return this.end('goal', 'Ster gemist')
    if (this.level >= 2 && !this.through) return this.end('goal', 'Ring gemist')
    if (this.needsCurl) return this.end('goal', 'Doelpunt zonder effect')
    if (this.through) return this.end('goal', 'Door de ring!', 1)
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
      const post = this.outcome === 'post'
      const direction = Math.sign(x - this.keeper) || this.side
      const vx = scored ? -x * 0.16 : post ? -x * 0.72 : direction * (miss ? 1.38 : 0.65)
      this.jump = Math.max(0, this.jump - t * dt * 13)
      this.ball = {
        x: x + vx * t,
        y: Math.max(goal.radius, y + (post ? -1.32 : scored ? 0 : 1.5) * t - 5 * t * t),
        u: u + (miss ? t : scored ? 0.14 * Math.sin(Math.min(t * 6, Math.PI)) : -0.46 * t),
      }
      return
    }
    const flying = this.phase === 'flying'
    const t = flying ? Math.min(this.time, this.start + flight) : this.time
    this.star = this.starAt(t)
    this.keeper = this.keeperAt(t)
    this.gate = this.gateAt(t)
    if (!flying) return
    const previous = this.u
    this.u = Math.min(1, (this.time - this.start) / flight)
    // Een sprong is alleen mogelijk binnen bereik van de keeper.
    this.keeper += clamp(this.x - this.keeper, -0.42, 0.42) * this.u ** 3
    this.jump = this.lift * Math.sin((Math.max(0, (this.u - 0.45) / 0.55) * Math.PI) / 2)
    if (previous < wallDepth && this.u >= wallDepth) {
      // Vergelijk de ring en de bal op hetzelfde moment, ook bij lage beeldsnelheid.
      const gate = this.gateAt(this.start + flight * wallDepth)
      if (this.hitWall(gate)) {
        this.ball = this.path(wallDepth)
        return this.end('wall', this.level === 3 ? 'Wacht op de opening' : 'Kies effect!')
      }
      if (this.inGate(gate)) {
        this.through = true
        if (!this.needsCurl) this.notify('star')
      }
    }
    this.ball = this.path(this.u)
    if (this.u === 1) this.resolve()
  }
}
