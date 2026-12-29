import {
  tau,
  ink,
  white,
  box,
  dot,
  oval,
  path,
  points,
  line,
  arc,
  local,
  gradient,
  sphere,
  brand,
  star,
  spark,
  label,
} from './paint.js'
import { garden } from './garden.js'
import { rotate, flow } from './zwembad.js'

function duck(c, x, y, size, angle) {
  local(c, x, y, size, size, angle)
  oval(c, 0, 29, 53, 10, '#0e80be80')
  path(
    c,
    'M-23 -7 Q7 9 39 -16 Q51 -9 39 15 Q34 32 0 32 Q-54 32 -39 -16Z',
    gradient(c, -12, 50, '#fff484', '#ffce21', '#ff8720'),
    '#813519',
    3,
  )
  oval(c, 8, 7, 23, 11, '#ffb117', '#ff891d', 2, -0.25)
  dot(c, -25, -21, 28, sphere(c, -25, -21, 33, '#fff988', '#ffe221', '#ffb305'), '#813519', 3)
  path(c, 'M-46 -17 Q-65 -18 -68 -10 Q-65 -2 -47 -3 Q-36 -6 -37 -11Z', '#ff7250', '#9b3928', 3)
  dot(c, -35, -25, 5, ink)
  dot(c, -36, -27, 1.9, white)
  oval(c, -24, -14, 6, 3, '#ff9970')
  arc(c, -25, -21, 21, -2.14, -1.69, white, 3)
  c.restore()
}

function tub(c, fill, t, inlet) {
  oval(c, 0, 123, 238, 55, '#542c3d53')
  const d = 'M-221 -3 L-216 115 C-212 190 212 190 216 115 L221 -3Z'
  path(c, d, gradient(c, 5, 175, '#a56b51', '#b47a56', '#83503f'), ink, 5)
  c.save()
  c.clip(new Path2D(d))
  for (let i = 0; i < 20; i++) {
    const x = -219 * Math.cos((i / 20) * Math.PI)
    line(c, [x, 1, x * 0.96, 180], '#653b37', 3)
    line(c, [x + 3, 1, x * 0.96 + 3, 180], '#d99767', 2)
  }
  path(c, 'M-228 94 C-204 178 203 178 228 94', null, '#3f403e', 12)
  path(c, 'M-228 92 C-204 176 203 176 228 92', null, '#b1b8bb', 4)
  c.restore()
  oval(c, 0, 0, 221, 69, '#2d4860', ink, 4)
  c.save()
  c.beginPath()
  c.ellipse(0, 0, 210, 61, 0, 0, tau)
  c.clip()
  for (let i = -190; i < 200; i += 38) line(c, [i, -60, i, 40], '#3e5b72', 2)
  const water = 32 - 30 * fill
  oval(c, 0, water, 212, 59, gradient(c, -45, 106, '#079cde', '#13d3f0', '#7eefe7'), white, 3)
  for (let i = 0; i < 21; i++) {
    const ax = ((i * 79) % 362) - 181
    const ay = water + ((i * 37) % 77) - 29
    if (Math.hypot(ax / 195, (ay - water) / 49) < 1)
      oval(c, ax + Math.sin(t * 1.6 + i) * 7, ay, 6 + ((i * 11) % 25), 1.9, '#d2ffff9c')
  }
  c.restore()
  oval(c, 0, 0, 222, 70, null, ink, 18)
  oval(c, 0, -4, 222, 70, null, '#50616a', 10)
  oval(c, 0, -7, 222, 70, null, '#a5bac3', 3)
  for (const x of [100, 153]) {
    path(c, `M${x - 47} -18 V-88 Q${x - 43} -118 ${x - 19} -111 Q${x} -105 ${x} -89 V-63`, null, ink, 12)
    path(c, `M${x - 47} -18 V-88 Q${x - 43} -118 ${x - 19} -111 Q${x} -105 ${x} -89 V-63`, null, '#d0e7f2', 6)
  }
  for (const y of [-84, -60, -36]) box(c, 49, y, 61, 9, 3, '#547189', ink, 2)
  duck(c, -65, water - 5 + Math.sin(t * 3) * 4, 1.32, Math.sin(t * 3.1) * 0.07)
  oval(c, 88, water + 20, 51, 13, null, '#fe6941', 17)
  for (const x of [47, 127]) line(c, [x, water + 12, x + 3, water + 26], white, 11)
  if (inlet) {
    // De tuinslang komt op een liggend scherm van de andere kant.
    local(c, 0, 0, inlet, 1)
    const stream = 'M-224 -32 Q-153 -58 -152 ' + (water + 3)
    path(c, stream, null, '#057aba', 20)
    path(c, stream, null, '#4aeaff', 13)
    path(c, stream, null, white, 4)
    oval(c, -152, water + 4, 20 + 4 * Math.sin(t * 14), 5, '#abffff', white, 2)
    for (let i = 0; i < 6; i++) {
      const progress = (t * 2.8 + i / 6) % 1
      const x = -152 + (i % 2 ? 1 : -1) * (9 + 25 * progress)
      const y = water - (18 + (i % 3) * 5) * 4 * progress * (1 - progress)
      dot(c, x, y, 4 - 2 * progress, '#42d8fb', white, 1.5)
    }
    c.restore()
  } else spark(c, -155, water - 11, 13)
  box(c, -51, 72, 102, 79, 10, '#203044', ink, 4)
  brand(c, 0, 111, 93)
}

