import * as T from './vendor/three-180.js'
import { group, box, texture, object, bake } from './models.js'
import { laneWidth } from './run.js'
import { runner, animate } from './actors.js'
import { createScenery } from './scenery.js'
const yellow = 0xffc709,
  white = 0xfffee8

let shadeMap
function shadow(parent, w, d) {
  shadeMap ??= texture(128, 128, (c) => {
    const radial = c.createRadialGradient(64, 64, 5, 64, 64, 64)
    radial.addColorStop(0, '#00361f')
    radial.addColorStop(0.42, '#00361fa9')
    radial.addColorStop(0.75, '#00361f4e')
    radial.addColorStop(1, '#00361f00')
    c.fillStyle = radial
    c.fillRect(0, 0, 128, 128)
  })
  const mesh = new T.Mesh(
    new T.PlaneGeometry(3.2 * w, 3.8 * d),
    new T.MeshBasicMaterial({ map: shadeMap, transparent: true, opacity: 0.61, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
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
  scene.fog = new T.Fog(0xcbf3f5, 15, 77)
  const light = new T.DirectionalLight(0xfff3d9, 2.55)
  light.position.set(-5, 7, 5)
  scene.add(light, new T.HemisphereLight(0xebffff, 0xffd0ae, 1.83))
  const scenery = createScenery(scene)
  const hero = runner(scene)
  const tobi = runner(scene, true)
  const shade = shadow(scene, 0.73, 0.4)
  const tobiShade = shadow(scene, 0.74, 0.416)
  const shield = new T.Mesh(
    new T.SphereGeometry(1.23, 16, 10),
    new T.MeshBasicMaterial({ color: 0x63f9ff, transparent: true, opacity: 0.2, depthWrite: false }),
  )
  const rim = new T.Mesh(
    new T.TorusGeometry(1.226, 0.022, 5, 32),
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
    for (let i = 0; i < 5; i++) menuItems.push({ lane, kind: 'coin', at: 1.55 + i * 1.86 })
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
  // Dunne snelheidsstrepen alleen in de periferie, met één gezamenlijke draw call.
  const wind = group(scene)
  for (let i = 0; i < 24; i++) {
    const s = i % 2 ? 1 : -1
    box(
      wind,
      white,
      s * (2.5 + (i % 6) * 0.47),
      0.34 + (i % 5) * 0.866,
      -i * 0.58,
      0.025,
      0.023,
      1.3 + (i % 3) * 0.51,
    )
  }
  bake(wind)
  const streaks = new T.MeshBasicMaterial({
    color: white,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  })
  wind.children[0].material = streaks
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let turn = 0,
    zoom = 0
  let tobiSide = 1
  function draw(run, menu, time, dt, finish = 0) {
    const dist = menu ? 0 : run.distance
    const narrow = Math.max(0, Math.min(1, (1 - camera.aspect) * 1.8))
    turn = menu ? 0 : Math.min(1, turn + dt * 2.35)
    const ease = turn * turn * (3 - 2 * turn)
    const follow = run.x * laneWidth
    const { root } = hero
    const menuX = -0.51 + 0.149 * narrow
    const end = finish * finish * (3 - 2 * finish)
    const side = run.x > 0.2 ? -1 : 1
    const still = menu || finish > 0.5
    // Achteraanzicht: de gelaatstrekken liggen volledig achter de stam.
    hero.features.visible = hero.eyes.visible = ease < 1 || finish > 0 || !!run.slide
    const phase = dist * 0.855
    const rush = reduced.matches || finish || menu ? 0 : run.boost ? 1 : Math.max(0, (run.speed - 22) / 16)
    zoom += (rush - zoom) * Math.min(1, dt * 6.2)
    if (menu || Math.abs(zoom - rush) < 0.001) zoom = rush
    if (camera.fov !== 54 + zoom * 7) {
      camera.fov = 54 + zoom * 7
      camera.updateProjectionMatrix()
    }
    wind.visible = zoom > 0.01
    if (wind.visible) {
      wind.position.set(follow, run.height * 0.36, (dist % 8) + 3)
      streaks.opacity = zoom * 0.67
    }
    root.position.set(menuX * (1 - ease) + follow * ease, run.height * (1 - end), 0)
    root.rotation.y = -0.244 + (Math.PI + 0.244) * ease - side * Math.PI * end
    root.scale.setScalar(1 - 0.245 * ease + 0.126 * end)
    animate(hero, {
      time,
      phase,
      idle: still,
      air: !finish && run.air,
      duck: !finish && run.slide,
      stagger: run.stumble * 2.5,
      lean: (run.x - run.lane) * 0.26 * (1 - end),
      caught: end,
      side,
    })
    shade.position.x = root.position.x
    shade.material.opacity = 0.67 - run.height * 0.103
    // Tobi volgt de baanwissel met vertraging en loopt iets opzij,
    // zodat de speler en de volgende hindernis in beeld blijven.
    if (menu) tobiSide = 1
    else if (run.lane) tobiSide += (-run.lane - tobiSide) * Math.min(1, dt * 4.8)
    const offset = tobiSide * (1.07 + (3.38 - run.gap) * 0.17)
    const tobiX = (run.tobiX * laneWidth + offset) * (1 - end) + (follow + side * 1.25) * end
    let hop = 0,
      crouch = false
    if (!menu && !finish) {
      for (const item of run.items) {
        if (Math.abs(item.lane * laneWidth - (tobiX - offset * 0.35)) > 1.3) continue
        const eta = (item.at - dist + run.gap) / run.speed
        if (item.kind === 'hurdle' && Math.abs(eta) < 0.263) hop = 1.02 * (1 - (eta / 0.263) ** 2)
        if (item.kind === 'gate' && Math.abs(eta) < 0.195) crouch = true
      }
    }
    tobi.root.position.set(
      (1 - ease) * 1.19 + tobiX * ease,
      hop,
      -1.34 * (1 - ease) + run.gap * ease * (1 - end) - 0.106 * end,
    )
    tobi.root.rotation.y =
      -0.29 + (Math.PI + 0.29) * ease + 0.24 * offset * ease * (1 - end) + side * (Math.PI - 0.09) * end
    tobi.root.scale.setScalar(0.908 - 0.211 * ease + 0.112 * end)
    animate(tobi, {
      time,
      phase: phase * 0.958 + 2 + finish * 7,
      idle: menu || finish > 0.72,
      air: hop,
      duck: crouch,
      stagger: 0,
      lean: (run.tobiX - run.x) * 0.21 * (1 - end),
      caught: end,
      side,
    })
    tobiShade.material.opacity = 0.61 - hop * 0.24
    tobiShade.position.x = tobi.root.position.x
    tobiShade.position.z = tobi.root.position.z
    shield.visible = (run.shield || run.grace > 0) && !run.crash
    shield.position.set(follow, run.height + 1.106, 0)
    shield.rotation.x = -0.44
    shield.scale.setScalar(1 + 0.02 * Math.sin(time * 3))
    const zMenu = Math.max(6.72 + narrow * 0.61, 3.43 / camera.aspect)
    const zGame = Math.max(8.82, 4.83 / camera.aspect)
    camera.position.set(
      follow * 0.63,
      (1 - ease) * 2.445 + ease * (4.59 + run.height * 0.36 + 0.3 * (zGame - 8.7)),
      zMenu * (1 - ease) + zGame * ease,
    )
    camera.rotation.x = -0.112 * (1 - ease) - 0.283 * ease
    if (finish) {
      const wide = canvas.clientHeight <= 590 && camera.aspect >= 1.2
      camera.position.x +=
        (follow + side * 0.61 + (wide ? camera.aspect * 1.143 : 0) - camera.position.x) * end
      camera.position.y += (2.09 - camera.position.y) * end
      camera.position.z += (Math.max(wide ? 4.6 : 5.82, 3.68 / camera.aspect) - camera.position.z) * end
      camera.rotation.x += ((wide ? -0.156 : -0.307) - camera.rotation.x) * end
    }
    scenery(dist, zGame)
    const active = {}
    for (const item of menu ? menuItems : run.items) {
      const { kind, lane, at } = item
      if (finish && at - dist < 8) continue
      if (at - dist > 70 || (dist - at > 4.6 && kind !== 'bounce')) continue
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
      // Laat de hindernis achter de speler verzinken voordat deze de camera afdekt.
      if (kind !== 'bounce' && kind !== 'coin')
        mesh.scale.y = Math.max(0.001, Math.min(1, (4.6 - dist + at) / 3.2))
      if (kind === 'coin') {
        const coin = mesh.children[0]
        coin.position.y = 0.79 + 0.079 * Math.sin(time * 3 + at)
        if (run.boost && !menu) {
          const pull = Math.max(0, 1 - (at - dist) / 10) ** 2
          mesh.position.x += (follow - mesh.position.x) * pull
          coin.position.y += pull * (run.height + 0.39)
        }
        coin.rotation.y = menu
          ? -0.335 * lane + 0.44 * Math.sin(time * 2 + at * 0.3)
          : 1.16 * Math.sin(time * 3.08 + at * 0.269)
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
