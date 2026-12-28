import * as T from './vendor/three-180.js'
import { ball, tube, group, box, bake, texture, badge, part, decal } from './models.js'

const wood = 0xc97434,
  honey = 0xeea451,
  ink = 0x221414,
  cream = 0xfff5dc
const kit = 0x89b52f,
  dark = 0x3c5632,
  white = 0xfffef3,
  gold = 0xe4ac61

// Een taps toelopende lijn met een rond profiel voor de mond, wenkbrauwen en veters.
function stroke(g, c, points) {
  const shape = new T.CylinderGeometry(1, 1, 1, 6, points.length - 1, true)
  const pos = shape.attributes.position
  points.forEach(([x, y, z, r], i) => {
    const a = points[Math.max(0, i - 1)],
      b = points[Math.min(points.length - 1, i + 1)]
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0])
    for (let k = 0; k <= 6; k++) {
      const t = (k * Math.PI) / 3
      pos.setXYZ(
        7 * i + k,
        x - Math.sin(angle) * Math.sin(t) * r,
        y + Math.cos(angle) * Math.sin(t) * r,
        z + Math.cos(t) * r,
      )
    }
  })
  shape.computeVertexNormals()
  part(g, shape, c, 0, 0, 0)
}

function grain(c, w, h) {
  const base = c.createLinearGradient(0, 0, 0, h)
  for (const [t, col] of [
    [0, '#ffb964'],
    [0.02, '#d9893c'],
    [0.28, '#b75724'],
    [0.46, '#98431e'],
    [0.68, '#bc622b'],
    [0.96, '#ab5020'],
    [1, '#6a2d16'],
  ])
    base.addColorStop(t, col)
  c.fillStyle = base
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < 95; i++) {
    const x = (i * w) / 95
    c.fillStyle = i % 2 ? 'rgba(255,214,124,.16)' : 'rgba(89,33,10,.16)'
    c.beginPath()
    const offset = Math.sin(i * 37) * h * 0.41
    c.moveTo(x, offset)
    c.bezierCurveTo(x - 16, offset + h * 0.51, x + 23, offset + h * 0.49, x, offset + h * 1.1)
    c.bezierCurveTo(x + 33, offset + h * 0.49, x - 5, offset + h * 0.51, x, offset)
    c.fill()
  }
  for (const [x, y] of [
    [0.16, 0.22],
    [0.35, 0.8],
    [0.87, 0.68],
    [0.65, 0.45],
    [0.09, 0.57],
  ]) {
    for (let i = 1; i < 5; i++) {
      c.beginPath()
      c.ellipse(w * x, h * y, 4 * i, 9 * i, 0.1, 0, Math.PI * 2)
      c.strokeStyle = '#64270747'
      c.lineWidth = 2
      c.stroke()
    }
  }
}

function trunk(g) {
  const sections = [
    [1.99, 0.012],
    [1.98, 0.37],
    [1.96, 0.437],
    [1.92, 0.459],
    [1.78, 0.464],
    [1.29, 0.452],
    [0.93, 0.422],
    [0.1, 0.401],
    [0, 0.387],
    [-0.016, 0.01],
  ]
  const mesh = new T.CylinderGeometry(1, 1, 2, 32, sections.length - 1, true)
  const { position, uv } = mesh.attributes
  sections.forEach(([y, r], i) => {
    for (let j = 0; j <= 32; j++) {
      const n = i * 33 + j,
        a = (j * Math.PI) / 16
      position.setXYZ(n, r * Math.sin(a), y, r * Math.cos(a))
      uv.setXY(n, j / 32, (y + 0.016) / 2.006)
    }
  })
  mesh.computeVertexNormals()
  const log = new T.Mesh(mesh, new T.MeshLambertMaterial({ map: texture(1024, 768, grain) }))
  log.rotation.y = Math.PI
  g.add(log)
}

