import {
  ahead,
  buildCourse,
  groundAt,
  gravity,
  jumpSpeed,
  launchSpeed,
  ramp,
  speedAt,
  startSpeed,
} from './course.js'

export const laneWidth = 2.85
export const charge = 40
export const magnetTime = 6
export const chaseTime = 5
export const advice = {
  gate: 'Glijd onder het blauwe doel door.',
  hurdle: 'Spring over de rood-witte horde.',
  boxes: 'Ontwijk de stapel dozen door van baan te wisselen.',
  van: 'Wissel van baan om de EXIT-bus te ontwijken.',
  ball: 'Spring over de rollende bal.',
}

// Bij een misstap komt Tobi van onder uit beeld aangelopen.
// In de laatste halve seconde van de achtervolging valt hij weer terug.
export function chaseProgress({ pressure }) {
  return Math.min(1, (chaseTime - pressure) / 0.44, pressure / 0.5)
}

export function newRun(random = Math.random, veteran = false, route = {}) {
  const run = {
    distance: 0,
    end: route.end ?? Infinity,
    practice: route.kind === 'practice',
    lane: 0,
    x: 0,
    speed: startSpeed,
    air: false,
    slide: 0,
    boost: false,
    height: 0,
    floor: 0,
    velocity: 0,
    buffer: 0,
    landing: 0,
    coins: 0,
    hoops: 0,
    mistakes: 0,
    shield: false,
    energy: 0,
    grace: 0,
    magnet: 0,
    streak: 0,
    longest: 0,
    items: [],
    decks: [],
    row: 0,
    next: 0,
    path: 0,
    repeat: false,
    sequence: [],
    pattern: null,
    random,
    veteran,
    crash: null,
    pressure: 0,
    stumble: 0,
    tobiX: 0,
    dodge: 0,
  }
  buildCourse(run)
  return run
}

function launch(run, boost) {
  run.slide = run.buffer = run.landing = 0
  run.boost = boost
  run.air = true
  run.velocity = boost ? launchSpeed : jumpSpeed
}

export function move(run, direction) {
  if (run.crash || run.finished) return false
  if (direction === 'up') {
    if (run.air) {
      if (run.velocity < 0) run.buffer = 0.13
      return false
    }
    launch(run, false)
    return true
  }
  if (direction === 'down') {
    run.buffer = 0
    if (run.air) run.velocity = -33
    run.slide = 0.63
    return true
  }
  if (direction === 'left' || direction === 'right') {
    const target = run.lane + (direction === 'left' ? -1 : 1)
    if (Math.abs(target) > 1) return false
    // Je kunt van een steiger afspringen, maar niet door de zijkant heen lopen.
    if (groundAt(run, target, run.distance + run.speed * 0.065) > run.height + 0.42) return false
    run.lane = target
    return true
  }
  return false
}

function impact(run, item, emit) {
  item.taken = true
  run.streak = 0
  run.mistakes++
  if (run.practice) {
    run.grace = 0.45
    emit('lesson', item.kind)
    return
  }
  // Een frontale botsing stopt de run. Alleen kleine missers starten de achtervolging.
  if (item.kind === 'boxes' || item.kind === 'van') {
    run.crash = item.kind
    run.pressure = 0
    emit('crash')
  } else if (run.shield) {
    run.shield = false
    run.grace = 0.45
    emit('save')
  } else if (run.pressure > 0) {
    run.crash = item.kind
    emit('crash')
  } else {
    run.pressure = chaseTime
    run.stumble = 0.38
    run.air = run.boost = false
    run.height = run.floor
    run.slide = run.velocity = run.buffer = 0
    emit('stumble')
  }
}

