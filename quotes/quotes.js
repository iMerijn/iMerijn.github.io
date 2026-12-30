import { Reader, parseQuotes, dayQuote, changeVote, similar } from './collectie.js'
import { celebrateFromCounter } from './feest.js'

const el = id => document.getElementById(id)
const reader = new Reader()
const collection = el('library')
const saved = DnsSite.bookmarks('dnssec.quotes', showBookmarks)
const voting = new Set()
let db, scores, filter = 'all', loading = false, firstLoad = true
let votes = {}, resetReady = false, storageAvailable = true
const notice = text => { el('notice').textContent = text }

try {
    const ref = new URL(document.referrer)
    if (ref.origin === location.origin && ref.pathname === '/overzicht/') document.querySelector('.back-link').href = '/overzicht/'
} catch {}

function localVotes() {
    if (!storageAvailable) return
    try {
        const value = JSON.parse(localStorage.getItem('my_votes') || '{}')
        votes = value && typeof value === 'object' && !Array.isArray(value) ? value : {}
    } catch { storageAvailable = false }
}

function showScore() {
    const item = reader.current
    const key = item?.key
    const values = scores?.[key]
    const score = el('score-display')
    score.textContent = scores ? values?.total || 0 : '–'
    score.className = values?.total > 0 ? 'positive' : values?.total < 0 ? 'negative' : ''
    el('up-count').textContent = scores ? values?.ups || 0 : '–'
    el('down-count').textContent = scores ? values?.downs || 0 : '–'
    for (const [id, value] of [['upvote-btn', 1], ['downvote-btn', -1]]) {
        const button = el(id)
        const name = value === 1 ? 'Positief stemmen' : 'Negatief stemmen'
        const count = button.querySelector('span').textContent
        button.setAttribute('aria-label', name + ' · ' + count)
        button.disabled = !item || !scores || !resetReady || voting.has(key)
        button.setAttribute('aria-pressed', String(votes[key]?.myVote === value))
    }
    const best = scores && reader.list.reduce((max, row) => Math.max(max, scores[row.key]?.ups || 0), 0)
    el('crown').hidden = !(best && values?.ups === best)
    el('scoreboard-btn').disabled = !scores || !reader.list.length
}

function showBookmarks() {
    const active = saved.has(reader.current?.id)
    const total = reader.list.filter(q => saved.has(q.id)).length
    el('save-btn').setAttribute('aria-pressed', String(active))
    el('save-btn').querySelector('span').textContent = active ? 'Bewaard' : 'Bewaar'
    el('saved-count').textContent = total || ''
    if (collection.open) showList()
}

function display() {
    const item = reader.current
    for (const id of ['next-btn','today-btn','library-btn','copy-btn','save-btn','saved-btn']) el(id).disabled = !item
    el('previous-btn').disabled = !reader.canGoBack
    el('quote-text').textContent = item ? item.text : 'Nog geen quotes.'
    el('quote-text').classList.toggle('long', item?.text.length > 150)
    el('source').textContent = item && item === dayQuote(reader.list) ? 'Quote van de dag' : 'EXIT Toys'
    showBookmarks()
    showScore()
}

function browse(action) {
    notice('')
    action()
    display()
    if (location.hash) history.replaceState(null, '', location.pathname + location.search)
}

