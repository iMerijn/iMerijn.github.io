import * as T from './vendor/three-180.js'

const white = 0xfff9e9,
  ink = 0x132d2b,
  orange = 0xff6515,
  navy = 0x123939,
  green = 0xb4f725,
  blue = 0x0088e1
const paint = new T.MeshLambertMaterial({ vertexColors: true })
const materials = new Map()
const shapes = new Map()
function geometry(key, make) {
  if (!shapes.has(key)) shapes.set(key, make())
  return shapes.get(key)
}
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent?.add(g)
  return g
}
export function part(parent, shape, color, x, y, z) {
  if (!materials.has(color)) materials.set(color, new T.MeshLambertMaterial({ color }))
  const mesh = new T.Mesh(shape, materials.get(color))
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}
export function box(g, c, x, y, z, w, h, d, r = 0) {
  const shape = r
    ? geometry([w, h, d, r].join(), () => new T.RoundedBoxGeometry(w, h, d, 1, r))
    : geometry('box', () => new T.BoxGeometry())
  const m = part(g, shape, c, x, y, z)
  if (!r) m.scale.set(w, h, d)
  return m
}
export function ball(g, c, x, y, z, w, h, d, rough = false, detail = 10) {
  const shape = rough
    ? geometry('rough', () => new T.IcosahedronGeometry(1, 0))
    : geometry('ball' + detail, () => new T.SphereGeometry(1, detail, Math.ceil(detail * 0.65)))
  const m = part(g, shape, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function tube(g, c, x, y, z, r, h, top = r, sides = 8) {
  return part(
    g,
    geometry('t' + [top, r, h, sides].join(), () => new T.CylinderGeometry(top, r, h, sides)),
    c,
    x,
    y,
    z,
  )
}
export function ring(g, c, x, y, z, r, thickness) {
  return part(
    g,
    geometry('r' + [r, thickness].join(), () => new T.TorusGeometry(r, thickness, 5, 24)),
    c,
    x,
    y,
    z,
  )
}
// Bak alle vaste onderdelen van een model samen tot één draw call.
export function bake(root) {
  const pieces = []
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  root.traverse((m) => {
    if (!m.isMesh || m.material.map) return
    const geo = m.geometry.clone()
    geo.deleteAttribute('uv')
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i))
    geo.applyMatrix4(inverse.clone().multiply(m.matrixWorld))
    const data = new Float32Array(geo.attributes.position.count * 3)
    const color = m.material.color
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i)
    geo.setAttribute('color', new T.BufferAttribute(data, 3))
    pieces.push(geo)
  })
  root.clear()
  root.add(new T.Mesh(T.mergeGeometries(pieces), paint))
  return root
}

// Hetzelfde ongewijzigde EXIT Toys-beeldmerk op het tenue, de borden en de verpakkingen.
const decals = new Map()
export function decal(parent, map, x, y, z, width, height) {
  if (!decals.has(map)) {
    decals.set(map, new T.MeshBasicMaterial({ map, alphaTest: 0.2 }))
  }
  const face = new T.Mesh(
    geometry('plane', () => new T.PlaneGeometry()),
    decals.get(map),
  )
  face.scale.set(width, height, 1)
  face.position.set(x, y, z)
  parent.add(face)
  return face
}
export function texture(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
let logo
export function badge(g, x, y, z, w) {
  logo ??= texture(512, 379, (c, w, h) => c.drawImage(document.getElementById('brand'), 0, 0, w, h))
  return decal(g, logo, x, y, z, w, (w * 458.9) / 620)
}

// De reliëfrand en ster worden één keer getekend. Ook de verre munten
// gebruiken zo maar één cilinder en één materiaal per stuk.
function medal() {
  const shape = new T.CylinderGeometry(0.359, 0.359, 0.139, 24)
  const map = texture(256, 256, (c, w, h) => {
    c.fillStyle = '#ff9a08'
    c.fillRect(0, 0, w, h)
    c.translate(128, 128)
    const disk = (r, top, bottom) => {
      const fill = c.createLinearGradient(-38, -r, 38, r)
      fill.addColorStop(0, top)
      fill.addColorStop(1, bottom)
      c.fillStyle = fill
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.fill()
    }
    disk(125, '#fffdae', '#ffb709')
    disk(106, '#d47400', '#fff68a')
    disk(98, '#ffc513', '#f99b00')
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const radius = i % 2 ? 47 : 88
      const angle = (Math.PI * i) / 5
      c.lineTo(Math.sin(angle) * radius, -Math.cos(angle) * radius)
    }
    c.closePath()
    c.lineJoin = 'round'
    c.strokeStyle = '#ffcb0b'
    c.lineWidth = 7
    c.shadowColor = '#ad5907'
    c.shadowOffsetY = 6
    c.stroke()
    c.shadowOffsetY = 0
    const gold = c.createLinearGradient(-20, -78, 0, 70)
    gold.addColorStop(0, '#ffffe0')
    gold.addColorStop(0.52, '#fff38b')
    gold.addColorStop(1, '#ffde37')
    c.fillStyle = gold
    c.fill()
  })
  const { start, count } = shape.groups[0]
  for (let i = start; i < start + count; i++) shape.attributes.uv.setXY(shape.index.getX(i), 0, 0)
  shape.clearGroups()
  const coin = new T.Mesh(shape, new T.MeshLambertMaterial({ map, emissive: 0x542900 }))
  coin.rotation.x = Math.PI / 2
  const g = group()
  g.add(coin)
  return g
}