function deck(c, area, ground) {
  const { w, h } = area
  garden(c, area, ground, 'zwembad')
  box(c, 0, ground, w, h - ground, 0, gradient(c, ground, h - ground, '#fed285', '#e89656', '#ba6948'))
  const unit = Math.min(w / 14, h / 12)
  for (let i = -14; i <= 14; i++) {
    const x = w / 2 + unit * i
    const vx = x - w / 2
    line(c, [x, ground, x + vx, h], '#74392f40', unit * 0.062)
    line(c, [x + unit * 0.07, ground, x + vx + unit * 0.11, h], '#ffdc8869', unit * 0.046)
  }
  for (let k = 0; k < 8; k++) {
    const v = k / 8
    const y = ground + v * v * (h - ground)
    line(c, [0, y, w, y], '#8c433635', 2)
  }
}

function tap(c) {
  box(c, -36, -2, 72, 35, 10, gradient(c, 0, 30, white, '#9bafc4'), ink, 5)
  box(c, -18, -20, 36, 19, 4, '#a3b7c8', ink, 5)
  box(c, -34, -30, 68, 14, 7, '#ff582c', ink, 5)
  dot(c, 0, -24, 8, '#ffc233', ink, 3)
  points(c, [-12, 8, 11, 16, -12, 24], ink)
}

const shape = 'M0 -50 V-25 Q0 0 25 0 H50'
function pipe(c, mask, wet, t, entry) {
  const straight = mask === 5 || mask === 10
  let turn = 0
  let bits = straight ? 5 : 3
  while (bits !== mask && turn < 4) {
    bits = rotate(bits)
    turn++
  }
  c.save()
  c.rotate((turn * tau) / 4)
  c.lineCap = 'butt'
  const d = straight ? 'M0 -50 V50' : shape
  path(c, d, null, '#0f2744', 47)
  path(c, d, null, wet ? '#008bd9' : '#8c9bbc', 38)
  path(c, d, null, wet ? '#16e1ff' : '#e5e9f2', 26)
  path(c, d, null, wet ? '#73f3ff' : '#fff', 8)
  if (wet) {
    c.save()
    c.setLineDash([9, 29])
    c.lineDashOffset = (entry === 1 << turn ? -1 : 1) * ((t * 76) % 38)
    path(c, d, null, white, 8)
    c.restore()
  }
  c.lineCap = 'round'
  for (const k of [0, straight ? 2 : 1]) {
    c.save()
    c.rotate((k * tau) / 4)
    box(c, -24, -48, 48, 13, 3, wet ? '#047acc' : '#7486a1', '#102847', 3)
    box(c, -19, -46, 34, 4, 2, wet ? '#46efff' : '#e3eff9')
    c.restore()
  }
  c.restore()
}

