import test from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'
import { audioFile, audioUrl, uploadFixture } from './media-fixture.mjs'

const repo = 'https://api.github.com/repos/iMerijn/iMerijn.github.io'
const encode = value => Buffer.from(value).toString('base64')

async function admin(t, engine, { conflict = false } = {}) {
    const p = await localPage(t, engine, 360, 800)
    const calls = []
    let content = 'Eerder geplaatst\n'
    let version = 1
    await p.addInitScript(() => {
        localStorage.setItem('admin_pat', 'vorige-sessie')
        window.mock = { reads: 0, comments: 0, updates: [], edits: [] }
        const docs = [
            { id: "parel 'één'", data: () => ({ quote: 'Fiets op slot', category: 'sport', active: false, customerName: 'Fíets' }) },
            { id: 'twee', data: () => ({ quote: 'Lekker buiten', category: 'trampolines', timestamp: { toDate: () => new Date('2025-03-26T23:15:00Z') }, imageUrl: '/assets/rocket.svg' }) },
            { id: 'drie', data: () => ({ quote: 'Wat is dit?', imageUrl: '/assets/rocket.svg', blurFaces: true }) }
        ]
        function snapshot() {
            return { size: docs.length, forEach: fn => docs.forEach(fn) }
        }
        const db = {
            ref(path) {
                return {
                    off() {},
                    push() { return { key: 'nieuw' } },
                    on(_, fn) {
                        mock.reads++
                        const items = path === 'pending_quotes'
                            ? [
                                { text: 'Meer café voor de ploeg! ☕', submitted_at: 5 },
                                { text: 'Tweede inzending', submitted_at: 7 },
                                { text: 'Eerder geplaatst', submitted_at: 8 },
                                { text: 'Eerste\n---\nTweede', submitted_at: 9 }
                            ]
                            : [{ titel: 'Fictieve titel', artiest: 'Muzikant', genre: 'Jazz', status: 'pending', submitted_at: 1 }]
                        if (path === 'pending_quotes') mock.pending = items
                        fn({ forEach: cb => items.forEach((value, i) => cb({ key: i ? 'nr' + i : "a 'b'", val: () => value })) })
                    },
                    async transaction(change, _, local) {
                        if (mock.fail || local !== false) throw Error('Teststoring')
                        const index = Number(path.split('/nr')[1]) || 0
                        const next = change(mock.pending[index])
                        if (next) mock.pending[index] = next
                        return { committed: !!next }
                    },
                    async update(value) {
                        if (mock.fail) throw new Error('Teststoring')
                        mock.updates.push(value)
                    }
                }
            },
            collection() {
                mock.reads++
                return {
                    orderBy() { return this },
                    onSnapshot(fn) {
                        mock.refresh = () => fn(snapshot())
                        mock.refresh()
                        return () => {}
                    },
                    doc() { return this },
                    collection() { return this },
                    async update(data) {
                        if (mock.failKp) throw new Error('Teststoring')
                        mock.edits.push(data)
                    },
                    async get() {
                        mock.comments++
                        return { docs: [{ id: 'een', data: () => ({ name: 'Bezoeker', text: 'Een testreactie.' }) }], size: 1 }
                    }
                }
            }
        }
        window.firebase = {
            database: {},
            firestore: { FieldValue: { delete: () => 'verwijder' }, Timestamp: { fromDate: d => d.toISOString() } },
            initializeApp() { return { database: () => db, firestore: () => db } }
        }
    })
    await p.route(repo + '**', async r => {
        const req = r.request()
        const url = req.url()
        const write = req.method() === 'PUT'
        calls.push({ url, write })
        const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,content-type' }
        const reply = (json, status = 200) => r.fulfill({ json, status, headers })
        if (url === repo) return reply({ permissions: { push: req.headers().authorization === 'Bearer demo-beheer' } })
        if (url.endsWith('muziek/artiesten.json')) return reply({ content: encode('{}') })
        if (url.endsWith('muziek/nummers.json')) return reply({ content: encode('[{"id":"test","titel":"De zon","artiest":"Demo","genre":"Jazz"}]') })
        if (url.endsWith('quotes/quotes.md')) {
            if (!write) return reply({ content: encode(content), sha: String(version) })
            if (conflict) {
                conflict = false
                content += '\n---\n\nOok nieuw\n'
                version++
                return reply({ message: 'Aangepast' }, 409)
            }
            const { content: update, sha } = req.postDataJSON()
            if (sha !== String(version)) return reply({ message: 'Verkeerde versie' }, 409)
            content = Buffer.from(update, 'base64').toString('utf8')
            version++
            return reply({})
        }
        return reply({}, 404)
    })
    const uploads = await uploadFixture(p)
    await p.goto(site + 'admin/')
    async function signIn(token = 'demo-beheer') {
        await p.fill('#pat-input', token)
        await p.press('#pat-input', 'Enter')
        if (token === 'demo-beheer') await p.waitForSelector('#admin-section')
        else await p.waitForSelector('#login-error')
    }
    return { p, calls, signIn, uploads, getFile: () => content }
}