function physics(run, dt, emit) {
  const previous = run.x
  const dx = run.lane - previous
  run.x += Math.sign(dx) * Math.min(Math.abs(dx), dt * 8.3)
  run.tobiX += (run.x - run.tobiX) * Math.min(1, dt * 6.2)
  const lane = Math.round(run.x)
  run.floor = groundAt(run, lane, run.distance)
  if (lane !== Math.round(previous) && run.floor > run.height + 0.54) {
    run.lane = Math.round(previous)
    run.x = previous
    run.floor = groundAt(run, run.lane, run.distance)
  }
  if (!run.air && run.height > run.floor + 0.05) run.air = true
  if (run.air) {
    run.height += run.velocity * dt - gravity * dt * dt * 0.5
    run.velocity -= gravity * dt
    if (run.height <= run.floor && run.velocity <= 0) {
      run.air = false
      run.landing = run.boost ? 0.22 : 0.12
      run.boost = false
      run.velocity = 0
      run.height = run.floor
      emit('land')
      if (run.buffer > 0) {
        launch(run, false)
        emit('up')
      }
    }
  }
  if (!run.air) run.height = run.floor
}

function collect(run, item, emit) {
  item.taken = true
  const count = item.kind === 'hoop' ? 10 : run.streak >= 3 ? 2 : 1
  run.coins += count
  if (!run.practice && !run.shield && (run.energy += count) >= charge) {
    run.shield = true
    run.energy = 0
    emit('shield')
  } else if (item.kind === 'coin') emit('coin')
}

function trick(run, emit) {
  run.streak++
  run.longest = Math.max(run.longest, run.streak)
  emit('trick')
}

export function step(run, dt, emit) {
  if (run.crash || run.finished) return
  run.speed = speedAt(run.distance) * (1 - run.stumble * 0.8)
  run.distance += dt * run.speed
  if (run.distance >= run.end) {
    run.distance = run.end
    run.pressure = 0
    run.finished = true
    emit('finish')
    return
  }
  for (const key of ['slide', 'grace', 'pressure', 'stumble', 'buffer', 'landing', 'magnet', 'dodge'])
    run[key] = Math.max(0, run[key] - dt)
  physics(run, dt, emit)
  buildCourse(run)
  for (const item of run.items) {
    if (item.passed) continue
    const d = ahead(item, run.distance)
    const lateral = Math.abs(run.x - item.lane)
    if (item.kind === 'coin') {
      if (d > 11) continue
      if (run.magnet || run.boost) item.pulled = true
      if (d <= 0.58 && (item.pulled || (lateral < 0.53 && Math.abs(run.height - item.y) < 1.48)))
        collect(run, item, emit)
      if (d < -0.5) item.passed = true
      continue
    }
    if (d > 0.52) continue
    item.passed = true
    if (item.kind === 'van' && lateral >= 0.49) emit('pass')
    if (lateral >= 0.49) {
      if (item.kind === 'van' && lateral < 0.88) {
        run.dodge = 0.32
        trick(run, emit)
      }
      continue
    }
    const above = run.height - item.y
    if (item.kind === 'bounce') {
      if (Math.abs(above) < 0.85) {
        launch(run, true)
        run.pressure = 0
        emit('bounce')
      }
      continue
    }
    if (item.kind === 'hoop') {
      if (run.boost && Math.abs(above) < 1.02) {
        run.hoops++
        collect(run, item, emit)
        emit('hoop')
      }
      continue
    }
    if (item.kind === 'magnet') {
      if (Math.abs(above) < 2.3) {
        item.taken = true
        run.magnet = magnetTime
        emit('magnet')
      }
      continue
    }
    if (above < -0.5) continue
    if (run.boost || above > 2.42) continue
    if (
      (item.kind === 'hurdle' && above > 0.68) ||
      (item.kind === 'ball' && above > 1.02) ||
      (item.kind === 'gate' && run.slide && above < 0.28)
    ) {
      trick(run, emit)
    } else if (item.kind === 'boxes' || item.kind === 'van' || (!run.grace && !run.stumble))
      impact(run, item, emit)
    if (run.crash) break
  }
  run.items = run.items.filter((item) => !item.taken && item.at > run.distance - 10)
  run.decks = run.decks.filter((deck) => deck.at + ramp.length > run.distance - 13)
}
