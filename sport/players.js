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
  arc,
  local,
  gradient,
  sphere,
  brand,
} from './paint.js'

function joint(c, x, y, r) {
  dot(c, x, y, r, sphere(c, x, y, r, '#557699', '#1e3657', '#06182c'), ink, 2)
}
function glove(c, x, y, keeper) {
  local(c, x, y, keeper ? 1.22 : 1)
  const base = gradient(c, -23, 41, white, '#e5f7ff', '#80b1e4')
  box(c, -18, -21, 36, 39, 14, base, ink, 3.8)
  for (const x of [-7, 6]) line(c, [x, -17, x, -8], '#99bddb', 2.4)
  oval(c, -13, 2, 8, 11, base, ink, 2.4, -0.37)
  box(c, -14, 9, 28, 12, 5, keeper ? '#ff8b17' : lime, ink, 3)
  c.restore()
}

function leg(c, tuck, step) {
  joint(c, 17, 51, 13)
  local(c, 15, 53, 1, 1, -0.18 - tuck * 0.7 + step)
  line(c, [0, 0, 0, 26], ink, 21)
  line(c, [0, 0, 0, 25], '#405978', 12)
  box(c, -11, 11, 23, 26, 8, white, ink, 3.5)
  box(c, -10, 14, 21, 6, 2, '#9ccf13')
  local(c, 0, 34, 1, 1, 0.09 + step * 0.4)
  path(
    c,
    'M-14 -7 Q-11 -12 7 -10 L18 -6 Q34 -5 34 9 Q34 17 26 17 L-10 17 Q-16 17 -16 10Z',
    gradient(c, -12, 28, '#ffb334', '#ff6819', '#cb3835'),
    ink,
    4,
  )
  box(c, -15, 8, 49, 10, 5, '#fff5ce', ink, 3)
  line(c, [2, -7, 11, -4], '#ffe486', 4)
  c.restore()
  c.restore()
}

// Dezelfde sportrobot heeft een eigen skelet voor de sprongen en het keepen.
// De romp, benen en armen bewegen onafhankelijk rond hun draaipunten.
export function robot(
  c,
  x,
  y,
  height,
  {
    angle = 0,
    tuck = 0,
    keeper = false,
    leap = 0,
    step = 0,
    arms = 0.65,
    blink = false,
    lean = 0,
    miss = false,
  } = {},
) {
  local(c, x, y, height / 204, height / 204, angle)
  for (const d of [-1, 1]) {
    local(c, 0, 0, d, 1)
    leg(c, tuck, step * d)
    c.restore()
  }
  local(c, 0, 25, 1, 1, lean)
  c.translate(0, -25)
  const shell = gradient(c, -10, 74, white, '#edfaff', '#9cbce2')
  for (const d of [-1, 1]) {
    local(c, 0, 0, d, 1)
    const ax = keeper ? 79 : 90 - 61 * tuck
    const ay = keeper ? -8 + step * 20 * d - leap * 64 : 42 - arms * 44 + 16 * tuck + d * step * 9
    joint(c, 37, 13, 14)
    line(c, [36, 14, 53, 21, ax, ay], ink, 20)
    line(c, [36, 14, 53, 21, ax, ay], '#547490', 10)
    oval(c, 40, 17, 13, 16, keeper ? '#ff8219' : '#99ce14', ink, 3.5, -0.4)
    if (!tuck) glove(c, ax + (keeper ? 2 : 6), ay, keeper)
    c.restore()
  }
  path(c, 'M-40 9 C-50 -9 51 -9 40 9 L32 45 Q28 62 0 62 Q-27 62 -32 45Z', shell, ink, 4)
  path(c, 'M-36 11 Q0 25 36 11 L32 34 Q0 47 -32 34Z', keeper ? '#ff7b13' : '#a2d014')
  brand(c, 0, 33, 45)
  for (const d of [-1, 1]) {
    local(c, 0, 0, d, 1)
    if (tuck) glove(c, 30, 45, false)
    c.restore()
  }
  local(c, 0, -43, 1, 1, step * 0.1)
  // Oorkappen, helmschaal en vizier.
  for (const d of [-1, 1]) {
    local(c, 0, 0, d, 1)
    box(c, 57, -23, 23, 52, 10, gradient(c, -25, 55, '#8baace', '#315079', '#1b3054'), ink, 4)
    box(c, 69, -12, 12, 29, 5, '#c7f636', ink, 3)
    c.restore()
  }
  const helmet = 'M-69 7 Q-72 -52 -20 -56 Q0 -59 22 -56 Q70 -53 69 4 Q72 51 24 54 Q0 57 -24 54 Q-69 50 -69 7Z'
  path(c, helmet, gradient(c, -59, 116, '#ffffff', '#fffdee', '#e1f3ff', '#81a8cf'), ink, 4)
  path(c, 'M-15 -54 Q-7 -56 10 -54 L11 -33 L-13 -33Z', keeper ? '#ff8c17' : '#b0df19')
  path(
    c,
    'M-59 -15 Q-53 -35 -24 -34 H30 Q61 -32 60 3 L59 16 Q55 42 13 40 H-23 Q-63 39 -59 -15',
    gradient(c, -32, 70, '#203c68', '#09182b', '#0e2440'),
    ink,
    4,
  )
  path(c, 'M-53 -10 Q-50 -30 -18 -29 L19 -29 Q-16 -23 -40 -3 Q-55 7 -53 -10', '#627da557')
  for (const d of [-1, 1]) {
    local(c, 0, 0, d, 1)
    const blue = miss ? '#ffb658' : '#56fff0'
    if (blink || miss) line(c, [16, 1, 34, miss ? 7 : 1], blue, 5)
    else {
      box(c, 15, -14, 19, 34, 10, '#04baa72a')
      box(c, 18, -10, 13, 26, 7, gradient(c, -10, 26, '#d7ffff', '#32ffe1', '#02d9f8'))
      dot(c, 23, -6, 3, white)
    }
    line(c, [34, 21, 42, 19], '#fb8363', 4)
    c.restore()
  }
  if (miss) arc(c, 0, 27, 6, Math.PI, tau, '#ffda80', 3.3)
  else arc(c, 0, 14, 8, 0.35, Math.PI - 0.35, '#93fffe', 3.4)
  c.restore()
  c.restore()
  c.restore()
}

