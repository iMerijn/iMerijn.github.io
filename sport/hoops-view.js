import {
  tau,
  ink,
  white,
  lime,
  box,
  dot,
  oval,
  path,
  points,
  line,
  local,
  gradient,
  brand,
  star,
  spark,
} from './paint.js'
import { garden } from './garden.js'
import { basketball } from './players.js'
import { radius, ring } from './basketbal.js'

function court(c, area, ground, s) {
  const { w, h } = area
  const horizon = ground - s * 0.85
  garden(c, area, horizon, 'basketbal')
  c.save()
  box(c, 0, horizon - s * 1.65, w, 1.65 * s, 0, '#53426e28')
  c.clip()
  for (let x = -s * 2; x < w + s * 2; x += 0.21 * s) {
    for (const d of [-1, 1])
      line(c, [x, horizon, x + 1.6 * s * d, horizon - s * 1.68], '#392e609c', 0.015 * s)
  }
  for (let x = 0; x < w + s; x += 2.6 * s) box(c, x, horizon - s * 1.65, 0.093 * s, 1.65 * s, 0, '#3f3563')
  c.restore()
  box(c, 0, horizon - s * 1.67, w, 0.08 * s, 0, '#3c3258')
  box(c, 0, horizon - 0.09 * s, w, 0.13 * s, 0, '#2d2c53')
  box(c, 0, horizon, w, h - horizon, 0, gradient(c, horizon, h - horizon, '#bf7291', '#73548b', '#403771'))
  line(c, [0, horizon + s * 0.15, w, horizon + s * 0.15], '#ffc6aa', 0.05 * s)
  const corner = w / 2 + 0.18 * s
  const width = 3.63 * s
  const r = s * 0.73
  oval(c, corner, ground, s * 1.4, r, null, '#ffb99f', 0.045 * s)
  points(
    c,
    [
      corner,
      ground - r,
      corner + width,
      ground - r,
      corner + width + s * 2,
      ground + r,
      corner - s * 0.58,
      ground + r,
    ],
    gradient(c, ground - r, 2 * r, '#ec7568', '#ef8261'),
    '#ffdcc2',
    0.05 * s,
  )
  line(c, [corner + width, ground - r, corner + width + 4 * s, ground + 3 * r], '#ffceba', 0.05 * s)
  oval(c, corner + width * 0.73, ground, s * 0.89, r * 0.58, null, '#ffd7bc', 0.04 * s)
  for (const d of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = corner + width * i * 0.19 + (d > 0 ? s * (i * 0.36 - 0.58) : 0)
      line(c, [x, ground + d * r, x + d * s * 0.03, ground + d * (r + s * 0.11)], '#ffd6ba', s * 0.05)
    }
  }
  for (let i = 0; i < 18; i++) {
    const x = (i * 787) % w,
      y = ground + ((i % 6) - 1) * s * 0.26
    oval(c, x, y, 0.21 * s, 0.014 * s, '#ffdfb326')
  }
}

function support(c) {
  oval(c, 0, 0, 79, 13, '#39243e88')
  box(c, -60, -20, 120, 23, 10, gradient(c, -20, 23, '#51667c', ink), ink, 4)
  for (const k of [-40, 40]) dot(c, k, -4, 9, ink)
  box(c, -34, -151, 68, 142, 8, gradient(c, -150, 142, '#2b4157', '#17243d'), ink, 5)
  box(c, -30, -150, 8, 137, 4, '#40516b')
  brand(c, 0, -94, 60)
  for (let i = 0; i < 3; i++) line(c, [-18 + i * 14, -33, -9 + i * 14, -51], lime, 6)
}

function net(c, swing, front) {
  c.save()
  const color = front ? white : '#fecbbe'
  // Twee lagen zodat de bal echt door de ring gaat.
  for (let i = -5; i <= 5; i++) {
    const x = i * 12
    const y = (front ? 5 : -5) * Math.cos((i * Math.PI) / 10)
    for (const d of [-1, 1]) {
      const end = i + d * 2
      if (Math.abs(end) > 5) continue
      line(c, [x, y, end * 7 + swing, 79], color, 2.4)
    }
  }
  oval(c, swing, 79, 35, 3, null, color, 2)
  c.beginPath()
  c.ellipse(0, 0, ring * 100, 7, 0, front ? 0 : Math.PI, front ? Math.PI : tau)
  c.strokeStyle = ink
  c.lineWidth = 13
  c.stroke()
  c.strokeStyle = front ? '#ff5926' : '#c3342c'
  c.lineWidth = 9
  c.stroke()
  if (front) {
    c.strokeStyle = '#ffaf4e'
    c.lineWidth = 2.2
    c.stroke()
  }
  c.restore()
}

function mount(c, g) {
  const dy = g.hoop.y * 100
  line(c, [135, dy - 40, 135, -80, 105, -80], ink, 22)
  line(c, [135, dy - 40, 135, -80, 105, -80], '#637488', 9)
  line(c, [135, -20, 104, -69], ink, 9)
  box(c, 100, -172, 16, 204, 5, white, ink, 4)
  box(c, 100, -172, 6, 204, 3, '#9bbed5')
  box(c, 94, -173, 26, 17, 5, '#ff6134', ink, 4)
  box(c, 94, 12, 26, 20, 5, '#ff6134', ink, 4)
  box(c, 96, -82, 8, 81, 3, '#fc5c25')
  box(c, 65, -5, 37, 11, 4, '#ec421f', ink, 4)
  local(c, 135, dy)
  support(c)
  c.restore()
}

