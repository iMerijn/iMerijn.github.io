import { newDuel, nextLeg, finishLeg, duelScore, readDuel } from './duel.js'

const el = id => document.getElementById(id)
const storageKey = 'parkRun.duel'
const choices = [
  ['short', 'Sprint', '1 × 300 m'],
  ['long', 'Lang', '1 × 600 m'],
  ['series', 'Toernooi', '3 rondes'],
]

function save(duel) {
  try {
    if (!duel || !nextLeg(duel) || !duel.turns.length) sessionStorage.removeItem(storageKey)
    else sessionStorage.setItem(storageKey, JSON.stringify(duel))
    return true
  } catch { return false }
}

function load() {
  try { return readDuel(JSON.parse(sessionStorage.getItem(storageKey))) }
  catch { return null }
}

const stat = (name, value) => `<div class="stat"><span>${name}</span><b>${value}</b></div>`
const display = turn => turn ? `${turn.meters} m · ${turn.coins} ★ · ${turn.hoops} ◎` : 'Nog aan de beurt'
const winnerText = won => won ? 'Speler ' + won + ' wint!' : 'Gelijkspel!'

export class ParkDuel {
  match = load()
  selected = this.match?.kind || 'short'
  stored = true

  open() {
    if (this.match?.turns.length && nextLeg(this.match)) return this.summary()
    this.match = null
    el('heading').textContent = 'Parkduel'
    el('details').innerHTML = `<p>Speel om de beurt op één scherm. Wie komt het verst op hetzelfde parcours?</p>
      <div class="duel-choices" role="group" aria-label="Kies een duel">
        ${choices.map(([kind, name, length]) => `<button type="button" data-duel="${kind}" aria-pressed="${this.selected === kind}">
          <strong>${name}</strong><span>${length}</span></button>`).join('')}
      </div>
      <p id="duel-note"></p>
      <p class="duel-rule">Bij gelijke afstand tellen eerst de munten ★ en daarna de ringen ◎. Solorecords blijven apart.</p>`
    const buttons = el('details').querySelectorAll('[data-duel]')
    const choose = kind => {
      this.selected = kind
      for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.duel === kind)
      el('duel-note').textContent = kind === 'series'
        ? 'Loop 300, 450 en 600 meter. Wissel per ronde wie begint. Elke gewonnen ronde is één punt.'
        : 'Speler 1 begint. Na de eerste rit geef je het toestel door aan speler 2.'
    }
    for (const b of buttons) b.onclick = () => choose(b.dataset.duel)
    choose(this.selected)
    el('action').textContent = 'Start speler 1'
  }

  start() {
    if (!this.match || !nextLeg(this.match)) {
      this.match = newDuel(this.selected)
      this.stored = true
    }
    return nextLeg(this.match)
  }

  finish(run) {
    this.match = finishLeg(this.match, run)
    this.stored = save(this.match)
    this.summary()
  }

  summary() {
    const { points, rounds, won } = duelScore(this.match)
    const next = nextLeg(this.match)
    const last = rounds.at(-1)
    const title = won !== null ? winnerText(won) : next.rival ? 'Geef door!' :
      last.won ? 'Punt voor speler ' + last.won : 'Ronde gelijk'
    el('heading').textContent = title
    const score = this.match.kind === 'series'
      ? `<p class="duel-stand">Speler 1 <strong>${points[0]} – ${points[1]}</strong> Speler 2</p>` : ''
    const result = (r, i) => `<div class="duel-comparison">
      ${this.match.kind === 'series' ? `<small>Ronde ${i + 1}${r.won === null ? '' : r.won ? ' · speler ' + r.won + ' wint' : ' · gelijk'}</small>` : ''}
      ${stat('Speler 1', display(r.one))}${stat('Speler 2', display(r.two))}</div>`
    const body = el('details')
    body.innerHTML = score + (next ? result(last, rounds.length - 1) : rounds.map(result).join('')) +
      `<p class="duel-rule">Afstand · munten ★ · ringen ◎</p>` +
      (next ? `<p>Ronde ${next.round}/${next.total} · ${next.end} m. ${next.rival ? 'Probeer de eerste rit te verslaan.' : 'Een nieuw parcours. Speler ' + next.player + ' begint.'}</p>` : '') +
      (next && !this.stored ? '<small>Hervatten na herladen is niet beschikbaar.</small>' : '')
    el('action').textContent = next ? 'Start speler ' + next.player : 'Revanche'
    el('padChoice').hidden = !next
    el('arcade').hidden = !!next
    const change = el('duel-change')
    change.hidden = false
    change.textContent = next ? 'Duel opgeven' : 'Ander duel'
    change.onclick = () => {
      if (next && !confirm('Dit duel opgeven? De gespeelde beurten gaan verloren.')) return
      change.hidden = true
      el('arcade').hidden = true
      el('padChoice').hidden = false
      this.match = null
      save(null)
      this.open()
      el('action').focus({ preventScroll: true })
      el('panel').scrollTop = 0
    }
  }
}