for (const engine of engines) {
    test(engine.name() + ' · beheer verwijdert de oude sessie en vereist een schrijver', async t => {
        const { p, calls, signIn } = await admin(t, engine)
        assert.equal(await p.evaluate(() => localStorage.getItem('admin_pat')), null)
        assert.equal(calls.length, 0)
        await signIn('demo-lezer')
        assert.match(await p.textContent('#login-error'), /schrijfrechten/)
        assert.equal(await p.isVisible('#admin-section'), false)
        assert.equal(await p.evaluate(() => mock.reads), 0)
        await signIn()
        assert.equal(await p.inputValue('#pat-input'), '')
        assert.equal(await p.evaluate(() => mock.reads), 1)
        assert.equal(await p.evaluate(() => JSON.stringify([localStorage, sessionStorage]).includes('demo-beheer')), false)
        await Promise.all([p.waitForEvent('load'), p.getByText('Uitloggen').click()])
        assert.equal(calls.length, 2)
        assert.equal(await p.isVisible('#login-section'), true)
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    })

    test(engine.name() + ' · zoeken per tab, reacties uitklappen en media beoordelen', async t => {
        const { p, signIn, calls } = await admin(t, engine)
        await signIn()
        await p.keyboard.press('/')
        await p.keyboard.type('ploeg cafe')
        const cards = name => p.locator('#' + name + '-list .item-card:visible')
        assert.equal(await cards('quotes').count(), 1)
        await p.click('#apptab-klantparels')
        assert.equal(await p.inputValue('#admin-search'), '')
        assert.equal(await p.evaluate(() => mock.comments), 0)
        await p.selectOption('#kp-filter', 'check')
        assert.equal(await cards('klantparels').count(), 1)
        assert.match(await cards('klantparels').textContent(), /buiten/)
        await p.selectOption('#kp-filter', 'hidden')
        await p.fill('#admin-search', 'fiets sport')
        await cards('klantparels').locator('summary').click()
        await p.getByText('Een testreactie.').waitFor()
        await p.evaluate(() => mock.refresh())
        assert.equal(await p.evaluate(() => mock.comments), 1)
        await cards('klantparels').locator('.btn-edit').click()
        assert.equal(await p.inputValue('#edit-quote'), 'Fiets op slot')
        await p.keyboard.press('Escape')
        await p.waitForSelector('#edit-modal', { state: 'hidden' })
        await p.click('#reset-filter')
        assert.equal(await cards('klantparels').count(), 3)
        await p.click('#apptab-muziek')
        await p.click('#muziektab-online')
        await p.getByText('De zon', { exact: true }).waitFor()
        await p.fill('#admin-search', 'Jazz demo')
        assert.equal(await cards('muziek').count(), 1)
        await cards('muziek').locator('.btn-edit').click()
        assert.equal(await p.inputValue('#song-titel'), 'De zon')
        await p.keyboard.press('Escape')
        await p.click('#apptab-quotes')
        assert.equal(await p.inputValue('#admin-search'), 'ploeg cafe')
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
        assert.equal(calls.filter(c => c.write).length, 0)
    })

    test(engine.name() + ' · na een conflict en onderbroken goedkeuring komt een quote maar één keer in het bestand', async t => {
        const { p, signIn, calls, getFile } = await admin(t, engine, { conflict: true })
        await signIn()
        const first = p.locator('#quotes-list .item-card').first()
        await p.evaluate(() => { mock.fail = true })
        await first.locator('.btn-approve').click()
        await first.locator('.card-status.err').waitFor()
        assert.match(getFile(), /Ook nieuw/)
        assert.equal(calls.filter(c => c.write).length, 2)
        await p.evaluate(() => { mock.fail = false })
        await first.locator('.btn-approve').click()
        await first.locator('.card-status.ok').waitFor()
        assert.equal(calls.filter(c => c.write).length, 2)
        assert.equal(getFile().match(/Meer café voor de ploeg! ☕/g).length, 1)
        assert.equal(await p.evaluate(() => mock.updates[0]["pending_quotes/a 'b'/status"]), 'approved')
        await p.click('#approve-nr2')
        await p.locator('#qstatus-nr2.ok').waitFor()
        await p.click('#approve-nr3')
        await p.locator('#qstatus-nr3.err').waitFor()
        assert.equal(calls.filter(c => c.write).length, 2)
        await p.evaluate(() => { mock.fail = true })
        await p.click('#reject-nr1')
        await p.locator('#qstatus-nr1.err').waitFor()
        assert.equal(await p.isEnabled('#reject-nr1'), true)
    })

    test(engine.name() + ' · een vervangende bijlage wordt één keer verstuurd en laat het tijdstip intact', async t => {
        const { p, signIn, uploads } = await admin(t, engine)
        await signIn()
        await p.click('#apptab-klantparels')
        const edit = p.locator('#klantparels-list .item-card').filter({ hasText: 'Lekker buiten' }).locator('.btn-edit')
        await edit.click()
        assert.equal(await p.inputValue('#edit-date'), '2025-03-27')
        await p.fill('#edit-quote', 'Lekker binnen')
        await p.setInputFiles('#edit-media-input', audioFile)
        assert.ok(await p.isVisible('#edit-new-audio'))
        assert.ok(await p.isHidden('#edit-blur-wrap'))
        await p.evaluate(() => { mock.failKp = true })
        await p.click('#edit-save-btn')
        await p.waitForSelector('#edit-msg.error')
        assert.match(await p.innerText('#edit-msg'), /Teststoring/)
        await p.evaluate(() => { mock.failKp = false })
        await p.click('#edit-save-btn')
        await p.waitForSelector('#edit-modal', { state: 'hidden' })
        assert.equal(uploads(), 1)
        assert.deepEqual(await p.evaluate(() => mock.edits), [{
            category: 'trampolines', quote: 'Lekker binnen', customerName: 'verwijder', blurFaces: 'verwijder',
            mediaType: 'audio', imageUrl: audioUrl
        }])
        assert.equal(await p.getAttribute('#edit-new-audio', 'src'), null)
        await edit.click()
        await p.fill('#edit-date', '2025-03-30')
        await p.click('#edit-save-btn')
        await p.waitForSelector('#edit-modal', { state: 'hidden' })
        assert.equal(await p.evaluate(() => mock.edits[1].timestamp), '2025-03-30T12:00:00.000Z')
    })

    test(engine.name() + ' · redactie laat de beoordeling staan en bewaakt gelijktijdige wijzigingen', async t => {
        const { p, signIn, calls, getFile } = await admin(t, engine)
        await signIn()
        await p.click('#revise-nr1')
        await p.fill('#review-input', 'Onzin\n --- \nLosse quote')
        await p.click('#review-save')
        assert.match(await p.textContent('#review-message'), /scheidingsregels/)
        await p.fill('#review-input', 'Deze vraag is van demo@example.invalid')
        await p.click('#review-privacy button')
        assert.equal(await p.inputValue('#review-input'), 'Deze vraag is van […]')
        await p.evaluate(() => { mock.fail = true })
        await p.click('#review-save')
        assert.match(await p.textContent('#review-message'), /niet gelukt/)
        await p.evaluate(() => { mock.fail = false })
        await p.click('#review-save')
        await p.waitForSelector('#review-modal', { state: 'hidden' })
        assert.equal(calls.filter(c => c.write).length, 0)
        assert.match(await p.textContent('#qcard-nr1'), /vraag is van \[…\]/)
        assert.deepEqual(await p.evaluate(() => mock.pending[1]), { text: 'Deze vraag is van […]', submitted_at: 7 })
        await p.click('#revise-nr1')
        await p.fill('#review-input', 'Nieuw concept')
        await p.evaluate(() => { mock.pending[1].status = 'approved' })
        await p.click('#review-save')
        assert.match(await p.textContent('#review-message'), /intussen/)
        assert.equal(await p.inputValue('#review-input'), 'Nieuw concept')
        assert.equal(await p.evaluate(() => mock.pending[1].text), 'Deze vraag is van […]')
        await p.keyboard.press('Escape')
        await p.evaluate(() => { delete mock.pending[1].status })
        await p.click('#approve-nr1')
        await p.waitForSelector('#qstatus-nr1.ok')
        assert.match(getFile(), /vraag is van \[…\]/)
        assert.doesNotMatch(getFile(), /example|Tweede inzending|Nieuw concept/)
    })
}
