// Posities langs de baan zijn in meters. De simulatie kent geen schermcoördinaten.
export const laneWidth = 2.85
export const charge = 25
export const chaseTime = 5
export const startSpeed = 16
export const maxSpeed = 30
export const advice = {
  gate: 'Glijd onder het blauwe doel door.',
  hurdle: 'Spring over de rood-witte horde.',
  boxes: 'Wissel van baan om de dozen te ontwijken.',
}
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const lanes = [-1, 0, 1]
const intro = [
  { route: 0, free: 1, action: 'hurdle' },
  { route: 0, free: -1, action: 'gate' },
  { route: -1, free: -1, action: 'free' },
  { route: -1, free: -1, action: 'bounce' },
]
const speedAt = (d) => Math.min(maxSpeed, startSpeed + d / 66)

function nextRow(run) {
  const d = run.next
  const i = run.row++
  const place = (kind, lane, at = d) => run.items.push({ kind, lane, at })
  // Volg de muntjes met hoogstens één baanwissel. Er is ook altijd een
  // doorgang zonder springen of glijden, eventueel twee banen verderop.
  let row = intro[i]
  if (!row) {
    const route = pick(lanes.filter((lane) => Math.abs(lane - run.path) <= 1))
    row = {
      route,
      free: pick(lanes.filter((lane) => lane !== route)),
      action: i % 7 === 3 ? 'bounce' : pick(['gate', 'hurdle', 'free', 'free']),
    }
  }
  for (const lane of lanes) {
    if (lane === row.route) {
      if (row.action !== 'free') place(row.action, lane)
    } else if (lane !== row.free || row.action === 'free') {
      place(intro[i] ? 'boxes' : pick(['boxes', 'boxes', 'hurdle', 'gate']), lane)
    }
  }
  for (let j = 0; j < 5; j++) place('coin', row.route, d - 15 + j * 2.45)
  run.path = row.route
  // Minimaal 0,9 s tussen twee rijen, ook op topsnelheid.
  run.next += intro[i] ? 30 : Math.max(22, speedAt(d + 32) * 0.9) + Math.random() * 4
}

export function newRun() {
  const run = {
    distance: 0,
    lane: 0,
    x: 0,
    speed: startSpeed,
    air: 0,
    slide: 0,
    boost: false,
    height: 0,
    coins: 0,
    shield: false,
    energy: 0,
    grace: 0,
    items: [],
    row: 0,
    next: 39,
    path: 0,
    crash: null,
    pressure: 0,
    stumble: 0,
    tobiX: 0,
    gap: 1.9,
  }
  for (let j = 0; j < 5; j++) run.items.push({ kind: 'coin', lane: 0, at: 6 + j * 2.7 })
  while (run.next < 100) nextRow(run)
  return run
}

function launch(run, boost) {
  run.slide = 0
  run.boost = boost
  run.air = boost ? 1.52 : 0.8
}

export function move(run, direction) {
  if (run.crash) return false
  if (direction === 'up' && !run.air) {
    launch(run, false)
    return true
  }
  if (direction === 'down' && !run.boost) {
    run.air = run.height = 0
    run.slide = 0.76
    return true
  }
  if (direction === 'left' || direction === 'right') {
    const target = run.lane + (direction === 'left' ? -1 : 1)
    if (Math.abs(target) <= 1) {
      run.lane = target
      return true
    }
  }
  return false
}

function collide(run, item, emit) {
  item.taken = true
  if (run.shield) {
    run.shield = false
    run.grace = 0.55
    emit('save')
  } else if (run.pressure > 0) {
    run.crash = item.kind
    emit('crash')
  } else {
    run.pressure = chaseTime
    run.stumble = 0.38
    run.air = run.height = run.slide = 0
    emit('stumble')
  }
}

export function step(run, dt, emit) {
  if (run.crash) return
  run.speed = speedAt(run.distance) * (1 - run.stumble * 0.8)
  run.distance += dt * run.speed
  run.x += Math.sign(run.lane - run.x) * Math.min(Math.abs(run.lane - run.x), dt * 8.6)
  run.tobiX += (run.x - run.tobiX) * Math.min(1, dt * 6.2)
  const targetGap = run.pressure > 0 ? 1.62 : 3.38
  run.gap += (targetGap - run.gap) * Math.min(1, dt * (run.pressure ? 6 : 2.1))
  for (const key of ['slide', 'air', 'grace', 'pressure', 'stumble']) run[key] = Math.max(0, run[key] - dt)
  if (!run.air) run.boost = false
  const t = run.air / (run.boost ? 1.52 : 0.8)
  run.height = 4 * t * (1 - t) * (run.boost ? 4.8 : 1.9)
  while (run.next < run.distance + 92) nextRow(run)
  for (const item of run.items) {
    const ahead = item.at - run.distance
    if (ahead > 0.55 || item.passed) continue
    const near = Math.abs(run.x - item.lane) < 0.55
    if (item.kind === 'coin') {
      if (near || run.boost) {
        item.taken = true
        run.coins++
        if (!run.shield && ++run.energy === charge) {
          run.shield = true
          run.energy = 0
          emit('shield')
        } else emit('coin')
      }
      if (ahead < -0.4) item.passed = true
      continue
    }
    item.passed = true
    if (!near) continue
    if (item.kind === 'bounce') {
      if (run.height < 0.8) {
        launch(run, true)
        run.pressure = 0
        emit('bounce')
      }
      continue
    }
    if (
      run.grace ||
      run.stumble ||
      run.boost ||
      (item.kind === 'hurdle' && run.height > 0.68) ||
      (item.kind === 'gate' && run.slide)
    )
      continue
    collide(run, item, emit)
    if (run.crash) break
  }
  run.items = run.items.filter((item) => !item.taken && item.at > run.distance - 9)
}
