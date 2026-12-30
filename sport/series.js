// De datum is ook de sleutel van de vierkamp. Een lopend duel houdt zijn
// oorspronkelijke opgaven, óók als de tweede speler na middernacht begint.
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' })
export const day = (date = new Date()) => calendar.format(date)
export const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
export const key = 'exit-sportdag.v1'
export const sports = {
  trampoline: {
    title: 'Salto Show',
    equipment: 'Trampoline',
    stages: 6,
    unit: 'Sprong',
    goals: [300, 900, 1450],
    tip: 'Houd links of rechts vast. Laat los in het groene vak.',
    rules: [
      'Houd de linker- of rechterhelft van het veld of een knop vast. Laat bij het piepje los als de wijzer in het groene vak komt.',
      'Kies de richting boven in beeld en haal minstens het gevraagde aantal salto’s voor de bonus. Een goede landing levert een hogere sprong op.',
      'Krijg 100 punten per salto, 50 voor de opdracht, 50 voor een perfecte landing en tot 100 extra voor je reeks.',
    ],
    keys: 'Houd ← of → vast. Spatie draait rechtsom.',
  },
  voetbal: {
    title: 'Doelstrijd',
    equipment: 'Voetbaldoel',
    stages: 7,
    unit: 'Schot',
    goals: [300, 800, 1250],
    tip: 'Tik in het doel. Mik op de ster en ontwijk de keeper.',
    rules: [
      'Tik in het doel om te schieten. Houd vast en verschuif je vizier om preciezer te mikken. Laat los voor het schot.',
      'De keeper loopt en springt. Kies links of rechts voor een boog om de trainingspop. Een oranje kruis betekent dat de pop je schot blokkeert.',
      'Een doelpunt is 100 punten waard. Raak de ster voor 100 extra. Elke treffer op rij geeft 25 punten meer, tot 100 extra.',
    ],
    keys: 'Mik met de pijltjes, schiet met spatie. Kies effect met A, S en D.',
  },
  basketbal: {
    title: 'Basket Blitz',
    equipment: 'Basketbalring',
    stages: 7,
    unit: 'Worp',
    goals: [200, 600, 1100],
    tip: 'Versleep de stippellijn. Gooi de bal door de ring.',
    rules: [
      'Sleep over het veld om de boog hoger, lager, langer of korter te maken. Tik daarna op Gooi. Gele stippen tonen de stuit via het bord.',
      'Mik iets boven de voorkant van de ring. Probeer ook eens via het bord te scoren. De wind wisselt per worp en zit al in de stippellijn.',
      'Een raak schot is 100 punten waard. Verdien 50 extra voor een zuivere worp of een score via het bord, 50 voor de ster en tot 100 extra voor je reeks.',
    ],
    keys: 'Stel de boog in met de pijltjes en gooi met spatie.',
  },
  zwembad: {
    title: 'Waterwissel',
    equipment: 'Zwembad',
    stages: 4,
    unit: 'Puzzel',
    goals: [600, 1000, 1300],
    tip: 'Draai de buizen en leid het water naar het zwembad.',
    rules: [
      'Tik om een buis een kwartslag te draaien. Maak één waterdichte route van de kraan links naar de afvoer rechts. Losse buizen mogen blijven liggen.',
      'Wissel de draairichting met de pijl. Tip laat zien welke buis je kunt draaien. Met Terug herstel je de vorige zet, ook als je de hele puzzel opnieuw begon.',
      'Verdien 150 punten per gevuld bad en 50 per ster op je route. Binnen het aantal zetten krijg je 50 extra. Een tip kost die bonus.',
    ],
    keys: 'Kies een buis met de pijltjes. Spatie draait de buis, Shift + spatie draait terug. Z maakt een zet ongedaan.',
  },
}
export const ids = Object.keys(sports)
export const medal = (id, score) => sports[id].goals.filter((goal) => score >= goal).length
export const medalNames = ['Geen medaille', 'Brons', 'Zilver', 'Goud']

// Een gedeelde link beschrijft alleen de reeks en een optioneel streefgetal.
// Nooit een score uit een URL als eigen spelresultaat opslaan.
export function matchLink(hash) {
  const [name, seed, score, ...extra] = hash.slice(1).split('/')
  if (!ids.includes(name)) return {}
  const basic = { id: name }
  if (!seed || extra.length) return basic
  if (seed === 'beker' && /^[123]$/.test(score)) return { id: name, level: Number(score) }
  const serial = /^r\d{6}$/.test(seed)
  if (!serial) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(seed)) return basic
    const date = new Date(seed + 'T12:00:00Z')
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== seed) return basic
  }
  if (score === undefined) return { id: name, seed }
  const target = Number(score)
  const max = { trampoline: 2550, voetbal: 1850, basketbal: 1850, zwembad: 1400 }
  if (!/^\d{1,4}$/.test(score) || target > max[name] || target % 25) return basic
  return { id: name, seed, target }
}

