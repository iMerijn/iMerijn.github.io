import { random } from './series.js'
import { tau, box, oval, dot, path, points, line, local, gradient, brand, white, ink } from './paint.js'

function cloud(c, x, y, s, warm) {
  local(c, x, y, s)
  const d =
    'M-121 2 Q-119 -16 -97 -14 Q-92 -45 -58 -37 Q-35 -86 9 -67 Q31 -58 38 -34 Q80 -49 85 -18 Q118 -18 121 0 Q30 7 -121 2'
  path(c, d, warm ? '#ff998c' : '#bdeff7')
  c.translate(-3, -8)
  path(c, d, warm ? '#ffdeb4' : '#fffdf2')
  box(c, -60, 17, 135, 5, 3, warm ? '#ffebc5' : '#eafffc')
  box(c, 88, 16, 34, 4, 3, warm ? '#ffebc5' : '#eafffc')
  c.restore()
}

function balloon(c, x, y, s, color) {
  local(c, x, y, s)
  line(c, [-12, 23, -7, 42, 7, 42, 12, 23], '#987979', 2)
  box(c, -9, 39, 18, 11, 2, '#b77146')
  box(c, -11, 38, 22, 4, 2, '#f8bb51')
  const d = 'M-11 30 C-26 13 -42 -3 -42 -24 A42 42 0 0 1 42 -24 C42 -3 26 13 11 30Z'
  path(c, d, color)
  path(c, 'M-7 30 C-54 -70 -6 -66 0 -66 C6 -66 54 -70 7 30 H2 C11 -61 5 -66 0 -66 C-5 -66 -11 -61 -2 30Z', white)
  path(c, 'M-38 -43 C-31 -66 7 -69 12 -52 C-8 -57 -23 -51 -38 -28Z', '#ffffff55')
  box(c, -12, 26, 24, 5, 2, '#ffb92c')
  c.restore()
}

function lights(c, x, y, s) {
  local(c, x, y, s)
  box(c, -5, -130, 10, 140, 0, '#325081')
  box(c, -5, -130, 3, 140, 0, '#7f92b0')
  line(c, [-21, -112, 0, -88, 21, -112], '#47618a', 4)
  box(c, -48, -156, 96, 55, 7, '#304878')
  for (let i = 0; i < 8; i++) {
    const u = -33 + (i % 4) * 22,
      v = -140 + Math.floor(i / 4) * 22
    dot(c, u, v, 10, '#fbbe70')
    dot(c, u, v - 2, 8, '#ffffda')
    const glow = c.createRadialGradient(u, v, 4, u, v, 38)
    glow.addColorStop(0, '#ffffc575')
    glow.addColorStop(1, '#ffffc500')
    dot(c, u, v, 38, glow)
  }
  c.restore()
}

function city(c, w, y, s, rand) {
  for (const [color, depth] of [
    ['#bc83a5', 1.2],
    ['#865c98', 0.8],
  ]) {
    let x = -30 * s
    while (x < w) {
      const size = (39 + rand() * 85) * s
      const h = (46 + rand() * 127) * depth * s
      box(c, x, y - h, size, h + 3, 3 * s, color)
      if (rand() < 0.4) {
        box(c, x + size * 0.3, y - h - 11 * s, size * 0.35, 14 * s, 0, color)
        box(c, x + size * 0.4, y - h - 37 * s, 2 * s, 42 * s, 0, color)
      }
      for (let j = x + 10 * s; j < x + size - 10 * s; j += 15 * s)
        for (let k = y - h + 9 * s; k < y; k += 14 * s)
          if (rand() < 0.4) box(c, j, k, 7 * s, 6 * s, 0, rand() < 0.4 ? '#ffe5a0' : '#ffaa97')
      x += size + rand() * 10 * s
    }
  }
}

function tree(c, x, y, s, warm, autumn = false) {
  local(c, x, y, s)
  const colors = autumn
    ? ['#f87931', '#ffab1e', '#ffe348']
    : warm
      ? ['#38437c', '#735599', '#b57299']
      : ['#107668', '#24ac68', '#77ce4d']
  box(c, -10, -110, 20, 110, 4, '#74444b')
  line(c, [0, -43, -31, -73], '#74444b', 10)
  line(c, [4, -58, 30, -93], '#74444b', 9)
  line(c, [-5, -10, -5, -94], '#ae6250', 6)
  for (const [u, v, r] of [
    [-36, -103, 37],
    [35, -119, 44],
    [-5, -153, 52],
    [-5, -104, 36],
  ]) {
    dot(c, u, v, r, colors[0])
    dot(c, u - 3, v - 8, r * 0.93, colors[1])
    oval(c, u - 10, v - 22, r * 0.76, r * 0.57, colors[2])
    if (!warm) oval(c, u - 22, v - 30, r * 0.22, r * 0.09, '#b9ed65', null, 0, -0.55)
  }
  c.restore()
}

