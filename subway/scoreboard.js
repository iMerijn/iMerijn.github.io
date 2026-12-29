import { challengeHash, today, coinGoal, hoopGoal, dailyRecord, result, lessonLength, dailyLength } from './routes.js'

const el = (id) => document.getElementById(id)
const amount = (n) => Math.floor(n).toLocaleString('nl-NL')
export const format = (n) => amount(n) + ' m'
const stars = (n) => '★'.repeat(n) + '☆'.repeat(3 - n)
const dateLabel = (d) => new Date(d + 'T12:00Z').toLocaleDateString('nl-NL', {
  timeZone: 'Europe/Amsterdam', day: 'numeric', month: 'long',
})

function read(key) {
  try {
    return JSON.parse(localStorage.getItem('parkRun.' + key))
  } catch {
    return null
  }
}
function write(key, value) {
  try {
    localStorage.setItem('parkRun.' + key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
const number = (v) => Number.isSafeInteger(v) && v >= 0 ? v : 0
const best = () => number(read('best'))
const row = (title, score) => '<div class="stat"><span>' + title + '</span><b>' + score + '</b></div>'

export class ParkLog {
  constructor() {
    this.best = best()
    this.days = dailyRecord(read('days'))
    this.coins = number(read('coins'))
    this.streak = number(read('streak'))
    this.refresh()
  }

  refresh() {
    const score = this.days[today()]
    el('best').textContent = format(this.best)
    el('record').setAttribute('aria-label', 'Mijn records, ' + format(this.best))
    el('dayBadge').textContent = score?.stars ? stars(score.stars) : ''
  }

  intro(route, records) {
    const body = el('details')
    if (records) {
      el('heading').textContent = 'Mijn records'
      const days = Object.keys(this.days).sort().reverse().slice(0, 7)
      body.innerHTML = '<p>Ontsnap aan Tobi</p>' + row('Afstand', format(this.best)) +
        row('Munten in één rit', amount(this.coins)) + row('Stunts op rij', amount(this.streak)) +
        '<p>Laatste dagritten</p>' + (days.length ? days.map((d) => {
          const s = this.days[d]
          return row(dateLabel(d), s.stars ? stars(s.stars) + ' · ' + s.coins + ' munten' : format(s.meters))
        }).join('') : 'Speel je eerste dagrit om hier je score te zien.')
      return
    }
    if (route.kind === 'practice') {
      el('heading').textContent = 'Oefenbaan'
      body.innerHTML = '<p>Volg de pijlen en het muntspoor. Je rent op 70% snelheid. Na een botsing kun je gewoon door.</p>' +
        row('← →', 'Van baan wisselen') + row('↑', 'Springen') + row('↓', 'Glijden') +
        '<p>Na ' + format(lessonLength) + ' zie je hoe het ging. Je records blijven staan.</p>'
    } else if (route.kind === 'daily') {
      const old = this.days[route.date]
      el('heading').textContent = 'Dagrit'
      body.innerHTML = '<p>' + dateLabel(route.date) + ' · Iedereen rent hetzelfde parcours. Haal de finish en pak twee extra sterren in dezelfde rit.</p>' +
        row('★ Finish', format(dailyLength)) + row('★ Munten', coinGoal) + row('★ Gouden ringen', hoopGoal) +
        '<p>' + (old ? 'Jouw beste rit · ' + format(old.meters) + ' · ' + stars(old.stars) : 'Je mag zo vaak proberen als je wilt.') + '</p>'
    } else {
      el('heading').textContent = 'Versla de afstand'
      body.innerHTML = '<p>Een vriend daagt je uit. De schansen, bussen en munten staan op precies dezelfde plek.</p>' +
        row('Verder dan', format(route.target)) + '<p>Na afloop kun je jouw afstand terugsturen.</p>'
    }
  }

  finish(route, run) {
    const { meters, stars: count, coins, hoops } = result(run)
    el('score').textContent = format(meters)
    el('summary').textContent = coins + (coins === 1 ? ' munt' : ' munten') +
      (run.longest > 1 ? ' · ' + run.longest + ' stunts op rij' : '')
    let stored = true
    if (route.kind === 'practice') {
      el('heading').textContent = run.mistakes ? 'Oefenbaan gehaald!' : 'Foutloos!'
      el('reason').textContent = run.mistakes ? run.mistakes + (run.mistakes === 1 ? ' misser' : ' missers') +
        ' · Probeer het nog eens of daag Tobi uit.' : 'Je bent klaar voor Tobi.'
    } else if (route.kind === 'daily') {
      this.days = dailyRecord({ ...this.days, ...read('days') }, route.date, run)
      stored = write('days', this.days)
      const best = this.days[route.date]
      el('summary').textContent = coins + '/' + coinGoal + ' munten · ' + hoops + '/' + hoopGoal + ' ringen'
      if (run.finished) {
        el('heading').textContent = stars(count)
        el('reason').textContent = count === 3 ? 'Alle doelen gehaald!' :
          'Finish gehaald! ' + (coins < coinGoal ? 'Volg het muntspoor.' : 'Stuur na de trampoline naar de ring.')
      } else {
        el('score').textContent = meters + ' / ' + format(dailyLength)
        el('summary').textContent += ' · Beste ' + (best.stars ? stars(best.stars) : format(best.meters))
      }
    } else if (route.kind === 'race') {
      el('heading').textContent = meters > route.target ? 'Gewonnen!' : meters === route.target ? 'Gelijkspel!' : 'Net te kort!'
      el('summary').textContent += ' · Doel > ' + format(route.target)
    } else {
      this.best = Math.max(this.best, best())
      const improved = meters > this.best
      this.best = Math.max(meters, this.best)
      this.coins = Math.max(coins, this.coins, number(read('coins')))
      this.streak = Math.max(run.longest, this.streak, number(read('streak')))
      stored = write('best', this.best) && write('coins', this.coins) && write('streak', this.streak)
      el('summary').textContent += improved ? ' · Nieuw record!' : ' · Record ' + format(this.best)
    }
    if (!stored) el('summary').textContent += ' · Alleen deze sessie'
    this.refresh()
  }
}

export function invite(route, run) {
  const button = el('share')
  button.hidden = !['endless', 'race'].includes(route.kind)
  button.textContent = 'Daag een vriend uit'
  const url = location.origin + location.pathname + challengeHash(route, run.distance)
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(url)
      button.textContent = 'Link gekopieerd!'
    } catch {
      el('link').hidden = false
      el('link').value = url
      el('link').select()
    }
  }
}
