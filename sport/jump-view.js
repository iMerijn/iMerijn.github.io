import {
  tau,
  ink,
  white,
  lime,
  box,
  dot,
  oval,
  path,
  line,
  arc,
  local,
  gradient,
  brand,
  label,
  spark,
} from './paint.js'
import { garden, lawn, flag } from './garden.js'
import { robot } from './players.js'
import { safe } from './trampoline.js'

function net(c) {
  // Transparant vangnet achter het springdoek, met een rits en gebogen palen.
  const mesh = 'M-243 2 Q-270 -113 -249 -198 Q0 -236 249 -198 Q270 -113 243 2 Q0 -62 -243 2'
  path(c, mesh, '#19415f38')
  c.save()
  c.clip(new Path2D(mesh))
  for (let i = -500; i < 500; i += 12) {
    line(c, [i, -226, i + 210, 0], '#102c4240', 1.25)
    line(c, [i, -226, i - 210, 0], '#102c4240', 1.25)
  }
  c.restore()
  path(c, 'M-249 -198 Q0 -236 249 -198', null, ink, 8)
  path(c, 'M-249 -199 Q0 -237 249 -199', null, '#9bce28', 3)
  for (const d of [-1, 1]) {
    local(c, 0, 0, d, 1)
    for (const [x, y] of [
      [121, -212],
      [249, -198],
    ]) {
      const coords = `M${x - 4} 0 Q${x + 25} -86 ${x} ${y}`
      path(c, coords, null, '#0c2131', 12)
      path(c, coords, null, '#36516b', 5)
      box(c, x - 7, y - 7, 14, 22, 5, '#141f2e')
      box(c, x - 7, y - 5, 14, 10, 3, '#b1da21')
    }
    path(
      c,
      'M239 0 L236 44 Q235 70 213 69 L172 65 Q157 62 157 39 L157 6 M116 40 L112 72 Q110 84 94 85 L68 86 Q46 86 43 68 L40 35',
      null,
      ink,
      12,
    )
    path(
      c,
      'M239 0 L236 44 Q235 70 213 69 L172 65 Q157 62 157 39 L157 6 M116 40 L112 72 Q110 84 94 85 L68 86 Q46 86 43 68 L40 35',
      null,
      '#597281',
      4,
    )
    c.restore()
  }
  oval(c, 0, 16, 257, 42, '#17263a', ink, 4)
  box(c, -256, 0, 512, 18, 0, '#27445a')
  oval(c, 0, 1, 257, 43, gradient(c, -42, 90, '#bde52a', '#5bad24', '#416421'), ink, 4)
  oval(c, 0, 2, 223, 32, '#334559', '#213349', 5)
  for (let i = 0; i < 36; i++) {
    const a = (tau * i) / 36
    line(c, [Math.cos(a) * 225, 2 + Math.sin(a) * 31, Math.cos(a) * 254, Math.sin(a) * 41], '#35453266', 1.3)
  }
  path(c, 'M-255 -2 C-228 -50 228 -50 255 -2', null, '#e1ff6499', 3)
}

function mat(c, squash, shadow) {
  oval(c, 0, 3, 212, 29, gradient(c, -29, 64, '#111a30', '#263248', '#111c2c'))
  oval(c, 0, 3 + squash, 152, 21, null, '#718e89', 1.4)
  oval(c, 0, 3 + squash, 93, 13, null, '#acc04d', 2)
  line(c, [-19, 0 + squash, 19, 6 + squash], '#91b625', 3)
  line(c, [-19, 6 + squash, 19, squash], '#91b625', 3)
  oval(c, 0, 4 + squash, 55 + shadow * 37, 9, '#061024ac')
  box(c, -39, 33, 78, 43, 6, '#1c3143', ink, 3)
  brand(c, 0, 54, 51)
}

// De vaste balk blijft op zijn plek tijdens de sprong. Een speler kan
// de volgende landing zien aankomen zonder de robot te hoeven volgen.
function landingStrip(c, g, width) {
  const max = g.level ? g.request : g.duration > 2.25 ? 3 : 2
  const length = width / (max + 0.24)
  const at = (turn) => -width * 0.5 + turn * length
  const progress = Math.abs(g.progress)
  const target = !g.level || g.progress >= 0
  box(c, at(0) - 12, -16, width + 24, 32, 16, ink)
  line(c, [at(0), 0, width * 0.5, 0], '#5a759a', 5)
  for (let i = 1; i <= max; i++) {
    const active = i >= g.request && target
    const color = !active ? '#aac0d7' : g.reverse ? '#ffcd37' : lime
    box(c, at(i - safe), -10, 2 * length * safe, 20, 6, color)
    label(c, i + '×', at(i), 0, 14, ink, null)
  }
  const x = at(Math.min(max + 0.225, progress))
  line(c, [x, -12, x, 12], ink, 7)
  line(c, [x, -12, x, 12], g.onTarget ? white : '#ffae29', 4)
  dot(c, x, -12, 4, white, ink, 2)
}

