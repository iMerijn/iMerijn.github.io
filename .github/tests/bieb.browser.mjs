import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'

async function player(t, engine, { queue = 0, hash = 'momenten', width = 390 } = {}) {
    const p = await localPage(t, engine, width, 844)
    const tracks = Array.from({ length: Math.max(4, queue + 1) }, (_, i) => ({
        id: 'voorbeeld-' + i, titel: 'Proef ' + i, artiest: i === 1 ? 'Café' : 'Studio', duur: 180, audio: '/mock-' + i
    }))
    await p.route('**/muziek/nummers.json', r => r.fulfill({ json: tracks }))
    await p.route('**/muziek/artiesten.json', r => r.fulfill({ json: {} }))
    await p.addInitScript(ids => {
        if (ids.length && !localStorage.slopify_verder)
            localStorage.slopify_verder = JSON.stringify({ id: ids[0], t: 37, rij: ids })
        // Geen audio ophalen. Alleen metadata, opdrachten aan de speler en de gedeelde URL testen.
        window.started = 0
        HTMLMediaElement.prototype.play = function() { started++; return Promise.resolve() }
        Object.defineProperty(navigator, 'share', { value: async data => { window.sent = data.url } })
        Object.defineProperty(navigator, 'clipboard', { value: { writeText: async url => { window.sent = url } } })
    }, queue ? tracks.slice(0, queue + 1).map(n => n.id) : [])
    await p.goto(site + 'muziek/#/' + hash)
    await p.evaluate(() => Slopify.klaar)
    return p
}
const act = name => '[data-actie="moment-' + name + '"]'
const list = '.moment-rij'
const key = k => '#slopvenster [data-k="' + k + '"]'
const saved = p => p.evaluate(() => JSON.parse(localStorage.slopify_momenten))
const verifyWidth = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1))

for (const engine of engines) {
    test(engine.name() + ' · tijdstip opslaan, wijzigen, zoeken, delen en ongedaan maken', async t => {
        const p = await player(t, engine, { hash: 'nummer/voorbeeld-1?t=66', width: 360 })
        await p.click(act('nieuw'))
        assert.equal(await p.inputValue('#moment-form [name=tijd]'), '1:06')
        await p.fill('#moment-form [name=label]', 'Alleen voor mij')
        await p.fill('#moment-form [name=tijd]', '3:00')
        await p.click('#moment-form button')
        assert.match(await p.textContent('#moment-fout'), /2:59/)
        await p.fill('#moment-form [name=tijd]', '1:04')
        await p.click('#moment-form button')
        assert.equal((await saved(p))[0].t, 64)
        await p.click('#nummer-momenten ' + act('wijzig'))
        await p.fill('#moment-form [name=tijd]', '52')
        await p.click('#moment-form button')
        assert.equal((await saved(p)).length, 1)
        await p.click('#nummer-momenten a')
        await p.reload()
        await p.waitForSelector(list)
        assert.equal(await p.evaluate(() => started), 0)
        await p.fill('#moment-zoek', 'cafe MIJ')
        assert.equal(await p.locator(list).count(), 1)
        await p.click(act('deel'))
        await p.waitForFunction(() => window.sent)
        assert.equal(await p.evaluate(() => sent), site + 'muziek/#/nummer/voorbeeld-1?t=52')
        await p.fill('#moment-zoek', 'nergens')
        assert.equal(await p.locator(list).count(), 0)
        await p.fill('#moment-zoek', '')
        await p.click(act('wis'))
        assert.deepEqual(await saved(p), [])
        await p.click(act('herstel'))
        assert.equal((await saved(p))[0].t, 52)
        await verifyWidth(p)
        await p.click(act('speel'))
        assert.deepEqual(await p.evaluate(() => [started, Slopify.huidig.id, Slopify.nuOp()]), [1, 'voorbeeld-1', 52])
    })

    test(engine.name() + ' · B bewaart het actuele tijdstip zonder autoplay of dubbele bladwijzer', async t => {
        const p = await player(t, engine, { queue: 4, width: 1280 })
        assert.equal(await p.isVisible('#moment-nu'), true)
        await p.keyboard.press('b')
        assert.equal(await p.inputValue('#moment-form [name=tijd]'), '0:37')
        await p.fill('#moment-form [name=label]', 'Moment <b>1</b>')
        await p.click('#moment-form button')
        assert.equal(await p.textContent('.moment-naam strong'), 'Moment <b>1</b>')
        await p.click('#moment-nu')
        await p.click('#moment-form button')
        assert.equal((await saved(p)).length, 1)
        assert.equal(await p.evaluate(() => started), 0)
        await verifyWidth(p)
    })

    test(engine.name() + ' · wachtrij doorzoeken, verplaatsen, alles herstellen en later hervatten', async t => {
        const p = await player(t, engine, { queue: 62, width: 360 })
        const ids = () => p.evaluate(() => Slopify.hierna())
        const before = await ids()
        assert.equal(before.length, 62)
        await p.keyboard.press('q')
        assert.equal(await p.locator('#rij-lijst li').count(), 60)
        await p.click('#rij-meer')
        assert.equal(await p.locator('#rij-lijst li').count(), 62)
        await p.fill('#rij-zoek', 'Cafe')
        assert.equal(await p.locator('#rij-lijst li').count(), 1)
        await p.click(key('a0'))
        assert.deepEqual((await ids()).slice(0, 2), ['voorbeeld-2', 'voorbeeld-1'])
        await p.click(key('w1'))
        assert.equal((await ids()).length, 61)
        await p.click(key('herstel'))
        await p.click(key('herstel'))
        assert.deepEqual(await ids(), before)
        await p.click(key('leeg'))
        assert.deepEqual(await ids(), [])
        await p.click(key('herstel'))
        assert.deepEqual(await ids(), before)
        assert.ok(await p.locator('#slopvenster').evaluate(n => n.scrollWidth <= n.clientWidth + 1))
        await p.click(key('w0'))
        await p.reload()
        await p.evaluate(() => Slopify.klaar)
        assert.deepEqual(await ids(), before.slice(1))
        assert.equal(await p.evaluate(() => started), 0)
    })
}
