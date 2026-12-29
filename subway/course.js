// Afstanden zijn in meters. Elke rij heeft een route met munten die je
// met hooguit één baanwissel en één actie kunt volgen.
export const startSpeed = 18
export const maxSpeed = 33
export const speedAt = (distance) => Math.min(maxSpeed, startSpeed + distance / 46)
export const ramp = { rise: 2.35, slope: 10, length: 42 }
export const gravity = 39
export const jumpSpeed = 12.6
export const launchSpeed = 19.8
export const lanes = [-1, 0, 1]

export function groundAt(run, lane, distance) {
  for (const deck of run.decks) {
    const d = distance - deck.at
    if (deck.lane === lane && d >= 0 && d <= ramp.length) return ramp.rise * Math.min(1, d / ramp.slope)
  }
  return 0
}

// Ook rijdende en rollende obstakels passeren de speler exact op hun
// geplande afstand. De extra aanloop blijft binnen de ruimte tussen rijen.
export function ahead(item, distance) {
  const d = item.at - distance
  const factor = item.kind === 'van' ? 0.36 : item.kind === 'ball' ? 0.56 : 0
  return d + Math.min(10, d * factor)
}

const pick = (run, items) => items[Math.floor(run.random() * items.length)]
const add = (run, kind, lane, at, y = 0) => run.items.push({ kind, lane, at, y })
function coins(run, lane, at, kind) {
  const high = kind === 'hurdle' || kind === 'ball'
  for (let i = 0; i < 5; i++) {
    const d = at - 14 + i * 2.94
    const t = Math.max(0, jumpSpeed / gravity + (d - at + 0.5) / speedAt(at))
    const y = high ? jumpSpeed * t - gravity * t * t * 0.5 : 0
    add(run, 'coin', lane, d, y)
  }
}

function spring(run, lane, at, floor = 0) {
  add(run, 'bounce', lane, at, floor)
  const flight = (launchSpeed + Math.sqrt(launchSpeed ** 2 + 2 * gravity * floor)) / gravity
  const speed = speedAt(at)
  const target = lane === 0 ? pick(run, [-1, 1]) : 0
  for (let i = 1; i < 10; i++) {
    const t = (flight * i) / 10
    if (i === 5) continue
    add(
      run,
      i === 6 ? 'hoop' : 'coin',
      i <= 3 ? lane : target,
      at + speed * t,
      floor + launchSpeed * t - 0.5 * gravity * t * t,
    )
  }
  run.path = target
  // Vrije landingsruimte, ook als je de trampoline mist.
  run.next = at + speed * (flight + 0.88)
}

// De helling en de benedenroute zijn allebei speelbaar. Op de steiger
// liggen extra munten, een magneet en een trampoline aan het einde.
function boardwalk(run, lane, at, first = false) {
  run.decks.push({ lane, at })
  const low = lane === 0 ? pick(run, [-1, 1]) : 0
  const other = -lane - low
  add(run, first ? 'boxes' : 'van', low, at + 10)
  add(run, first ? 'ball' : 'hurdle', other, at + 10)
  add(run, 'gate', low, at + 32)
  add(run, first ? 'hurdle' : 'boxes', other, at + 32)
  for (let i = -10; i <= 38; i += 2.65) {
    const deck = groundAt(run, lane, at + i)
    if (Math.abs(i - 13) < 2) continue
    const t = Math.max(0, jumpSpeed / gravity + (i - 22) / speedAt(at))
    const y = first ? 0 : Math.max(0, jumpSpeed * t - gravity * t * t * 0.5)
    add(run, 'coin', lane, at + i, deck + y)
  }
  add(run, 'magnet', lane, at + 13, ramp.rise)
  if (!first) add(run, 'hurdle', lane, at + 22, ramp.rise)
  spring(run, lane, at + ramp.length - 1, ramp.rise)
}

function intro(run) {
  for (let i = 0; i < 5; i++) add(run, 'coin', 0, 5 + i * 2.7)
  const side = run.veteran ? pick(run, [-1, 1]) : -1
  const first = run.veteran ? pick(run, ['hurdle', 'gate', 'ball']) : 'hurdle'
  const second = first === 'gate' ? 'hurdle' : 'gate'
  add(run, 'boxes', side, 35)
  add(run, first, 0, 35)
  coins(run, 0, 35, first)
  add(run, second, 0, 61)
  add(run, run.veteran ? 'van' : 'boxes', -side, 61)
  coins(run, 0, 61, second)
  boardwalk(run, side, 77, true)
}

// Korte combinaties geven een herkenbaar ritme. Na iedere combinatie
// wisselen richting en patroon. Later moeten ook alle drie de banen
// tegelijk worden gelezen: er is dan geen open baan zonder actie.
const patterns = [
  ['slalom', 'slalom', 'hurdle', 'gate', 'van'],
  ['gate', 'ball', 'slalom', 'van', 'hurdle'],
  ['van', 'slalom', 'gate', 'hurdle', 'ball'],
  ['hurdle', 'van', 'slalom', 'gate', 'slalom'],
  ['ball', 'gate', 'van', 'hurdle', 'slalom'],
]

function nextRow(run) {
  const row = run.row++
  const at = run.next
  if (row % 13 === 7) {
    boardwalk(run, run.path === 0 ? pick(run, [-1, 1]) : 0, at)
    return
  }
  if (!run.sequence.length) {
    run.pattern = pick(
      run,
      patterns.filter((pattern) => pattern !== run.pattern),
    )
    run.sequence = [...run.pattern]
  }
  const action = run.sequence.shift()
  const change = action === 'slalom' || action === 'van' || run.repeat || run.random() < 0.52
  const route = change ? (run.path === 0 ? pick(run, [-1, 1]) : 0) : run.path
  run.repeat = route === run.path
  const kind = row % 13 === 1 && row > 1 ? 'bounce' : action === 'van' || action === 'slalom' ? null : action
  const opposite = lanes.filter((lane) => lane !== route)
  const danger = change ? run.path : pick(run, opposite)
  const alternative = -route - danger
  const forced = at > 205 && (row % 3 !== 0 || at > 460)
  add(run, action === 'van' ? 'van' : 'boxes', danger, at)
  if (kind === null) {
    add(run, action === 'slalom' ? 'boxes' : 'ball', alternative, at)
  } else if (forced || kind === 'bounce') {
    add(run, pick(run, ['boxes', 'boxes', kind === 'gate' ? 'hurdle' : 'gate']), alternative, at)
  }
  coins(run, route, at, kind)
  run.path = route
  if (kind === 'bounce') {
    spring(run, route, at)
    return
  }
  if (kind) add(run, kind, route, at)
  const interval = Math.max(0.73, 1.18 - at * 0.00064)
  run.next += speedAt(at + 34) * (interval + (action === 'slalom' ? 0 : 0.06) + run.random() * 0.066)
}

export function buildCourse(run) {
  if (run.next === 0) intro(run)
  while (run.next < run.distance + 100 && run.next < run.end) {
    nextRow(run)
    if (run.next >= run.end) {
      // Houd de laatste meters voor het finishdoek vrij van nieuwe obstakels.
      run.items = run.items.filter((item) => item.at < run.end - 8)
    }
  }
}
