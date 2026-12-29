import * as T from './vendor/three-180.js'
import { ball, box, tube, group, badge, bake, part, decal, texture } from './models.js'
import { ramp } from './course.js'

const white = 0xfffce9,
  dark = 0x112f37,
  black = 0x132025,
  lime = 0x9aca1b
const orange = 0xff6518,
  yellow = 0xffc526,
  aqua = 0x00b8c5

// Een eigen voetbalpatroon. De vijfhoeken liggen op de twaalf hoekpunten
// van een icosaëder, de zeshoeken op de middelpunten van zijn vlakken.
function football() {
  const phi = (1 + Math.sqrt(5)) / 2
  const unit = (v) => v.map((x) => x / Math.hypot(...v))
  const points = []
  for (const a of [-1, 1])
    for (const b of [-phi, phi]) points.push(unit([0, a, b]), unit([a, b, 0]), unit([b, 0, a]))
  const adjacent = (a, b) => a.reduce((n, x, i) => n + x * b[i], 0) > 0.44
  for (let i = 0; i < 12; i++)
    for (let j = i + 1; j < 12; j++)
      for (let k = j + 1; k < 12; k++) {
        const a = points[i],
          b = points[j],
          c = points[k]
        if (adjacent(a, b) && adjacent(a, c) && adjacent(b, c))
          points.push(unit(a.map((x, s) => x + b[s] + c[s])))
      }
  const cover = texture(512, 256, (ctx, w, h) => {
    const image = ctx.createImageData(w, h)
    for (let j = 0; j < h; j++) {
      const latitude = (Math.PI * j) / h,
        y = Math.cos(latitude),
        r = Math.sin(latitude)
      for (let i = 0; i < w; i++) {
        const angle = (i * 2 * Math.PI) / w,
          x = r * Math.cos(angle),
          z = r * Math.sin(angle)
        let first = -2,
          second = -2,
          panel
        for (let p = 0; p < points.length; p++) {
          const v = points[p]
          const dot = v[0] * x + v[1] * y + v[2] * z - (p < 12 ? 0.018 : 0)
          if (dot > first) {
            second = first
            first = dot
            panel = p
          } else if (dot > second) second = dot
        }
        const seam = first - second
        const color =
          seam < 0.005
            ? 0x36505a
            : panel < 12
              ? seam < 0.021
                ? 0x95c91c
                : 0x112539
              : seam < 0.012
                ? 0xbedde7
                : 0xfffff8
        const offset = 4 * (i + j * w)
        image.data[offset] = color >> 16
        image.data[offset + 1] = (color >> 8) & 255
        image.data[offset + 2] = color & 255
        image.data[offset + 3] = 255
      }
    }
    ctx.putImageData(image, 0, 0)
  })
  const g = group()
  const b = new T.Mesh(new T.SphereGeometry(0.73, 24, 16), new T.MeshLambertMaterial({ map: cover }))
  b.position.y = 0.735
  g.add(b)
  return g
}

function magnet() {
  const g = group()
  const magnet = group(g, 0, 1.34)
  const red = 0xff284f
  const bend = part(magnet, new T.TorusGeometry(0.38, 0.158, 10, 20, Math.PI), red, 0, 0.045, 0)
  bend.rotation.z = Math.PI
  for (const s of [-1, 1]) {
    tube(magnet, red, 0.38 * s, 0.205, 0, 0.158, 0.34, 0.158, 10)
    tube(magnet, white, 0.38 * s, 0.466, 0, 0.16, 0.2, 0.16, 10)
    box(magnet, white, 0.38 * s, 0.683, 0, 0.05, 0.15, 0.04).rotation.z = s * 0.42
    box(magnet, yellow, 0.79 * s, 0.055, 0, 0.14, 0.14, 0.14).rotation.z = Math.PI / 4
  }
  part(magnet, new T.TorusGeometry(0.84, 0.048, 6, 40), yellow, 0, 0, 0)
  bake(magnet)
  return g
}