function next() { browse(() => reader.next()) }
function previous() { if (reader.canGoBack) browse(() => reader.previous()) }
function today() {
    browse(() => reader.select(dayQuote(reader.list).id))
    history.replaceState(null, '', '#vandaag')
}
el('next-btn').onclick = next
el('previous-btn').onclick = previous
el('today-btn').onclick = today
el('save-btn').onclick = () => {
    const added = saved.toggle(reader.current.id)
    notice(!saved.persistent ? 'Alleen bewaard zolang deze pagina open is.' : added ? 'Bewaard in deze browser.' : 'Uit Bewaard gehaald.')
}
el('copy-btn').onclick = async () => {
    const item = reader.current
    const url = new URL('/quotes/#q=' + item.id, location.origin)
    if (await DnsSite.copy(url.href) && item === reader.current) notice('Link naar deze quote gekopieerd.')
}
el('info-btn').onclick = () => el('info').showModal()
document.addEventListener('keydown', event => {
    if (!reader.current || document.querySelector('dialog[open]') || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return
    if (event.key === 'ArrowRight') next()
    else if (event.key === 'ArrowLeft') previous()
    else if (event.key === '/') { event.preventDefault(); openCollection('all') }
})

// Horizontaal vegen op het tekstvlak. Verticaal blijft de pagina scrollbaar.
const saying = document.querySelector('.saying')
let swipe
saying.addEventListener('touchstart', event => {
    swipe = event.touches.length === 1 ? event.touches[0] : null
}, { passive: true })
saying.addEventListener('touchcancel', () => { swipe = null })
saying.addEventListener('touchend', event => {
    if (!swipe || !reader.current || !window.getSelection().isCollapsed) return
    const dx = event.changedTouches[0].clientX - swipe.clientX
    const dy = event.changedTouches[0].clientY - swipe.clientY
    swipe = null
    if (Math.abs(dx) > Math.max(55, Math.abs(dy) * 1.5)) dx < 0 ? next() : previous()
}, { passive: true })

function quoteButton(item, rank = '', value = '') {
    const button = document.createElement('button')
    button.className = 'quote-result'
    const text = document.createElement('span')
    text.textContent = item.text
    if (rank) {
        const number = document.createElement('strong')
        number.textContent = rank
        button.append(number)
    }
    button.append(text)
    if (value !== '') {
        const score = document.createElement('strong')
        score.textContent = value > 0 ? '+' + value : value
        button.append(score)
    } else button.append(DnsSite.icon('arrow'))
    button.onclick = () => {
        button.closest('dialog').close()
        browse(() => reader.select(item.id))
        el('quote-text').scrollIntoView({ block: 'nearest' })
    }
    return button
}

function showList() {
    const matches = DnsSite.match(el('find').value)
    const filtered = reader.list.filter(item => {
        if (filter === 'saved' && !saved.has(item.id)) return false
        if (filter === 'liked' && votes[item.key]?.myVote !== 1) return false
        return matches(item.text)
    }).reverse()
    for (const b of document.querySelectorAll('#library-tabs button')) b.setAttribute('aria-pressed', String(filter === b.dataset.filter))
    el('matches').textContent = filtered.length ? filtered.length + (filtered.length === 1 ? ' quote' : ' quotes')
        : el('find').value ? 'Geen treffers. Probeer een ander woord.'
        : filter === 'saved' ? 'Tik op Bewaar bij een quote om die hier terug te vinden.' : 'Nog geen positieve stemmen in deze browser.'
    el('results').replaceChildren(...filtered.map(item => quoteButton(item)))
    el('results').scrollTop = 0
}

function openCollection(mode) {
    filter = mode
    el('find').value = ''
    showList()
    if (!collection.open) collection.showModal()
}
el('library-btn').onclick = () => openCollection('all')
el('saved-btn').onclick = () => openCollection('saved')
el('find').oninput = showList
for (const button of document.querySelectorAll('#library-tabs button')) {
    button.onclick = () => { filter = button.dataset.filter; showList() }
}
el('scoreboard-btn').onclick = () => {
    const root = el('scoreboard-content')
    root.replaceChildren()
    const value = row => scores[row.key]?.total || 0
    for (const [title, direction] of [['Hoogste scores', -1], ['Laagste scores', 1]]) {
        const heading = document.createElement('h3')
        heading.textContent = title
        root.append(heading)
        const top = [...reader.list].sort((a,b) => direction * (value(a) - value(b))).slice(0,5)
        root.append(...top.map((item, index) => quoteButton(item, '#' + (index + 1), value(item))))
    }
    el('scoreboard-overlay').showModal()
}
for (const modal of document.querySelectorAll('dialog')) {
    modal.addEventListener('click', event => {
        if (event.target !== modal) return
        const rect = modal.getBoundingClientRect()
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) modal.close()
    })
    modal.addEventListener('close', () => {
        if (modal === collection && !modal.open && ['#collectie', '#bewaard'].includes(location.hash)) history.replaceState(null,'',location.pathname + location.search)
    })
}