export function newSeries(id, previous) {
  let seed = 'r' + String(Math.floor(Math.random() * 1e6)).padStart(6, '0')
  if (seed === previous) seed = 'r' + String((Number(seed.slice(1)) + 1) % 1e6).padStart(6, '0')
  return '#' + id + '/' + seed
}

export function random(label) {
  let n = 0x811c9dc5
  for (const char of label) n = Math.imul(n ^ char.charCodeAt(0), 0x01000193)
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}

export class Round {
  constructor(id, date, notify = () => {}, level = 0) {
    this.id = id
    this.date = date
    this.notify = notify
    this.level = level
    this.index = 0
    this.chain = 0
    this.score = 0
    this.results = []
    this.attempts = []
    this.practice = false
    this.phase = 'ready'
    this.time = 0
  }
  random() {
    return random(this.id + '/' + this.date + '/' + this.index)
  }
  get number() {
    return this.index + 1
  }
  get stages() {
    return this.level ? 3 : sports[this.id].stages
  }
  // Een oefenpoging krijgt een eigen simulatie. Begin met exact dezelfde
  // opgave, spronghoogte en richtinstelling als in de voltooide ronde.
  rehearse(index) {
    if (this.phase !== 'done' || this.practice || !Number.isInteger(index) || !this.attempts[index])
      return null
    const round = new this.constructor(this.date, this.notify, this.level)
    round.practice = true
    round.index = index
    const { chain, aim } = this.attempts[index]
    round.chain = chain
    round.reset()
    if (aim) round.restoreAim(aim)
    return round
  }
  finish(text, points, delay = 1.15) {
    if (this.phase === 'done' || this.phase === 'feedback') return
    const chain = this.chain
    // De puzzels hebben een eigen zettenbonus. Een gemiste sportpoging
    // onderbreekt de reeks maar neemt eerder verdiende punten nooit af.
    if (this.level) points = Number(points > 0)
    else if (this.id !== 'zwembad') {
      if (points) {
        points += Math.min(this.chain, 4) * 25
        this.chain++
      } else this.chain = 0
    }
    this.score += points
    this.results.push(points)
    this.attempts.push({ text, points, chain, aim: this.saveAim?.() })
    this.phase = 'feedback'
    this.wait = delay
    this.notify('result', { text, points })
  }
  update(dt) {
    if (this.phase === 'done') return
    this.time += dt
    this.move(dt)
    if (this.phase !== 'feedback') return
    this.wait -= dt
    if (this.wait > 0) return
    if (this.practice || this.relay || this.number === this.stages) {
      this.phase = 'done'
      return
    }
    this.index++
    this.phase = 'ready'
    this.time = 0
    this.reset()
    this.notify('ready')
  }
}

// Elk onderdeel heeft een eigen sleutel. Twee open spellen kunnen elkaar
// daardoor niet overschrijven. Bewaar alleen een record en de laatste dag.
export function readScore(raw, date) {
  const valid = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 10000
  try {
    const data = JSON.parse(raw)
    if (valid(data?.best))
      return {
        best: data.best,
        today: data.date === date && valid(data.score) && data.score <= data.best ? data.score : null,
      }
  } catch {
    /* beschadigde spelstand */
  }
  return { best: null, today: null }
}

export class Scores {
  constructor(storage) {
    this.storage = storage
    this.offline = false
    this.memory = {}
  }
  read(id) {
    if (!this.offline) {
      try {
        this.memory[id] = this.storage().getItem(key + '.' + id)
      } catch {
        this.offline = true
      }
    }
    return this.memory[id]
  }
  write(id, value) {
    this.memory[id] = value
    if (!this.offline) {
      try {
        this.storage().setItem(key + '.' + id, value)
      } catch {
        this.offline = true
      }
    }
  }
  get(id, date) {
    return readScore(this.read(id), date)
  }
  save(id, date, points, now = day()) {
    const previous = this.get(id, now)
    const best = Math.max(previous.best ?? 0, points)
    const score = now === date ? Math.max(previous.today ?? 0, points) : previous.today
    this.write(id, JSON.stringify({ best, date: now, score }))
    return points > (previous.best ?? 0)
  }
  stars(id, level) {
    const raw = this.read('cup.' + id + '.' + level)
    return /^[1-3]$/.test(raw) ? Number(raw) : 0
  }
  earn(id, level, stars) {
    const prev = this.stars(id, level)
    if (!Number.isInteger(stars) || stars <= prev || stars > 3) return 0
    this.write('cup.' + id + '.' + level, String(stars))
    return stars - prev
  }
  cupTotal() {
    return ids.reduce((total, id) => total + this.stars(id, 1) + this.stars(id, 2) + this.stars(id, 3), 0)
  }
  summary(date) {
    const rows = ids.map((id) => ({ id, ...this.get(id, date) }))
    const played = rows.filter((row) => row.today !== null)
    return {
      rows,
      count: played.length,
      medals: played.reduce((sum, row) => sum + medal(row.id, row.today), 0),
      next: rows.find((row) => row.today === null)?.id,
    }
  }
}