function fence(c, w, y, s, warm) {
  for (let x = -15 * s; x < w + 22 * s; x += 34 * s) {
    box(c, x, y - 70 * s, 30 * s, 72 * s, 5 * s, warm ? '#7b4771' : '#bb7353')
    box(c, x, y - 71 * s, 28 * s, 65 * s, 5 * s, warm ? '#aa6076' : '#eda061')
    box(c, x + 2 * s, y - 69 * s, 24 * s, 5 * s, 3 * s, warm ? '#ed9874' : '#ffd78b')
    box(c, x + 9 * s, y - 55 * s, 3 * s, 32 * s, 2 * s, '#7c425e2c')
  }
  for (const j of [16, 54]) {
    box(c, 0, y - j * s, w, 11 * s, 0, warm ? '#734270' : '#bb694e')
    box(c, 0, y - j * s, w, 3 * s, 0, warm ? '#d6797c' : '#ffb672')
  }
}

function bushes(c, w, y, s, rand, warm) {
  for (let x = -15 * s; x < w + 20 * s; x += 30 * s) {
    const r = (18 + rand() * 27) * s
    dot(c, x, y, r, warm ? '#273264' : '#04694f')
    dot(c, x, y - 4 * s, r * 0.83, warm ? '#414278' : '#138b51')
    oval(c, x - 4 * s, y - 12 * s, r * 0.75, r * 0.46, warm ? '#5c4d83' : '#4cbb44')
    if (!warm && rand() > 0.4) {
      for (const k of [-1, 1]) dot(c, x + k * 9 * s, y - (12 + 6 * k) * s, 4 * s, rand() > 0.45 ? '#ffcb31' : white)
    }
  }
}

function bunting(c, w, h, s, fromRight) {
  local(c, fromRight ? w : 0, h, fromRight ? -s : s, s)
  const count = Math.floor(Math.min(9, w / s / 83))
  const end = count * 34
  c.beginPath()
  c.moveTo(-2, 0)
  c.quadraticCurveTo(end * 0.7, 67, end, -5)
  c.strokeStyle = '#405877'
  c.lineWidth = 2
  c.stroke()
  const at = (t) => [(1 - t) * t * 1.4 * end + t * t * end, 2 * (1 - t) * t * 67 - t * t * 5]
  for (let i = 0; i < count; i++) {
    const [x, y] = at(i / count),
      [a, b] = at((i + 0.82) / count)
    const color = ['#ff7041', '#fefad9', '#ffca26', '#0facbe', '#bfef32'][i % 5]
    points(c, [x, y, a, b, (x + a) / 2 - (b - y), (b + y) / 2 + 31], color)
    line(c, [x + 1, y + 1, a - 1, b + 1], '#ffffff66', 2)
  }
  c.restore()
}

export function flag(c, x, y, size, mirror = false) {
  local(c, x, y, mirror ? -size : size, size)
  line(c, [0, 0, 0, -176], ink, 5)
  line(c, [-1, 0, -1, -171], '#63708e', 2)
  dot(c, 0, -177, 5, '#ffc844')
  path(c, 'M0 -172 H76 V-85 L38 -72 L0 -86Z', '#173455')
  path(c, 'M0 -96 L76 -115 V-100 L0 -86Z', '#81bd17')
  path(c, 'M0 -106 L76 -121 V-109 L0 -94Z', '#c2ee2d')
  local(c, 38, -141, mirror ? -1 : 1, 1)
  brand(c, 0, 0, 64)
  c.restore()
  c.restore()
}

