// Een duel duurt één of drie rondes. De startspeler wisselt bij elke ronde.
// De andere speler krijgt dezelfde hindernissen en dezelfde muntsporen.
const distances = { short: [300], long: [600], series: [300, 450, 600] }
const maxSeed = 0xffffffff
const integer = (n, high) => Number.isSafeInteger(n) && n >= 0 && n <= high

export function newDuel(kind = 'short', seed = Math.floor(Math.random() * (maxSeed + 1))) {
  if (!Object.hasOwn(distances, kind) || !integer(seed, maxSeed)) throw new RangeError('Ongeldig parkduel')
  return { kind, seed, turns: [] }
}

function validTurn(turn, end) {
  return integer(turn?.meters, end) && integer(turn.coins, 10000) && integer(turn.hoops, 100)
}

// Alleen afgeronde beurten bewaren. Een verloren verbinding kan nooit het
// resultaat van een halve rit of van een andere spelstand toevoegen.
export function readDuel(value) {
  if (!value || typeof value.kind !== 'string' || !Object.hasOwn(distances, value.kind) ||
      !integer(value.seed, maxSeed) || !Array.isArray(value.turns)) return null
  const ends = distances[value.kind]
  if (!value.turns.length || value.turns.length >= 2 * ends.length) return null
  if (value.turns.some((t, i) => !validTurn(t, ends[Math.floor(i / 2)]))) return null
  return { kind: value.kind, seed: value.seed, turns: value.turns.map(({ meters, coins, hoops }) => ({ meters, coins, hoops })) }
}

export function nextLeg(duel) {
  const turns = duel.turns.length
  const round = Math.floor(turns / 2)
  const list = distances[duel.kind]
  if (round >= list.length) return null
  const player = (round + turns) % 2 + 1
  return {
    kind: 'duel', seed: (duel.seed + Math.imul(round, 2654435761)) >>> 0,
    veteran: true, end: list[round], player, round: round + 1, total: list.length,
    rival: turns % 2 ? duel.turns.at(-1) : null,
  }
}

export function finishLeg(duel, run) {
  const route = nextLeg(duel)
  const turn = { meters: Math.floor(run.distance), coins: run.coins, hoops: run.hoops }
  if (!route || !validTurn(turn, route.end) || (!run.crash && !run.finished)) return duel
  return { ...duel, turns: [...duel.turns, turn] }
}

export function winner(one, two) {
  if (!one || !two) return null
  const diff = one.meters - two.meters || one.coins - two.coins || one.hoops - two.hoops
  return diff > 0 ? 1 : diff < 0 ? 2 : 0
}

export function duelScore(duel) {
  const points = [0, 0]
  const rounds = []
  for (let i = 0; i < duel.turns.length; i += 2) {
    const [one, two] = i % 4 ? [duel.turns[i + 1], duel.turns[i]] : [duel.turns[i], duel.turns[i + 1]]
    const won = winner(one, two)
    if (won) points[won - 1]++
    rounds.push({ one, two, won })
  }
  const won = nextLeg(duel) ? null : points[0] === points[1] ? 0 : points[0] > points[1] ? 1 : 2
  return { rounds, points, won }
}

export function raceLabel(route, meters, coins, hoops) {
  const rival = route.rival
  if (!rival) return route.end + ' m'
  if (meters > rival.meters) return 'Voorbij!'
  if (meters < rival.meters) return 'Doel ' + rival.meters + ' m'
  const result = winner({ meters, coins, hoops }, rival)
  return result === 1 ? 'Voor!' : result === 2 ? 'Achter' : 'Gelijk'
}
