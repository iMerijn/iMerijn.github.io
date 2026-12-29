import { Round } from './series.js'

// De vier bits staan voor noord, oost, zuid en west, met de klok mee.
export const sides = [1, 2, 4, 8]
export const directions = ['boven', 'rechts', 'onder', 'links']
const opposite = { 1: 4, 2: 8, 4: 1, 8: 2 }
export function rotate(mask, dir = 1) {
  return dir > 0 ? ((mask << 1) & 15) | (mask >> 3) : (mask >> 1) | ((mask & 1) << 3)
}

function next(index, side, n) {
  if (side === 2) return index % n === n - 1 ? -1 : index + 1
  if (side === 8) return index % n === 0 ? -1 : index - 1
  return side === 1 ? index - n : index + n
}

function pathFor(n, stage, random) {
  const start = Math.floor(random() * n) * n
  const exit = Math.floor(random() * n) * n + n - 1
  const path = [start]
  const min = [5, 8, 12, 16][stage]
  const max = [8, 11, 16, 22][stage]
  let remaining = 6000
  function visit(index) {
    if (index === exit) return path.length >= min
    if (--remaining < 0 || path.length >= max) return false
    const order = sides.slice()
    for (let i = 3; i > 0; i--) {
      const j = Math.floor(random() * (i + 1))
      const swap = order[i]
      order[i] = order[j]
      order[j] = swap
    }
    for (const side of order) {
      const dest = next(index, side, n)
      if (dest < 0 || dest >= n * n || path.includes(dest)) continue
      path.push(dest)
      if (visit(dest)) return true
      path.pop()
    }
    return false
  }
  if (visit(start)) return path
  // Gegarandeerde uitweg als de begrensde zoekactie niets oplevert.
  return Array.from({ length: 3 * n }, (_, i) => (i < n || i >= 2 * n ? i : 3 * n - 1 - i))
}

export function adjustment(actual, wanted) {
  if (actual === wanted) return 0
  if (rotate(actual) === wanted) return 1
  if (rotate(actual, -1) === wanted) return -1
  return 2
}

export function puzzle(stage, random) {
  const n = [4, 4, 5, 6][stage]
  const route = pathFor(n, stage, random)
  const tiles = Array.from({ length: n * n }, () => [3, 6, 9, 12, 5, 10][Math.floor(random() * 6)])
  const solution = {}
  let par = 0
  const delta = { [-n]: 1, 1: 2, [n]: 4, '-1': 8 }
  route.forEach((index, i) => {
    const entry = i ? delta[route[i - 1] - index] : 8
    const output = i === route.length - 1 ? 2 : delta[route[i + 1] - index]
    let mask = (solution[index] = entry | output)
    const turns = random() < [0.45, 0.27, 0.15, 0.13][stage] ? 0 : 1 + Math.floor(random() * 3)
    for (let j = 0; j < turns; j++) mask = rotate(mask)
    // Sluit de toevoer bij het begin. Er bestaat altijd minstens één zet.
    if (!i && mask & 8)
      do {
        mask = rotate(mask)
      } while (mask & 8)
    tiles[index] = mask
    par += Math.abs(adjustment(mask, solution[index]))
  })
  const stars = [0.23, 0.5, 0.77].map((f) => route[Math.round((route.length - 1) * f)])
  return { n, route, start: route[0], exit: route.at(-1), solution, tiles, stars, par }
}

// Draai de twee tandwielen in tegengestelde richting. Zowel de maker van
// het bord, de speler, de tip als 'Terug' gebruiken dezelfde beweging.
function pivot(tiles, pairs, index, dir) {
  tiles[index] = rotate(tiles[index], dir)
  const pair = pairs?.find((p) => p.includes(index))
  if (!pair) return
  const other = pair[0] === index ? pair[1] : pair[0]
  tiles[other] = rotate(tiles[other], -dir)
  return other
}

function correction(board, index) {
  const { tiles, solution, pairs } = board
  const pair = pairs?.find((p) => p.includes(index))
  if (!pair) return adjustment(tiles[index], solution[index])
  // Een recht stuk is na twee kwartslagen alweer goed. Controleer ook
  // het andere uiteinde voordat we een richting aanbevelen.
  for (const delta of [0, 1, -1, 2]) {
    const copy = tiles.slice()
    for (let i = 0; i < Math.abs(delta); i++) pivot(copy, pairs, index, Math.sign(delta))
    if (pair.every((i) => solution[i] === copy[i])) return delta
  }
  throw new Error('Tandwielen staan uit elkaar')
}

