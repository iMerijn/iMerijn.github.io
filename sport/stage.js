import { garden, lawn } from './garden.js'
import { layer, logo, box, local } from './paint.js'
import { jumpView } from './jump-view.js'
import { goalView } from './goal-view.js'
import { hoopView } from './hoops-view.js'
import { poolView } from './water-view.js'

const views = { trampoline: jumpView, voetbal: goalView, basketbal: hoopView, zwembad: poolView }
const byId = (id) => document.getElementById(id)
const motion = matchMedia('(prefers-reduced-motion: reduce)')

export class Stage {
  constructor() {
    this.canvas = byId('field')
    this.ctx = this.canvas.getContext('2d', { alpha: false })
    this.time = 0
    this.resize = new ResizeObserver(() => this.layout())
    for (const node of ['field', 'hud', 'title', 'dock', 'toolbar']) this.resize.observe(byId(node))
    document.fonts.ready.then(() => this.layout())
    logo.addEventListener('load', () => this.layout())
    motion.addEventListener('change', () => this.draw())
  }
  show(game, demo) {
    this.game = game
    this.demo = demo
    this.burst = []
    this.time = 0.31
    this.layout()
  }
  layout() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2950000 / (w * h)))
    this.area = { w, h, ratio, demo: this.demo }
    const { game, area } = this
    if (game) {
      const heading = byId(this.demo ? 'title' : 'hud').getBoundingClientRect()
      const toolbar = byId('toolbar').getBoundingClientRect()
      const controls = byId('dock').getBoundingClientRect()
      const gap = Math.min(22, h * 0.026)
      area.top = Math.max(heading.bottom, toolbar.bottom) + gap
      area.bottom = Math.max(area.top + 60, controls.top - gap * 0.66)
      this.view = views[game.id](area, game)
      if (this.view.grid) {
        const { left, top, size } = this.view.grid
        Object.assign(byId('grid').style, {
          left: left + 'px',
          top: top + 'px',
          width: size + 'px',
          height: size + 'px',
        })
        const label = this.view.feedback
        const feedback = byId('feedback')
        feedback.classList.toggle('stack', label.side)
        feedback.style.setProperty('--pool-x', label.x + 'px')
        feedback.style.setProperty('--pool-y', label.y + 'px')
        feedback.style.setProperty('--pool-size', label.size + 'px')
      }
    } else this.view = null
    this.base = layer(w, h, ratio, (c) => {
      if (this.view) this.view.base(c)
      else {
        const horizon = h * 0.72
        garden(c, area, horizon, 'menu')
        lawn(c, area, horizon)
      }
    })
    this.canvas.width = this.base.width
    this.canvas.height = this.base.height
    this.ctx.lineJoin = this.ctx.lineCap = 'round'
    this.draw()
  }
  cheer() {
    if (motion.matches) return
    this.burst = Array.from({ length: 42 }, (_, i) => ({
      x: 0.5,
      y: 0.36,
      vx: Math.random() - 0.5,
      vy: -0.8 * Math.random(),
      color: ['#ffda27', '#ff6131', '#cdff17', '#19ecf3', '#fff'][i % 5],
      turn: Math.random() * 5,
    }))
  }
  tick(dt) {
    // De bal en de springer reageren direct. Spaar op stilstaande schermen
    // de tekenbuffer en laat bij minder beweging het decor helemaal stilstaan.
    const idle = !this.demo && this.game.phase === 'ready' && this.game.id !== 'voetbal' && !this.game.moving
    this.elapsed += dt
    if (idle && !this.dirty && !this.burst.length && (this.reduced || this.elapsed < 1 / 28)) return
    this.draw(this.elapsed)
  }
  draw(dt = 0) {
    this.elapsed = 0
    this.dirty = false
    if (!this.base) return
    const {
      ctx: c,
      area: { w, h, ratio },
    } = this
    if (!motion.matches) this.time += dt
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(this.base, 0, 0)
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    if (this.game) this.view.paint(c, this.game, this.time, motion.matches)
    for (const p of this.burst) {
      p.x += p.vx * dt
      p.vy += 2.6 * dt
      p.y += p.vy * dt
      p.turn += dt * 8
      local(c, p.x * w, p.y * h, 1, 1, p.turn)
      box(c, -4, -7, 8, 14, 2, p.color)
      c.restore()
    }
    if (this.burst.length && this.burst.every((p) => p.y > 1.1)) this.burst = []
  }
  get reduced() {
    return motion.matches
  }
}