function face(g) {
  const f = group(g)
  const eyes = group(g, 0, 1.535, 0.428)
  for (const s of [-1, 1]) {
    const x = s * 0.212
    ball(f, 0xd3762f, x, 1.402, 0.351, 0.238, 0.18, 0.148, false, 14)
    ball(f, 0xf5a041, x, 1.408, 0.378, 0.21, 0.122, 0.136, false, 14)
    ball(f, 0x823712, x, 1.542, 0.372, 0.218, 0.221, 0.144, false, 16)
    ball(eyes, ink, x, 0, 0, 0.187, 0.178, 0.117, false, 18)
    ball(eyes, cream, x, 0.003, 0.014, 0.174, 0.155, 0.132, false, 18)
    ball(eyes, 0x79380f, x - 0.009, 0, 0.12, 0.125, 0.126, 0.055, false, 18)
    ball(eyes, 0x160f0a, x - 0.012, 0.001, 0.131, 0.105, 0.109, 0.057, false, 18)
    ball(eyes, white, x - 0.049, 0.056, 0.182, 0.029, 0.026, 0.012)
    ball(eyes, white, x + 0.029, -0.035, 0.184, 0.011, 0.011, 0.006)
    stroke(f, ink, [
      [s * 0.032, 1.753, 0.466, 0.009],
      [s * 0.114, 1.807, 0.449, 0.031],
      [s * 0.219, 1.83, 0.41, 0.035],
      [s * 0.312, 1.811, 0.353, 0.028],
      [s * 0.404, 1.751, 0.262, 0.003],
    ])
  }
  ball(f, 0xc26c2a, 0, 1.046, 0.373, 0.225, 0.161, 0.13, false, 14)
  ball(f, 0xeb903f, 0, 1.035, 0.431, 0.184, 0.106, 0.094)
  ball(f, 0xfda84e, 0, 1.227, 0.424, 0.282, 0.112, 0.124, false, 16)
  const grin = [
    [-0.289, 1.191, 0.401, 0.003],
    [-0.223, 1.145, 0.46, 0.017],
    [-0.134, 1.108, 0.509, 0.036],
    [-0.016, 1.091, 0.535, 0.053],
    [0.09, 1.108, 0.521, 0.048],
    [0.179, 1.142, 0.497, 0.034],
    [0.246, 1.199, 0.46, 0.023],
    [0.284, 1.245, 0.404, 0.002],
  ]
  stroke(f, ink, grin)
  stroke(
    f,
    cream,
    grin.map(([x, y, z, r]) => [x, y + 0.014, z + r * 0.88, r * 0.43]),
  )
  // Neusbrug, punt en neusvleugels
  tube(f, 0xe68c37, 0, 1.442, 0.508, 0.113, 0.458, 0.032, 10).rotation.x = -0.343
  ball(f, 0xffb152, -0.012, 1.25, 0.592, 0.142, 0.073, 0.093, false, 14)
  ball(f, 0x602713, 0.002, 1.22, 0.601, 0.123, 0.051, 0.081)
  ball(f, 0xf18631, -0.009, 1.256, 0.618, 0.134, 0.045, 0.086)
  bake(f)
  return { features: f, eyes: bake(eyes) }
}

function visor(c, w, h) {
  c.beginPath()
  c.roundRect(0, 0, w, h, 84)
  c.clip()
  const glass = c.createLinearGradient(0, 0, 0, h)
  glass.addColorStop(0, '#27211e')
  glass.addColorStop(0.52, '#120d0c')
  glass.addColorStop(1, '#40211b')
  c.fillStyle = glass
  c.fillRect(0, 0, w, h)
  // Twee warme lichtboogjes onder het glas, zoals in de chatwidget.
  for (const x of [w * 0.29, w * 0.71]) {
    const y = h * 0.578
    const light = c.createRadialGradient(x, y, 0, x, y, 87)
    light.addColorStop(0, '#ffb74cbc')
    light.addColorStop(0.45, '#fb812951')
    light.addColorStop(1, '#f7801a00')
    c.fillStyle = light
    c.fillRect(x - 91, y - 90, 182, 180)
    c.beginPath()
    c.arc(x, y, 32, Math.PI * 1.056, Math.PI * 1.944)
    c.lineCap = 'round'
    c.shadowColor = '#ff9023'
    c.shadowBlur = 23
    c.lineWidth = 18
    c.strokeStyle = '#ffae3d'
    c.stroke()
    c.lineWidth = 12
    c.strokeStyle = '#ffffde'
    c.stroke()
    c.shadowBlur = 0
  }
  c.fillStyle = '#fffcde14'
  c.beginPath()
  c.ellipse(w * 0.227, 0, w * 0.69, h * 0.26, 0.16, 0, 2 * Math.PI)
  c.fill()
}

