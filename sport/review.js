import { sports } from './series.js'
import { starCount } from './beker.js'

// Korte terugkoppeling bij de eigen oefenpoging. De aanwijzingen volgen uit
// het spelverloop, ook als iemand wel scoort maar de bekeropdracht mist.
export function coach(g) {
  if (g.id === 'zwembad') {
    if (g.overBudget) return 'Begin bij de kraan. Herstel een omweg met Terug om zetten te sparen.'
    if (g.stars !== 3) return 'Laat de verbinding open en zoek een route langs de overgebleven sterren.'
    const moves = g.history.length
    const count = moves + (moves === 1 ? ' zet' : ' zetten')
    if (!g.level && g.helped) return count + '. Probeer het nog een keer zonder tip voor de zettenbonus.'
    if (moves > g.board.par) return count + '. Je kunt het ook in ' + g.board.par + '.'
    return 'Alle drie de sterren in ' + count + '.'
  }
  if (g.score) {
    if (g.id === 'trampoline' && !g.level && Math.round(g.angle) * g.target < g.request)
      return 'Houd de groene knop vast tot het gevraagde aantal salto’s voor de bonus.'
    if (g.id === 'voetbal' && !g.level && Math.hypot(g.x - g.star.x, g.y - g.star.y) > 0.43)
      return 'Je passeerde de keeper. Mik op de ster voor 100 extra punten.'
    if (g.id === 'basketbal' && !g.level && !g.collected)
      return 'Verplaats de boog door de ster voor 50 extra punten.'
    return 'Dat lukte! Probeer het ook in een hele ronde.'
  }
  if (g.id === 'trampoline') {
    if (g.waiting || g.reverse) return 'Houd vast tot de wissel en schuif meteen naar de andere kant.'
    return 'Kijk naar het groene vak op de balk. Laat los zodra de wijzer erin komt.'
  }
  if (g.id === 'voetbal') {
    if (g.outcome === 'save') return 'Wacht tot de keeper wegloopt van je mikpunt.'
    if (g.needsCurl) return 'Kies Links of Rechts en mik zo dat de ring groen wordt.'
    if (g.outcome === 'wall')
      return g.level === 3
        ? 'Laat los als de ring groen kleurt.'
        : 'Kies effect om de trainingspop te ontwijken.'
    if (g.outcome === 'goal')
      return g.gate
        ? 'Mik door de ring. Bij groen zit je goed.'
        : 'Mik op de ster en houd rekening met de vliegtijd.'
    return 'Verplaats het vizier iets meer naar binnen.'
  }
  if (g.made)
    return g.level === 1
      ? 'Vermijd de rand en het bord. Kijk of de stippellijn nergens stuitert.'
      : 'Mik iets verder zodat de bal via het bord in de ring valt.'
  if (g.moving) return 'Probeer met dezelfde boog op een ander moment te gooien.'
  if (g.touchedBoard) return 'Mik iets lager tegen het bord. Volg de gele stippen na de stuit.'
  if (g.touchedRim) return 'Een hogere boog geeft je meer ruimte om tussen de randen te gooien.'
  if (g.height < g.hoop.y + 0.3) return 'Maak de boog hoger met de pijl omhoog.'
  return g.short
    ? 'Maak de worp iets langer met de pijl naar rechts.'
    : 'Maak de worp korter met de pijl naar links.'
}

export function exercises(container, source, start) {
  const title = sports[source.id].unit
  const group = document.createElement('div')
  group.className = 'exercises'
  for (const [index, attempt] of source.attempts.entries()) {
    const button = document.createElement('button')
    const label = document.createElement('span')
    const number = document.createElement('b')
    const score = document.createElement('span')
    number.textContent = title + ' ' + (index + 1)
    label.textContent = attempt.text
    score.textContent = source.level ? starCount(attempt.points) : attempt.points + ' pt'
    if (attempt.points) score.className = 'made'
    button.append(number, label, score)
    button.onclick = () => start(index)
    group.append(button)
  }
  container.append(group)
}

export function attempts(container, game, player) {
  const turns = document.createElement('ol')
  turns.className = 'attempts'
  turns.setAttribute(
    'aria-label',
    (player ? 'Speler ' + player + ' · ' : '') + (game.level ? 'Sterren' : 'Punten') + ' per poging',
  )
  if (player) {
    const who = document.createElement('li')
    who.className = 'who'
    who.textContent = 'P' + player
    turns.append(who)
  }
  for (const [index, points] of game.results.entries()) {
    const number = document.createElement('li')
    number.textContent = game.level ? (points ? '★' : '–') : points
    number.className = points ? 'made' : ''
    number.setAttribute(
      'aria-label',
      sports[game.id].unit + ' ' + (index + 1) + ', ' + (game.level ? starCount(points) : points + ' punten'),
    )
    turns.append(number)
  }
  container.append(turns)
}
