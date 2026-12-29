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
import { garden, lawn, flag } from './garden.js'
import { robot, football } from './players.js'
import { goal, wallDepth, flight } from './voetbal.js'

function frame(c) {
  const width = goal.half * 100
  const height = goal.bar * 100
  // Het binnennet heeft een terugliggende achterwand en zichtbare zijpanelen.
  const inside = gradient(c, -height, height, '#18465bc9', '#233c53ac', '#21485091')
  box(c, -width, -height, width * 2, height, 10, inside)
  points(c, [-width, 0, -width, -height, -246, -height + 18, -246, -29], '#15324d55')
  points(c, [width, 0, width, -height, 246, -height + 18, 246, -29], '#15324d55')
  for (let i = 0; i < 31; i++) {
    const x = (i - 15) * 20
    line(c, [x, -height, x * 0.82, -height + 18, x * 0.82, -29, x, 0], '#f4fcfba3', 1.45)
  }
  for (let i = 0; i < 14; i++) {
    const y = -height * (1 - i / 13)
    const v = y * 0.82 - 29
    line(c, [-width, y, -246, v, 246, v, width, y], '#f4fcfba3', 1.45)
  }
  line(c, [-width, 0, -246, -29, 246, -29, width, 0], '#122238', 6)
  line(c, [-width, 0, -width, -height, width, -height, width, 0], ink, 22)
  line(c, [-width, 0, -width, -height, width, -height, width, 0], '#477181', 13)
  line(c, [-width, 0, -width, -height, width, -height, width, 0], '#162f3d', 9)
  line(c, [-width, 0, -width, -height, width, -height, width, 0], '#8db4ba', 2)
  for (const d of [-1, 1]) {
    local(c, 0, 0, d, 1)
    line(c, [width, -height + 56, width, -height + 4, width - 4, -height, width - 70, -height], '#63881e', 19)
    line(c, [width, -height + 52, width, -height + 4, width - 4, -height, width - 64, -height], lime, 12)
    box(c, width - 12, -26, 24, 29, 4, '#0c2534')
    box(c, width - 10, -24, 20, 7, 1, '#789b20')
    for (let i = 0; i < 3; i++)
      line(c, [width - 6, -height + 64 + 9 * i, width + 6, -height + 68 + 9 * i], white, 4)
    c.restore()
  }
  box(c, -35, -height - 25, 70, 53, 9, ink)
  brand(c, 0, -height, 61)
}

function dummy(c) {
  oval(c, 0, 0, 58, 8, '#143b4270')
  for (const x of [-18, 18]) {
    line(c, [x, -100, x, -4], ink, 12)
    line(c, [x, -85, x, -6], '#fb8b29', 5)
  }
  path(
    c,
    'M-24 -146 Q-40 -146 -40 -123 L-34 -43 Q-32 -36 -22 -36 H22 Q33 -36 34 -43 L40 -124 Q40 -146 24 -146 Q39 -194 0 -194 Q-40 -194 -24 -146',
    gradient(c, -190, 157, '#ffb122', '#ff7128', '#d73838'),
    ink,
    5,
  )
  box(c, -19, -185, 38, 34, 13, '#ec5334')
  for (let j = 0; j < 4; j++) line(c, [-22, -80 + j * 9, 22, -97 + j * 9], '#ffd847', 4)
  line(c, [-24, -138, -12, -138], white, 4)
  for (const x of [-11, 11]) line(c, [x, -127, x, -100], '#a7323499', 6)
  box(c, -41, -11, 82, 12, 4, ink)
}

function crosshair(c, x, y, r, warn) {
  local(c, x, y)
  const color = warn ? '#ff8b38' : white
  dot(c, 0, 0, r, null, ink, 5)
  dot(c, 0, 0, r, null, color, 2.4)
  for (let k = 0; k < 4; k++) {
    c.rotate(tau / 4)
    line(c, [r * 0.66, 0, r * 1.35, 0], ink, 5)
    line(c, [r * 0.66, 0, r * 1.35, 0], color, 2.5)
  }
  dot(c, 0, 0, 3, color, ink, 1.3)
  c.restore()
}