function tobiBody(g) {
  const suit = group(g)
  tube(suit, white, 0, 0.487, 0, 0.462, 0.858, 0.323, 24).scale.z = 0.831
  ball(suit, white, 0, 0.087, 0, 0.459, 0.209, 0.379, false, 16)
  ball(suit, white, 0, 0.88, 0, 0.329, 0.123, 0.27, false, 16)
  tube(suit, 0xab7b43, 0, 0.992, 0, 0.189, 0.154, 0.181, 16)
  bake(suit)
  badge(suit, 0, 0.486, 0.338, 0.466).rotation.x = -0.131
  badge(suit, 0, 0.486, -0.338, 0.466).rotation.set(-0.131, Math.PI, 0, 'YXZ')
  const head = group(g, 0, 1.56)
  // Ronde, ivoorkleurige kap met goudkleurige oorkappen.
  part(head, new T.RoundedBoxGeometry(1.178, 1.094, 1.001, 3, 0.44), white, 0, 0, 0)
  for (const s of [-1, 1]) {
    const ear = group(head, 0.57 * s, -0.02, 0)
    ear.rotation.z = -Math.PI * 0.5 * s
    tube(ear, gold, 0, 0, 0, 0.273, 0.081, 0.271, 18)
    tube(ear, white, 0, 0.055, 0, 0.25, 0.059, 0.237, 18)
    tube(ear, gold, 0, 0.09, 0, 0.183, 0.017, 0.163, 18)
  }
  tube(head, gold, 0, 0.59, 0, 0.022, 0.111)
  ball(head, white, 0, 0.667, 0, 0.058, 0.063, 0.058)
  box(head, 0xbda993, 0, 0.012, 0.417, 0.895, 0.751, 0.263, 0.131)
  box(head, 0x2d2726, 0, 0.008, 0.446, 0.866, 0.724, 0.249, 0.122)
  bake(head)
  decal(head, texture(384, 316, visor), 0, 0.014, 0.572, 0.842, 0.689)
  const name = texture(384, 136, (c, w, h) => {
    c.fillStyle = '#426617'
    c.textAlign = 'center'
    c.font = '900 134px Outfit,sans-serif'
    c.fillText('TOBI', w / 2, h - 15)
  })
  decal(head, name, 0, 0.028, -0.51, 0.715, 0.254).rotation.y = Math.PI
  return head
}