export function object(kind) {
  if (kind === 'coin') return medal()
  const g = group()
  if (kind === 'hurdle') {
    for (const s of [-1, 1]) {
      box(g, navy, s * 0.877, 0.35, 0, 0.166, 0.68, 0.175)
      box(g, navy, s * 0.877, 0.079, 0, 0.4, 0.158, 0.65, 0.045)
    }
    box(g, 0xff3924, 0, 0.664, 0, 2.38, 0.486, 0.22, 0.056)
    for (let i = -2; i <= 2; i++)
      box(g, white, i * 0.448, 0.664, 0.112, 0.221, 0.47, 0.02).rotation.z = -0.42
  } else if (kind === 'gate') {
    for (const s of [-1, 1]) {
      box(g, white, s * 1.12, 1, 0, 0.15, 2, 0.19)
      box(g, navy, s * 1.12, 0.15, 0, 0.21, 0.3, 0.42)
      for (let j = 0; j < 4; j++) box(g, orange, s * 1.12, j * 0.48 + 0.26, 0, 0.155, 0.235, 0.2)
    }
    box(g, blue, 0, 1.77, 0, 2.4, 0.953, 0.24, 0.062)
    box(g, white, 0, 2.25, 0, 2.4, 0.105, 0.28, 0.04)
    for (let i = -1; i <= 1; i++)
      for (const s of [-1, 1]) {
        box(g, white, i * 0.652 + s * 0.113, 1.774, 0.13, 0.37, 0.135, 0.05).rotation.z = s * 0.718
      }
  } else if (kind === 'boxes') {
    for (let i = 0; i < 2; i++) {
      box(g, 0xc37834, 0, 0.59 + i * 1.18, 0, 2.2, 1.17, 1.39, 0.058)
      box(g, 0xe29b44, 0, 0.59 + i * 1.18, 0.693, 1.96, 0.965, 0.024)
      box(g, 0xffcc79, 0, 1 + i * 1.18, 0.715, 0.375, 0.327, 0.023)
      box(g, 0xffcc79, 0, 1.18 + i * 1.18, 0, 0.375, 0.012, 1.38)
      for (const s of [-1, 1]) box(g, 0x633221, s * 0.829, 0.262 + i * 1.18, 0.725, 0.174, 0.071, 0.02)
    }
  } else {
    tube(g, ink, 0, 0.168, 0, 1.137, 0.21, 1.137, 24)
    ring(g, green, 0, 0.282, 0, 1.045, 0.119).rotation.x = Math.PI / 2
    for (const s of [-1, 1])
      for (const i of [0, 0.45]) {
        box(g, green, s * 0.25, 0.284, i - 0.175, 0.66, 0.036, 0.142).rotation.y = -s * 0.59
      }
  }
  bake(g)
  if (kind === 'boxes') for (let i = 0; i < 2; i++) badge(g, 0, 0.51 + i * 1.18, 0.72, 0.95)
  return g
}
