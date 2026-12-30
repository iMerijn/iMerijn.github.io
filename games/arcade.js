// Only the games own their saves. Opening the arcade must also be safe
// while another tab has a run, a table or a listening session in progress.
import { downloads } from './downloads.js'
import { Scores, medal, medalNames } from '../sport/series.js'

const zone = 'Europe/Amsterdam'
const dayKey = new Intl.DateTimeFormat('sv-SE', { timeZone: zone })
const dayName = new Intl.DateTimeFormat('nl-NL', { timeZone: zone, weekday: 'long', month: 'long', day: 'numeric' })
const valid = n => Number.isSafeInteger(n) && n >= 0
const number = n => n.toLocaleString('nl-NL')
const list = a => Array.isArray(a) ? a : []
const games = ['raad', 'zin', 'echt', 'koebelheld', 'bingo', 'gotchi']

export function progress(read, date) {
  let available = true
  function get(key) {
    let raw
    try { raw = read(key) } catch { available = false }
    try { return JSON.parse(raw) ?? {} } catch { return {} }
  }

  const quote = get('quote-rush.v1')
  const run = quote.daily?.[date]
  const checkpoint = get('quote-rush.v1.day')
  const levels = list(quote.records).slice(0, 36).filter(r => valid(r?.score) && Number.isFinite(r?.time) && r.time >= 0)
  const stars = levels.reduce((s, l) => s + 1 + Number(l.clean === true) + Number(l.gems === true), 0)
  const cup = list(quote.cupBest).slice(0, 3).reduce((s, n) => s + (valid(n) && n <= 3 ? n : 0), 0)
  const park = get('parkRun.days')[date]
  const meters = get('parkRun.best')
  const blackjack = get('bj-profile')
  const deal = blackjack.day
  const table = get('bj-resume-daily').run
  const tour = list(blackjack.stars).slice(0, 18).reduce((s, n) => s + (valid(n) && n <= 3 ? n : 0), 0)
  const slop = get('slopify_kelder')
  const played = slop.speldag?.datum === date ? games.filter(id => list(slop.speldag.gespeeld).includes(id)).length : 0

  const result = [
    { done: valid(run?.score) && Number.isFinite(run?.time) && run.time >= 0 },
    { done: park?.meters === 600 && [1, 2, 3].includes(park.stars) },
    { done: deal?.date === date && valid(deal.best) },
    { done: played > 0 }
  ]
  if (result[0].done) result[0].label = number(run.score) + ' punten'
  else if (checkpoint.date === date && [1, 2].includes(checkpoint.position))
    result[0].label = 'Verder bij level ' + (checkpoint.position + 1)
  if (result[1].done) result[1].label = '600 m · ' + '★'.repeat(park.stars) + '☆'.repeat(3 - park.stars)
  else if (valid(park?.meters) && park.meters < 600) result[1].label = park.meters + ' van 600 m'
  if (result[2].done) result[2].label = number(deal.best) + ' nepcoins'
  else if (table?.kind === 'daily' && table.key === date && [1, 2, 3, 4, 5].includes(table.round))
    result[2].label = 'Verder bij hand ' + table.round
  if (played) result[3].label = played + ' van 6 gespeeld'

  const records = {
    rushRecord: stars || cup ? stars + '/108 sterren · Cup ' + cup + '/9' : '',
    parkRecord: valid(meters) && meters ? 'Afstandsrecord · ' + number(meters) + ' m' : '',
    cardRecord: valid(blackjack.xp) && (blackjack.xp || tour) ? number(blackjack.xp) + ' XP · Tour ' + tour + '/54' : '',
    slopRecord: valid(slop.tel?.spel) && slop.tel.spel ? 'Gespeelde rondes · ' + number(slop.tel.spel) : ''
  }
  return { available, result, records }
}

