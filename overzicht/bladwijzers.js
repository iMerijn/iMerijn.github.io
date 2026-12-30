import { catalog } from '../games/catalogus.js'

const format = 'dnssec-bladwijzers'
const keys = ['pages', 'quotes', 'pearls', 'games']
const fields = ['format', 'version', ...keys]
const key = name => 'dnssec.' + name
const sizeLimit = 1024 * 1024
const knownGames = new Set(catalog.map(game => game.href))
const invalid = 'Kies een geldig bladwijzerbestand uit het DNSSEC-overzicht.'
const unavailable = 'Kan de bladwijzers in deze browser niet lezen.'
const count = data => keys.reduce((n, k) => n + data[k].length, 0)
const label = n => n === 1 ? '1 bladwijzer' : n + ' bladwijzers'

// Lees alleen de vier bekende verzamelingen. De invoer bevat geen HTML,
// uit te voeren opdrachten, vrije URL’s of namen van lokale opslagsleutels.
export function validFile(data, pages) {
    if (!data || data.format !== format || data.version !== 1 ||
        Object.keys(data).some(k => !fields.includes(k))) return false
    const accepts = {
        pages: id => pages.includes(id),
        quotes: id => /^[0-9a-z]{1,7}-[0-9a-z]{1,7}$/.test(id),
        pearls: id => id !== '.' && id !== '..' && !/[/\p{C}]/u.test(id),
        games: id => knownGames.has(id)
    }
    return keys.every(k => Array.isArray(data[k]) && data[k].every(id =>
        typeof id === 'string' && id.length > 0 && id.length <= 160 && accepts[k](id)))
}

export function prepare(storage, pages, incoming) {
    if (incoming !== undefined && !validFile(incoming, pages)) throw Error(invalid)
    const current = { format, version: 1 }
    const add = {}
    const changes = []
    try {
        for (const k of keys) {
            const name = key(k)
            const before = storage.getItem(name)
            const ids = before === null ? [] : JSON.parse(before)
            if (!Array.isArray(ids)) throw Error()
            const existing = new Set(ids)
            current[k] = [...existing]
            add[k] = [...new Set(incoming?.[k])].filter(id => !existing.has(id))
            if (add[k].length) changes.push({ name, before, after: JSON.stringify([...existing, ...add[k]]) })
        }
        if (!validFile(current, pages)) throw Error()
    } catch { throw Error(unavailable) }
    return { current, add, changes }
}

// Overschrijf geen wijzigingen uit andere tabbladen. Zet bij ruimtegebrek
// uitsluitend de sleutels terug die we zojuist zelf hebben geschreven.
export function apply(storage, changes) {
    const written = []
    try {
        for (const item of changes) {
            if (storage.getItem(item.name) !== item.before) throw Error()
            storage.setItem(item.name, item.after)
            written.push(item)
        }
    } catch {
        for (const { name, before, after } of written.reverse()) {
            try {
                if (storage.getItem(name) !== after) continue
                if (before === null) storage.removeItem(name)
                else storage.setItem(name, before)
            } catch { /* Andere onderdelen zo mogelijk wel herstellen. */ }
        }
        throw Error('Opslaan mislukt. Controleer je bladwijzers en de vrije ruimte in deze browser.')
    }
}

export function setup(pages, refresh) {
    const get = id => document.getElementById(id)
    const box = get('transfer')
    const save = get('download-bookmarks')
    const open = get('open-bookmarks')
    const file = get('bookmark-file')
    const merge = get('merge-bookmarks')
    const preview = get('preview')
    const status = get('transfer-status')
    let plan, sequence = 0

    function reset(message = '') {
        sequence++
        plan = null
        file.value = ''
        preview.hidden = merge.hidden = true
        status.textContent = message
    }

    function show(data, changed = false) {
        const { add, changes } = prepare(localStorage, pages, data)
        plan = { data, changes }
        const n = count(add)
        for (const k of keys) preview.querySelector('[data-new="' + k + '"]').textContent = add[k].length
        preview.hidden = merge.hidden = !n
        status.textContent = !n ? 'Dit bestand bevat geen nieuwe bladwijzers.' :
            (changed ? 'Je bladwijzers zijn tussendoor gewijzigd. Controleer de nieuwe aantallen. ' : '') +
            label(n) + ' om toe te voegen. Dubbele vermeldingen slaan we over.'
        if (n) merge.focus()
    }

    save.onclick = () => {
        reset()
        try {
            const { current } = prepare(localStorage, pages)
            const blob = new Blob([JSON.stringify(current)], { type: 'application/json' })
            if (blob.size > sizeLimit) return reset('Je bladwijzers zijn te groot voor één bestand van 1 MB.')
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = 'dnssec-bladwijzers.json'
            document.body.append(a)
            a.click()
            a.remove()
            setTimeout(() => URL.revokeObjectURL(a.href), 30000)
            status.textContent = label(count(current)) + ' in het bestand.'
        } catch { reset('Downloaden is niet gelukt. Controleer je browserinstellingen.') }
    }
    open.onclick = () => file.click()
    file.onchange = async () => {
        const input = file.files[0]
        if (!input) return
        reset('Bestand controleren…')
        if (input.size > sizeLimit) return reset('Kies een bestand van maximaal 1 MB.')
        const id = sequence
        try {
            const data = JSON.parse(await input.text())
            if (sequence === id && box.open) show(data)
        } catch (e) {
            if (sequence === id) reset(e.message === unavailable ? unavailable : invalid)
        }
    }
    merge.onclick = () => {
        if (!plan) return
        try {
            const { changes, add } = prepare(localStorage, pages, plan.data)
            if (JSON.stringify(changes) !== JSON.stringify(plan.changes)) return show(plan.data, true)
            apply(localStorage, changes)
            refresh()
            reset(label(count(add)) + ' toegevoegd.')
            save.disabled = false
        } catch (e) {
            refresh()
            reset(e.message)
        }
        get('close-transfer').focus()
    }
    get('close-transfer').onclick = () => box.close()
    box.onclose = () => {
        if (box.open) return
        reset()
        get('carry').focus()
    }
    return available => {
        reset()
        try {
            if (!available) throw Error()
            const n = count(prepare(localStorage, pages).current)
            status.textContent = n ? label(n) + ' in deze browser.' : 'Deze browser heeft nog geen bladwijzers.'
            save.disabled = !n
            open.disabled = false
        } catch {
            save.disabled = open.disabled = true
            status.textContent = unavailable
        }
        box.showModal()
    }
}
