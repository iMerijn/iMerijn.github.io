import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'
import { audioFile, audioUrl, uploadFixture } from './media-fixture.mjs'

const fakeStore = () => {
    const timestamp = { toMillis: () => Date.now() - 300000, toDate: () => new Date() }
    const rows = window.rows = {
        alpha: { quote: 'Stuitert het ook?', category: 'sport', customerName: 'Café-bal', votes: 4, timestamp },
        beta: { quote: 'Een losse buis', category: 'onderdelen', votes: 3, timestamp },
        photo: { quote: 'Bijlage', category: 'overig', imageUrl: 'https://res.cloudinary.com/demo/image/upload/foto.jpg', mediaType: 'image', blurFaces: true, timestamp },
        sound: { quote: 'Voicemail', category: 'overig', imageUrl: 'https://res.cloudinary.com/demo/video/upload/test.mp3', mediaType: 'audio', timestamp },
        hidden: { quote: 'Niet tonen', category: 'sport', votes: 999, active: false, timestamp }
    }
    const doc = id => ({ id, data: () => rows[id], exists: !!rows[id] })
    const messages = {}
    window.reads = 0
    window.queries = []
    window.streams = new Set()
    const db = {
        collection() { return this },
        orderBy() { return this },
        limit(n) { this.n = n; return this },
        where(key, op, ids) {
            if (key !== '__name__' || op !== 'in' || !ids.length || ids.length > 30) throw Error('Verkeerde selectie')
            return {
                onSnapshot(fn, fail) {
                    window.queries.push(ids)
                    const read = () => fn({ docs: ids.filter(id => rows[id]).map(doc) })
                    window.streams.add(read)
                    if (window.failBookmarks) fail()
                    else read()
                    return () => window.streams.delete(read)
                }
            }
        },
        async add(data) {
            if (window.failAdd) throw new Error('Teststoring')
            window.added = data
        },
        onSnapshot(fn) {
            window.update = () => fn({ docs: Object.keys(rows).slice(0, this.n).map(doc) })
            window.update()
            return () => {}
        },
        doc(id) {
            return {
                id,
                onSnapshot(fn) { window.update = () => fn(doc(id)); window.update(); return () => {} },
                collection() {
                    const list = messages[id] ??= []
                    return {
                        orderBy() { return this },
                        async get() { window.reads++; return { docs: [...list], size: list.length } },
                        async add(data) { list.push({ data: () => ({ ...data, timestamp }) }) }
                    }
                }
            }
        },
        async runTransaction(fn) {
            const changes = []
            await fn({
                get: async ref => doc(ref.id),
                update(ref, data) { changes.push({ id: ref.id, data }) }
            })
            if (window.fail) throw new Error('Afgebroken')
            for (const change of changes) Object.assign(rows[change.id], change.data)
            window.update()
        }
    }
    const firestore = () => db
    firestore.FieldPath = { documentId: () => "__name__" }
    firestore.Timestamp = { fromDate: d => d.toISOString() }
    firestore.FieldValue = { serverTimestamp: () => 'nu' }
    window.firebase = { initializeApp() {}, firestore }
}

async function setup(p) {
    await p.addInitScript(fakeStore)
    await p.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async url => { window.copied = url } } }))
}

