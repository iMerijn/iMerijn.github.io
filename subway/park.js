import * as T from './vendor/three-180.js'
import { group, box, ball, tube, label, bake, fox, object } from './models.js'
import { laneWidth } from './run.js'

const lime = 0x9eea16,
  blue = 0x098fe1,
  red = 0xff4329,
  yellow = 0xffc709,
  navy = 0x193454,
  white = 0xfffee8
const flags = [red, yellow, lime, blue, 0xff658c]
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
  const a = group(g, 8.35 * s, 0, z)
  a.rotation.y = -s * 0.69
  if (type === 0) {
    // Trampoline met vangnet
    for (let i = 0; i < 8; i++) {
      const t = group(a)
      t.rotation.y = (i * Math.PI) / 4
      tube(t, navy, 1.77, 1.69, 0, 0.056, 3.38)
      ball(t, lime, 1.77, 3.4, 0, 0.102, 0.107, 0.102)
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
function section(index) {
  const g = group()
  box(g, 0x76cf40, 0, -0.17, -12, 65, 0.272, 24.01)
  for (let i = 0; i < 8; i++) {
    box(g, i % 2 ? 0x49c365 : 0x50cf68, 0, -0.069, -1.5 - i * 3, laneWidth * 3, 0.138, 3.001)
    for (const s of [-1, 1]) box(g, white, laneWidth * 0.5 * s, 0.005, -1.5 - i * 3, 0.082, 0.009, 1.54)
  }
  for (const s of [-1, 1]) {
    const n = (index + (s > 0 ? 1 : 0)) % 3
    box(g, 0xfa7850, s * 4.925, -0.09, -12, 1.31, 0.18, 24.01)
    for (let i = 0; i < 24; i++) {
      box(g, 0xffcb89, s * 4.62, 0.007, -i - 0.5, i % 3 === 0 ? 0.512 : 0.241, 0.012, 0.063)
    }
    for (const x of [4.23, 5.51]) box(g, white, s * x, 0, -12, 0.14, 0.026, 24.01)
    for (let i = 0; i < 8; i++) {
      box(g, i % 2 ? white : red, 5.745 * s, 0.107, -1.5 - 3 * i, 0.332, 0.255, 3)
      const x = (10 + (i % 3) * 3) * s
      tree(g, x, -i * 3, 1 + ((i + index) % 4) * 0.35)
      ball(g, i % 2 ? 0x67bd28 : 0x3bbb4c, 7.27 * s, 0.485, -i * 3, 0.94, 0.748, 1.3, true)
    }
    tree(g, 7.5 * s, -12, 1.28)
    tree(g, 8 * s, -1, 1.05)
    attraction(g, s, -6, n)
    attraction(g, s, -17, (n + 1) % 3)
    for (let j = 0; j < 2; j++) {
      const z = -2 - 12 * j
      for (const x of [0, 1, 2]) tube(g, navy, 6.042 * s, 0.727, z - x * 2.44, 0.07, 1.47)
      box(g, navy, 6.042 * s, 0.776, z - 2.44, 0.126, 1.247, 5.01)
      box(g, lime, 6.042 * s, 1.409, z - 2.44, 0.155, 0.091, 5.01)
    }
    tube(g, navy, 6.1 * s, 3.234, -9, 0.072, 6.468)
    ball(g, yellow, 6.1 * s, 6.5, -9, 0.129, 0.129, 0.129)
    const banner = group(g, 6.12 * s, 4.92, -9)
    banner.rotation.y = -s * 0.52
    box(banner, n % 2 ? blue : lime, -0.64 * s, 0, 0, 1.29, 2.96, 0.053)
    box(banner, navy, -0.64 * s, -1.347, 0, 1.29, 0.275, 0.065)
    for (let i = 0; i < 10; i++) {
      const b = group(g, (6.14 + i * 1.064) * s, 6.31 - 0.899 * Math.sin((i * Math.PI) / 9), -9 + 1.489 * i)
      const rope = group(b)
      rope.rotation.y = s * 0.62
      box(rope, navy, 0, 0, 0, 0.037, 0.049, 1.9).rotation.x = 0.17 * Math.cos((i * Math.PI) / 9)
      tube(b, flags[(i + index) % 5], 0, -0.385, 0, 0.014, 0.77, 0.624, 4).rotation.y = s * 0.62
    }
  }
  bake(g)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const logo = label(g, 'EXIT', 5.966 * s, 0.791, -4.44 - 12 * j, 3.11, 1.083)
      logo.rotation.y = (-s * Math.PI) / 2
    }
    const sign = group(g, 6.12 * s, 4.92, -9)
    sign.rotation.y = -s * 0.52
    label(
      sign,
      'EXIT',
      -0.64 * s,
      0.08,
      0.04,
      2.16,
      0.903,
      ((index + (s > 0 ? 1 : 0)) % 3) % 2 ? '#ffffff' : '#172a43',
    ).rotation.z = (s * Math.PI) / 2
  }
  return g
}

