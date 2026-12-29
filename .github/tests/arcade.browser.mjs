import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'

for (const engine of engines) {
    test(engine.name() + ' · alle ingangen en teruglinks van de arcade', async (t) => {
        const p = await localPage(t, engine)
        await p.route('**/muziek/nummers.json', (r) =>
            r.fulfill({
                json: [
                    {
                        id: 'test',
                        titel: 'Test',
                        artiest: 'Test',
                        audio: '/test',
                        duur: 60,
                        tekst: Array.from({ length: 6 }, (_, i) => 'Deze proefzin heeft nummer ' + i).join('\n')
                    }
                ]
            })
        )
        await p.goto(site + 'overzicht/')
        await p.click('a[href="/games/"]')
        const games = site + 'games/'
        await p.waitForURL(games)
        const paths = [
            ['/game/', '#home:not([inert])', '#home .back'],
            ['/subway/', '#start:enabled', '#back'],
            ['/gokken/', '.chip', '#overview'],
            ['/muziek/#/kelder/spel', '[data-actie="k-zin"]', '.back-link']
        ]
        for (const [path, ready, back] of paths) {
            await p.click('a.launch[href="' + path + '"]')
            await p.waitForSelector(ready, { timeout: 15000 })
            assert.equal(await p.getAttribute(back, 'href'), '/games/', path)
            await p.click(back)
            await p.waitForURL(games)
        }
        const shortcuts = [
            ['/game/#cup', '#panel[open][data-mode=cup]'],
            ['/game/#sterren', '#panel[open][data-mode=stars]'],
            ['/subway/#oefenen', '#panel[open] #heading', 'Oefenbaan'],
            ['/subway/#records', '#panel[open] #heading', 'Mijn records'],
            ['/gokken/#sprint21', '#panel[open] #panelTitle', '21 Sprint'],
            ['/gokken/#stapel21', '#panel[open] #panelTitle', 'Stapel 21'],
            ['/muziek/#/kelder/spel/echt', '#slopvenster[open] .k-keuzes'],
            ['/muziek/#/kelder/spel/gotchi', '#slopvenster[open] .k-dier'],
            ['/game/#dagrun', '#panel[open][data-mode=daily]'],
            ['/subway/#dagrit', '#panel[open] #heading', 'Dagrit'],
            ['/gokken/#dagdeal', '#panel[open] #panelTitle', 'Dagdeal'],
            ['/muziek/#/kelder/spel', '#k-speldag']
        ]
        for (const [path, selector, title] of shortcuts) {
            await p.click('a:not(.launch)[href="' + path + '"]')
            await p.waitForSelector(selector, { timeout: 15000 })
            if (title) assert.equal(await p.innerText(selector), title)
            await p.goto(games)
        }
    })
    test(engine.name() + ' · dagkaart bijwerken, kopiëren en een nieuwe dag beginnen', async (t) => {
        const p = await localPage(t, engine, 1366, 820)
        await p.clock.install({ time: new Date('2026-07-07T21:59:15Z') })
        await p.goto(site + 'games/')
        await p.waitForSelector('#surprise:visible')
        assert.equal(await p.innerText('#progress'), '0 / 4 gehaald')
        await p.evaluate(() => {
            const date = '2026-07-07'
            const data = {
                'parkRun.days': { [date]: { meters: 600, stars: 3, coins: 112, hoops: 3 } },
                'parkRun.best': 1026,
                'bj-profile': { day: { date, best: 1100 }, xp: 143, stars: [2, 3] },
                'quote-rush.v1': {
                    daily: { [date]: { score: 3492, time: 44.7 } },
                    records: [{ score: 100, time: 10, clean: true }]
                },
                slopify_kelder: { speldag: { datum: date, gespeeld: ['gotchi'] }, tel: { spel: 4 } }
            }
            for (const [key, value] of Object.entries(data)) localStorage.setItem(key, JSON.stringify(value))
            window.dispatchEvent(new Event('storage'))
            Object.defineProperty(navigator, 'clipboard', {
                value: {
                    writeText: async (text) => {
                        window.copied = text
                    }
                }
            })
        })
        await p.evaluate(() => document.fonts.ready)
        assert.equal(await p.locator('.challenges .done').count(), 4)
        assert.equal(await p.innerText('#progress'), '4 / 4 gehaald')
        for (const [width, height] of [
            [1366, 820],
            [1051, 720],
            [768, 1024],
            [390, 844],
            [320, 568]
        ]) {
            await p.setViewportSize({ width, height })
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth))
            assert.ok(await p.locator('.art img').evaluateAll((nodes) => nodes.every((n) => n.naturalWidth > 0)))
        }
        await p.click('#share')
        assert.match(await p.evaluate(() => window.copied), /600 m · ★★★/)
        await p.clock.fastForward(60000)
        assert.equal(await p.innerText('#progress'), '0 / 4 gehaald')
        assert.equal(await p.innerText('#parkRecord'), 'Afstandsrecord · 1.026 m')
        assert.equal(await p.locator('#victory').isVisible(), false)
    })
}

for (const engine of engines) {
    test(engine.name() + ' · vier nieuwe spellen hebben eigen ingangen en een aparte dagscore', async t => {
        const p = await localPage(t, engine, 320, 568)
        await p.clock.setFixedTime(new Date('2026-12-29T15:00:00Z'))
        await p.goto(site + 'overzicht/')
        await p.tap('a[href="/sport/"]')
        await p.click('#back')
        await p.waitForURL(site + 'games/')
        const records = {
            trampoline: 1500, voetbal: 1700, basketbal: 1250, zwembad: 1400,
        }
        await p.evaluate(records => {
            for (const [id, score] of Object.entries(records)) {
                localStorage.setItem('exit-sportdag.v1.'+id, JSON.stringify({best:score, date:'2026-12-29',score}))
            }
            window.dispatchEvent(new Event('storage'))
        }, records)
        assert.equal(await p.innerText('#sportStand'), 'Vierkamp · 12/12 ★')
        assert.equal(await p.innerText('#progress'), '0 / 4 gehaald')
        assert.equal(await p.locator('.activity.played').count(), 4)
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth))
        assert.ok(await p.locator('.activity img').evaluateAll(nodes=>nodes.every(node=>node.naturalWidth>0)))
        for (const id of Object.keys(records)) {
            await p.click('a.activity[href="/sport/#'+id+'"]')
            await p.waitForSelector('body[data-id='+id+'] #start:visible')
            await p.tap('#back')
            await p.waitForSelector('#home:visible')
            await p.click('#back')
            await p.waitForURL(site+'games/')
        }
        await p.click('.stand')
        await p.waitForSelector('#panel[open] .values')
        assert.match(await p.innerText('#content'),/12 \/ 12 sterren/)
        await p.keyboard.press('Escape')
        await p.clock.setFixedTime(new Date('2026-12-29T23:00:01Z'))
        await p.click('#back')
        await p.waitForSelector('#surprise:visible')
        assert.equal(await p.innerText('#sportStand'),'Mijn vierkamp')
        assert.equal(await p.locator('.activity.played').count(),0)
    })
}
