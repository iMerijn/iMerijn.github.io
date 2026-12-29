// Het parcours krijgt een eigen toevalsgenerator. Grafische effecten, het
// geluidsvolume en de framerate veranderen zo nooit de volgende hindernis.
export const dailyLength = 600
export const lessonLength = 300
export const coinGoal = 100
export const hoopGoal = 2
export const today = (date = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(date)

export function routeRandom(seed) {
  let n = seed
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}

export function daily(date = today()) {
  // Vermeng ook het dagnummer, zodat de eerste hindernis en de kant van de
  // schans van dag tot dag kunnen verschillen.
  const day = Date.parse(date + 'T00:00:00Z') / 86400000
  return { kind: 'daily', date, seed: Math.imul(day, 2654435761) >>> 0, veteran: true, end: dailyLength }
}

export const practice = { kind: 'practice', seed: 68, veteran: false, end: lessonLength }
export const endless = (best) => ({
  kind: 'endless', seed: Math.floor(Math.random() * 4294967296), veteran: best >= 142,
})

export function challengeHash(route, distance) {
  return '#race=' + route.seed.toString(36) + '-' + Number(route.veteran) + '-' + Math.floor(distance)
}

export function challenge(hash) {
  const match = /^#race=([0-9a-z]{1,7})-([01])-([1-9]\d{0,6})$/.exec(hash)
  if (!match) return null
  const seed = parseInt(match[1], 36)
  if (seed > 0xffffffff) return null
  return { kind: 'race', seed, veteran: match[2] === '1', target: Number(match[3]) }
}

export function result(run) {
  const meters = Math.floor(run.distance)
  const { coins, hoops } = run
  const stars = meters < dailyLength ? 0 : 1 + Number(coins >= coinGoal) + Number(hoops >= hoopGoal)
  return { meters, stars, coins, hoops }
}

// Bewaar één echte poging. Tel nooit twee halve ritten bij elkaar op.
export function dailyRecord(days, date, run) {
  const records = {}
  for (const [key, r] of Object.entries(days || {})) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key) && [r?.meters, r?.stars, r?.coins, r?.hoops].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) && r.meters <= dailyLength && r.stars <= 3) records[key] = r
  }
  if (run) {
    const next = result(run), old = records[date]
    if (!old || next.meters > old.meters || (next.meters === old.meters &&
      (next.stars > old.stars || (next.stars === old.stars && next.coins > old.coins)))) records[date] = next
  }
  for (const key of Object.keys(records).sort().slice(0, -31)) delete records[key]
  return records
}

// De munten geven de bedoelde route aan, ook op een steiger en in de lucht.
// Laat het sein verdwijnen zodra de gevraagde actie is ingezet.
export function coach(run) {
  let next, obstacle
  for (const item of run.items) {
    if (item.passed || item.at <= run.distance + 0.52 || item.at >= lessonLength) continue
    if (item.kind === 'coin' && item.at > run.distance + 1.6 && (!next || next.at > item.at)) next = item
    if (item.lane === run.lane && ['hurdle', 'gate', 'ball'].includes(item.kind) &&
        (!obstacle || obstacle.at > item.at)) obstacle = item
  }
  if (next && next.lane !== run.lane && next.at - run.distance < run.speed * 0.56)
    return next.lane < run.lane ? 'left' : 'right'
  if (obstacle && obstacle.at - run.distance < run.speed * 0.53 + 0.52) {
    if (obstacle.kind === 'gate') return run.slide ? null : 'down'
    return run.air ? null : 'up'
  }
  return null
}