function backdrop() {
  const g = group()
  for (let i = -12; i <= 12; i++) {
    const h = 7 + 4 * Math.sin(i * 1.7)
    box(g, 0x79c6e5, i * 6, h / 2, -64, 5.88, h, 4)
    for (let j = 1; j < h - 1; j += 1.36) box(g, 0xa2e6ee, i * 6, j, -61.94, 4.667, 0.48, 0.1)
    ball(g, 0x46c9a2, i * 7, -1, -50, 8, 4 + Math.sin(i * 2) * 2.56, 6, true)
    const cloud = group(g, 14 * i + 6, 10 + Math.cos(i * 13.97) * 2.42, -27 - (i % 3) * 3)
    for (let j = -2; j <= 2; j++)
      ball(cloud, 0xffffff, 1.53 * j, 0, 0, 2.05, 2.85 - 0.875 * Math.abs(j), 1.344)
  }
  return bake(g)
}
function shadow(parent, w, d) {
  const mesh = new T.Mesh(
    new T.CircleGeometry(1, 24),
    new T.MeshBasicMaterial({ color: 0x003829, transparent: true, opacity: 0.32, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.scale.set(w, d, 1)
  mesh.position.y = 0.024
  parent.add(mesh)
  return mesh
}

export function createPark(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.18, 105)
  scene.fog = new T.Fog(0xc9f7ff, 18, 81)
  const light = new T.DirectionalLight(0xfff1cf, 2.07)
  light.position.set(-5, 9, 6)
  scene.add(light, new T.HemisphereLight(0xf8ffff, 0xffe6d9, 1.99), backdrop())
  const base = [0, 1, 2].map(section)
  const tiles = [...base, ...base.map((t) => t.clone())]
  tiles.forEach((t) => scene.add(t))
  const hero = fox(scene)
  const shade = shadow(scene, 0.748, 0.416)
  const shield = new T.Mesh(
    new T.SphereGeometry(1.23, 20, 16),
    new T.MeshBasicMaterial({ color: 0x63f9ff, transparent: true, opacity: 0.2, depthWrite: false }),
  )
  const rim = new T.Mesh(
    new T.TorusGeometry(1.226, 0.022, 6, 40),
    new T.MeshBasicMaterial({ color: 0x84fffc, transparent: true, opacity: 0.86 }),
  )
  shield.add(rim)
  scene.add(shield)
  const prototypes = {},
    pool = {}
  for (const kind of ['coin', 'hurdle', 'boxes', 'gate', 'bounce']) {
    const m = group()
    m.add(object(kind))
    if (kind !== 'coin') shadow(m, 1.414, kind === 'boxes' ? 1.004 : 0.49)
    prototypes[kind] = m
    pool[kind] = []
  }
  const menuItems = []
  for (const lane of [-1, 1])
    for (let i = 0; i < 6; i++) menuItems.push({ lane, kind: 'coin', at: 1.75 + i * 1.82 })
  menuItems.push({ kind: 'gate', lane: -1, at: 13.6 }, { kind: 'hurdle', lane: 1, at: 12.9 })
  const sparks = []
  for (let i = 0; i < 26; i++) {
    const m = box(scene, i % 2 ? yellow : white, 0, 0, 0, 0.074, 0.074, 0.074)
    m.visible = false
    sparks.push(m)
  }
  let spark = 0
  function burst(count) {
    for (let i = 0; i < count; i++) {
      const m = sparks[spark++ % sparks.length]
      m.position.copy(hero.root.position)
      m.position.y += Math.random() * 1.37 + 0.4
      m.userData = {
        life: 0.3 + Math.random() * 0.22,
        vx: (Math.random() - 0.5) * 5,
        vy: 1 + Math.random() * 2,
      }
      m.visible = true
    }
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8, Math.sqrt(2350000 / (w * h))))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()
  let phase = 0,
    turn = 0
  function draw(run, menu, time, dt) {
    const dist = menu ? 0 : run.distance
    const { root, body, head, tail, arms, legs } = hero
    const duck = !!run.slide,
      jump = !!run.air
    const narrow = Math.max(0, Math.min(1, (1 - camera.aspect) * 1.8))
    turn = menu ? 0 : Math.min(1, turn + dt * 1.86)
    const ease = turn * turn * (3 - 2 * turn)
    const follow = run.x * laneWidth
    const bob = Math.sin(time * 2.8)
    phase = menu ? 0 : phase + dt * (10 + run.speed * 0.34)
    const swing = menu ? 0.37 : jump ? 0.89 : Math.sin(phase)
    root.position.set(follow, run.height, 0)
    root.rotation.y = -0.23 + (Math.PI + 0.23) * ease
    root.rotation.z = menu ? 0 : (run.x - run.lane) * 0.26
    root.scale.setScalar(1 - 0.175 * ease)
    body.position.y = duck ? 0.45 : 0.838 + (menu ? bob * 0.021 : Math.abs(swing) * 0.122)
    body.rotation.x = duck ? 1.19 : menu ? -0.048 : jump ? -0.11 : 0.144
    head.rotation.x = duck ? -0.55 : menu ? -0.119 : 0.06
    head.rotation.y = menu ? 0.224 + Math.sin(time * 1.48) * 0.054 : 0
    head.rotation.z = menu ? 0.071 + bob * 0.028 : 0
    tail.rotation.x = menu ? -1.03 : -1.19
    tail.rotation.z = menu ? -1.123 + bob * 0.16 : Math.sin(phase * 0.5) * 0.443
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      arms[i].rotation.x = menu ? -0.07 + s * 0.227 : duck ? 0.83 : -s * swing * 1.18
      arms[i].rotation.z = s * (menu ? 0.263 + 0.054 * bob : jump ? 1.056 : 0.22)
      legs[i].rotation.x = duck ? -1.986 : menu ? s * 0.122 : s * swing * 1.02
      legs[i].rotation.z = s * (menu ? 0.165 : 0.061)
    }
    shield.visible = run.shield || run.grace > 0
    shield.position.set(follow, run.height + 0.984, 0)
    shield.rotation.x = -0.44
    shield.scale.setScalar(1 + 0.02 * bob)
    shade.position.x = follow
    shade.material.opacity = 0.35 - run.height * 0.049
    const zMenu = 6.52 + narrow * 0.62
    const zGame = Math.max(7.21, 4.4 / camera.aspect)
    camera.position.set(
      follow * 0.64,
      (1 - ease) * 2.58 + ease * (4.05 + run.height * 0.39 + 0.266 * (zGame - 7.21)),
      zMenu * (1 - ease) + zGame * ease,
    )
    camera.rotation.x = -0.119 * (1 - ease) - 0.228 * ease
    tiles.forEach((g, i) => {
      g.position.z = 36 - ((31 + i * 24 - (dist % 144) + 144) % 144)
      g.visible = g.position.z > -78 && g.position.z < zGame + 25
    })
    const active = {}
    for (const item of menu ? menuItems : run.items) {
      const { kind, lane, at } = item
      if (at - dist > 76) continue
      const list = pool[kind]
      const index = active[kind] || 0
      if (!list[index]) {
        const mesh = prototypes[kind].clone()
        list.push(mesh)
        scene.add(mesh)
      }
      active[kind] = index + 1
      const mesh = list[index]
      mesh.visible = true
      mesh.position.set(lane * laneWidth, 0, dist - at)
      if (kind === 'coin') {
        const coin = mesh.children[0]
        coin.position.y = 0.79 + 0.079 * Math.sin(time * 3 + at)
        coin.rotation.y = menu
          ? -0.335 * lane + 0.44 * Math.sin(time * 2 + at * 0.3)
          : time * 2.7 + at * 0.269
        coin.rotation.z = 0.102 * Math.sin(time * 2)
      }
    }
    for (const kind in pool)
      for (let j = active[kind] || 0; j < pool[kind].length; j++) pool[kind][j].visible = false
    for (const m of sparks)
      if (m.visible) {
        const p = m.userData
        p.life -= dt
        m.visible = !menu && p.life > 0
        m.position.x += p.vx * dt
        m.position.y += p.vy * dt
        m.position.z += dt * 3
        m.scale.setScalar(0.23 * Math.max(0, p.life))
        m.rotation.z += dt * 7
      }
    renderer.render(scene, camera)
  }
  return { draw, resize, burst }
}
