import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { engines, localPage, site } from './local-page.mjs'

const start = site + 'overzicht/#bewaard'
const file = {
    format: 'dnssec-bladwijzers', version: 1,
    pages: ['music', 'music'], games: ['/game/#postkamer'], quotes: ['123-abc'], pearls: ['demo']
}
const upload = (p, obj) => p.setInputFiles('#bookmark-file', {
    name: 'bladwijzers.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj))
})

for (const engine of engines) {
    test(engine.name() + ' · bladwijzers meenemen werkt met voorvertoning en een apart akkoord', async t => {
        const p = await localPage(t, engine, 320, 620)
        await p.goto(start)
        await p.tap('#carry')
        await p.waitForSelector('#transfer[open]')
        assert.ok(await p.isDisabled('#download-bookmarks'))
        await upload(p, { ...file, pages: ['niet-in-de-lijst'] })
        await p.getByText('Kies een geldig', { exact: false }).waitFor()
        assert.ok(await p.isHidden('#merge-bookmarks'))
        await upload(p, file)
        await p.waitForSelector('#merge-bookmarks:visible')
        assert.equal(await p.textContent('[data-new="pages"]'), '1')
        assert.equal(await p.evaluate(() => localStorage.getItem('dnssec.pages')), null)
        assert.ok(await p.locator('#transfer').evaluate(el => el.scrollWidth <= el.clientWidth))
        await p.press('#merge-bookmarks', 'Escape')
        assert.equal(await p.evaluate(() => localStorage.getItem('dnssec.pages')), null)
        await p.tap('#carry')
        await upload(p, file)
        await p.tap('#merge-bookmarks')
        await p.getByText('4 bladwijzers toegevoegd.').waitFor()
        await p.click('#close-transfer')
        assert.equal(await p.textContent('#saved-count'), '4')
        assert.equal(await p.textContent('article:visible h2'), 'Slopify')
        for (const k of ['quotes','pearls','games']) assert.equal(await p.textContent('[data-list="'+k+'"] span'), '1')
        await p.tap('[data-list="games"]')
        await p.waitForSelector('#finder[open] #pinned[aria-pressed=true]')
        assert.equal(await p.locator('#results li:visible').count(), 1)
        assert.equal(await p.textContent('#results li:visible strong'), 'Postkamer')
        await p.tap('#pinned')
        assert.ok(p.url().endsWith('#spelzoeker'))
        await p.tap('#leaveFinder')
        assert.equal(p.url(), site + 'games/')
    })

    test(engine.name() + ' · downloaden bevat alleen verwijzingen en bij tussentijdse wijzigingen volgt een nieuw overzicht', async t => {
        const p = await localPage(t, engine, 1200, 800)
        await p.goto(site + 'overzicht/')
        await p.click('[data-id="quotes"] button.save')
        await p.evaluate(() => localStorage.setItem('slopify_momenten', 'persoonlijk'))
        await p.click('[data-group="bewaard"]')
        assert.equal(p.url(), start)
        await p.click('#carry')
        const [download] = await Promise.all([p.waitForEvent('download'), p.click('#download-bookmarks')])
        const data = JSON.parse(await readFile(await download.path(), 'utf8'))
        assert.deepEqual(data, { format: file.format, version: 1, pages: ['quotes'], quotes: [], pearls: [], games: [] })
        await upload(p, file)
        await p.waitForSelector('#merge-bookmarks:visible')
        await p.evaluate(() => localStorage.setItem('dnssec.pages', '["quotes","music"]'))
        await p.click('#merge-bookmarks')
        await p.getByText('Je bladwijzers zijn tussendoor gewijzigd.', { exact: false }).waitFor()
        assert.equal(await p.textContent('[data-new="pages"]'), '0')
        assert.equal(await p.evaluate(() => localStorage.getItem('dnssec.games')), null)
        await p.click('#merge-bookmarks')
        await p.getByText('3 bladwijzers toegevoegd.').waitFor()
        assert.equal(await p.evaluate(() => localStorage.getItem('dnssec.pages')), '["quotes","music"]')
        await upload(p, file)
        await p.getByText('Dit bestand bevat geen nieuwe bladwijzers.').waitFor()
        assert.ok(await p.isHidden('#merge-bookmarks'))
    })
}
