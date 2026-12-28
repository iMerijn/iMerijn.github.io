// Posities langs de baan zijn in meters. De simulatie kent geen schermcoördinaten.
export const laneWidth = 2.85
export const charge = 25
export const advice = {
  gate: 'Glijd onder het doel door.',
  hurdle: 'Spring over de horde.',
  boxes: 'Ontwijk de stapel dozen.',
}
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const lanes = [-1, 0, 1]

function addRow(run) {
  const d = run.next
  const i = run.row++
  const place = (kind, lane, at = d) => run.items.push({ kind, lane, at })
  // Elke rij heeft een vrije baan. In de eerste meters leer je de drie acties.
  let route = pick(lanes.filter((lane) => Math.abs(lane - run.path) <= 1))
  let free = pick(lanes.filter((lane) => lane !== route))
  let action = pick(['gate', 'hurdle', 'free', 'free'])
  if (i < 4) {
    route = [0, 0, -1, -1][i]
    free = [1, -1, -1, -1][i]
    action = ['hurdle', 'gate', 'free', 'bounce'][i]
  } else if (i % 7 === 3) action = 'bounce'
  for (const lane of lanes) {
    if (lane === route) {
      if (action !== 'free') place(action, lane)
    } else if (lane !== free || action === 'free') {
      place(i < 4 ? 'boxes' : pick(['boxes', 'boxes', 'hurdle', 'gate']), lane)
    }
  }
  for (let j = 0; j < 5; j++) place('coin', route, d - 13 + j * 2.15)
  run.path = route
  run.next += i < 4 ? 25 : 19 + Math.random() * 5
}

export function newRun() {
  const run = {
    distance: 0,
    lane: 0,
    x: 0,
    speed: 10,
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
    next: 33,
    path: 0,
    crash: null,
  }
  for (let j = 0; j < 5; j++) run.items.push({ kind: 'coin', lane: 0, at: 4 + j * 2.15 })
  while (run.next < 100) addRow(run)
  return run
}

function launch(run, boost) {
  run.slide = 0
  run.boost = boost
  run.air = boost ? 1.8 : 0.86
}

export function move(run, direction) {
  if (direction === 'up' && !run.air) {
    launch(run, false)
    return true
  }
  if (direction === 'down' && !run.boost) {
    run.air = run.height = 0
    run.slide = 0.78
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

export function step(run, dt, emit) {
  if (run.crash) return
  run.speed = 10 + Math.min(10, run.distance / 95)
  run.distance += dt * run.speed
  run.x += Math.sign(run.lane - run.x) * Math.min(Math.abs(run.lane - run.x), dt * 6.8)
  for (const key of ['slide', 'air', 'grace']) run[key] = Math.max(0, run[key] - dt)
  if (!run.air) run.boost = false
  const t = run.air / (run.boost ? 1.8 : 0.86)
  run.height = 4 * t * (1 - t) * (run.boost ? 4.8 : 1.9)
  while (run.next < run.distance + 92) addRow(run)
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
        emit('bounce')
      }
      continue
    }
    if (
      run.grace ||
      run.height > 2.65 ||
      (item.kind === 'hurdle' && run.height > 0.68) ||
      (item.kind === 'gate' && run.slide)
    )
      continue
    if (run.shield) {
      run.shield = false
      run.grace = 1.3
      item.taken = true
      emit('save')
    } else {
      run.crash = item.kind
      emit('crash')
      break
    }
  }
  run.items = run.items.filter((item) => !item.taken && item.at > run.distance - 9)
}
