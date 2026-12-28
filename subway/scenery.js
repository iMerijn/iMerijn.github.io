import { PlaneGeometry } from './vendor/three-180.js'
import { group, box, ball, tube, ring, bake, texture, decal, badge } from './models.js'

import { arch, surface, poolside, stadium, zoneAt } from './zones.js'

const lime = 0x9eca28,
  blue = 0x008fb9,
  red = 0xfe711a,
  yellow = 0xffc709,
  navy = 0x163833,
  white = 0xfffee8
const flags = [lime, white, red, yellow, blue]
function tree(g, x, z, size) {
  const t = group(g, x, 0, z)
  t.scale.setScalar(size)
  tube(t, 0x95623c, 0, 1.35, 0, 0.26, 2.7, 0.155, 7)
  ball(t, 0x2aae55, 0, 2.62, 0, 1.5, 1.44, 1.4, true)
  ball(t, 0x72cf31, 0.39, 3.27, 0.1, 1.2, 1.31, 1.21, true)
  ball(t, 0x91dc27, -0.78, 2.91, 0.37, 0.9, 1, 0.92, true)
  ball(g, 0x3eaf54, x, 0.014, z, 1.7 * size, 0.02, 1.32 * size, true)
}
function attraction(g, s, z, type) {
  const a = group(g, (type === 1 ? 9.465 : 8.45) * s, 0, z)
  a.rotation.y = -s * 0.69
  if (type === 0) {
    // Trampoline met vangnet
    for (let i = 0; i < 8; i++) {
      const t = group(a)
      t.rotation.y = (i * Math.PI) / 4
      tube(t, navy, 1.77, 1.69, 0, 0.056, 3.38)
      ball(t, lime, 1.77, 3.4, 0, 0.102, 0.107, 0.102, false, 6)
      for (let j = 0; j < 2; j++) {
        const bar = box(t, j ? lime : navy, 1.51, j ? 3.29 : 2.99, -0.626, 1.394, j ? 0.109 : 0.022, 0.062)
        bar.rotation.y = 1.9635
      }
    }
    tube(a, navy, 0, 0.868, 0, 1.94, 0.39, 1.94, 28)
    tube(a, lime, 0, 1.09, 0, 1.971, 0.158, 1.971, 28)
    tube(a, navy, 0, 1.17, 0, 1.57, 0.026, 1.57, 28)
  } else if (type === 1) {
    // Speeltoren met glijbaan
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        box(a, 0xc17c3a, i * 0.93, 1.87, j * 0.93, 0.168, 3.74, 0.168)
      }
    box(a, 0xf5b450, 0, 2, 0, 2.12, 0.211, 2.12)
    tube(a, red, 0, 4.23, 0, 1.995, 1.22, 0.04, 4).rotation.y = Math.PI / 4
    box(a, yellow, 0, 1, 2.398, 1.245, 0.143, 3.632).rotation.x = 0.585
    for (const i of [-1, 1]) {
      box(a, red, i * 0.614, 1.144, 2.398, 0.115, 0.294, 3.63).rotation.x = 0.585
      box(a, blue, i * 0.94, 2.54, 0, 0.162, 0.953, 2)
    }
  } else if (type === 3) {
    // Rond framezwembad met zwarte kuip, poten en trap.
    tube(a, navy, 0, 0.723, 0, 2.18, 1.44, 2.18, 20)
    tube(a, 0x21cdf4, 0, 1.452, 0, 2.114, 0.024, 2.114, 20)
    ring(a, 0x39474a, 0, 1.474, 0, 2.17, 0.071).rotation.x = Math.PI / 2
    for (let i = 0; i < 10; i++) {
      const leg = group(a)
      leg.rotation.y = (i * Math.PI) / 5
      tube(leg, 0x526266, 0, 0.717, 2.16, 0.061, 1.434)
      tube(leg, navy, 0, 0.069, 2.16, 0.147, 0.14)
    }
    for (const s of [-1, 1]) {
      tube(a, white, s * 0.315, 1.031, 2.524, 0.043, 2.08).rotation.x = -0.306
      ball(a, white, s * 0.315, 2.019, 2.209, 0.067, 0.067, 0.067, false, 6)
    }
    for (let j = 1; j <= 4; j++) box(a, white, 0, j * 0.37, 2.844 - j * 0.116, 0.691, 0.068, 0.187)
  } else {
    // Voetbaldoel
    for (const i of [-1, 1]) {
      box(a, white, i * 2.15, 1.302, 0, 0.151, 2.604, 0.15)
      box(a, white, i * 2.15, 1.302, -0.664, 0.117, 2.91, 0.11).rotation.x = 0.467
    }
    box(a, white, 0, 2.577, 0, 4.46, 0.164, 0.161)
    for (let j = -7; j <= 7; j++)
      box(a, white, j * 0.298, 1.302, -0.664, 0.024, 2.91, 0.027).rotation.x = 0.467
    for (let j = 1; j <= 9; j++) box(a, white, 0, j * 0.26, j * 0.131 - 1.31, 4.3, 0.02, 0.02)
    ball(a, white, 0.5, 0.346, 0.546, 0.35, 0.35, 0.35)
    ball(a, navy, 0.56, 0.45, 0.82, 0.127, 0.126, 0.127, true)
  }
}
// De lijnen, sprietjes en boomschaduwen delen één ondergrond per baanvak.
function turf(c, w, h) {
  c.scale(w / 24, h / 24)
  c.translate(12, 0)
  c.fillStyle = '#87c838'
  c.fillRect(-12, 0, 24, 24)
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i % 2 ? '#46bd64' : '#50c768'
    c.fillRect(-4.3, i * 3, 8.6, 3.025)
    c.fillStyle = '#f7ffcb'
    for (const s of [-1, 1]) c.fillRect(1.425 * s - 0.042, i * 3 + 0.68, 0.084, 1.64)
  }
  for (const s of [-1, 1]) {
    c.save()
    c.scale(s, 1)
    c.fillStyle = '#fb8542'
    c.fillRect(4.23, 0, 1.36, 24)
    c.fillStyle = '#ffcb95'
    for (let i = 0; i < 24; i++) c.fillRect(4.32, i + 0.5, i % 3 === 0 ? 0.49 : 0.24, 0.049)
    c.fillStyle = '#fffce3'
    for (const x of [4.23, 5.51]) c.fillRect(x - 0.07, 0, 0.14, 24)
    c.fillStyle = '#14593e3a'
    for (const [x, y, r] of [
      [6.5, 3.5, 2.4],
      [5.3, 4, 1.75],
      [6.8, 12, 2.83],
      [6.5, 13, 2.1],
      [6.81, 20, 2.4],
    ]) {
      c.beginPath()
      c.ellipse(x, y, r, 0.74 * r, -0.4, 0, Math.PI * 2)
      c.fill()
    }
    const edge = c.createLinearGradient(2.4, 0, 6.6, 0)
    edge.addColorStop(0, '#12643700')
    edge.addColorStop(1, '#0353465e')
    c.fillStyle = edge
    c.fillRect(2.4, 0, 4.2, 24)
    c.restore()
  }
  for (let n = 0; n < 4600; n++) {
    const x = ((n * 12.1933) % 21) - 10.5,
      y = (Math.cos(n * 4.9) * 0.5 + 0.5) * 24
    c.fillStyle = n % 2 ? '#fffbd524' : '#18432613'
    c.fillRect(x, y, 0.021 + (n % 7) * 0.011, 0.026)
  }
}

