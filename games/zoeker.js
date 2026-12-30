import { groups, catalog, players, duration, filterGames, bonus, weekData } from './spellen.js'

const byId = id => document.getElementById(id)
const pick = games => location.assign(games[Math.floor(Math.random() * games.length)].href)
const svg = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'

export function finder() {
  const box = byId('finder')
  const term = byId('term')
  const pinned = byId('pinned')
  const group = byId('series')
  const people = byId('people')
  const time = byId('duration')
  const shuffle = byId('shuffle')
  const clear = byId('allGames')
  const empty = byId('noGames')
  const list = byId('results')
  const save = DnsSite.bookmarks('dnssec.games', render)
  let filtered = [], saved = false

  for (const [k, [title]] of Object.entries(groups)) group.add(new Option(title, k))
  const rows = catalog.map(game => {
    const row = document.createElement('li')
    row.className = game.group
    const a = document.createElement('a')
    a.href = game.href
    a.innerHTML = '<small></small><strong></strong><span></span><b></b>'
    a.children[0].textContent = game.series
    a.children[1].textContent = game.name
    a.children[2].textContent = game.text
    a.children[3].textContent = players[game.who] + ' · ' + duration[game.time]
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.innerHTML = svg('star')
    btn.onclick = () => {
      save.toggle(game.href)
      if (row.hidden) pinned.focus()
    }
    row.append(a, btn)
    list.append(row)
    return { row, btn, game }
  })

  function render() {
    filtered = filterGames({ player: people.value, time: time.value, group: group.value, saved }, DnsSite.match(term.value), save.has)
    let pins = 0
    for (const { row, btn, game } of rows) {
      row.hidden = !filtered.includes(game)
      const favorite = save.has(game.href)
      if (favorite) pins++
      btn.setAttribute('aria-pressed', String(favorite))
      btn.title = game.name + (favorite ? ' uit Bewaard halen' : ' bewaren')
      btn.setAttribute('aria-label', btn.title)
    }
    byId('temporary').hidden = save.persistent
    byId('found').textContent = filtered.length + (filtered.length === 1 ? ' keuze' : ' keuzes')
    byId('gameCount').textContent = pins ? pins + ' bewaard' : catalog.length + ' keuzes'
    pinned.querySelector('span').textContent = pins || ''
    pinned.setAttribute('aria-pressed', String(saved))
    empty.textContent = saved && !pins ? 'Gebruik de ster bij een spel om het hier terug te vinden.' : 'Niets gevonden. Probeer minder filters of een ander woord.'
    empty.hidden = !!filtered.length
    shuffle.disabled = !filtered.length
    clear.disabled = !term.value && !people.value && !time.value && !group.value && !saved
  }
  function filter() {
    list.scrollTop = 0
    box.scrollTop = 0
    render()
  }
  function open() {
    if (!box.open) {
      box.showModal()
      if (matchMedia('(pointer: fine)').matches) term.focus()
      else byId('leaveFinder').focus({ preventScroll: true })
    }
  }
  function route() {
    if (location.hash === '#bewaard') {
      saved = true
      filter()
      open()
    } else if (location.hash === '#spelzoeker') open()
    else if (box.open) box.close()
  }
  function toggleSaved(value) {
    saved = value
    if (!saved && location.hash === '#bewaard') history.replaceState(null, '', '#spelzoeker')
  }
  pinned.onclick = () => { toggleSaved(!saved); filter() }
  clear.onclick = () => {
    toggleSaved(false)
    people.value = time.value = group.value = term.value = ''
    filter()
    term.focus()
  }
  for (const control of [people, time, group]) control.addEventListener('change', filter)
  term.addEventListener('input', filter)
  shuffle.onclick = () => pick(filtered)
  byId('surprise').onclick = () => pick(catalog)
  function close() {
    // De browser stelt het close-event uit. Wis de route voor het sluiten,
    // zodat onmiddellijk herladen ook de spelzoeker gesloten laat.
    if (['#spelzoeker', '#bewaard'].includes(location.hash)) history.replaceState(null, '', location.pathname + location.search)
    box.close()
    byId('openFinder').focus({ preventScroll: true })
  }
  byId('leaveFinder').onclick = close
  box.addEventListener('cancel', event => { event.preventDefault(); close() })
  box.addEventListener('click', event => {
    if (event.target !== box) return
    const r = box.getBoundingClientRect()
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) close()
  })
  document.addEventListener('keydown', event => {
    if (document.querySelector('#downloads[open]') || event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey || event.target.matches('input,textarea,select')) return
    event.preventDefault()
    if (!box.open) location.hash = 'spelzoeker'
    open()
    term.focus()
  })
  window.addEventListener('hashchange', route)
  window.addEventListener('pageshow', route)
  byId('openFinder').hidden = byId('surprise').hidden = false
  render()
  route()
}

const store = 'dnssec.arcade.week'
const calendar = new Intl.DateTimeFormat('nl-NL', { weekday: 'short', day: 'numeric', timeZone: 'UTC' })
export function tracker(update) {
  const details = byId('week')
  const keep = byId('keepWeek')
  const hints = [...document.querySelectorAll('.featured small:not(#gameCount)')].map(e => [e, e.textContent])
  keep.onchange = () => {
    try {
      if (keep.checked) localStorage.removeItem(store)
      else localStorage.setItem(store, 'off')
    } catch { details.hidden = true }
    update()
  }
  return (date, result, available) => {
    const labels = bonus(key => localStorage.getItem(key), key => sessionStorage.getItem(key), date, SlopTrio.opdracht(date))
    for (const [e, fallback] of hints) e.textContent = labels[e.id] || fallback
    details.hidden = !available
    if (!available) return
    try {
      const raw = localStorage.getItem(store)
      keep.checked = raw !== 'off'
      const { rows, json } = weekData(raw, date, result)
      if (keep.checked && (raw || json !== '{}') && raw !== json) localStorage.setItem(store, json)
      byId('weekTotal').textContent = keep.checked ? rows.reduce((acc, r) => acc + r.n, 0) + ' / 28 vinkjes' : 'Uit'
      byId('days').hidden = !keep.checked
      const names = document.querySelectorAll('.challenges span')
      byId('days').replaceChildren(...rows.map(({ key, mask, n }) => {
        const li = document.createElement('li')
        const text = calendar.format(new Date(key))
        const namesDone = [...names].filter((_, i) => mask[i] === '1').map(el => el.firstChild.textContent)
        li.title = text + (n ? ' · ' + namesDone.join(', ') : ' · Geen vinkjes bewaard')
        li.setAttribute('aria-label', li.title)
        li.className = n === 4 ? 'full' : ''
        const label = document.createElement('time')
        label.dateTime = key
        label.textContent = text
        li.append(label)
        const bars = document.createElement('div')
        for (const bit of mask) {
          const block = document.createElement('i')
          if (bit === '1') block.className = 'filled'
          bars.append(block)
        }
        li.append(bars, n + '/4')
        return li
      }))
    } catch {
      details.hidden = true
    }
  }
}
