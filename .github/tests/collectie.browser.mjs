import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'

const source = 'Een ijskoude koffie.\n---\nEen goed café.\n---\nTest <b>alleen tekst</b>'
const firebase = () => {
    let scores = {}
    const listeners = {}
    window.firebase = {
        initializeApp() {},
        database() { return this },
        ref(path) {
            return {
                on(event, fn) {
                    if (event === 'value') {
                        listeners[path] = fn
                        fn({ val: () => path === 'votes' ? scores : 0 })
                    }
                },
                limitToLast() { return this },
                async once() { return { forEach() {} } },
                async transaction(fn) {
                    if (window.fail) throw new Error('test')
                    const key = path.slice('votes/'.length)
                    scores[key] = fn(scores[key])
                    listeners.votes({ val: () => scores })
                    return { committed: true }
                },
                async push(value) { window.submitted = value }
            }
        }
    }
}

for (const engine of engines) {
    test(engine.name() + ' · een daglink sluit de collectie en volgt de Nederlandse datum bij terugkeer', async t => {
        const p = await localPage(t, engine)
        await p.clock.setFixedTime(new Date('2026-03-29T21:59:58Z'))
        await p.route('**/quotes/quotes.md', r => r.fulfill({ body: source }))
        await p.goto(site + 'quotes/#collectie')
        await p.waitForSelector('#library[open]')
        await p.goto(site + 'quotes/#bewaard')
        await p.waitForSelector('#library[open] [data-filter=saved][aria-pressed=true]')
        await p.goto(site + 'quotes/#vandaag')
        await p.waitForSelector('#library', { state: 'hidden' })
        const first = await p.innerText('#quote-text')
        await p.clock.setFixedTime(new Date('2026-03-29T22:00:02Z'))
        await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
        await p.waitForFunction(old => document.getElementById('quote-text').textContent !== old, first)
        assert.equal(await p.innerText('#source'), 'Quote van de dag')
        await p.tap('#previous-btn')
        assert.equal(await p.innerText('#quote-text'), first)
        assert.equal(p.url(), site + 'quotes/')
        await p.tap('#today-btn')
        assert.equal(p.url(), site + 'quotes/#vandaag')
    })

    test(engine.name() + ' · collectie, dagquote, terug en gedeelde links werken zonder de stemdienst', async t => {
        const p = await localPage(t, engine, 320, 568)
        await p.route('**/quotes/quotes.md', r => r.fulfill({ body: source }))
        await p.goto(site + 'quotes/#collectie')
        await p.fill('#find', 'cafe')
        assert.equal(await p.locator('#results button').count(), 1)
        await p.tap('#results button')
        assert.equal(await p.innerText('#quote-text'), 'Een goed café.')
        await p.tap('#save-btn')
        await p.keyboard.press('ArrowRight')
        assert.notEqual(await p.innerText('#quote-text'), 'Een goed café.')
        await p.keyboard.press('ArrowLeft')
        assert.equal(await p.innerText('#quote-text'), 'Een goed café.')
        await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async url => { window.url = url } } }))
        await p.click('#copy-btn')
        const url = await p.evaluate(() => window.url)
        assert.match(url, /\/quotes\/#q=[\w-]+$/)
        await p.goto(site + 'quotes/#vandaag')
        await p.waitForSelector('#today-btn:enabled')
        assert.equal(await p.innerText('#source'), 'Quote van de dag')
        const today = await p.innerText('#quote-text')
        await p.reload()
        await p.waitForSelector('#today-btn:enabled')
        assert.equal(await p.innerText('#quote-text'), today)
        await p.tap('#saved-btn')
        assert.equal(await p.locator('#results button').count(), 1)
        await p.keyboard.press('Escape')
        await p.goto(url)
        await p.waitForFunction(() => document.getElementById('quote-text').textContent === 'Een goed café.')
        assert.equal(await p.getAttribute('#save-btn','aria-pressed'), 'true')
        await p.tap('#save-btn')
        await p.tap('#saved-btn')
        assert.equal(await p.locator('#results button').count(), 0)
        await p.tap('#library [data-filter="all"]')
        assert.equal(await p.locator('#results button').count(), 3)
        assert.equal(await p.locator('#results b').count(), 0)
        for (const width of [320, 358, 386, 667, 790, 820, 1024, 1440]) {
            await p.setViewportSize({ width, height: 600 })
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('library').scrollWidth <= document.getElementById('library').clientWidth), '' + width)
        }
    })

    test(engine.name() + ' · stemmen, mislukte stem, scorebord en quote indienen met lokale data', async t => {
        const p = await localPage(t, engine, 390, 844)
        await p.route('**/quotes/quotes.md', r => r.fulfill({ body: source }))
        await p.route('https://www.gstatic.com/firebasejs/**', r => r.fulfill({
            contentType: 'text/javascript', body: r.request().url().includes('app-compat') ? '(' + firebase + ')()' : ''
        }))
        await p.goto(site + 'quotes/')
        await p.waitForSelector('#upvote-btn:enabled')
        await p.tap('#upvote-btn')
        assert.equal(await p.innerText('#score-display'), '1')
        assert.ok(await p.isVisible('#crown'))
        await p.evaluate(() => { window.fail = true })
        await p.tap('#downvote-btn')
        assert.equal(await p.getAttribute('#upvote-btn','aria-pressed'), 'true')
        assert.match(await p.innerText('#notice'), /niet opgeslagen/)
        await p.evaluate(() => { window.fail = false })
        await p.tap('#downvote-btn')
        assert.equal(await p.innerText('#score-display'), '-1')
        await p.tap('#scoreboard-btn')
        assert.equal(await p.locator('#scoreboard-content button').count(), 6)
        assert.equal(await p.locator('#scoreboard-content b').count(), 0)
        await p.locator('#scoreboard-content button').first().click()
        await p.tap('#add-btn')
        await p.fill('textarea#add-quote-textarea', 'Een goed cafe.')
        await p.tap('#submit-quote-btn')
        assert.match(await p.innerText('#add-result'), /vergelijkbare/)
        await p.fill('#add-quote-textarea', 'Test met proef@example.invalid')
        await p.tap('#quote-privacy button')
        assert.equal(await p.inputValue('#add-quote-textarea'), 'Test met […]')
        await p.tap('#quote-privacy button')
        assert.equal(await p.inputValue('#add-quote-textarea'), 'Test met proef@example.invalid')
        await p.fill('#add-quote-textarea', 'We testen hier een nieuwe inzending zonder publicatie.')
        assert.ok(await p.isHidden('#quote-privacy'))
        await p.tap('#submit-quote-btn')
        assert.equal(await p.evaluate(() => window.submitted.status), 'pending')
        assert.equal(await p.inputValue('#add-quote-textarea'), '')
    })
}