function cupPuzzle(level, index, random) {
  const board = puzzle(Math.min(3, index + (level === 3 ? 2 : 1)), random)
  const { route, solution, tiles } = board
  const inner = route.slice(1, -1)
  // Laat de kraan vrij en koppel bij voorkeur twee bochten ver uit elkaar.
  const corners = inner.filter((i) => ![5, 10].includes(solution[i]))
  const candidates = corners.length >= 4 ? corners : inner
  board.pairs = level === 1 ? [] : [[candidates[0], candidates.at(-1)]]
  if (level === 3) board.pairs.push([candidates[1], candidates.at(-2)])
  const free = inner.filter((i) => !board.pairs.some((pair) => pair.includes(i)))
  board.locked = level === 2 ? [] : [free[0], free.at(-1)]
  for (const i of board.locked) tiles[i] = solution[i]
  for (const [a, b] of board.pairs) {
    tiles[a] = solution[a]
    tiles[b] = solution[b]
    const dir = random() < 0.5 ? 1 : -1
    pivot(tiles, board.pairs, a, dir)
    if (index > 0 && corners.includes(a)) pivot(tiles, board.pairs, a, dir)
  }
  board.par = 0
  for (const i of route) {
    if (!board.pairs.some(([, b]) => b === i)) board.par += Math.abs(correction(board, i))
  }
  return board
}

// Volg wat er werkelijk is aangesloten, niet de gegenereerde oplossing.
// Een kortere alternatieve route mag het bad ook vullen.
export function flow(board) {
  const { tiles, n, start, exit } = board
  const wet = []
  let index = start
  let entry = 8
  let leak = { index: start, side: 8 }
  while (tiles[index] & entry && !wet.includes(index)) {
    wet.push(index)
    const out = tiles[index] ^ entry
    if (index === exit && out === 2) return { wet, filled: true, leak: null }
    leak = { index, side: out }
    index = next(index, out, n)
    entry = opposite[out]
  }
  return { wet, filled: false, leak }
}

export class Pool extends Round {
  constructor(...args) {
    super('zwembad', ...args)
    this.dir = 1
    this.reset()
  }
  reset() {
    this.board = this.level
      ? cupPuzzle(this.level, this.index, this.random())
      : puzzle(this.index, this.random())
    this.initial = this.board.tiles.slice()
    this.previous = null
    this.history = []
    this.helped = false
    this.restart()
  }
  restart() {
    if (this.phase !== 'ready') return
    if (this.history.length) {
      this.previous = { tiles: this.board.tiles, history: this.history, cursor: this.cursor }
    }
    this.board.tiles = this.initial.slice()
    this.cursor = this.board.start
    this.history = []
    this.hint = null
    this.blocked = null
    this.rotations = new Map()
    this.wet = []
    this.wetAt = []
    this.fill = 0
    this.updateFlow()
  }
  get overBudget() {
    return this.level === 3 && this.history.length > this.board.par
  }
  updateFlow() {
    const { wet, filled, leak } = flow(this.board)
    let delay = 0
    for (const i of wet) {
      if (!this.wet.includes(i)) this.wetAt[i] = this.time + (delay += 0.032)
    }
    this.wet = wet
    this.leak = leak
    this.stars = this.board.stars.filter((i) => wet.includes(i)).length
    this.connected = filled
    if (filled && this.stars === 3 && !this.overBudget) this.complete()
  }
  complete() {
    if (this.phase !== 'ready' || !this.connected) return
    if (this.level) {
      const earned = this.stars === 3 && !this.overBudget
      return this.finish(
        this.overBudget ? 'Te veel zetten' : earned ? 'Alle sterren!' : 'Ster gemist',
        earned,
        1.65,
      )
    }
    const bonus = !this.helped && this.history.length <= this.board.par
    this.finish(
      this.stars === 3 ? 'Alle sterren!' : 'Bad gevuld!',
      150 + 50 * this.stars + (bonus ? 50 : 0),
      1.65,
    )
  }
  turn(index, dir = this.dir) {
    if (this.phase !== 'ready' || !Number.isInteger(index) || !this.board.tiles[index]) return
    if (this.board.locked?.includes(index)) {
      this.cursor = this.blocked = index
      this.notify('locked')
      return
    }
    this.history.push([index, dir])
    this.apply(index, dir)
  }
  apply(index, dir) {
    this.previous = null
    this.hint = null
    this.blocked = null
    this.cursor = index
    const other = pivot(this.board.tiles, this.board.pairs, index, dir)
    this.rotations.set(index, { dir, time: this.time })
    if (other !== undefined) this.rotations.set(other, { dir: -dir, time: this.time })
    this.notify('turn')
    this.updateFlow()
  }
  undo() {
    if (this.phase !== 'ready') return
    this.blocked = null
    if (this.previous) {
      this.board.tiles = this.previous.tiles
      this.cursor = this.previous.cursor
      this.history = this.previous.history
      this.previous = this.hint = null
      this.updateFlow()
      return
    }
    if (!this.history.length) return
    const [index, dir] = this.history.pop()
    this.apply(index, -dir)
  }
  guide() {
    if (this.phase !== 'ready') return
    this.blocked = null
    const { route, solution, tiles } = this.board
    const index = route.find((i) => solution[i] !== tiles[i])
    if (index === undefined) return
    const delta = correction(this.board, index)
    this.hint = { index, delta }
    this.cursor = index
    this.dir = Math.sign(delta)
    this.helped = true
    this.notify('hint')
  }
  move(dt) {
    if (this.phase === 'feedback') this.fill = Math.min(1, this.fill + dt * 1.35)
  }
}