for (const engine of engines) {
    test(engine.name() + ' · een directe parellink sluit het formulier en bewaart de onvoltooide tekst', async t => {
        const p = await localPage(t, engine)
        await setup(p)
        await p.goto(site + 'klantparels/#toevoegen')
        await p.fill('#input-quote', 'Voor later')
        await p.goto(site + 'klantparels/#parel=alpha')
        await p.waitForSelector('#add-modal', { state: 'hidden' })
        await p.waitForSelector('[data-id=alpha]')
        assert.equal(await p.locator('.card').count(), 1)
        await p.goBack()
        await p.waitForSelector('#add-modal[open]')
        assert.equal(await p.inputValue('#input-quote'), 'Voor later')
        await p.keyboard.press('Escape')
        await p.waitForURL(site + 'klantparels/')
    })

    test(engine.name() + ' · klantparels houden de reactie vast en verplaatsen één ster als geheel', async t => {
        const p = await localPage(t, engine, 390, 844)
        await setup(p)
        await p.goto(site + 'klantparels/')
        await p.waitForSelector('.card')
        assert.equal(await p.locator('.card').count(), 4)
        assert.equal(await p.locator('.top-voted').getAttribute('data-id'), 'alpha')
        await p.click('#ctoggle-alpha')
        await p.fill('#ctext-alpha', 'Nog niet klaar')
        await p.evaluate(() => { window.rows.alpha.votes++; window.update() })
        assert.equal(await p.inputValue('#ctext-alpha'), 'Nog niet klaar')
        await p.fill('#search', 'buis')
        assert.equal(await p.locator('.card').count(), 1)
        await p.fill('#search', 'cafe sport')
        assert.equal(await p.inputValue('#ctext-alpha'), 'Nog niet klaar')
        await p.tap('#filter-toggle')
        await p.tap('#chip-category-onderdelen')
        assert.equal(await p.locator('.card').count(), 0)
        await p.tap('#clear')
        await p.fill('#cname-alpha', 'Proef')
        await p.press('#ctext-alpha', 'Enter')
        await p.waitForSelector('#comments-alpha .comment-item')
        assert.match(await p.innerText('#comments-alpha'), /Nog niet klaar/)
        await p.click('[data-id=alpha] .vote-btn')
        assert.equal(await p.getAttribute('[data-id=alpha] .vote-btn','aria-pressed'), 'true')
        await p.evaluate(() => { window.fail = true })
        await p.tap('[data-id=beta] .vote-btn')
        assert.deepEqual(await p.evaluate(() => [window.rows.alpha.votes, window.rows.beta.votes]), [6,3])
        await p.evaluate(() => { window.fail = false })
        await p.tap('[data-id=beta] .vote-btn')
        assert.deepEqual(await p.evaluate(() => [window.rows.alpha.votes, window.rows.beta.votes]), [5,4])
        await p.tap('[data-id=beta] .vote-btn')
        assert.equal(await p.evaluate(() => localStorage.getItem('klantparels_vote')), null)
        await p.tap('[data-id=alpha] .save')
        await p.reload()
        await p.tap('#saved-toggle')
        assert.equal(await p.locator('.card').count(), 1)
        await p.tap('.card .share')
        assert.equal(await p.evaluate(() => window.copied), site + 'klantparels/#parel=alpha')
        await p.goto(site + 'klantparels/#parel=beta')
        await p.waitForSelector('[data-id=beta]')
        assert.equal(await p.locator('.card').count(), 1)
        await p.tap('#clear')
        assert.equal(await p.locator('.card').count(), 4)
        await p.goto(site + 'klantparels/#parel=hidden')
        await p.waitForSelector('.empty-state')
        assert.doesNotMatch(await p.innerText('body'), /Niet tonen/)
    })

    test(engine.name() + ' · geen terugval naar ongeblurde beelden, geen autoplay en formulier blijft bruikbaar', async t => {
        const p = await localPage(t, engine, 320, 568)
        await setup(p)
        const requested = []
        await p.route('https://res.cloudinary.com/**', r => { requested.push(r.request().url()); return r.fulfill({ status:404 }) })
        await p.goto(site + 'klantparels/')
        await p.locator('[data-id=photo]').scrollIntoViewIfNeeded()
        await p.waitForSelector('[data-id=photo] .unavailable')
        assert.ok(requested.some(url => url.includes('/t_blur_faces/')))
        assert.ok(requested.every(url => !url.endsWith('foto.jpg') || url.includes('/t_blur_faces/')))
        assert.equal(await p.locator('.card audio').evaluate(a => a.autoplay), false)
        await p.tap('#filter-toggle')
        for (const width of [320, 359, 390, 560, 641, 721, 980, 1000, 1440]) {
            await p.setViewportSize({ width, height: 640 })
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '' + width)
        }
        await p.goto(site + 'klantparels/#toevoegen')
        await p.waitForSelector('#add-modal[open]')
        await p.fill('#input-quote','Een testvraag')
        await p.click('#submit-btn')
        assert.match(await p.innerText('#form-msg'), /categorie/)
        await p.selectOption('#input-category','trampolines')
        await p.keyboard.press('Escape')
        await p.tap('#submit-open')
        assert.equal(await p.inputValue('#input-quote'), 'Een testvraag')
        await p.tap('#submit-btn')
        await p.waitForSelector('#add-modal', { state:'hidden' })
        assert.equal(await p.evaluate(() => window.added.category), 'trampolines')
        assert.equal(await p.evaluate(() => window.added.timestamp), 'nu')
    })

    test(engine.name() + ' · de wand laadt alleen reacties dicht bij het scherm en vermijdt dubbel werk', async t => {
        const p = await localPage(t, engine, 390, 800)
        await setup(p)
        await p.goto(site + 'klantparels/')
        await p.evaluate(() => {
            for (let i=0; i<215; i++) window.rows['q'+i] = { ...window.rows.beta, quote:'Een vraag '+i }
            window.update()
        })
        await p.waitForSelector('#older:visible')
        assert.ok(await p.evaluate(() => window.reads < 20))
        await p.tap('#older')
        assert.equal(await p.locator('.card').count(), 219)
        const count = await p.evaluate(() => { window.update(); return window.reads })
        assert.ok(count < 30)
    })

    test(engine.name() + ' · een bijlage blijft bewaard als het opslaan van de tekst mislukt', async t => {
        const p = await localPage(t, engine, 390, 844)
        const uploads = await uploadFixture(p)
        await setup(p)
        await p.goto(site + 'klantparels/#toevoegen')
        await p.fill('#input-quote', 'Voicemail ontvangen')
        await p.fill('#input-date', '2025-03-30')
        await p.selectOption('#input-category', 'trampolines')
        await p.setInputFiles('#input-photo', { ...audioFile, name: 'tekst.txt', mimeType: 'text/plain' })
        await p.waitForSelector('#form-msg.error')
        assert.equal(uploads(), 0)
        await p.setInputFiles('#input-photo', audioFile)
        assert.ok(await p.isHidden('#face-check'))
        assert.ok(await p.isVisible('#audio-preview-el'))
        await p.evaluate(() => { window.failAdd = true })
        await p.tap('#submit-btn')
        await p.waitForSelector('#form-msg.error')
        assert.match(await p.innerText('#form-msg'), /Opslaan/)
        assert.equal(await p.inputValue('#input-quote'), 'Voicemail ontvangen')
        await p.evaluate(() => { window.failAdd = false })
        await p.tap('#submit-btn')
        await p.waitForSelector('#add-modal', { state: 'hidden' })
        assert.equal(uploads(), 1)
        const saved = await p.evaluate(() => window.added)
        assert.deepEqual(saved, { quote: 'Voicemail ontvangen', category: 'trampolines', imageUrl: audioUrl, mediaType: 'audio', timestamp: '2025-03-30T12:00:00.000Z' })
        assert.equal(await p.getAttribute('#audio-preview-el', 'src'), null)
    })

    test(engine.name() + ' · Bewaard haalt oudere parels gericht op en volgt verbergen en verwijderen', async t => {
        const p = await localPage(t, engine)
        await setup(p)
        await p.goto(site + 'klantparels/')
        await p.evaluate(() => {
            for (let i = 0; i < 245; i++) window.rows['q'+i] = { ...window.rows.beta, quote: 'Een vraag '+i }
            const ids = ['alpha', 'q210', 'ongeldig/id', ...Array.from({ length: 31 }, (_, i) => 'q' + (211+i))]
            localStorage.setItem('dnssec.pearls', JSON.stringify(ids))
            window.dispatchEvent(new StorageEvent('storage', { key: 'dnssec.pearls' }))
            window.update()
        })
        assert.equal(await p.evaluate(() => window.queries.length), 0)
        await p.tap('#saved-toggle')
        await p.waitForSelector('[data-id="q210"]')
        assert.equal(await p.locator('.card').count(), 33)
        assert.deepEqual(await p.evaluate(() => window.queries.map(q => q.length)), [30, 2])
        assert.equal(await p.isHidden('#older'), true)
        await p.fill('#search', 'vraag 210')
        assert.equal(await p.locator('.card').count(), 1)
        await p.evaluate(() => {
            window.rows.q210.active = false
            delete window.rows.q211
            window.streams.forEach(fn => fn())
        })
        await p.waitForSelector('.empty-state')
        await p.fill('#search', '')
        assert.equal(await p.locator('.card').count(), 31)
        assert.equal(await p.evaluate(() => window.queries.length), 2)
        await p.tap('#saved-toggle')
        assert.equal(await p.evaluate(() => window.streams.size), 0)
        await p.evaluate(() => { window.failBookmarks = true })
        await p.tap('#saved-toggle')
        await p.waitForSelector('#retry-saved:visible')
        assert.equal(await p.locator('.card').count(), 1)
        await p.evaluate(() => { window.failBookmarks = false })
        await p.tap('#retry-saved button')
        await p.waitForSelector('#retry-saved', { state: 'hidden' })
        assert.equal(await p.locator('.card').count(), 31)
    })

    test(engine.name() + ' · contactgegevens blijven uit de vertaling en de lezer kiest vooraf de dienst', async t => {
        const p = await localPage(t, engine, 320, 600)
        const sent = []
        await setup(p)
        await p.route('https://translate.googleapis.com/**', r => {
            sent.push(r.request().url())
            return r.fulfill({ status: 503, headers: { 'Access-Control-Allow-Origin': '*' } })
        })
        await p.route('https://api.mymemory.translated.net/**', r => {
            sent.push(r.request().url())
            return r.fulfill({ json: { responseData: { translatedText: 'Stuur mij een bericht op […]' }, responseStatus: 200 },
                headers: { 'Access-Control-Allow-Origin': '*' } })
        })
        await p.goto(site + 'klantparels/')
        await p.evaluate(() => { window.rows.alpha.quote = 'Please contact me with your answer at demo@example.invalid'; window.update() })
        await p.tap('#tbtn-alpha')
        assert.ok(await p.isVisible('#translation-dialog'))
        assert.doesNotMatch(await p.textContent('#translation-preview'), /example/)
        assert.equal(sent.length, 0)
        await p.keyboard.press('Escape')
        await p.tap('#tbtn-alpha')
        await p.tap('[data-provider=google]')
        await p.getByText(/Vertalen is niet gelukt/).waitFor()
        assert.equal(sent.length, 1)
        await p.tap('[data-provider=mymemory]')
        await p.waitForSelector('#translation-dialog', { state: 'hidden' })
        assert.equal(await p.textContent('#quote-alpha'), 'Stuur mij een bericht op […]')
        await p.tap('#tbtn-alpha')
        assert.match(await p.textContent('#quote-alpha'), /demo@example/)
        await p.tap('#tbtn-alpha')
        assert.equal(await p.textContent('#quote-alpha'), 'Stuur mij een bericht op […]')
        assert.equal(sent.length, 2)
        assert.ok(sent.every(url => new URL(url).searchParams.get('q') === 'Please contact me with your answer at […]'))
    })

    test(engine.name() + ' · de bezoeker kiest of de reactienaam bewaard blijft', async t => {
        const p = await localPage(t, engine)
        await setup(p)
        await p.goto(site + 'klantparels/')
        await p.tap('#ctoggle-alpha')
        const form = p.locator('#comment-form-alpha')
        await p.fill('#cname-alpha', 'Test')
        await p.fill('#ctext-alpha', 'Mail demo@example.invalid')
        await form.locator('.privacy-check button').click()
        await p.press('#ctext-alpha', 'Enter')
        await p.getByText('Mail […]', { exact: true }).waitFor()
        assert.equal(await p.evaluate(() => localStorage.getItem('comment_name')), null)
        await form.locator('[type=checkbox]').check()
        await p.fill('#cname-alpha', 'Voorbeeld')
        await p.fill('#ctext-alpha', 'Nog een reactie')
        await p.press('#ctext-alpha', 'Enter')
        await p.getByText('Nog een reactie', { exact: true }).waitFor()
        await p.reload()
        await p.tap('#ctoggle-alpha')
        assert.equal(await p.inputValue('#cname-alpha'), 'Voorbeeld')
        await form.locator('[type=checkbox]').uncheck()
        assert.equal(await p.evaluate(() => localStorage.getItem('comment_name')), null)
    })
}