function section(index, ground, zone) {
  const g = group()
  box(g, 0x88c638, 0, -0.139, -12, 64, 0.21, 24.01)
  if (zone === 1) poolside(g, index)
  if (zone === 2) stadium(g, index)
  for (const s of [-1, 1]) {
    const n = (index + (s > 0 ? 1 : 0)) % 3
    for (let i = 0; i < 8; i++) {
      tree(g, (11 + (i % 3) * 3 + (zone === 1 ? 3 : 0)) * s, -i * 3, 1 + ((i + index) % 4) * 0.35)
      if (zone) continue
      box(g, i % 2 ? white : 0x72a329, 5.74 * s, 0.107, -1.5 - 3 * i, 0.33, 0.255, 3)
      ball(g, i % 2 ? 0x67bd28 : 0x3bbb4c, 7.27 * s, 0.485, -i * 3, 0.94, 0.748, 1.3, true)
    }
    if (zone) continue
    tree(g, 7.5 * s, -12, 1.28)
    tree(g, 8 * s, -1, 1.05)
    attraction(g, s, -6, n)
    attraction(g, s, -17, index === 2 ? 3 : (n + 1) % 3)
    for (let j = 0; j < 2; j++) {
      if (j === 0 && index !== 0) continue
      const z = -2 - 12 * j
      for (const x of [0, 2]) tube(g, navy, 6.042 * s, 0.727, z - x * 2.44, 0.07, 1.47)
      box(g, navy, 6.042 * s, 0.776, z - 2.44, 0.126, 1.247, 5.01)
      box(g, lime, 6.042 * s, 1.409, z - 2.44, 0.155, 0.091, 5.01)
    }
    if (index === 1) {
      // Basketbalpaal met bord, ring en net.
      const hoop = group(g, 6.65 * s, 0, -8)
      hoop.rotation.y = -s * 0.69
      tube(hoop, navy, 0, 2.156, 0, 0.123, 4.311)
      box(hoop, navy, 0, 0.161, 0, 1.23, 0.322, 1.47, 0.098)
      box(hoop, navy, 0, 4.38, 0.331, 2.357, 1.531, 0.142)
      box(hoop, white, 0, 4.38, 0.413, 2.207, 1.381, 0.031)
      box(hoop, red, 0, 4.206, 0.443, 0.86, 0.682, 0.027)
      box(hoop, white, 0, 4.206, 0.462, 0.743, 0.551, 0.018)
      ring(hoop, red, 0, 3.886, 0.872, 0.425, 0.048).rotation.x = Math.PI / 2
      for (let j = 0; j < 10; j++) {
        const cord = group(hoop, 0, 3.92, 0.88)
        cord.rotation.y = j * 0.628
        tube(cord, white, 0, -0.331, 0.34, 0.018, 0.667, 0.018, 4).rotation.x = 0.222
      }
      continue
    }
    tube(g, navy, 6.1 * s, 3.15, -9, 0.062, 6.3)
    ball(g, yellow, 6.1 * s, 6.34, -9, 0.131, 0.131, 0.131, false, 7)
    const banner = group(g, 6.12 * s, 4.79, -9)
    banner.rotation.y = -s * 0.49
    box(banner, n % 2 ? navy : 0xff781b, -0.88 * s, 0, 0, 1.76, 2.936, 0.054)
    for (let j = 0; j < 3; j++) {
      box(banner, white, (-0.53 - 0.35 * j) * s, -0.898, 0, 0.501, 0.136, 0.065).rotation.z = 0.92
    }
    for (let i = 0; i < 10; i++) {
      const b = group(g, (6.14 + i * 1.064) * s, 6.27 - 0.899 * Math.sin((i * Math.PI) / 9), -9 + 1.489 * i)
      b.rotation.y = s * 0.62
      box(b, navy, 0, 0, 0, 0.032, 0.04, 1.9).rotation.x = 0.17 * Math.cos((i * Math.PI) / 9)
      tube(b, flags[(i + index) % 5], 0, -0.385, 0, 0.014, 0.77, 0.624, 4)
    }
  }
  bake(g)
  const track = decal(g, ground, 0, 0, -12, 24, 24.01)
  track.geometry = new PlaneGeometry(1, 1, 1, 16)
  track.rotation.x = -Math.PI / 2
  if (zone === 1) return g
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      if (!zone && j === 0 && index !== 0) continue
      const board = decal(g, sign, 5.968 * s, 0.77, -4.44 - 12 * j, 4.86, 1.171)
      board.rotation.y = (-s * Math.PI) / 2
    }
    if (zone || index === 1) continue
    const flag = group(g, 6.12 * s, 4.79, -9)
    flag.rotation.y = -s * 0.49
    badge(flag, -0.88 * s, 0.348, 0.039, 1.584)
  }
  return g
}