function openLink() {
    if (!reader.list.length) return
    const hash = location.hash
    const list = hash === '#collectie' || hash === '#bewaard'
    // Een link binnen hetzelfde tabblad herlaadt de HTML niet. Houd alleen
    // de dialoog open die bij de nieuwe bestemming hoort.
    for (const modal of document.querySelectorAll('dialog[open]')) {
        if (modal !== collection || !list) modal.close()
    }
    notice('')
    if (hash === '#vandaag') reader.select(dayQuote(reader.list).id)
    else if (hash.startsWith('#q=')) {
        const target = reader.get(hash.slice(3))
        if (target) reader.select(target.id)
        else notice('Deze quote staat niet meer in de collectie.')
    }
    if (!reader.current) reader.next()
    display()
    if (list) openCollection(hash === '#bewaard' ? 'saved' : 'all')
}

async function refresh() {
    if (loading) return
    loading = true
    el('retry').hidden = true
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 12000)
    try {
        const res = await fetch('/quotes/quotes.md', { cache: 'no-cache', signal: controller.signal })
        if (!res.ok) throw Error()
        const fresh = parseQuotes(await res.text())
        const count = fresh.length
        const previousCount = reader.list.length
        if (!firstLoad && count === previousCount && fresh.every((item,i) => item.text === reader.list[i].text)) {
            // Geen herhaling van dezelfde quote via aria-live na elke timer.
            const daily = dayQuote(reader.list)
            if (daily && location.hash === '#vandaag' && reader.current !== daily) {
                reader.select(daily.id)
                display()
            } else el('source').textContent = daily && reader.current === daily ? 'Quote van de dag' : 'EXIT Toys'
            return
        }
        reader.update(fresh)
        el('quote-counter').textContent = count + (count === 1 ? ' quote' : ' unieke quotes')
        if (count && (firstLoad ? count % 100 === 0 : Math.floor(count / 100) > Math.floor(previousCount / 100)))
            setTimeout(celebrateFromCounter, 500)
        if (!count) display()
        else if (firstLoad) openLink()
        else {
            if (location.hash === '#vandaag') reader.select(dayQuote(reader.list).id)
            if (!reader.current) reader.next()
            display()
        }
        firstLoad = false
    } catch {
        if (!reader.current) {
            el('quote-text').textContent = 'De quotes konden niet worden opgehaald.'
            el('retry').hidden = false
        }
    } finally { loading = false; clearTimeout(timeout) }
}
el('retry').onclick = refresh
window.addEventListener('hashchange', openLink)
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh() })
setInterval(() => { if (!document.hidden) refresh() }, 60000)

async function vote(value) {
    const item = reader.current
    if (!db || !scores || !resetReady || !item || voting.has(item.key)) return
    const key = item.key
    localVotes()
    const before = votes[key]?.myVote || 0
    const after = before === value ? 0 : value
    voting.add(key)
    showScore()
    notice('')
    try {
        const { committed } = await db.ref('votes/' + key).transaction(current => changeVote(current, before, after))
        if (!committed) throw Error()
        localVotes()
        votes[key] = { myVote: after }
        try { localStorage.setItem('my_votes', JSON.stringify(votes)) }
        catch { storageAvailable = false; notice('Stem geteld. Je browser kan je keuze niet bewaren.') }
    } catch { notice('Stem niet opgeslagen. Probeer het nog eens.') }
    finally { voting.delete(key); showScore() }
}
el('upvote-btn').onclick = () => vote(1)
el('downvote-btn').onclick = () => vote(-1)
window.addEventListener('storage', event => {
    if (event.key && event.key !== 'my_votes') return
    localVotes()
    showScore()
    if (collection.open) showList()
})

const add = el('add-quote-overlay')
const field = el('add-quote-textarea')
const submit = el('submit-quote-btn')
const feedback = el('add-result')
const resetPrivacy = PublicText.bind(el('quote-privacy'), field)
el('add-btn').onclick = () => {
    if (submit.dataset.done) {
        delete submit.dataset.done
        submit.textContent = 'Indienen'
        submit.disabled = field.disabled = false
        feedback.textContent = ''
    }
    add.showModal()
}