// Beide lopers hebben eigen gewrichten in heup, knie, schouder en elleboog.
export function runner(scene, tobi = false) {
  const root = group(scene),
    body = group(root),
    arms = [],
    legs = []
  const head = tobi ? tobiBody(body) : null
  const { features, eyes } = tobi ? {} : face(body)
  if (!tobi) {
    trunk(body)
    badge(body, 0, 0.966, -0.439, 0.496).rotation.y = Math.PI
  }
  let bat
  for (const s of [-1, 1]) {
    const arm = group(body, s * (tobi ? 0.359 : 0.445), tobi ? 0.827 : 0.999)
    const upper = group(arm)
    const mid = tobi ? 0.433 : 0.485
    if (tobi) {
      ball(upper, kit, 0, -0.071, 0, 0.127, 0.158, 0.131)
      tube(upper, kit, 0, -0.266, 0, 0.114, 0.354, 0.128, 12)
    } else {
      ball(upper, honey, 0, -0.04, 0, 0.08, 0.107, 0.081)
      tube(upper, wood, 0, -0.254, 0, 0.056, 0.433, 0.076, 10)
    }
    bake(upper)
    const lower = group(arm, 0, -mid)
    const hand = tobi ? 0.387 : 0.424
    const radius = tobi ? 0.115 : 0.058
    ball(lower, tobi ? kit : wood, 0, 0, 0, radius, radius, radius)
    tube(lower, tobi ? kit : honey, 0, -hand / 2, 0, radius * 0.81, hand, radius * 1.07, 10)
    if (tobi) {
      tube(lower, kit, 0, -0.291, 0, 0.107, 0.099, 0.111, 10)
      ball(lower, gold, 0, -hand, 0, 0.114, 0.131, 0.095)
      for (let j = -1; j <= 1; j++)
        ball(lower, gold, j * 0.062, -hand - 0.083, 0.005, 0.041, 0.093, 0.051, false, 7)
      ball(lower, gold, -s * 0.079, -hand, 0.066, 0.057, 0.086, 0.054)
    } else {
      ball(lower, wood, 0, -hand, 0, 0.081, 0.099, 0.071)
      for (let j = 0; j < 3; j++)
        ball(lower, honey, 0, -hand - 0.041, (j - 1) * 0.054, 0.068, 0.07, 0.032, false, 7)
      ball(lower, honey, -s * 0.064, -hand + 0.016, 0.023, 0.039, 0.081, 0.038)
    }
    bake(lower)
    if (!tobi && s === -1) {
      bat = group(lower, 0, -hand)
      tube(bat, 0xe69743, 0, 0.028, 0, 0.04, 0.405, 0.036, 10)
      tube(bat, honey, 0, -0.606, 0, 0.111, 0.906, 0.041, 12)
      tube(bat, 0x9b491d, 0, -0.941, 0, 0.106, 0.034, 0.105, 12)
      ball(bat, honey, 0, -1.051, 0, 0.11, 0.075, 0.111)
      ball(bat, honey, 0, 0.23, 0, 0.059, 0.046, 0.059)
      bake(bat)
    }
    arms.push({ arm, lower, s })
    const thigh = group(root, s * 0.175, 0, 0)
    const leg = group(thigh)
    if (tobi) tube(leg, dark, 0, -0.116, 0, 0.14, 0.24, 0.14, 10)
    tube(leg, tobi ? white : wood, 0, -0.223, 0, tobi ? 0.106 : 0.077, 0.421, tobi ? 0.15 : 0.113, 10)
    bake(leg)
    const shin = group(thigh, 0, -0.417, 0)
    ball(shin, tobi ? kit : wood, 0, 0, 0, tobi ? 0.115 : 0.078, 0.092, tobi ? 0.121 : 0.082)
    if (tobi) {
      tube(shin, white, 0, -0.221, 0, 0.105, 0.368, 0.119, 12)
      tube(shin, gold, 0, -0.106, 0, 0.122, 0.043, 0.126, 12)
      box(shin, white, 0, -0.401, 0.062, 0.259, 0.198, 0.458, 0.081)
      box(shin, kit, 0, -0.484, 0.072, 0.264, 0.07, 0.474, 0.033)
      box(shin, dark, 0, -0.388, -0.164, 0.141, 0.064, 0.021)
    } else {
      tube(shin, wood, 0, -0.227, 0, 0.067, 0.441, 0.081, 10)
      ball(shin, wood, 0, -0.433, 0.047, 0.103, 0.101, 0.17)
      ball(shin, wood, 0, -0.456, 0.172, 0.127, 0.067, 0.133)
      for (let j = -1; j <= 1; j++)
        ball(shin, honey, j * 0.074, -0.457, 0.271 - j * s * 0.021, 0.051, 0.058, 0.075, false, 7)
    }
    bake(shin)
    legs.push({ thigh, shin, s })
  }
  return { root, body, arms, legs, bat, eyes, features, head, tobi }
}

