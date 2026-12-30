(() => {
    const query = document.getElementById('query')
    const empty = document.getElementById('empty')
    const filters = [...document.querySelectorAll('.bar button[data-group]')]
    let group = ''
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
        document.getElementById('saved-count').textContent = pins || ''
        document.getElementById('storage-note').hidden = saved.persistent
        document.getElementById('count').textContent = count + (count === 1 ? ' pagina' : ' pagina’s')
        empty.hidden = count > 0
        empty.querySelector('p').textContent = group === 'bewaard' && !pins
            ? 'Bewaar een pagina met het bladwijzertje op de kaart. Je vindt hem hier terug in deze browser.'
            : 'Geen pagina’s gevonden. Probeer een ander woord of kies een andere categorie.'
    }

    query.parentNode.hidden = document.querySelector('.bar').hidden = false
    for (const button of filters) button.addEventListener('click', () => {
        group = button.dataset.group
        render()
    })
    document.getElementById('reset').addEventListener('click', () => {
        group = query.value = ''
        render()
        query.focus()
    })
    query.addEventListener('input', render)
    document.addEventListener('keydown', event => {
        if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return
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