function gauge(c, r, game) {
  const turn = game.stop - game.anchor
  const a = turn * tau + Math.PI * 0.5
  const within = game.onTarget
  const thickness = Math.max(8, r * 0.09)
  const center = Math.PI * 0.5
  dot(c, 0, 0, r, '#123b6430', '#18304bca', thickness + 3)
  arc(
    c,
    0,
    0,
    r,
    center - tau * safe,
    center + tau * safe,
    game.reverse ? '#ffca28' : within ? '#ecff41' : '#8dfd55',
    thickness,
  )
  arc(c, 0, 0, r, center - tau * 0.055, center + tau * 0.055, white, thickness)
  dot(c, r * Math.cos(a), r * Math.sin(a), thickness * 0.79, within ? lime : '#ffbe24', ink, 3)
  const right = game.target > 0
  const size = Math.max(16, r * 0.3)
  const offset = (right ? -1 : 1) * (r + size * 1.06)
  const count = Math.floor(Math.abs(turn) + safe)
  label(c, count + '×', offset, 0, size * 1.1, within ? lime : white)
  if (game.waiting) label(c, 'Wissel!', -offset, 0, size * 0.74, '#ffdc39')
  else if (within && game.hold) label(c, 'Los!', -offset, 0, size * 0.82, lime)
  else if (game.hold && game.progress >= 0.8 && game.progress < game.request - safe)
    label(c, 'Door!', -offset, 0, size * 0.72)
  if (within && !game.hold) {
    local(c, -offset, 0, size / 35)
    line(c, [-12, -1, -5, 7, 13, -11], ink, 14)
    line(c, [-12, -1, -5, 7, 13, -11], lime, 7)
    c.restore()
  }
}

export function jumpView(area) {
  const { w, top, bottom, demo, poster } = area
  const room = bottom - top
  const middle = w * 0.5
  const size = Math.min(w * 0.89, room * (poster ? 1.42 : 1.04))
  const ground = bottom - size * 0.17
  const horizon = ground - size * 0.135
  const body = Math.min(w * 0.42, room * (demo ? 0.422 : 0.3))
  const strip = Math.min(1, room / 269, w / 365)
  // Ook op het hoogste punt moet de buitenste ring onder de balk blijven.
  const travel = ground - top - body * 1.22 - (demo ? 0 : 44 * strip)
  return {
    base(c) {
      garden(c, area, horizon, 'trampoline')
      lawn(c, area, horizon)
      for (const d of [-1, 1]) {
        const x = middle + d * size * 0.73
        if (x > 0 && x < w) flag(c, x, ground - size * 0.02, size / 405, d > 0)
      }
      local(c, middle, ground, size / 548)
      oval(c, 0, 57, 258, 45, '#0e64495c')
      oval(c, 0, 64, 218, 25, '#0637354c')
      net(c)
      c.restore()
    },
    paint(c, g, t) {
      const idle = g.phase === 'ready'
      const squash = g.phase === 'feedback' ? Math.sin(g.landing * 23) * Math.exp(-g.landing * 6) * 11 : 0
      const lift = demo ? 0.83 + 0.14 * Math.sin(t * 2.7) : g.height
      const tilt = demo ? -0.38 + Math.sin(t * 2.7) * 0.12 : g.angle * tau
      const crouch = idle && !demo ? Math.sin(t * 5) * 0.021 : 0
      const y = ground - body * (0.491 + crouch) - lift * travel + (squash * size) / 548
      local(c, middle, ground, size / 548)
      mat(c, squash, 1 - lift)
      c.restore()
      if (!demo && g.phase !== 'feedback' && g.phase !== 'done') {
        local(c, middle, top + strip * 19, strip)
        landingStrip(c, g, Math.min(364, (w * 0.83) / strip))
        c.restore()
      }
      if (demo) {
        local(c, middle, y, body / 205)
        for (const d of [-1, 1]) {
          local(c, 0, 0, d, 1)
          path(c, 'M-95 34 Q-100 71 -126 108', null, '#ffffffaa', 5)
          path(c, 'M-89 59 L-94 79', null, '#ffffffbb', 3)
          spark(c, 122, -28, 13, '#fff78b')
          spark(c, 109, -51, 6)
          c.restore()
        }
        c.restore()
      }
      if (g.phase === 'flying' && !demo) {
        local(c, middle, y)
        gauge(c, body * 0.687, g)
        c.restore()
      }
      robot(c, middle, y, body * (1 + crouch), {
        angle: tilt,
        arms: demo ? 1.31 : idle ? 0.62 + Math.sin(t * 4) * 0.11 : 1,
        step: demo ? 0.39 : 0,
        tuck: demo ? 0 : Math.min(1, Math.abs(g.speed)),
        blink: t % 4 > 3.9,
        miss: g.phase === 'feedback' && !g.results.at(-1),
      })
    },
  }
}