export function animate(
  actor,
  { time, phase, idle, air, duck, stagger, lean, caught = 0, side = 1, rising = 0, skim = 0 },
) {
  const { body, arms, legs, bat, head, eyes, tobi } = actor
  const breath = Math.sin(time * 2.7)
  const swing = idle ? 0.12 : air ? 0.81 + 0.22 * rising : Math.sin(phase)
  const height = idle ? 0.945 + breath * 0.017 : duck ? 0.411 : 0.898 + swing * swing * 0.139
  body.position.y = height
  body.rotation.x = duck
    ? 1.237 + 0.115 * skim
    : idle
      ? -0.037
      : air
        ? -0.051 - rising * 0.158
        : 0.197 + stagger * 0.32
  body.rotation.y = idle ? breath * 0.041 : -swing * 0.147
  body.rotation.z = lean + (idle ? 0.028 : duck ? -0.24 * skim : stagger * 0.121)
  body.position.z = duck ? -0.43 * skim : 0
  if (head) {
    head.rotation.x = idle ? -0.09 : -0.154
    head.rotation.y = idle ? 0.094 + breath * 0.056 : 0
    head.rotation.z = idle ? 0.046 + 0.049 * breath : -lean
  }
  if (eyes) eyes.scale.y = 1 - 0.9 * Math.pow(Math.max(0, Math.cos(time * 1.77 - 3)), 215)
  for (const { thigh, shin, s } of legs) {
    thigh.position.y = height
    thigh.position.z = body.position.z
    thigh.rotation.z = idle ? s * 0.093 : s * 0.046 + lean * 0.42
    const bend = Math.max(0, s * Math.cos(phase))
    thigh.rotation.x = idle
      ? s * 0.135
      : duck
        ? 1.12 + s * 0.12
        : air
          ? s * (0.79 + 0.29 * rising) - 0.49
          : s * swing * 0.94 - 0.282
    shin.rotation.x = idle ? 0.046 : duck ? 0.251 : air ? 1.062 + rising * 0.283 : 0.29 + 1.14 * bend
  }
  for (const { arm, lower, s } of arms) {
    arm.rotation.x = idle
      ? (tobi ? -0.027 : 0.056) + s * 0.05
      : duck
        ? 0.208
        : air
          ? -s * (0.89 + rising * 0.28)
          : -s * swing * 0.906 + 0.42
    arm.rotation.z = idle
      ? s * (tobi ? 0.366 : 0.132 + breath * 0.023)
      : s * (air ? 0.958 : 0.18 + stagger * 0.541)
    lower.rotation.x = idle ? (tobi ? -1.09 : -0.218) : duck ? -0.593 : air ? -0.682 : -1.021
    if (tobi && idle && !caught && s === -1) {
      // Net als in het chatvenster zwaait Tobi naar de bezoeker.
      arm.rotation.set(-0.48, 0, -1.36)
      lower.rotation.set(-0.23, 0, -1.48 + 0.274 * Math.sin(time * 5.7))
    } else lower.rotation.z = 0
    if (bat && s === -1) {
      bat.rotation.order = 'XZY'
      bat.rotation.z = idle ? -0.409 : duck ? -1.012 : -0.694
      bat.rotation.x = idle ? -0.076 : 1.43 - arm.rotation.x - lower.rotation.x - body.rotation.x
    }
  }
  if (caught) {
    body.rotation.z += caught * (tobi ? side * 0.075 : -side * 0.03)
    if (tobi) {
      head.rotation.y = -side * 0.31
      const { arm, lower } = arms[side === 1 ? 0 : 1]
      arm.rotation.z = -side * 1.39
      arm.rotation.x = 0.25
      lower.rotation.x = -0.48
    } else {
      body.rotation.y = side * 0.11
    }
  }
}
