import { ids, sports } from './series.js'

// Elk level heeft drie vaste opdrachten. Solo en duel gebruiken dezelfde reeks.
export const events = {
  trampoline: [
    [
      'Op commando',
      'Draai precies het gevraagde aantal salto’s.',
      'De groene zone hoort bij je opdracht. Laat de knop los zodra de wijzer daar komt. Een extra salto telt hier als misser.',
    ],
    [
      'De wissel',
      'Draai één salto en wissel bij geel van kant.',
      'Houd de groene knop vast tot de robot stopt met draaien. Schuif dan naar de andere knop of gebruik de andere pijl. Laat los in het groene vak.',
    ],
    [
      'Drie op rij',
      'Maak drie salto’s in één sprong. Wissel bij geel.',
      'Tik eerst de aangegeven kant aan en houd vast. Schuif bij de wissel over het midden of gebruik de andere pijl. Kijk hoeveel salto’s je nog moet maken.',
    ],
  ],
  voetbal: [
    [
      'Sterspeler',
      'Raak de ster en passeer de keeper.',
      'Mik iets vóór de bewegende ster. De bal doet er iets minder dan een seconde over om het doel te bereiken.',
    ],
    [
      'Door de ring',
      'Krul de bal door de ring en scoor.',
      'Kies Links of Rechts. Alleen een schot met effect telt. Versleep je vizier in het doel totdat de ring groen kleurt. Let ook op de keeper.',
    ],
    [
      'In beweging',
      'Schiet door de schuivende ring en scoor.',
      'De stippelcirkel laat zien waar de ring straks is. Houd vast om te mikken en laat los bij groen, als de keeper wegloopt.',
    ],
  ],
  basketbal: [
    [
      'Loepzuiver',
      'Scoor zonder de rand of het bord te raken.',
      'De kleine cirkel toont een botsing. Pas de boog aan tot de stippellijn precies in het net eindigt.',
    ],
    [
      'Via het bord',
      'Laat de bal eerst tegen het bord stuiten.',
      'Mik boven de ring, tegen het bord. De gele stippen moeten in het net eindigen. De bal mag ook de rand raken.',
    ],
    [
      'Op en neer',
      'Scoor terwijl de basket op en neer beweegt.',
      'De pijl naast de ring geeft de richting aan. De stippen bewegen mee en laten zien waar de bal komt als je nu gooit.',
    ],
  ],
  zwembad: [
    [
      'Onder slot',
      'Leid het water langs alle sterren. De slotjes zitten vast.',
      'Buizen met een slot kun je niet draaien. Werk vanaf de kraan of vanaf zo’n vaste buis naar de drie sterren.',
    ],
    [
      'Tandwielen',
      'Pak alle sterren. De twee A’s draaien samen.',
      'Een draai aan A draait de andere A de tegenovergestelde kant op. Met Terug draai je ze allebei weer terug.',
    ],
    [
      'Meesterzet',
      'Pak alle sterren binnen het aantal zetten.',
      'Je hebt twee paren en vaste buizen. A draait samen met A en B met B. Maak een zet ongedaan of herstel het bord als je over de limiet gaat.',
    ],
  ],
}

export const cupLink = (id, level) => '#' + id + '/beker/' + level
export const cupSeed = (level) => 'beker' + level
export const starCount = (n) => n + (n === 1 ? ' ster' : ' sterren')

export function stars(n, total = 3) {
  const group = document.createElement('span')
  group.className = 'stars'
  group.setAttribute('role', 'img')
  group.setAttribute('aria-label', n + ' van ' + total + ' sterren')
  for (let i = 0; i < total; i++) {
    const star = document.createElement('span')
    star.textContent = '★'
    star.className = i < n ? 'earned' : 'empty'
    group.append(star)
  }
  return group
}

export function cupMenu(scores) {
  const list = document.getElementById('events')
  if (!list.childElementCount) {
    for (const id of ids) {
      const col = document.createElement('section')
      const title = document.createElement('h2')
      const art = document.querySelector('#library a[href="#' + id + '"] img').cloneNode()
      title.textContent = sports[id].title
      col.append(art, title)
      for (const [i, [name]] of events[id].entries()) {
        const a = document.createElement('a')
        const num = document.createElement('b')
        num.textContent = i + 1
        a.href = cupLink(id, i + 1)
        a.append(num, name, stars(0))
        col.append(a)
      }
      list.append(col)
    }
  }
  for (const id of ids) {
    events[id].forEach(([name], i) => {
      const level = i + 1
      const link = list.querySelector('a[href="' + cupLink(id, level) + '"]')
      const n = scores.stars(id, level)
      link.classList.toggle('perfect', n === 3)
      link.querySelector('.stars').replaceWith(stars(n))
      link.setAttribute(
        'aria-label',
        sports[id].title + ' · Level ' + level + ' · ' + name + ' · ' + starCount(n),
      )
    })
  }
  const total = scores.cupTotal()
  document.getElementById('cupTotal').textContent = total + ' / 36'
  document.getElementById('won').hidden = total < 36
}