field.oninput = () => {
    const text = field.value.trim()
    const duplicate = text.length > 8 && similar(reader.list, text)
    el('duplicate-warning').textContent = duplicate ? 'Deze lijkt erop. “' + duplicate.text + '”' : ''
    feedback.textContent = ''
}
el('add-form').onsubmit = async event => {
    event.preventDefault()
    if (!db || submit.disabled) return
    const text = field.value.trim()
    if (!text || /^\s*---\s*$/m.test(text)) { feedback.textContent = 'Vul één quote in zonder losse scheidingslijn.'; return }
    if (similar(reader.list, text)) { feedback.textContent = 'Er staat al een vergelijkbare quote in de lijst.'; return }
    submit.disabled = field.disabled = true
    submit.textContent = 'Indienen…'
    try {
        await db.ref('pending_quotes').push({ text, submitted_at: Date.now(), status: 'pending' })
        feedback.textContent = 'Je quote is ingediend en wacht op beoordeling.'
        field.value = ''
        resetPrivacy()
        el('duplicate-warning').textContent = ''
        submit.textContent = 'Verzonden ✓'
        submit.dataset.done = 'true'
    } catch {
        feedback.textContent = 'Indienen is niet gelukt. Probeer het opnieuw.'
        submit.disabled = field.disabled = false
        submit.textContent = 'Indienen'
    }
}

function announceRecent(snapshot) {
    let count = 0
    const cutoff = Date.now() - 48 * 3600000
    snapshot.forEach(child => { if (child.val()?.approved_at >= cutoff) count++ })
    if (!count) return
    const toast = el('new-quotes-toast')
    el('new-quotes-msg').textContent = count + (count === 1 ? ' nieuwe quote' : ' nieuwe quotes') + ' in de afgelopen 48 uur'
    const close = () => { toast.hidden = true }
    let timer = setTimeout(close, 8000)
    toast.querySelector('button').onclick = close
    toast.onmouseenter = () => clearTimeout(timer)
    toast.onmouseleave = () => { timer = setTimeout(close, 3000) }
    toast.hidden = false
}

// De bron met quotes laadt onafhankelijk van het scorebord. Ook zonder de SDK
// werken lezen, bladeren, zoeken, delen en bewaren.
function script(name) {
    return new Promise((resolve, reject) => {
        const tag = document.createElement('script')
        tag.src = 'https://www.gstatic.com/firebasejs/10.12.0/firebase-' + name + '-compat.js'
        tag.onload = resolve
        tag.onerror = reject
        document.head.append(tag)
    })
}

async function connect() {
    const unavailable = () => { el('connection').textContent = 'Geen verbinding met de stemdienst. Je kunt wel lezen, zoeken en bewaren.' }
    const timer = setTimeout(unavailable, 8000)
    try {
        await script('app')
        await script('database')
        firebase.initializeApp(FIREBASE_CONFIG)
        db = firebase.database()
        el('add-btn').disabled = false
        db.ref('metadata/votes_reset_at').on('value', snap => {
            const ts = snap.val() || 0
            try {
                if (ts > (Number(localStorage.getItem('votes_reset_at')) || 0)) {
                    localStorage.removeItem('my_votes')
                    localStorage.setItem('votes_reset_at', String(ts))
                    votes = {}
                }
            } catch { storageAvailable = false }
            resetReady = true
            showScore()
        }, unavailable)
        db.ref('votes').on('value', snap => {
            clearTimeout(timer)
            el('connection').textContent = ''
            scores = snap.val() || {}
            showScore()
        }, unavailable)
        db.ref('approved_quotes').once('value').then(announceRecent).catch(() => {})
        let initial = true
        const latest = db.ref('approved_quotes').limitToLast(1)
        latest.on('child_added', () => {
            if (!initial) [30,60,90,120].forEach(seconds => setTimeout(refresh, seconds * 1000))
        })
        latest.once('value').then(() => { initial = false }).catch(() => {})
    } catch { clearTimeout(timer); unavailable() }
}

const FIREBASE_CONFIG = {
    apiKey:            "AIzaSyDeH8CLVTQBedgLrKNU3cvrpjs7J2eAL4o",
    authDomain:        "dnssec-quotes.firebaseapp.com",
    databaseURL:       "https://dnssec-quotes-default-rtdb.europe-west1.firebasedatabase.app",
    projectId:         "dnssec-quotes",
    storageBucket:     "dnssec-quotes.firebasestorage.app",
    messagingSenderId: "40756484574",
    appId:             "1:40756484574:web:95655704564cfac23d654f",
    measurementId:     "G-LJWYY51TGL",
};

localVotes()
refresh()
connect()