export function goalView(area) {
  const { w, top, bottom, demo, poster } = area
  const room = bottom - top
  const s = Math.min(w / 6.92, room / (poster ? 4.44 : 4.94))
  const x = w * 0.5,
    y = top + 3 * s + Math.max(0, room - 4.94 * s) * 0.41
  const ground = y - 0.42 * s
  const front = bottom - s * 0.06
  const perspective = room > w ? 0.262 : 0.37
  function project(p) {
    const scale = 1 / (perspective + (1 - perspective) * p.u)
    const floor = y + (front - y) * (1 - p.u) * perspective * scale
    return { x: x + s * p.x * scale, y: floor - s * p.y * scale, floor, r: s * scale * goal.radius }
  }
  return {
    aim(px, py) {
      return [(px - x) / s, (y - py) / s]
    },
    base(c) {
      garden(c, area, ground, 'voetbal')
      lawn(c, area, ground, true)
      const lineY = y + 0.06 * s
      line(c, [0, lineY, w, lineY], '#eaffda', s * 0.045)
      for (const d of [-1, 1]) {
        const flank = x + d * s * 3.97
        if (w > 8.5 * s) flag(c, flank + d * s * 0.85, y - 0.16 * s, s / 62, d > 0)
        line(
          c,
          [flank, lineY, x + 5.88 * s * d, y + (front - y) * 0.77, x, y + (front - y) * 0.77],
          '#f4ffe491',
          s * 0.039,
        )
      }
      oval(c, x, front + 4, s * 2.7, 0.58 * s, null, '#f4ffe476', s * 0.038)
      oval(c, x, y + 0.01 * s, 3.18 * s, 0.16 * s, '#03445355')
      local(c, x, y, s / 100)
      frame(c)
      c.restore()
    },
    paint(c, g, t, reduced) {
      const ready = g.phase === 'ready'
      const keeper = demo ? Math.sin(t * 1.35) * 0.67 : g.keeper
      const kx = x + s * keeper
      const reach = reduced || demo ? 0 : Math.sign(g.x - keeper) * g.u ** 3 * Math.max(0, 1 - g.bounce * 3)
      const lost = g.outcome === 'goal'
      const body = s * (1.93 + (ready ? Math.sin(t * 6) * 0.045 : 0))
      oval(c, kx, y, (0.61 - g.jump * 0.23) * s, 0.077 * s, '#0f3f49a0')
      robot(c, kx, y - body * 0.48 - g.jump * s, body, {
        keeper: true,
        leap: g.jump,
        step: Math.sin(t * 7) * 0.21 + reach * 0.28,
        lean: Math.sin(t * 2) * 0.07 + reach * 0.23,
        miss: lost,
        blink: ready && t % 5 > 4.9,
      })
      const forecast = g.gateAt(g.time + wallDepth * flight)
      const blocked = g.hitWall(forecast)
      const fits = !g.needsCurl && g.inGate(forecast) && !blocked
      if (g.level === 3) {
        const rail = project({ x: 0, y: 0.02, u: wallDepth })
        line(c, [x - 3.25 * s, rail.y, x + 3.25 * s, rail.y], ink, s * 0.095)
        line(c, [x - 3.25 * s, rail.y, x + 3.25 * s, rail.y], '#a3bfca', s * 0.042)
      }
      for (const post of g.posts()) {
        const pos = project({ x: post, y: 0, u: wallDepth })
        local(c, pos.x, pos.y, pos.r / (goal.radius * 100))
        if (g.phase === 'ready') c.globalAlpha = 0.89
        dummy(c)
        c.restore()
      }
      if (g.gate) {
        const gate = project(g.gate)
        const r = (gate.r * g.gate.radius) / goal.radius
        const color = (g.through && !g.needsCurl) || (ready && fits) ? lime : '#ffcb35'
        if (ready && g.level === 3) {
          const next = project(forecast)
          c.save()
          c.setLineDash([s * 0.06, s * 0.09])
          dot(c, next.x, next.y, r, '#fdfaf51c', white, s * 0.047)
          c.restore()
        }
        dot(c, gate.x, gate.y, r, '#ffef7130', ink, s * 0.16)
        dot(c, gate.x, gate.y, r, null, color, s * 0.095)
        dot(c, gate.x, gate.y, r * 0.91, null, white, s * 0.022)
        spark(c, gate.x - r * 0.74, gate.y - r * 0.71, s * 0.12)
      } else if (!lost) {
        const target = demo ? { x: -2.09, y: 1.9 } : g.star
        const tx = x + target.x * s,
          ty = y - target.y * s
        const r = s * (0.38 + 0.015 * Math.sin(t * 5))
        dot(c, tx, ty, r * 1.17, '#ffbd1540', white, s * 0.025)
        star(c, tx, ty, r, Math.sin(t * 3) * 0.1)
        spark(c, tx + r * 0.85, ty - r * 0.72, r * 0.29)
      }
      if (ready && !demo) {
        const color = blocked ? '#ff8b38' : fits ? lime : white
        for (let i = 2; i < 19; i++) {
          if (blocked && i / 20 > wallDepth) break
          const p = project(g.path(i / 20))
          dot(c, p.x, p.y, Math.max(2, p.r * 0.14), color, '#13224c91', 1)
        }
        if (blocked || g.gate) {
          const p = project(g.path(wallDepth))
          dot(c, p.x, p.y, p.r * 0.82, color, ink, 2)
          if (blocked) {
            const d = p.r * 0.36
            for (const sign of [-1, 1])
              line(c, [p.x - d, p.y + sign * d, p.x + d, p.y - sign * d], ink, p.r * 0.25)
          }
        }
        crosshair(c, x + g.x * s, y - g.y * s, Math.max(12, s * 0.217), blocked)
      }
      if (!reduced && g.phase === 'flying') {
        for (let i = 8; i > 0; i--) {
          if (g.u <= i * 0.021) continue
          const tail = project(g.path(g.u - i * 0.021))
          dot(c, tail.x, tail.y, tail.r * (1 - i * 0.11), '#fffac452')
        }
      }
      if (!reduced && lost && g.bounce < 0.4) {
        const p = project(g.impact)
        c.save()
        c.globalAlpha = 1 - g.bounce / 0.4
        dot(c, p.x, p.y, (g.bounce * 2.7 + 0.3) * s, null, lime, s * 0.061)
        c.restore()
      }
      const p = project(g.ball)
      const size = demo ? p.r * 1.31 : p.r
      const cx = poster ? x + 1.6 * s : p.x
      const cy = demo ? p.floor - size : p.y
      oval(c, cx, p.floor, size * 1.12, size * 0.24, '#1c482cad')
      football(c, cx, cy, size, g.ball.u * tau * 1.48 - 0.2 + (demo ? 0.08 * Math.sin(t * 3) : 0))
    },
  }
}