// Levert de lucht, verre achtergrond en horizon voor het betreffende speelveld.
export function garden(c, { w, h }, y, theme) {
  const rand = random('exit/' + theme)
  const warm = theme === 'basketbal'
  const football = theme === 'voetbal'
  const pool = theme === 'zwembad'
  const s = Math.min(w / 810, h / 590) * 0.65 + Math.min(w / 490, h / 430) * 0.34
  const sky = warm
    ? ['#7561d1', '#f4889e', '#ffc774', '#ffe8a6']
    : pool
      ? ['#0096e8', '#5cdfef', '#f9ffdc']
      : football
        ? ['#1571e1', '#25bcf6', '#b0faff']
        : ['#049dea', '#36ccff', '#c6fbff']
  box(c, 0, 0, w, h, 0, gradient(c, 0, y, ...sky))
  const sx = w * (warm ? 0.72 : 0.8),
    sy = y * (warm ? 0.66 : 0.3),
    r = s * (warm ? 62 : 42)
  const glow = c.createRadialGradient(sx, sy, r * 0.88, sx, sy, r * 3.2)
  glow.addColorStop(0, '#fffcadac')
  glow.addColorStop(1, '#fff99300')
  dot(c, sx, sy, 3.2 * r, glow)
  dot(c, sx, sy, r, '#fffbc9')
  if (!warm) {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * tau
      line(
        c,
        [
          sx + Math.cos(a) * 1.25 * r,
          sy + Math.sin(a) * 1.25 * r,
          sx + Math.cos(a) * 1.43 * r,
          sy + Math.sin(a) * 1.43 * r,
        ],
        '#ffffbf96',
        3 * s,
      )
    }
  }
  for (const [x, p, size] of [
    [0.02, 0.46, 1.4],
    [0.23, 0.57, 0.67],
    [0.64, 0.52, 0.57],
    [0.98, 0.43, 1.43],
    [0.37, 0.28, 0.46],
    [0.92, 0.17, 0.4],
  ]) {
    cloud(c, x * w, p * y, size * s, warm)
  }
  if (warm) city(c, w, y, s, rand)
  else {
    balloon(c, w * 0.18, y * 0.31, s * (pool ? 0.77 : 1), pool ? '#17c3a9' : '#ff7146')
    if (!football) balloon(c, w * 0.68, y * 0.49, 0.53 * s, '#ffb72b')
    for (let i = -1; i < 6; i++) oval(c, i * w * 0.27, y, w * 0.25, (37 + 85 * rand()) * s, '#6dcbb1')
  }
  for (let x = 0; x < w + 100 * s; x += s * (46 + rand() * 54)) {
    const radius = (22 + rand() * 65) * s
    dot(c, x, y - radius * 0.3, radius, warm ? '#685086' : '#2ea58a')
  }
  for (const k of [-0.02, 0.083, 0.167, 0.84, 0.945, 1.036])
    tree(c, k * w, y, (0.63 + rand() * 0.65) * s, warm, !warm && k === 0.945)
  if (football || warm) {
    lights(c, w * 0.11, y - 20 * s, s * 1.46)
    lights(c, w * 0.89, y - 20 * s, s * 1.46)
  }
  if (!warm) fence(c, w, y, s, warm)
  bushes(c, w, y - 4 * s, s, rand, warm)
  if (!warm) {
    bunting(c, w, Math.min(y * 0.26, 56 * s), s, false)
    bunting(c, w, Math.min(y * 0.26, 56 * s), s, true)
  }
  return s
}

export function lawn(c, { w, h }, y, field = false) {
  const rand = random('grass')
  const height = h - y
  box(
    c,
    0,
    y,
    w,
    height,
    0,
    gradient(c, y, height, ...(field ? ['#87de47', '#25b474', '#007464'] : ['#bdeb43', '#67c836', '#189252'])),
  )
  if (field) {
    for (let i = -8; i < 8; i += 2) {
      const x = w / 2 + w * i * 0.117
      points(c, [x, y, x + w * 0.117, y, w * 0.5 + w * (i + 1) * 0.34, h, w * 0.5 + w * i * 0.34, h], '#0f874d38')
    }
    line(c, [0, y + height * 0.09, w, y + height * 0.09], '#f6ffeeb0', Math.max(1, height / 145))
  } else {
    for (let i = 0; i < 4; i++)
      oval(c, rand() * w, y + ((i + 0.5) * height) / 4, w * 0.35, height * 0.075, '#e1ff621c')
  }
  const scale = Math.min(w / 900, h / 720)
  for (let i = 0; i < 245; i++) {
    const x = rand() * w,
      v = rand(),
      k = scale * (v * 1.4 + 0.5)
    const top = y + v * height
    if (field) oval(c, x, top, rand() * 6 * k, k, '#ebff891f')
    else {
      line(
        c,
        [x - 4 * k, top - 5 * k, x, top, x + 4 * k, top - 6 * k],
        rand() > 0.5 ? '#cefa4b' : '#188d475c',
        2 * k,
      )
      if (i % 7 === 0) {
        dot(c, x + 2 * k, top - 5 * k, 3.8 * k, i % 2 ? white : '#ffab28')
        dot(c, x + 2 * k, top - 5 * k, 1.7 * k, '#ffe733')
      }
    }
  }
}