function pentagon(c, x, y, r, turn) {
  const arr = []
  for (let i = 0; i < 5; i++) {
    const a = turn + (i * tau) / 5
    arr.push(x + Math.cos(a) * r, y + Math.sin(a) * r)
  }
  points(c, arr, '#14283e')
}
export function football(c, x, y, r, spin = 0) {
  local(c, x, y, r / 52, r / 52, spin)
  dot(c, 0, 0, 51, sphere(c, 0, 0, 50, white, '#ffffff', '#e1f2fa', '#9bb9dc'), ink, 2.5)
  c.save()
  dot(c, 0, 0, 50)
  c.clip()
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5 - 1.6
    const cos = Math.cos(a),
      sin = Math.sin(a)
    line(c, [-3, -4, cos * 42 - 2, sin * 42 - 2], '#607891', 1.8)
    local(c, cos * 44 - 1, sin * 44 - 3, 0.66, 1, a)
    pentagon(c, 0, 0, 16, Math.PI)
    path(c, 'M-11 -16 L9 -23 L17 -18 L-3 -17Z', '#7fc00f')
    line(c, [1, 14, 9, 31], '#607891', 1.8)
    c.restore()
  }
  pentagon(c, -3, -4, 16, -1.6)
  oval(c, -17, -30, 18, 8, '#ffffff50', null, 0, -0.55)
  c.restore()
  c.restore()
}

export function basketball(c, x, y, r, spin = 0) {
  local(c, x, y, r / 52, r / 52, spin)
  dot(c, 0, 0, 51, sphere(c, 0, 0, 50, '#ffbf43', '#ff891d', '#f5530c', '#af2c24'), ink, 3)
  c.save()
  dot(c, 0, 0, 50)
  c.clip()
  for (let j = -49; j < 52; j += 5) {
    for (let i = -49; i < 52; i += 5) dot(c, i + (j % 2 ? 2 : 0), j, 0.9, '#75290744')
  }
  path(
    c,
    'M-52 -3 Q4 -9 52 4 M-2 -52 Q-23 0 1 52 M-38 -37 Q-8 -5 -41 31 M34 -40 C-6 -23 -6 22 33 41',
    null,
    '#472233',
    3.6,
  )
  arc(c, 0, 0, 45, -2.62, -1.65, '#ffde8a86', 3.5)
  c.restore()
  c.restore()
}