function arcade() {
  downloads()
  const byId = id => document.getElementById(id)
  const notice = byId('notice').textContent
  const steps = [...document.querySelectorAll('.challenges a')]
  const defaults = [...document.querySelectorAll('.stat, .challenges small')].map(e => [e, e.textContent])
  const sport = new Scores(() => localStorage)
  const activities = [...document.querySelectorAll('.activity')].map(link => {
    const stat = link.querySelector('span')
    return { link, id: link.hash.slice(1), stat, fallback: stat.textContent }
  })
  let updateExtras
  const share = byId('share')
  const copy = byId('copy')
  let summary = ''

  function update() {
    const now = new Date()
    const date = dayKey.format(now)
    const { available, records, result } = progress(key => localStorage.getItem(key), date)
    for (const [e, text] of defaults) e.textContent = text
    for (const [id, text] of Object.entries(records)) if (text) byId(id).textContent = text
    const cup = sport.summary(date)
    const stars = sport.cupTotal()
    byId('cupStand').textContent = stars ? stars + '/36 ★' : '12 levels'
    byId('cupStand').setAttribute('aria-busy','false')
    byId('sportStand').textContent = cup.count ? 'Vierkamp · ' + cup.medals + '/12 ★' : 'Mijn vierkamp'
    for (const { id, stat, fallback, link } of activities) {
      const row = cup.rows.find(r => r.id === id)
      const played = row?.today != null
      link.classList.toggle('played', played)
      const rank = played ? medal(id, row.today) : 0
      stat.textContent = played ? (rank ? medalNames[rank] : 'Gespeeld') + ' · ' + number(row.today) + ' pt' : fallback
    }
    byId('today').textContent = dayName.format(now)
    byId('today').dateTime = date
    const completed = result.filter(r => r.done).length
    byId('progress').textContent = available ? completed + ' / 4 gehaald' : ''
    byId('jumpCount').textContent = available ? completed + '/4' : ''
    byId('notice').textContent = available ? notice : 'Deze browser blokkeert opslag. Je kunt spelen, maar de dagkaart kan je voortgang niet lezen.'
    for (const [index, node] of steps.entries()) {
      const entry = result[index]
      node.classList.toggle('done', entry.done)
      node.querySelector('i').textContent = entry.done ? '✓' : index + 1
      if (entry.label) node.querySelector('small').textContent = entry.label
      // De linktekst bevat het nummer en de actuele opdracht al.
      if (entry.done) node.setAttribute('aria-description', 'Gehaald')
      else node.removeAttribute('aria-description')
    }
    byId('victory').hidden = completed !== 4
    updateExtras?.(date, result, available)
    const text = completed === 4 ? ['DNSSEC Arcade · ' + date + ' · 4/4 gehaald!',
      ...steps.map((el, i) => el.querySelector('span').firstChild.textContent + ' · ' + result[i].label),
      location.origin + location.pathname].join('\n') : ''
    if (text !== summary) {
      copy.hidden = true
      share.textContent = 'Kopieer score'
      summary = text
    }
  }

  share.onclick = async () => {
    try {
      await navigator.clipboard.writeText(summary)
      share.textContent = 'Gekopieerd!'
    } catch {
      copy.value = summary
      copy.hidden = false
      copy.focus()
      copy.select()
      share.textContent = 'Kopieer de selectie'
    }
  }
  // De bekerstand en dagkaart zijn ook bruikbaar wanneer de uitgebreide
  // catalogus (inclusief speldata van andere pagina's) traag of onbereikbaar is.
  update()
  const open = byId('openFinder')
  open.hidden = false
  byId('gameCount').textContent = 'Laden…'
  import('./zoeker.js').then(({ finder, tracker }) => {
    finder()
    updateExtras = tracker(update)
    update()
  }, () => {
    byId('gameCount').textContent = 'Opnieuw laden'
    open.onclick = event => {
      event.preventDefault()
      location.reload()
    }
  })
  window.addEventListener('pageshow', update)
  window.addEventListener('storage', update)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) update() })
  setInterval(() => {
    if (!document.hidden && byId('today').dateTime !== dayKey.format(new Date())) update()
  }, 15000)
}

if (typeof document !== 'undefined') arcade()
