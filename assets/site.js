// Kleine gedeelde functies voor Overzicht, Quotes, Klantparels, Beheer en de Arcade.
const DnsSite = (() => {
    const fold = text => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    function match(query) {
        const words = fold(query).trim().split(/\s+/).filter(Boolean)
        return (...fields) => {
            const text = fold(fields.join(' '))
            return words.every(word => text.includes(word))
        }
    }

    // Alleen korte identifiers opslaan, geen inzendingen, namen of media.
    function bookmarks(key, onChange) {
        let saved = new Set(), persistent = true
        function read() {
            if (!persistent) return
            let raw
            try { raw = localStorage.getItem(key) }
            catch { persistent = false; return }
            try {
                const list = JSON.parse(raw)
                saved = new Set(Array.isArray(list) ? list.filter(id => typeof id === 'string' && id.length <= 160) : [])
            } catch { saved.clear() }
        }
        read()
        function refresh() {
            if (!persistent) return
            read()
            onChange()
        }
        window.addEventListener('pageshow', event => { if (event.persisted) refresh() })
        window.addEventListener('storage', event => {
            if (!persistent || event.key !== key && event.key !== null) return
            refresh()
        })
        return {
            refresh,
            has: id => saved.has(id),
            ids: () => [...saved],
            get persistent() { return persistent },
            toggle(id) {
                read()
                if (!saved.delete(id)) saved.add(id)
                try { localStorage.setItem(key, JSON.stringify([...saved])) }
                catch { persistent = false }
                onChange()
                return saved.has(id)
            }
        }
    }

    // Bied een echte selectie aan als de browser het klembord afschermt.
    async function copy(text) {
        try {
            await navigator.clipboard.writeText(text)
            return true
        } catch {
            const dialog = document.createElement('dialog')
            dialog.className = 'site-copy'
            dialog.innerHTML = '<form method="dialog"><label>Kopieer de selectie<textarea readonly></textarea></label><button class="site-btn">Sluiten</button></form>'
            const field = dialog.querySelector('textarea')
            field.value = text
            document.body.append(dialog)
            dialog.addEventListener('close', () => dialog.remove(), { once: true })
            dialog.showModal()
            field.focus()
            field.select()
            return false
        }
    }

    function icon(name) {
        const sprite = document.querySelector('.site-topbar .sc-icon use').getAttribute('href').split('#')[0]
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        svg.setAttribute('class', 'sc-icon sc-' + name)
        svg.setAttribute('aria-hidden', 'true')
        const use = document.createElementNS(svg.namespaceURI, 'use')
        use.setAttribute('href', sprite + '#' + name)
        svg.append(use)
        return svg
    }
    return { match, bookmarks, copy, icon }
})()
