// Alle maten zijn CSS-pixels. De tekenlaag schaalt één keer voor de pixeldichtheid.
export const tau = Math.PI * 2
export const ink = '#102547'
export const white = '#fffcf0'
export const lime = '#c9fb32'

export function gradient(c, y, h, ...colors) {
  const g = c.createLinearGradient(0, y, 0, y + h)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
export function sphere(c, x, y, r, ...colors) {
  const g = c.createRadialGradient(x - 0.32 * r, y - 0.45 * r, 0.04 * r, x, y, r * 1.04)
  colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
  return g
}
export function solid(c, fill, border, weight = 1) {
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  if (border && weight > 0) {
    c.strokeStyle = border
    c.lineWidth = weight
    c.stroke()
  }
}
export function box(c, x, y, w, h, r, fill, border, weight) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  solid(c, fill, border, weight)
}
export function oval(c, x, y, w, h, color, border, weight, angle = 0) {
  c.beginPath()
  c.ellipse(x, y, w, h, angle, 0, tau)
  solid(c, color, border, weight)
}
export function dot(c, x, y, r, ...styles) {
  oval(c, x, y, r, r, ...styles)
}
export function path(c, data, fill, border, weight = 1) {
  const shape = new Path2D(data)
  if (fill) {
    c.fillStyle = fill
    c.fill(shape)
  }
  if (border) {
    c.strokeStyle = border
    c.lineWidth = weight
    c.stroke(shape)
  }
}
export function points(c, coords, fill, border, weight = 1) {
  c.beginPath()
  c.moveTo(coords[0], coords[1])
  for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1])
  if (fill) c.closePath()
  solid(c, fill, border, weight)
}
export const line = (c, coords, color, weight) => points(c, coords, null, color, weight)
export function arc(c, x, y, r, start, end, color, width) {
  c.beginPath()
  c.arc(x, y, r, start, end)
  solid(c, null, color, width)
}

export function local(c, x, y, sx = 1, sy = sx, angle = 0) {
  c.save()
  c.translate(x, y)
  c.rotate(angle)
  c.scale(sx, sy)
}
export function label(c, text, x, y, size, fill = white, border = ink, lineWidth = size * 0.14) {
  c.font = `${size}px Lilita, system-ui, sans-serif`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (border) {
    c.strokeStyle = border
    c.lineWidth = lineWidth
    c.strokeText(text, x, y)
  }
  c.fillStyle = fill
  c.fillText(text, x, y)
}
export function spark(c, x, y, r, color = white) {
  local(c, x, y, r / 10)
  path(c, 'M0 -12 Q1 0 10 0 Q1 1 0 12 Q-1 1 -10 0 Q-1 -1 0 -12', color)
  c.restore()
}
export function star(c, x, y, r, angle = 0) {
  local(c, x, y, r / 25, r / 25, angle)
  const d =
    'M-2 -23 Q0 -27 3 -22 L9 -10 L22 -8 Q28 -7 23 -2 L14 7 L16 20 Q16 25 11 22 L0 16 L-12 22 Q-17 24 -16 19 L-14 7 L-23 -2 Q-27 -7 -22 -8 L-9 -10 Z'
  path(c, d, null, '#8e411e', 7)
  path(c, d, gradient(c, -23, 45, '#fff37c', '#ffc21b', '#ff7711'), '#fffdd1', 3)
  path(c, 'M0 -19L4 -1 0 12 -11 18 -5 1 -19 -5 -6 -6 Z', '#fff581')
  line(c, [-12, -5, -5, -6, 0, -16], white, 2.5)
  c.restore()
}

export const logo = new Image()
logo.src = '/subway/exit-toys.svg'
export function brand(c, x, y, w) {
  if (logo.naturalWidth) c.drawImage(logo, x - w / 2, y - w * 0.37, w, w * 0.74)
}

// Laag met vaste decorstukken. Opnieuw tekenen is alleen nodig bij
// draaien van het scherm, een ander speelveld of een nieuwe opstelling.
export function layer(w, h, ratio, draw) {
  const image = document.createElement('canvas')
  image.width = Math.round(w * ratio)
  image.height = Math.round(h * ratio)
  const c = image.getContext('2d')
  c.scale(ratio, ratio)
  c.lineCap = c.lineJoin = 'round'
  draw(c)
  return image
}
