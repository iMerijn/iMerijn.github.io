(() => {
    const query = document.getElementById('query')
    const empty = document.getElementById('empty')
    const filters = [...document.querySelectorAll('.bar button[data-group]')]
    let group = location.hash === '#bewaard' ? 'bewaard' : ''
    const transfers = new URL('./bladwijzers.js', document.currentScript.src)
    transfers.search = new URL(document.currentScript.src).search
    const collections = document.getElementById('collections')
    const lists = [...collections.querySelectorAll('a')].map(link => ({
        link, saved: DnsSite.bookmarks('dnssec.' + link.dataset.list, render)
    }))
    const saved = DnsSite.bookmarks('dnssec.pages', render)
    const pages = [...document.querySelectorAll('.grid article')].map(article => {
        const { id, group, hint } = article.dataset
        const title = article.querySelector('h2').textContent
        const button = document.createElement('button')
        button.className = 'save'
        button.append(DnsSite.icon('bookmark'))
        article.append(button)
        button.addEventListener('click', () => {
            saved.toggle(id)
            if (article.hidden) filters.at(-1).focus()
        })
        return { id, title, button, article, groups: group.split(' '), text: [title, group, hint, article.textContent].join(' ') }
    })

    function render() {
        const matches = DnsSite.match(query.value)
        let count = 0, pins = 0
        for (const { id, title, article, button, groups, text } of pages) {
            const pinned = saved.has(id)
            button.setAttribute('aria-pressed', String(pinned))
            button.title = pinned ? title + ' uit Bewaard halen' : title + ' bewaren'
            button.setAttribute('aria-label', button.title)
            if (pinned) pins++
            const show = group === 'bewaard' ? pinned : !group || groups.includes(group)
            article.hidden = !show || !matches(text)
            if (!article.hidden) count++
        }
        for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.group === group))
        collections.hidden = group !== 'bewaard'
        for (const list of lists) {
            const size = list.saved.ids().length
            list.link.querySelector('span').textContent = size
            pins += size
        }
        document.getElementById('saved-count').textContent = pins || ''
        document.getElementById('storage-note').hidden = saved.persistent
        document.getElementById('count').textContent = count + (count === 1 ? ' pagina' : ' pagina’s')
        empty.hidden = count > 0
        empty.querySelector('p').textContent = group === 'bewaard' && !query.value
            ? 'Bewaar een pagina met de bladwijzer op de kaart. Dan verschijnt die ook hier.'
            : 'Geen pagina’s gevonden. Probeer een ander woord of kies een andere categorie.'
    }

    // De catalogus en bestandsfuncties zijn alleen nodig voor het meenemen.
    const carry = document.getElementById('carry')
    let openTransfer
    carry.onclick = async () => {
        const error = document.getElementById('carry-error')
        error.textContent = ''
        carry.disabled = true
        try {
            if (!openTransfer) {
                const { setup } = await import(transfers.href)
                openTransfer = setup(pages.map(page => page.id), () => {
                    for (const list of lists) list.saved.refresh()
                    saved.refresh()
                })
            }
            if (group === 'bewaard') openTransfer(saved.persistent && lists.every(list => list.saved.persistent))
        } catch {
            error.textContent = 'Bladwijzers meenemen is nu niet beschikbaar. Laad de pagina opnieuw.'
        } finally {
            carry.disabled = false
        }
    }

    function choose(value) {
        group = value
        const url = location.pathname + location.search + (group === 'bewaard' ? '#bewaard' : '')
        history.replaceState(null, '', url)
        render()
    }
    window.addEventListener('hashchange', () => choose(location.hash === '#bewaard' ? 'bewaard' : ''))
    query.parentNode.hidden = document.querySelector('.bar').hidden = false
    for (const button of filters) button.addEventListener('click', () => {
        choose(button.dataset.group)
    })
    document.getElementById('reset').addEventListener('click', () => {
        query.value = ''
        choose('')
        query.focus()
    })
    query.addEventListener('input', render)
    document.addEventListener('keydown', event => {
        if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
        if (event.key === '/' && event.target !== query) {
            event.preventDefault()
            query.focus()
            query.select()
        } else if (event.target === query && event.key === 'Enter') {
            const results = pages.filter(item => !item.article.hidden)
            if (results.length === 1) results[0].article.querySelector('.card').click()
        }
    })
    render()
})()
