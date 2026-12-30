import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'

for (const engine of engines) {
    test(engine.name() + ' · overzicht zoekt, combineert filters en onthoudt bewaarde pagina’s', async t => {
        const p = await localPage(t, engine, 390, 844)
        await p.goto(site + 'overzicht/')
        await p.waitForSelector('#query:visible')
        const input = p.locator('#query')
        const visible = p.locator('article:visible')
        assert.equal(await visible.count(), 12)
        await p.keyboard.press('/')
        assert.equal(await p.evaluate(() => document.activeElement.id), 'query')
        await input.fill('kaárt robot')
        assert.equal(await visible.count(), 1)
        assert.equal(await visible.locator('h2').innerText(), 'Brainrot Blackjack')
        await visible.locator('.save').tap()
        await p.click('button[data-group="Muziek"]')
        assert.ok(await p.isVisible('#empty'))
        await p.click('#reset')
        await p.reload()
        await p.tap('button[data-group="bewaard"]')
        assert.equal(await visible.count(), 1)
        assert.equal(await visible.locator('h2').innerText(), 'Brainrot Blackjack')
        await visible.locator('.save').tap()
        assert.ok(await p.isVisible('#empty'))
        await p.click('#reset')
        await p.tap('button[data-group="Games"]')
        assert.equal(await visible.count(), 6)
        for (const width of [320, 359, 360, 393, 441, 665, 740, 800, 1080, 1100, 1366]) {
            await p.setViewportSize({ width, height: 700 })
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '' + width)
            assert.ok((await input.boundingBox()).width > 175, '' + width)
        }
        await p.goto(site + '404.html')
        await p.click('a[href="/overzicht/"]')
        await p.waitForURL(site + 'overzicht/')
    })

    test(engine.name() + ' · bladwijzers zonder opslag blijven bruikbaar in het tabblad', async t => {
        const p = await localPage(t, engine, 320, 568)
        await p.addInitScript(() => { Storage.prototype.setItem = () => { throw Error('Geen ruimte') } })
        await p.goto(site + 'overzicht/')
        await p.tap('[data-id="quotes"] button.save')
        assert.ok(await p.isVisible('#storage-note'))
        await p.tap('button[data-group="bewaard"]')
        assert.equal(await p.locator('article:visible a.card').getAttribute('href'), '/quotes/')
    })

    test(engine.name() + ' · het thema volgt het apparaat en onthoudt een eigen keuze', async t => {
        const p = await localPage(t, engine)
        await p.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
        await p.goto(site + 'overzicht/?winter')
        await p.waitForSelector('html.winter[data-theme=dark]')
        assert.equal(await p.isVisible('canvas.winter-sneeuw'), false)
        await p.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' })
        await p.waitForSelector('html:not([data-theme])')
        await p.tap('#theme-toggle')
        await p.waitForSelector('html[data-theme=dark]')
        await p.reload()
        await p.waitForSelector('html[data-theme=dark] #theme-toggle[aria-label="Licht thema"]')
        await p.evaluate(() => {
            localStorage.removeItem('theme')
            window.dispatchEvent(new StorageEvent('storage', { key: 'theme' }))
        })
        await p.waitForSelector('html:not([data-theme])')
    })
}