function van() {
  const g = group()
  const car = group(g)
  // De voorbumper markeert het raakvlak, de laadbak loopt naar achteren.
  box(car, black, 0, 0.425, -1.91, 2.12, 0.36, 3.55, 0.13)
  box(car, lime, 0, 0.94, -0.98, 2.245, 1.06, 1.78, 0.195)
  box(car, 0x538818, 0, 1.18, -2.84, 2.17, 1.68, 2.32, 0.09)
  box(car, white, 0, 2.115, -2.84, 2.25, 0.225, 2.395, 0.065)
  box(car, dark, 0, 1.79, -1.216, 2.14, 1.202, 1.254, 0.203)
  box(car, 0x225673, 0, 1.806, -0.527, 1.957, 0.798, 0.089, 0.04).rotation.x = -0.16
  box(car, 0x41879a, 0, 2.029, -0.501, 1.882, 0.18, 0.032).rotation.x = -0.16
  for (const s of [-1, 1]) {
    box(car, 0x8acbd1, 0.695 * s, 1.888, -0.462, 0.076, 0.476, 0.02).rotation.z = -0.44
    box(car, lime, 1.012 * s, 1.798, -0.55, 0.135, 1.177, 0.15, 0.037).rotation.x = -0.16
    box(car, black, 1.14 * s, 1.752, -0.728, 0.36, 0.071, 0.098)
    box(car, dark, 1.253 * s, 1.783, -0.686, 0.188, 0.354, 0.163, 0.056)
    box(car, black, 0.819 * s, 0.969, -0.08, 0.452, 0.321, 0.145, 0.065)
    box(car, 0xffffb3, 0.819 * s, 0.982, -0.003, 0.375, 0.214, 0.05, 0.023)
    box(car, orange, 0.835 * s, 0.762, -0.077, 0.294, 0.053, 0.055)
    for (const z of [-0.88, -3.18]) {
      tube(car, black, 1.031 * s, 0.392, z, 0.399, 0.235, 0.399, 14).rotation.z = Math.PI / 2
      tube(car, 0xb7d4cb, 1.031 * s, 0.392, z, 0.216, 0.253, 0.216, 12).rotation.z = Math.PI / 2
    }
    box(car, white, 1.097 * s, 0.826, -2.86, 0.036, 0.158, 2.19)
  }
  box(car, white, 0, 2.369, -1.15, 2.225, 0.212, 1.491, 0.101)
  box(car, black, 0, 2.533, -0.97, 1.38, 0.096, 0.278)
  box(car, black, 0, 0.494, -0.118, 2.326, 0.236, 0.241, 0.084)
  for (let i = -4; i <= 4; i++)
    box(car, yellow, i * 0.225, 0.488, 0.009, 0.117, 0.191, 0.026).rotation.z = 0.51
  box(car, white, 0, 1.067, -0.092, 0.901, 0.691, 0.12, 0.058)
  bake(car)
  badge(g, 0, 1.073, -0.026, 0.831)
  for (const s of [-1, 1]) badge(g, 1.096 * s, 1.458, -2.84, 1.29).rotation.y = (s * Math.PI) / 2
  const beacon = group(g, 0, 2.65, -0.966)
  for (const s of [-1, 1]) box(beacon, orange, 0.353 * s, 0, 0, 0.57, 0.179, 0.268, 0.049)
  return g
}

function hoop() {
  const g = group()
  const loop = group(g, 0, 1.08)
  part(loop, new T.TorusGeometry(1.48, 0.144, 10, 40), 0xff8a00, 0, 0, 0)
  part(loop, new T.TorusGeometry(1.48, 0.107, 8, 40), 0xffda19, 0, 0, 0.084)
  part(loop, new T.TorusGeometry(1.43, 0.033, 5, 40), 0xfff9ad, 0, 0, 0.176)
  for (let i = 0; i < 8; i++) {
    const a = group(loop)
    a.rotation.z = (i * Math.PI) / 4
    box(a, yellow, 0, 1.48, 0.023, 0.272, 0.277, 0.295).rotation.z = Math.PI / 4
    box(a, white, 0, 1.48, 0.193, 0.153, 0.157, 0.06).rotation.z = Math.PI / 4
  }
  bake(loop)
  const reward = texture(256, 128, (c, w, h) => {
    c.font = '900 110px Outfit,sans-serif'
    c.textAlign = 'center'
    c.lineJoin = 'round'
    c.lineWidth = 16
    c.strokeStyle = '#713708'
    c.strokeText('+10', w / 2, 104)
    c.fillStyle = '#ffec5a'
    c.fillText('+10', w / 2, 104)
  })
  decal(g, reward, 0, 2.638, 0.107, 1.75, 0.875)
  return g
}

export function equipment(kind) {
  if (kind === 'hoop') return hoop()
  if (kind === 'van') return van()
  if (kind === 'ball') return football()
  if (kind === 'magnet') return magnet()
}