export function hoopView(area, g) {
  const { w, top, bottom, demo, poster } = area
  const room = bottom - top
  const s = Math.min(w / 10.57, room / 6.91)
  const ground = bottom - Math.max(s * 0.12, (room - s * 6.66) * 0.37)
  const x = w / 2 - 5.22 * s
  const px = (v) => x + s * v
  const py = (v) => ground - s * v
  const rx = px(g.hoop.x)
  const r = radius * s
  return {
    drag(dx, dy) {
      return [dx / (s * 1.49), -dy / s]
    },
    base(c) {
      court(c, area, ground, s)
      if (!g.moving) {
        local(c, rx, py(g.hoop.y), s / 100)
        mount(c, g)
        c.restore()
      }
    },
    paint(c, g, t, reduced) {
      const ry = py(g.hoop.y)
      if (g.wind && !demo) {
        const side = Math.sign(g.wind)
        for (let i = 0; i < 7; i++) {
          const x = px(0.55 + ((((i * 3.08 + 96 + t * g.wind * 1.8) % 9.6) + 9.6) % 9.6))
          const y = py(2 + ((i * 2.71) % 4.32))
          const length = s * side * (0.32 + Math.abs(g.wind) * 0.21)
          line(c, [x, y, x + length, y], '#fffcf0a3', s * 0.028)
          line(
            c,
            [x + length * 0.8, y - 0.061 * s, x + length, y, x + length * 0.8, y + 0.061 * s],
            '#fffcf0c4',
            s * 0.028,
          )
        }
      }
      if (g.moving) {
        local(c, rx, ry, s / 100)
        mount(c, g)
        c.restore()
        const x = rx - s
        const d = g.hoopAt(g.time + 0.045).y > g.hoop.y ? -1 : 1
        line(c, [x - s * 0.12, ry - d * s * 0.14, x, ry, x + s * 0.12, ry - d * s * 0.14], ink, s * 0.13)
        line(c, [x - s * 0.12, ry - d * s * 0.14, x, ry, x + s * 0.12, ry - d * s * 0.14], lime, s * 0.068)
      }
      const idle = g.phase === 'ready'
      const swing =
        g.phase === 'feedback' && g.made && !reduced ? Math.sin(g.drop * 22) * Math.exp(-g.drop * 4) * 25 : 0
      local(c, rx, ry, s / 100)
      net(c, swing, false)
      c.restore()
      if (idle && !demo) {
        const dots = g.guide()
        for (const [i, p] of dots.entries()) {
          const a = Math.max(2.1, s * ((i + 1) % 4 ? 0.046 : 0.069))
          if (p.impact) dot(c, px(p.x), py(p.y), r, '#ffb22944', ink, 1.8)
          dot(c, px(p.x), py(p.y), a, p.banked ? '#ffe047' : white, '#562d6488', Math.max(1, s * 0.021))
        }
      }
      if (!reduced && g.phase === 'flying') {
        for (let i = 0; i < g.trail.length; i += 2) {
          const p = g.trail[i]
          dot(c, px(p.x), py(p.y), r * (1 - (g.trail.length - i) * 0.04), '#fff5b34a')
        }
      }
      if (!reduced && g.impact && g.time - g.impact.time < 0.27) {
        const elapsed = (g.time - g.impact.time) / 0.27
        dot(
          c,
          px(g.impact.x),
          py(g.impact.y),
          r * (1 + elapsed * 1.4),
          null,
          g.impact.bank ? '#ffdd49' : white,
          r * (1 - elapsed) * 0.3,
        )
      }
      if (!g.level && !g.collected) {
        const ax = demo ? rx - s * 0.57 : px(g.star.x)
        const ay = demo ? ry - 1.6 * s : py(g.star.y)
        star(c, ax, ay, s * 0.38, Math.sin(t * 4) * 0.11)
        spark(c, ax - s * 0.41, ay - s * 0.19, s * 0.1)
      }
      let bx = px(g.ball.x),
        by = py(g.ball.y),
        size = r
      if (demo) {
        bx = px(poster ? 3.5 : 3.34 + Math.sin(t * 1.7) * 0.47)
        by = py(poster ? 3.93 : 3.61 + Math.sin(t * 1.7) * 0.34)
        size = s * (poster ? 1.26 : 1.04)
        local(c, bx, by, size / 100)
        path(c, 'M-49 -69 Q-186 15 -241 190 Q-137 72 22 60Z', '#fff7a85e')
        path(c, 'M-69 -20 Q-165 52 -212 147 M-40 40 Q-110 87 -144 133', null, '#fff5b5', 8)
        path(c, 'M-109 -12 Q-160 26 -171 53', null, '#fff9e2', 6)
        c.restore()
      }
      oval(c, bx, ground, size * 1.25, size * 0.2, '#38245588')
      if (idle && !demo) {
        const ringRadius = Math.max(18, r * 1.7)
        dot(c, bx, by, ringRadius, '#ffb85829', white, 2)
        for (let k = 0; k < 4; k++) {
          local(c, bx, by, 1, 1, (k * tau) / 4)
          line(c, [ringRadius + 4, 0, ringRadius + 12, 0], white, 2)
          c.restore()
        }
      }
      if (!reduced && g.phase === 'feedback' && g.results.at(-1) && g.drop < 0.41) {
        for (const d of [-1, 1])
          spark(c, rx + d * 1.07 * s, ry - (0.4 + g.drop * 2) * s, s * (0.42 - g.drop), '#ffed51')
      }
      basketball(c, bx, by, size, demo ? t * 0.8 : g.air * 6 - 0.35)
      local(c, rx, ry, s / 100)
      net(c, swing, true)
      c.restore()
    },
  }
}
