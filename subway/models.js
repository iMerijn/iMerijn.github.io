import * as T from './vendor/three-180.js'

const white = 0xfff9e9,
  ink = 0x20243c,
  orange = 0xff6515,
  navy = 0x16355a,
  green = 0x82df16,
  blue = 0x00a7ed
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
function part(parent, shape, color, x, y, z) {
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
export function ball(g, c, x, y, z, w, h, d, rough = false) {
  const shape = rough
    ? geometry('rough', () => new T.IcosahedronGeometry(1, 0))
    : geometry('ball', () => new T.SphereGeometry(1, 16, 12))
  const m = part(g, shape, c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
export function tube(g, c, x, y, z, r, h, top = r, sides = 16) {
  return part(
    g,
    geometry('t' + [top, r, h, sides].join(), () => new T.CylinderGeometry(top, r, h, sides)),
    c,
    x,
    y,
    z,
  )
}
function ring(g, c, x, y, z, r, thickness) {
  return part(
    g,
    geometry('r' + [r, thickness].join(), () => new T.TorusGeometry(r, thickness, 8, 32)),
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
    const geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    geo.applyMatrix4(inverse.clone().multiply(m.matrixWorld))
    const data = new Float32Array(geo.attributes.position.count * 3)
    const color = new T.Color(m.material.color)
    for (let i = 0; i < data.length; i += 3) color.toArray(data, i)
    geo.setAttribute('color', new T.BufferAttribute(data, 3))
    pieces.push(geo)
  })
  root.clear()
  root.add(new T.Mesh(T.mergeGeometries(pieces), paint))
  return root
}
const labels = new Map()
export function label(g, text, x, y, z, w, h, fg = '#fff', bg = 'transparent') {
  const key = [text, fg, bg, w / h].join()
  if (!labels.has(key)) {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = Math.round((512 * h) / w)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 512, canvas.height)
    ctx.translate(256, canvas.height * 0.53)
    ctx.transform(1, 0, -0.17, 1, 0, 0)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '900 ' + canvas.height * 0.95 + 'px Outfit, sans-serif'
    ctx.fillText(text, 0, 0, 490)
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    labels.set(key, new T.MeshBasicMaterial({ map, transparent: true }))
  }
  const m = new T.Mesh(
    geometry('plane', () => new T.PlaneGeometry()),
    labels.get(key),
  )
  m.scale.set(w, h, 1)
  m.position.set(x, y, z)
  g.add(m)
  return m
}

export function fox(scene) {
  const root = group(scene),
    body = group(root, 0, 0.83),
    head = group(body, 0, 0.74)
  const arms = [],
    legs = []
  const fur = 0xff791c,
    cream = 0xfff2d5,
    boots = 0x2744a3
  const jersey = group(body)
  tube(jersey, green, 0, 0.33, 0, 0.33, 0.62, 0.385)
  tube(jersey, navy, 0, 0.066, 0, 0.34, 0.09)
  tube(jersey, white, 0, 0.55, 0, 0.38, 0.07)
  box(jersey, navy, 0, -0.055, 0, 0.63, 0.3, 0.56, 0.12)
  bake(jersey)
  for (const s of [-1, 1]) {
    const ear = group(head, 0.425 * s, 0.48, -0.06)
    ear.rotation.z = -s * 0.35
    tube(ear, orange, 0, 0.12, 0, 0.265, 0.5, 0.08, 4).scale.z = 0.65
    tube(ear, ink, 0, 0.436, 0, 0.09, 0.16, 0.012, 4).scale.z = 0.7
    tube(ear, 0x942e21, 0, 0.13, 0.083, 0.176, 0.39, 0.01, 4).scale.z = 0.54
    const arm = group(body, s * 0.367, 0.468)
    tube(arm, green, 0, -0.105, 0, 0.134, 0.24, 0.14)
    tube(arm, white, 0, -0.22, 0, 0.135, 0.055)
    ball(arm, fur, 0, -0.328, 0.018, 0.112, 0.19, 0.11)
    ball(arm, ink, 0, -0.49, 0.114, 0.14, 0.16, 0.158)
    tube(arm, navy, 0, -0.418, 0.062, 0.138, 0.084)
    arms.push(bake(arm))
    const leg = group(body, s * 0.17, -0.135)
    tube(leg, navy, 0, -0.06, 0, 0.157, 0.22)
    tube(leg, fur, 0, -0.22, 0, 0.105, 0.15)
    tube(leg, white, 0, -0.377, 0, 0.114, 0.216)
    tube(leg, green, 0, -0.308, 0, 0.119, 0.052)
    box(leg, boots, 0, -0.514, 0.05, 0.287, 0.21, 0.45, 0.08)
    box(leg, white, 0, -0.61, 0.054, 0.31, 0.095, 0.47, 0.045)
    box(leg, green, 0, -0.47, 0.182, 0.264, 0.05, 0.073, 0.018)
    box(leg, green, 0, -0.53, -0.181, 0.19, 0.08, 0.02)
    legs.push(bake(leg))
  }
  ball(head, fur, 0, 0.094, 0, 0.661, 0.581, 0.566)
  for (const s of [-1, 1]) {
    ball(head, cream, s * 0.259, -0.076, 0.256, 0.374, 0.24, 0.297).rotation.z = s * 0.32
    ball(head, cream, s * 0.14, -0.066, 0.458, 0.229, 0.175, 0.21)
    ball(head, ink, s * 0.268, 0.161, 0.504, 0.077, 0.112, 0.054)
    ball(head, 0xffffff, s * 0.268 - 0.018, 0.202, 0.55, 0.027, 0.032, 0.019)
    ball(head, 0x733018, s * 0.278, 0.332, 0.457, 0.104, 0.029, 0.036).rotation.z = 0.22 * s
    ball(head, 0xff945d, s * 0.424, 0.015, 0.464, 0.065, 0.035, 0.034)
    for (let j = 0; j < 2; j++) {
      const flake = tube(
        head,
        j ? cream : fur,
        s * (0.554 - j * 0.05),
        0.067 - j * 0.145,
        0.01,
        0.133,
        0.326,
        0.003,
        5,
      )
      flake.rotation.z = -s * (1.24 + j * 0.16)
    }
  }
  ball(head, ink, 0, 0.027, 0.651, 0.121, 0.078, 0.073)
  ball(head, 0x59607a, -0.026, 0.061, 0.705, 0.038, 0.014, 0.013)
  ball(head, ink, 0, -0.142, 0.594, 0.116, 0.073, 0.042)
  ball(head, 0xff5961, 0, -0.17, 0.617, 0.074, 0.042, 0.026)
  // Sportband met knoop
  tube(head, navy, 0, 0.415, 0, 0.627, 0.17, 0.502, 32).scale.z = 0.9
  tube(head, green, 0, 0.414, 0, 0.581, 0.05, 0.549, 32).scale.z = 0.905
  for (const s of [-1, 1])
    box(head, navy, -0.57, 0.432, -0.22, 0.47, 0.105, 0.106, 0.034).rotation.z = s * 0.44
  bake(head)
  label(head, 'EXIT', 0, 0.405, 0.529, 0.305, 0.123)
  label(jersey, 'EXIT', 0, 0.32, 0.37, 0.53, 0.215, '#122a47')
  label(jersey, 'EXIT', 0, 0.436, -0.385, 0.515, 0.184, '#122a47').rotation.y = Math.PI
  label(jersey, '07', 0, 0.218, -0.357, 0.32, 0.235, '#122a47').rotation.y = Math.PI
  const tail = group(body, 0, -0.017, -0.2)
  tube(tail, orange, 0, 0.36, 0, 0.101, 0.72, 0.279, 10)
  tube(tail, cream, 0, 0.905, 0, 0.28, 0.39, 0.037, 10)
  bake(tail)
  return { root, body, head, arms, legs, tail }
}

export function object(kind) {
  const g = group()
  if (kind === 'coin') {
    tube(g, 0xffa000, 0, 0, 0, 0.359, 0.116, 0.359, 32).rotation.x = Math.PI / 2
    for (const s of [-1, 1]) {
      ring(g, 0xffe340, 0, 0, 0.058 * s, 0.323, 0.039)
      tube(g, 0xffbf02, 0, 0, 0.058 * s, 0.29, 0.012, 0.29, 32).rotation.x = Math.PI / 2
    }
    const star = new T.Shape()
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.13 : 0.256,
        a = (i * Math.PI) / 5
      star[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
    }
    star.closePath()
    part(
      g,
      new T.ExtrudeGeometry(star, {
        depth: 0.155,
        bevelThickness: 0.014,
        bevelSize: 0.014,
        bevelSegments: 1,
      }),
      0xfff287,
      0,
      0,
      -0.077,
    )
  } else if (kind === 'hurdle') {
    for (const s of [-1, 1]) {
      box(g, navy, s * 0.877, 0.35, 0, 0.166, 0.68, 0.175)
      box(g, navy, s * 0.877, 0.079, 0, 0.4, 0.158, 0.65, 0.045)
    }
    box(g, 0xff3924, 0, 0.664, 0, 2.38, 0.486, 0.22, 0.056)
    for (let i = -2; i <= 2; i++) box(g, white, i * 0.448, 0.664, 0.112, 0.221, 0.47, 0.02).rotation.z = -0.42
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
      for (const s of [-1, 1]) box(g, 0x884a28, s * 0.829, 0.262 + i * 1.18, 0.725, 0.174, 0.071, 0.02)
    }
  } else {
    tube(g, ink, 0, 0.168, 0, 1.137, 0.21)
    ring(g, green, 0, 0.282, 0, 1.045, 0.119).rotation.x = Math.PI / 2
    for (const s of [-1, 1])
      for (const i of [0, 0.45]) {
        box(g, green, s * 0.25, 0.284, i - 0.175, 0.66, 0.036, 0.142).rotation.y = -s * 0.59
      }
  }
  bake(g)
  if (kind === 'boxes')
    for (let i = 0; i < 2; i++) label(g, 'EXIT', 0, 0.502 + i * 1.18, 0.72, 1.02, 0.446, '#653922')
  return g
}
