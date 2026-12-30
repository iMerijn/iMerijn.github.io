import { OfflineGame } from '../game/offline.js'

// Eén registratie per spel. Alleen een klik in dit venster mag een kopie maken.
// Afgeronde omvang in MB, inclusief de eigen gedeelde hulpbestanden per kopie.
const library = [
  ['games', 'dnssec-arcade', 'Arcade', './icon.svg', 'Startscherm', 1.1],
  ['sport', 'exit-sportdag', 'EXIT Sportdag', '/sport/trampoline.webp', 'Vier sporten', 0.7],
  ['subway', 'park-run', 'EXIT Park Run', './park.jpg', 'Drie banen', 0.8],
  ['gokken', 'brainrot-blackjack', 'Brainrot Blackjack', '/gokken/dealer.webp', 'Solo en lokaal', 0.4],
  ['game', 'quote-rush', 'Quote Rush', '/game/art/cover.webp', '36 levels', 5.1]
]

export function downloads() {
  const get = id => document.getElementById(id)
  const open = get('openDownloads')
  const box = get('downloads')
  const all = get('saveGames')
  const status = get('downloadStatus')
  const size = value => value.toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + ' MB'
  const rows = []
  let locked = false, checked = false

  const offline = () => navigator.onLine === false
  const needed = row => row.game.supported && (!row.game.enabled || row.game.outdated)
  function draw() {
    const saved = rows.filter(row => row.game.enabled).length
    const pending = rows.filter(needed)
    const busy = rows.find(row => row.game.busy)
    const supported = rows.some(row => row.game.supported)
    get('offlineBanner').hidden = !offline()
    get('savedCount').textContent = saved ? saved + '/5' : ''
    all.disabled = locked || !pending.length || offline()
    all.hidden = checked && (!supported || !pending.length)
    const estimate = pending.reduce((total, row) => total + row.mb, 0)
    all.textContent = saved ? 'Rest bewaren' : 'Alles bewaren'
    get('downloadSize').textContent = pending.length && !busy && checked && !offline() ? 'Circa ' + size(estimate) + ' te downloaden' : ''
    const count = saved + ' van ' + rows.length + ' bewaard'
    status.textContent = busy ? busy.title + ' · ' + busy.game.message :
      !checked ? 'Kopieën controleren…' :
      !supported ? 'Deze browser ondersteunt hier geen offlinekopieën.' :
      offline() ? count + ' · Je bent offline' :
      saved === rows.length && !pending.length ? 'Alles is offline beschikbaar!' : count
    for (const { game, save, play, remove, sub, row, detail } of rows) {
      const current = game.enabled && !game.outdated
      const msg = game.busy ? 'Bezig…' : !game.supported ? 'Niet beschikbaar' :
        game.enabled ? game.outdated ? 'Update beschikbaar' : 'Offline beschikbaar' :
        game.registered ? 'Kopie onvolledig' : detail
      row.classList.toggle('stored', game.enabled)
      sub.textContent = game.message && !game.busy && !current ? game.message : msg
      row.setAttribute('aria-busy', String(game.busy))
      save.disabled = locked || !game.supported || offline()
      save.hidden = current || !game.supported
      save.textContent = game.enabled ? 'Bijwerken' : game.registered ? 'Herstellen' : 'Bewaren'
      play.hidden = !game.enabled || (game.outdated && !offline())
      if (game.outdated && offline()) save.hidden = true
      save.setAttribute('aria-label', save.textContent + ' · ' + row.querySelector('strong').textContent)
      remove.hidden = !game.registered || !game.supported
      remove.disabled = locked
    }
  }

  async function check() {
    if (locked) return
    locked = true
    checked = false
    draw()
    try {
      await Promise.all(rows.map(({ game }) => {
        game.message = ''
        return game.check(false)
      }))
    } finally {
      checked = true
      locked = false
      draw()
    }
  }

  async function change(list, enable) {
    if (locked) return
    locked = true
    try {
      // Elke kopie kan afzonderlijk mislukken. Een tweede klik herhaalt alleen het ontbrekende deel.
      for (const row of list) {
        if (enable && offline()) break
        await row.game.toggle(enable)
      }
    } finally {
      locked = false
      draw()
      if (box.open && !box.contains(document.activeElement)) get('leaveDownloads').focus({ preventScroll: true })
    }
  }

  function build() {
    const version = new URL(import.meta.url).search
    for (const [id, prefix, title, art, info, mb] of library) {
      const row = get('downloadItem').content.firstElementChild.cloneNode(true)
      row.dataset.game = id
      const game = new OfflineGame(draw, prefix + '.offline.', '/' + id + '/')
      const sub = row.querySelector('small')
      const save = row.querySelector('.save')
      const play = row.querySelector('.play')
      const remove = row.querySelector('.remove')
      row.querySelector('strong').textContent = title
      row.querySelector('img').src = art + (art.startsWith('./') || id === 'sport' ? version : '')
      play.href = '/' + id + '/'
      play.textContent = id === 'games' ? 'Openen' : 'Spelen'
      play.setAttribute('aria-label', play.textContent + ' · ' + title)
      remove.setAttribute('aria-label', 'Offlinekopie van ' + title + ' verwijderen')
      const entry = { game, row, title, sub, save, play, remove, mb, detail: info + ' · ± ' + size(mb) }
      save.onclick = () => change([entry], true)
      remove.onclick = () => change([entry], false)
      rows.push(entry)
      get('downloadList').append(row)
    }
  }

  function close() {
    if (location.hash === '#offline') history.replaceState(null, '', location.pathname + location.search)
    box.close()
    open.focus({ preventScroll: true })
  }

  function route() {
    if (location.hash !== '#offline') {
      if (box.open) box.close()
      return
    }
    if (!rows.length) build()
    if (!box.open) box.showModal()
    check()
  }

  all.onclick = () => change(rows.filter(needed), true)
  get('leaveDownloads').onclick = close
  box.addEventListener('cancel', event => { event.preventDefault(); close() })
  box.addEventListener('click', event => {
    if (event.target !== box) return
    const r = box.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close()
  })
  open.hidden = false
  get('offlineBanner').hidden = !offline()
  window.addEventListener('hashchange', route)
  window.addEventListener('pageshow', event => { if (event.persisted) route() })
  window.addEventListener('online', draw)
  window.addEventListener('offline', draw)
  document.addEventListener('visibilitychange', () => { if (!document.hidden && box.open) check() })
  route()
}
