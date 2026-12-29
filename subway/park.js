import * as T from './vendor/three-180.js'
import { group, box, texture, object, bake } from './models.js'
import { chaseProgress, laneWidth } from './run.js'
import { runner, animate } from './actors.js'
import { createScenery } from './scenery.js'
import { ahead, groundAt, launchSpeed, ramp } from './course.js'
import { equipment, boardwalk, warning, recordLine } from './equipment.js'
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

// Buig alle modellen en het wegdek met dezelfde bocht. In de eerste
// meters rond de loper blijven de weergave en de botsvlakken recht.
function bendCourse(roots) {
  const bend = { value: 0 }
  const materials = new Set()
  for (const root of roots)
    root.traverse((m) => {
      if (m.isMesh) materials.add(m.material)
    })
  for (const material of materials) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.bend = bend
      shader.vertexShader =
        'uniform float bend;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        vec4 parkPos = modelMatrix * vec4(transformed, 1.0);
        float laneDistance = max(0.0, -parkPos.z - 2.0);
        parkPos.x += bend * laneDistance * laneDistance;
        vec4 mvPosition = viewMatrix * parkPos;
        gl_Position = projectionMatrix * mvPosition;
      `,
        )
    }
  }
  return bend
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
  scene.fog = new T.Fog(0xc8f3fb, 22, 79)
  const light = new T.DirectionalLight(0xfff3d9, 2.55)
  light.position.set(-5, 7, 5)
  scene.add(light, new T.HemisphereLight(0xebffff, 0xffd0ae, 1.83))
  const scenery = createScenery(scene)
  const record = recordLine()
  const finishLine = recordLine('FINISH')
  scene.add(record, finishLine)
  const hero = runner(scene)
  const chaser = group(scene)
  const tobi = runner(chaser, true)
  const shade = shadow(scene, 0.73, 0.4)
  const tobiShade = shadow(chaser, 0.74, 0.416)
  const shield = new T.Mesh(
    new T.SphereGeometry(1.23, 16, 10),
    new T.MeshBasicMaterial({ color: 0x63f9ff, transparent: true, opacity: 0.058, depthWrite: false }),
  )
  const rim = new T.Mesh(
    new T.TorusGeometry(1.226, 0.022, 5, 32),
    new T.MeshBasicMaterial({ color: 0x84fffc, transparent: true, opacity: 0.65 }),
  )
  shield.add(rim)
  scene.add(shield)
  const prototypes = {},
    pool = {}
  for (const kind of ['coin', 'hurdle', 'boxes', 'gate', 'bounce', 'van', 'ball', 'magnet', 'hoop']) {
    const m = group()
    m.add(equipment(kind) || object(kind))
    if (kind === 'van') {
      shadow(m, 1.56, 1.93).position.z = -1.85
      m.add(warning())
    } else if (kind === 'ball' || kind === 'magnet') shadow(m, 0.87, 0.67)
    else if (kind !== 'coin' && kind !== 'hoop') shadow(m, 1.414, kind === 'boxes' ? 1.004 : 0.49)
    prototypes[kind] = m
    pool[kind] = []
  }
  const bridge = boardwalk()
  const bridges = [bridge, bridge.clone()]
  scene.add(...bridges)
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
    if (reduced.matches) return
    for (let i = 0; i < count; i++) {
      const m = sparks[spark++ % sparks.length]
      m.position.copy(hero.root.position)
      m.position.y += Math.random() * 1.37 + 0.4
      m.position.x += i % 2 ? 0.31 : -0.31
      m.userData = {
        life: 0.3 + Math.random() * 0.22,
        vx: (i % 2 ? 1 : -1) * (0.42 + Math.random() * 1.97),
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
  const bend = bendCourse([scene, ...Object.values(prototypes)])
  let tobiSide = 1,
    tracking = 0,
    lift = 0,
    tilt = 0,
    chaseView = 0
  function draw(run, menu, time, dt, finish = 0, best = 0) {
    const dist = menu ? 0 : run.distance
    const narrow = Math.max(0, Math.min(1, (1 - camera.aspect) * 1.8))
    turn = menu ? 0 : reduced.matches ? 1 : Math.min(1, turn + dt * 3.05)
    const ease = turn * turn * (3 - 2 * turn)
    const follow = run.x * laneWidth
    const { root } = hero
    const menuX = -0.51 + 0.149 * narrow
    const end = finish * finish * (3 - 2 * finish)
    const side = run.x > 0.2 ? -1 : 1
    const still = menu || finish > 0.5
    // Achteraanzicht: de gelaatstrekken liggen volledig achter de stam.
    hero.features.visible = hero.eyes.visible = ease < 1 || finish > 0 || !!run.slide
    const phase = dist * 0.818
    const chase = run.pressure > 0
    const lightMotion = reduced.matches
    const center = chase ? side * 0.61 : 0
    const impact = finish && !chase && !run.finished ? Math.sin(Math.PI * finish) : 0
    const stunt =
      !lightMotion && run.boost && !run.slide && !finish
        ? Math.min(1, Math.max(0, (launchSpeed - run.velocity - 4) / 31))
        : 0
    bend.value =
      menu || lightMotion ? 0 : (0.00265 * Math.sin(dist / 47) + 0.00133 * Math.sin(dist / 26)) * (1 - end)
    if (menu || dist < 1.6) {
      tracking = lift = tilt = chaseView = 0
    }
    const smooth = (rate) => (lightMotion ? 1 : 1 - Math.exp(-dt * rate))
    tracking += (follow - tracking) * smooth(14)
    chaseView += (Number(chase) - chaseView) * smooth(8)
    const targetLift = run.floor + Math.max(0, run.height - run.floor) * (run.boost ? 0.81 : 0.41)
    lift += (targetLift - lift) * smooth(14)
    tilt += ((tracking - follow) * 0.023 + bend.value * 3.1 - tilt) * smooth(10)
    camera.rotation.z = lightMotion ? 0 : (1 - end) * tilt
    const rush =
      lightMotion || finish || menu
        ? 0
        : run.boost || run.dodge > 0
          ? 1
          : 0.17 + Math.max(0, (run.speed - 18) / 25)
    zoom += (rush - zoom) * Math.min(1, dt * 6.2)
    if (menu || Math.abs(zoom - rush) < 0.001) zoom = rush
    if (camera.fov !== 54 + zoom * 7) {
      camera.fov = 54 + zoom * 7
      camera.updateProjectionMatrix()
    }
    wind.visible = zoom > 0.01 && !finish
    if (wind.visible) {
      wind.position.set(follow, lift, (dist % 8) + 1)
      streaks.opacity = zoom * 0.67
    }
    const floor = run.floor
    root.position.set(
      menuX * (1 - ease) + follow * ease,
      run.height * (1 - end) + floor * end + impact * 0.49,
      impact * 0.48,
    )
    root.rotation.y =
      -0.244 + (Math.PI + 0.244) * ease - side * Math.PI * end + 2 * Math.PI * stunt * stunt * (3 - 2 * stunt)
    root.rotation.z = impact * 0.24 * side
    root.scale.setScalar(1 - 0.245 * ease + 0.126 * end)
    if (!lightMotion) root.scale.y *= 1 - run.landing * 0.65
    if (stunt) hero.features.visible = hero.eyes.visible = true
    animate(hero, {
      time,
      phase,
      idle: still,
      air: !finish && run.air,
      rising: Math.max(-1, Math.min(1, run.velocity / 12.6)),
      skim: !finish && run.slide ? Math.min(1, run.slide * 9, (0.64 - run.slide) * 12) : 0,
      duck: !finish && run.slide,
      stagger: run.stumble * 2.5 + impact,
      lean: ((run.x - run.lane) * 0.19 + (tracking - follow) * 0.12) * (1 - end),
      caught: run.finished ? 0 : end,
      side,
    })
    shade.position.x = root.position.x
    shade.position.y = floor + 0.036
    shade.rotation.x = -Math.PI / 2 + (floor > 0 && floor < ramp.rise ? Math.atan2(ramp.rise, ramp.slope) : 0)
    shade.material.opacity = Math.max(0.15, 0.67 - (run.height - floor) * 0.103)
    const zGame = Math.max(7.31 + 1.35 * chaseView, (4.38 + 0.45 * chaseView) / camera.aspect)
    chaser.visible = menu || chase
    if (!chaser.visible) tobiSide = side
    else {
      // Start buiten de onderste beeldrand, ook bij de hogere camera op een telefoon.
      const progress = reduced.matches ? 1 : chaseProgress(run)
      const gap = 1.62 + (zGame - 2.72) * (1 - progress) ** 2
      if (run.lane) tobiSide += (-run.lane - tobiSide) * Math.min(1, dt * 4.8)
      const tobiFloor = groundAt(run, Math.round(run.tobiX), dist - gap)
      const offset = tobiSide * (tobiFloor ? 0.89 : 1.37)
      const tobiX = (run.tobiX * laneWidth + offset) * (1 - end) + (follow + side * 1.25) * end
      let hop = 0,
        crouch = false
      if (!menu && !finish) {
        for (const item of run.items) {
          if (Math.abs(item.lane * laneWidth - (tobiX - offset * 0.35)) > 1.3) continue
          const eta = (ahead(item, dist) + gap) / run.speed
          if ((item.kind === 'hurdle' || item.kind === 'ball') && Math.abs(eta) < 0.263)
            hop = 1.02 * (1 - (eta / 0.263) ** 2)
          if (item.kind === 'gate' && Math.abs(eta) < 0.195) crouch = true
        }
      }
      tobi.root.position.set(
        menu ? 1.19 : tobiX,
        hop + tobiFloor * (1 - end) + floor * end,
        menu ? -1.34 : gap * (1 - end) - 0.106 * end,
      )
      tobiShade.position.y = tobiFloor + 0.035
      tobi.root.rotation.y = menu
        ? -0.29
        : Math.PI + 0.24 * offset * (1 - end) + side * (Math.PI - 0.09) * end
      tobi.root.scale.setScalar(menu ? 0.908 : 0.697 + 0.112 * end)
      animate(tobi, {
        time,
        phase: phase * 0.958 + 2 + finish * 7,
        idle: menu || finish > 0.72,
        air: hop,
        duck: crouch,
        stagger: 0,
        lean: (run.tobiX - run.x) * 0.21 * (1 - end),
        caught: run.finished ? 0 : end,
        side,
      })
      tobiShade.material.opacity = 0.61 - hop * 0.24
      tobiShade.position.x = tobi.root.position.x
      tobiShade.position.z = tobi.root.position.z
    }
    shield.visible = (run.shield || run.grace > 0) && !run.crash
    shield.position.set(follow, run.height + 1.106, 0)
    shield.material.opacity = run.grace ? run.grace * 0.52 : 0.058
    shield.rotation.x = -0.44
    shield.scale.setScalar(1 + 0.02 * Math.sin(time * 3))
    const zMenu = Math.max(6.72 + narrow * 0.61, 3.43 / camera.aspect)
    camera.position.set(
      tracking * 0.39 + follow * 0.19 + (lightMotion ? 0 : run.stumble * Math.sin(time * 69) * 0.22),
      (1 - ease) * 2.445 +
        ease * (4.06 + lift + 0.37 * (zGame - 7.31) - (lightMotion ? 0 : run.landing * 0.66)),
      zMenu * (1 - ease) + zGame * ease,
    )
    camera.rotation.x = -0.112 * (1 - ease) - (0.218 + 0.061 * chaseView + lift * 0.015) * ease
    if (finish) {
      const wide = canvas.clientHeight <= 590 && camera.aspect >= 1.2
      camera.position.x += (follow + center + (wide ? camera.aspect * 1.143 : 0) - camera.position.x) * end
      camera.position.y += (2.09 + floor - camera.position.y) * end
      camera.position.z += (Math.max(wide ? 4.6 : 5.82, 3.68 / camera.aspect) - camera.position.z) * end
      camera.rotation.x += ((wide ? -0.156 : -0.307) - camera.rotation.x) * end
    }
    scenery(dist, zGame, run.items)
    finishLine.visible = !menu && !finish && run.end > 0 && run.end - dist < 70
    if (finishLine.visible) finishLine.position.z = dist - run.end
    record.visible = !menu && !finish && !Number.isFinite(run.end) && best > 0 && best - dist < 70 && dist - best < 3
    if (record.visible) record.position.z = dist - best
    bridges.forEach((g, i) => {
      const deck = run.decks[i]
      g.visible = !menu && !!deck && deck.at - dist < 80
      if (g.visible) g.position.set(deck.lane * laneWidth, 0, dist - deck.at)
    })
    const active = {}
    for (const item of menu ? menuItems : run.items) {
      const { kind, lane, at, y = 0 } = item
      const d = ahead(item, dist)
      if (finish && d < 8) continue
      if (d > 76 || (d < -4.6 && kind !== 'bounce')) continue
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
      mesh.position.set(lane * laneWidth, y, -d)
      // Laat de hindernis achter de speler verzinken voordat deze de camera afdekt.
      if (kind !== 'bounce' && kind !== 'coin') mesh.scale.y = Math.max(0.001, Math.min(1, (4.6 + d) / 3.2))
      const model = mesh.children[0]
      if (kind === 'hoop') {
        model.children[0].rotation.z = lightMotion ? 0 : time * 0.86
        model.children[1].visible = d > 3.5
      } else if (kind === 'van') {
        mesh.children[2].visible = d > 0
        model.children.at(-1).children.forEach((lamp, i) => {
          lamp.scale.y = lightMotion ? 1 : 1 + 0.48 * Math.sin(time * 16 + i * Math.PI)
        })
      } else if (kind === 'ball') {
        const b = model.children[0]
        b.rotation.x = (at - dist - d) / 0.73
        b.rotation.z = 0.25
      } else if (kind === 'magnet') {
        const power = model.children[0]
        power.position.y = 1.19 + 0.17 * Math.sin(time * 4)
        power.rotation.z = 0.41 * Math.cos(time * 3)
        power.rotation.y = 0.31 * Math.sin(time * 2.7)
      } else if (kind === 'coin') {
        const coin = mesh.children[0]
        coin.position.y = 0.79 + 0.079 * Math.sin(time * 3 + at)
        if (item.pulled && !menu) {
          const pull = Math.max(0, 1 - d / 11) ** 2
          mesh.position.x += (follow - mesh.position.x) * pull
          mesh.position.y += pull * (run.height - y + 0.39)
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
        const width = Math.max(0, p.life) * 0.225
        m.scale.set(width, width * 1.35, width * 0.49)
        m.rotation.z += dt * 7
      }
    renderer.render(scene, camera)
  }
  return { draw, resize, burst }
}