function badge(c, pair) {
  local(c, 30, -30)
  if (pair < 0) {
    arc(c, 0, -4, 8, Math.PI, tau, ink, 10)
    arc(c, 0, -4, 8, Math.PI, tau, white, 4)
    box(c, -14, -6, 28, 22, 5, '#ffc63c', ink, 4)
    dot(c, 0, 3, 4, ink)
    line(c, [0, 5, 0, 9], ink, 4)
  } else {
    const color = pair ? '#ff8cb0' : '#cafa30'
    for (let i = 0; i < 8; i++) {
      local(c, 0, 0, 1, 1, (i * tau) / 8)
      box(c, -5, -21, 10, 11, 2, color, ink, 3)
      c.restore()
    }
    dot(c, 0, 0, 16, color, ink, 3)
    label(c, pair ? 'B' : 'A', 0, 0, 23, ink, null)
  }
  c.restore()
}

function leakAt(c, side, t, closed) {
  c.rotate(((Math.log2(side) + (closed ? 2 : 0)) * tau) / 4)
  c.translate(0, closed ? 50 : -50)
  for (let i = 0; i < 3; i++) {
    const v = (t * 1.65 + i / 3) % 1
    const r = 6 - v * 3
    dot(c, Math.sin(2.2 * i) * v * 14, -v * 29, r, '#06ccff', ink, 2.7)
    dot(c, Math.sin(2.2 * i) * v * 14 - 1, -v * 29 - 1, r * 0.39, white)
  }
}

function hose(c, coords, diameter, wet) {
  line(c, coords, ink, diameter)
  line(c, coords, wet ? '#049cdb' : '#939fbe', diameter * 0.76)
  line(c, coords, wet ? '#55f9ff' : '#e4f2ff', diameter * 0.36)
}