let sign
export function createScenery(scene) {
  const ground = texture(1536, 1536, turf)
  ground.anisotropy = 2
  sign = texture(1024, 247, (c, w, h) => {
    c.fillStyle = '#133e32'
    c.fillRect(0, 0, w, h)
    c.drawImage(document.getElementById('brand'), 45, 18, 285, 211)
    c.fillStyle = '#ffffff'
    c.transform(1, 0, -0.15, 1, 0, 0)
    c.font = '900 148px Outfit,sans-serif'
    c.fillText('GO PLAY!', 377, 175, 636)
  })
  sign.anisotropy = 4
  const boards = [0, 1, 2].map(arch)
  scene.add(...boards)
  const tiles = [ground, surface(1), surface(2)].map((map, zone) =>
    Array.from({ length: zone ? 2 : 3 }, (_, i) => section(i, map, zone)),
  )
  const slots = Array.from({ length: 6 }, () => {
    const root = group(scene)
    // De vakken delen geometrie en texturen. Alleen het huidige thema is zichtbaar.
    const options = tiles.map((list) =>
      list.map((model) => {
        const copy = model.clone()
        copy.visible = false
        root.add(copy)
        return copy
      }),
    )
    return { root, options, active: null }
  })
  return (dist, zGame, items) => {
    const start = Math.floor((dist + 5 - zGame) / 24)
    for (const board of boards) board.visible = false
    for (let i = 0; i < slots.length; i++) {
      const n = start + i
      const slot = slots[i]
      const z = dist + 5 - 24 * n
      const zone = zoneAt(n)
      const list = slot.options[zone]
      const active = list[(n + list.length) % list.length]
      if (active !== slot.active) {
        if (slot.active) slot.active.visible = false
        active.visible = true
        slot.active = active
      }
      slot.root.position.z = z
      slot.root.visible = z > -79
      if (n % 6 === 3 && z > -76 && z < zGame) {
        const board = boards[zone]
        board.visible = true
        // Een hogere, vaste doorgang bij een springplank. Kies de hoogte
        // bij het inrijden van dit vak zodat de poort niet meebeweegt.
        const position = 24 * n - 5
        if (board.userData.at !== position || dist < 1) {
          board.userData.at = position
          const airborne = items.some(
            (item) => item.kind === 'bounce' && position - item.at >= -4 && position - item.at < 43,
          )
          const raised = items.some((item) => item.y > 2 && Math.abs(position - item.at) < 20)
          const extra = airborne ? 5.2 : raised ? 2.6 : 0
          board.children[0].scale.y = 1 + extra / 6.5
          board.children[1].position.y = extra
        }
        board.position.z = z
      }
    }
  }
}