// Eén steiger met houten dek, schuine aanloop, reflecterende randen en pijlmarkeringen.
export function boardwalk() {
  const g = group(),
    deck = group(g)
  const { rise: h, slope, length } = ramp
  const angle = Math.atan2(h, slope)
  const incline = group(deck, 0, h / 2, -slope / 2)
  incline.rotation.x = angle
  const size = Math.hypot(h, slope)
  box(incline, 0x0b7181, 0, -0.138, 0, 2.702, 0.266, size)
  box(incline, aqua, 0, -0.049, 0, 2.431, 0.112, size)
  for (let i = 0; i < 5; i++) {
    const z = 4.03 - i * 1.93
    for (const s of [-1, 1])
      box(incline, white, 0.44 * s, 0.022, z, 1.126, 0.038, 0.42).rotation.y = -s * 0.587
  }
  const middle = -(length + slope) / 2
  box(deck, dark, 0, h - 0.218, middle, 2.698, 0.404, length - slope)
  for (let i = slope; i < length; i++)
    box(deck, i % 2 ? 0xe8994a : 0xffb95e, 0, h - 0.055, -i - 0.5, 2.37, 0.101, 0.973)
  for (const s of [-1, 1]) {
    box(incline, yellow, s * 1.269, 0.015, 0, 0.164, 0.134, size)
    box(deck, yellow, 1.261 * s, h - 0.024, middle, 0.176, 0.162, length - slope)
    box(deck, aqua, 1.344 * s, h - 0.196, middle, 0.102, 0.209, length - slope)
    box(deck, 0x0e606c, 1.175 * s, 0.101, middle, 0.243, 0.202, length - slope)
    for (let i = slope; i <= length; i += 4) {
      box(deck, dark, s * 1.168, h / 2, -i, 0.24, h, 0.226)
      box(deck, yellow, s * 1.168, 0.195, -i, 0.324, 0.385, 0.309)
      if (i < length) box(deck, 0x137789, 1.165 * s, h / 2, -i - 2, 0.195, 0.186, 4.27).rotation.x = 0.42
    }
  }
  bake(deck)
  const stripe = texture(256, 64, (c, w, h) => {
    c.fillStyle = '#ffcb13'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#142e32'
    c.transform(1, 0, -0.5, 1, 0, 0)
    for (let x = 0; x < w + 32; x += 48) c.fillRect(x, 0, 23, h)
  })
  const base = decal(g, stripe, 0, 0.023, -0.38, 2.669, 0.47)
  base.rotation.x = angle - Math.PI / 2
  base.position.y += 0.38 * Math.tan(angle)
  return g
}

// Doorschijnende pijlen waarschuwen in de baan van de tegemoetkomende bus.
export function warning() {
  const pattern = texture(128, 256, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, 0, h)
    gradient.addColorStop(0, '#ff4018be')
    gradient.addColorStop(1, '#ff281000')
    c.fillStyle = gradient
    c.fillRect(0, 0, w, h)
    c.lineWidth = 7
    for (let i = 0; i < 3; i++) {
      c.strokeStyle = ['#fff59b', '#fff49dcc', '#ffdeb079'][i]
      const y = 43 + i * 57
      c.beginPath()
      c.moveTo(15, y)
      c.lineTo(64, y + 30)
      c.lineTo(113, y)
      c.stroke()
    }
  })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2.42, 7, 1, 6),
    new T.MeshBasicMaterial({ map: pattern, transparent: true, opacity: 0.91, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(0, 0.036, 3.55)
  return mesh
}

export function recordLine(label = 'RECORD') {
  const g = group()
  const checkered = texture(512, 48, (c, w, h) => {
    c.fillStyle = '#ffcb0a'
    c.fillRect(0, 0, w, h)
    for (let x = 0; x < 32; x++)
      for (let y = 0; y < 2; y++) {
        c.fillStyle = (x + y) % 2 ? '#0d3d34' : '#fffdec'
        c.fillRect(16 * x, 8 + 16 * y, 16, 16)
      }
  })
  decal(g, checkered, 0, 0.059, 0, 8.5, 0.78).rotation.x = -Math.PI / 2
  const flag = texture(512, 154, (c, w, h) => {
    c.fillStyle = '#ffcc13'
    c.fillRect(0, 0, w, h)
    c.fillStyle = '#0c332c'
    c.font = '900 110px Outfit,sans-serif'
    c.textAlign = 'center'
    c.fillText(label, 256, 117, 470)
  })
  for (const s of [-1, 1]) {
    const post = group(g, 4.56 * s, 0, 0)
    post.rotation.y = -s * 0.36
    tube(post, dark, 0, 1.81, 0, 0.062, 3.62)
    ball(post, yellow, 0, 3.64, 0, 0.131, 0.131, 0.131, false, 6)
    decal(post, flag, s * 1.221, 3.14, 0.036, 2.4, 0.722)
  }
  return g
}
