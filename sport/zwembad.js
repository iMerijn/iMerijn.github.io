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

// Volg wat er werkelijk is aangesloten, niet de gegenereerde oplossing.
// Een kortere alternatieve route mag het bad ook vullen.
export function flow(board) {
  const { tiles, n, start, exit } = board
  const wet = []
  let index = start
  let entry = 8
  while (tiles[index] & entry && !wet.includes(index)) {
    wet.push(index)
    const out = tiles[index] ^ entry
    if (index === exit && out === 2) return { wet, filled: true }
    index = next(index, out, n)
    entry = opposite[out]
  }
  return { wet, filled: false }
}

export class Pool extends Round {
  constructor(...args) {
    super('zwembad', ...args)
    this.dir = 1
    this.reset()
  }
  reset() {
    this.board = puzzle(this.index, this.random())
    this.cursor = this.board.start
    this.history = []
    this.hint = null
    this.helped = false
    this.fill = 0
    this.updateFlow()
  }
  updateFlow() {
    const { wet, filled } = flow(this.board)
    this.wet = wet
    this.stars = this.board.stars.filter((i) => wet.includes(i)).length
    this.connected = filled
    if (filled && this.stars === 3) this.complete()
  }
  complete() {
    if (this.phase !== 'ready' || !this.connected) return
    const bonus = !this.helped && this.history.length <= this.board.par
    this.finish(this.stars === 3 ? 'Alle sterren!' : 'Bad gevuld!', 150 + 50 * this.stars + (bonus ? 50 : 0), 1.65)
  }
  turn(index, dir = this.dir) {
    if (this.phase !== 'ready' || !Number.isInteger(index) || !this.board.tiles[index]) return
    this.hint = null
    this.cursor = index
    this.history.push([index, this.board.tiles[index]])
    this.board.tiles[index] = rotate(this.board.tiles[index], dir)
    this.notify('turn')
    this.updateFlow()
  }
  undo() {
    if (this.phase !== 'ready' || !this.history.length) return
    const [index, mask] = this.history.pop()
    this.hint = null
    this.board.tiles[index] = mask
    this.cursor = index
    this.notify('turn')
    this.updateFlow()
  }
  guide() {
    if (this.phase !== 'ready') return
    const { route, solution, tiles } = this.board
    const index = route.find((i) => solution[i] !== tiles[i])
    if (index === undefined) return
    const delta = adjustment(tiles[index], solution[index])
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