export function poolView(area, g) {
  const { w, top, bottom, demo } = area
  const room = bottom - top
  // Kies de indeling met de grootste vakken om aan te raken.
  const side = w * 0.424 >= room * 0.697
  const size = side ? Math.min(room * 0.934, w * 0.424) : Math.min(room * 0.697, w * 0.752)
  const center = side ? w * 0.5 - size * 0.502 : w * 0.5
  const left = center - size / 2
  const y = side ? top + (room - size) / 2 : bottom - size * 0.04 - size
  const { n, start, exit, stars } = g.board
  const cell = size / n
  const gap = side ? Math.min(size * 0.103, (left - size * 0.042) * 0.71) : size * 0.087
  const px = side ? center + size * 1.121 : w / 2,
    py = side ? top + 0.53 * room : top + (y - top) * 0.48
  const poolSize = side ? Math.min(size * 1.04, (w - px) * 1.84) : Math.min(w * 0.71, (y - top) * 1.44)
  const gy = py + poolSize * 0.052
  const ty = y + (Math.floor(start / n) + 0.5) * cell
  const ey = y + (Math.floor(exit / n) + 0.5) * cell
  const xEnd = left + size + gap
  const hosePath = side
    ? [left + size, ey, xEnd, ey, xEnd, py - poolSize * 0.08, px - poolSize * 0.48, py - poolSize * 0.08]
    : [left + size, ey, xEnd, ey, xEnd, py - poolSize * 0.05, px + poolSize * 0.47, py - poolSize * 0.05]
  // Illustratie van dezelfde puzzel met een gedeelte van de route open.
  const example = g.board.tiles.slice()
  if (demo) {
    const { route, solution } = g.board
    for (const i of route.slice(0, Math.ceil(route.length * 0.62))) example[i] = solution[i]
  }
  const filled = flow({ ...g.board, tiles: example }).wet
  return {
    grid: { left, top: y, size, cell },
    feedback: {
      x: px,
      y: top + (side ? room * 0.045 : 0),
      side,
      size: Math.min(w * (side ? 0.064 : 0.077), room * 0.097, 84),
    },
    base(c) {
      deck(c, area, gy)
      box(c, left - size * 0.037, y - size * 0.024, size * 1.074, size * 1.074, size * 0.061, '#14283d6b')
      box(
        c,
        left - size * 0.028,
        y - size * 0.028,
        size * 1.056,
        size * 1.056,
        size * 0.053,
        '#1b4963',
        ink,
        size * 0.014,
      )
      box(
        c,
        left - size * 0.021,
        y - size * 0.017,
        size * 1.042,
        size * 1.035,
        size * 0.04,
        null,
        '#71baca',
        size * 0.008,
      )
      hose(c, [left - gap, ty, left, ty], size * 0.093, true)
      local(c, left - gap, ty - gap * 0.18, gap / 50)
      tap(c)
      c.restore()
    },
    paint(c, g, t, reduced) {
      const water = demo ? filled : g.wet
      const tiles = demo ? example : g.board.tiles
      const flowing = !demo && g.connected && (reduced || g.time >= g.wetAt[exit])
      hose(c, hosePath, size * 0.073, flowing)
      local(c, px, py, poolSize / 470)
      tub(c, demo ? 0.72 : g.fill, t, flowing ? (side ? 1 : -1) : 0)
      c.restore()
      for (let i = 0; i < tiles.length; i++) {
        const order = water.indexOf(i)
        const wet = order !== -1 && (demo || reduced || g.time >= g.wetAt[i])
        const delta = order > 0 ? water[order - 1] - i : -1
        const entry = delta === -1 ? 8 : delta === 1 ? 2 : delta === -n ? 1 : 4
        const hint = g.hint?.index === i
        local(c, left + ((i % n) + 0.5) * cell, y + (Math.floor(i / n) + 0.5) * cell, cell / 100)
        box(c, -48, -48, 96, 96, 11, wet ? '#1084af' : '#347393', '#122f49', 3)
        box(c, -45, -45, 90, 82, 9, wet ? '#28b9da' : '#5497ad')
        box(c, -42, -40, 84, 78, 8, wet ? '#1a97c4' : '#437e9b')
        const spin = g.rotations.get(i)
        const turn = !reduced && spin ? Math.max(0, 1 - (g.time - spin.time) / 0.18) : 0
        local(c, 0, 0, 1 - turn * 0.18, 1 - turn * 0.18, turn ? ((-spin.dir * tau) / 4) * turn ** 2 : 0)
        pipe(c, tiles[i], wet, t, entry)
        c.restore()
        if (stars.includes(i)) {
          if (wet) dot(c, 0, 0, 26, '#fffa8a85', white, 2)
          star(c, 0, 0, wet ? 24 : 21, wet ? 0.14 : 0)
        }
        const pair = g.board.pairs?.findIndex((p) => p.includes(i)) ?? -1
        if (pair >= 0 || g.board.locked?.includes(i)) badge(c, pair)
        if (hint) {
          box(c, -46, -46, 92, 92, 12, '#ffc21954', '#ffe553', 7)
          label(c, Math.abs(g.hint.delta) + '×', 0, 1, 39, white, ink, 8)
        }
        c.restore()
      }
      if (!demo && g.leak) {
        const { index, side } = g.leak
        local(c, left + ((index % n) + 0.5) * cell, y + (Math.floor(index / n) + 0.5) * cell, cell / 100)
        leakAt(c, side, t, !water.length)
        c.restore()
      }
    },
  }
}
