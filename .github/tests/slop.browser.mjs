import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'

async function world(t, engine) {
    const p = await localPage(t, engine)
    const nummers = Array.from({ length: 8 }, (_, i) => ({
        id: 's' + i,
        titel: 'Test ' + i,
        artiest: 'Serie ' + i,
        duur: 12,
        audio: '/test' + i,
        tekst: 'Vraag ' + i + ' gaat over antwoord' + i + '\nDit kan twee dingen betekenen woord' + i
    }))
    await p.route('**/muziek/nummers.json', (r) => r.fulfill({ json: nummers }))
    await p.goto(site + 'muziek/#/kelder/spel')
    await p.waitForSelector('[data-actie=k-zin]')
    await p.evaluate(() => {
        window.clips = []
        window.scores = []
        Slopify.klank = () => {}
        Slopify.op('score', (...v) => scores.push(v))
        window.Audio = class {
            readyState = 1
            duration = 6
            paused = true
            constructor() {
                clips.push(this)
            }
            play() {
                this.paused = false
                return Promise.resolve()
            }
            pause() {
                this.paused = true
            }
            removeAttribute() {}
            load() {}
        }
    })
    const open = (id) => p.click('[data-actie=k-' + id + ']')
    const k = (id) => p.click('[data-k="' + id + '"]')
    const close = () => p.click('#slopvenster .sluit')
    const state = () => p.evaluate(() => JSON.parse(localStorage.slopify_kelder))

    async function checkWidth() {
        assert.ok(await p.locator('#slopvenster').evaluate((n) => n.scrollWidth <= n.clientWidth + 1))
    }
    return { p, open, k, close, state, checkWidth }
}

for (const engine of engines)
    test(engine.name() + ' · drie quizzen en herkansingen zonder tweede beloning', async (t) => {
        const { p, open, k, close, state, checkWidth } = await world(t, engine)
        for (const [id, n] of [
            ['zin', 6],
            ['echt', 8],
            ['raad', 5]
        ]) {
            await open(id)
            await checkWidth()
            let waar = 0
            const asked = new Set()
            const correct = async () =>
                p.evaluate((id) => {
                    const vraag = document.querySelector('.k-citaat')?.innerText
                    const answers = [...document.querySelectorAll('.k-keuzes button')].map(
                        (x) => x.lastChild.textContent
                    )
                    const key =
                        id === 'raad'
                            ? 'Test ' + clips.at(-1).src.slice(-1)
                            : id === 'zin'
                              ? 'antwoord' + vraag.split(' ')[1]
                              : null
                    const echt = id === 'echt' && /^(Vraag|Dit kan)/.test(vraag)
                    return [key ? answers.indexOf(key) : echt ? 0 : 1, answers.length, Number(echt), vraag || key]
                }, id)
            for (let i = 0; i < n; i++) {
                const [good, count, real, question] = await correct()
                assert(good >= 0)
                waar += real
                assert(!asked.has(question))
                asked.add(question)
                if (!i) {
                    if (id === 'raad') {
                        await k('meer')
                        await k('meer')
                        assert.equal(await p.evaluate(() => clips.at(-1).currentTime), 0)
                    }
                    await p.keyboard.press('Control+1')
                    assert.equal(await p.locator('.k-keuzes .goed').count(), 0)
                }
                await p.keyboard.press(String(((good + Number(i === 1)) % count) + 1))
                await p.waitForSelector('[data-k=verder]')
                if (id === 'raad') assert(await p.evaluate(() => clips.every((c) => c.paused)))
                await k('verder')
            }
            if (id === 'echt') assert.equal(waar, 4)
            const before = await state()
            assert.equal(before.records[id], id === 'raad' ? 10 : n - 1)
            assert(before.speldag.gespeeld.includes(id))
            await k('herkans')
            const [again] = await correct()
            await k('a' + again)
            await k('verder')
            assert.deepEqual(await state(), before)
            assert.equal(await p.evaluate((id) => scores.filter((a) => a[0] === id).length, id), 1)
            await k('weer')
            await close()
        }
    })

for (const engine of engines)
    test(engine.name() + ' · Koebelheld telt een tik één keer en hervat op de juiste tel', async (t) => {
        const { p, open, k, close, state, checkWidth } = await world(t, engine)
        await p.route('**/test*', (r) => r.abort())
        await p.evaluate(() => {
            window.ritme = { currentTime: 0 }
            Slopify.klankKlok = () => ritme
            window.tikken = []
            Slopify.klank = (type) => tikken.push(type)
        })
        await open('koebelheld')
        await p.waitForSelector('.k-koe')
        await checkWidth()
        await k('start')
        const tijd = (v) =>
            p.evaluate((v) => {
                ritme.currentTime = v
            }, v)
        for (let i = 0; i < 5; i++) {
            await tijd(0.51 + i * 0.5)
            if (i === 2) await p.locator('.k-koe').tap()
            else await p.keyboard.press('Space')
        }
        assert.equal(await p.locator('#k-combo').innerText(), '5 op rij')
        assert.equal(await p.evaluate(() => tikken.filter((k) => k === 'koebel').length), 5)
        await p.keyboard.press('p')
        await tijd(500)
        await p.waitForTimeout(100)
        assert.equal(await p.locator('#k-tik').innerText(), 'Gepauzeerd')
        await k('start')
        for (let i = 5; i < 40; i++) {
            await tijd(500.5 + (i - 4) * 0.5)
            await p.keyboard.press('Space')
        }
        await tijd(521)
        await p.waitForSelector('.k-score')
        const s = await state()
        assert.equal(s.records.koebel, 100)
        assert(s.speldag.gespeeld.includes('koebelheld'))
        assert.equal(await p.evaluate(() => scores.length), 1)
        await k('weer')
        await p.locator('.k-koe').tap()
        await close()
        const n = await p.evaluate(() => tikken.length)
        await tijd(525)
        await p.waitForTimeout(120)
        assert.equal(await p.evaluate(() => tikken.length), n)
    })

for (const engine of engines)
    test(engine.name() + ' · bingo beloont één keer en Dierenrij bewaart de beste reeks', async (t) => {
        const { p, open, k, close, state, checkWidth } = await world(t, engine)
        await p.evaluate(() => {
            window.aan = false
            Slopify.speelt = () => aan
            Slopify.wissel = () => {
                aan = !aan
                Slopify.audio.dispatchEvent(new Event(aan ? 'play' : 'pause'))
            }
        })
        await open('bingo')
        await k('0')
        assert.equal((await state()).bingo.aan.length, 0)
        await k('speel')
        for (let i = 0; i < 3; i++) await k(String(i))
        assert.equal(await p.locator('.bijna').getAttribute('data-k'), '3')
        await checkWidth()
        await k('nieuw')
        await k('hou')
        assert.equal((await state()).bingo.aan.length, 3)
        await k('3')
        const eerst = await state()
        assert.equal(eerst.tel.bingo, 1)
        await close()
        await open('bingo')
        assert.equal(await p.locator('.k-bingo .lijn').count(), 4)
        for (let i = 4; i < 16; i++) await k(String(i))
        assert.equal(await p.locator('.k-bingo .lijn').count(), 16)
        assert.equal((await state()).tel.bingo, 1)
        assert.equal((await state()).munten, eerst.munten)
        await k('nieuw')
        await k('vervang')
        assert.equal((await state()).bingo.aan.length, 0)
        await close()
        await open('gotchi')
        await k('memory')
        const rij = () =>
            p
                .locator('.k-dierenrij span')
                .evaluateAll((nodes) =>
                    nodes.map((x) => ['Kuiken', 'Eend', 'Kikker', 'Kat'].indexOf(x.getAttribute('aria-label')))
                )
        const zelf = await rij()
        await k('start')
        await k('d' + ((zelf[0] + 1) % 4))
        await k('herhaal')
        assert.deepEqual(await rij(), zelf)
        for (let n = 3; n <= 8; n++) {
            const reeks = await rij()
            assert.equal(reeks.length, n)
            if (n === 8) {
                await p.setViewportSize({ width: 320, height: 568 })
                await checkWidth()
            }
            await k('start')
            for (const [i, index] of reeks.entries()) {
                if (i % 2) await k('d' + index)
                else await p.keyboard.press(String(index + 1))
            }
            assert.equal((await state()).gotchi.geheugen, n)
            if (n < 8) await k('volgende')
        }
        assert.equal((await state()).tel.spel, 2)
        assert.equal((await state()).gotchi.gegeten, 0)
        await k('terug')
        await close()
        await p.reload()
        await open('gotchi')
        assert.match(await p.locator('[data-k=memory]').innerText(), /8 \/ 8/)
        await p.evaluate(() => {
            Slopify.meld('beurt', Slopify.online[0])
        })
        assert.equal((await state()).gotchi.gegeten, 1)
        assert.equal(await p.locator('[role=progressbar]').last().getAttribute('aria-valuenow'), '33')
    })

for (const engine of engines) {
    test(engine.name() + ' · Dagtrio telt unieke spellen, bewaart de week en wisselt om Nederlandse middernacht', async t => {
        const p = await localPage(t, engine, 340, 800)
        await p.clock.install({ time: new Date('2026-07-07T21:59:15Z') })
        await p.route('**/muziek/nummers.json', r => r.fulfill({ json: [] }))
        await p.route('**/muziek/artiesten.json', r => r.fulfill({ json: {} }))
        await p.goto(site + 'muziek/#/kelder/spel/trio')
        const selectie = () => p.locator('#dagtrio [data-spel]').evaluateAll(nodes => nodes.map(n => n.dataset.spel))
        const doe = id => p.evaluate(id => Slopify.spelGedaan(id), id)
        await p.waitForSelector('#dagtrio details[open]')
        const rij = await selectie()
        assert.equal(new Set(rij).size, 3)
        await doe(rij[0])
        await doe(rij[0])
        assert.equal(await p.textContent('.trio-kop strong'), '1/3')
        await doe(rij[2])
        await doe(rij[1])
        assert.equal(await p.textContent('.trio-kop strong'), '3/3')
        assert.equal(await p.locator('.trio-week li.vol').count(), 1)
        await p.reload()
        await p.waitForSelector('#dagtrio details[open]')
        assert.equal(await p.textContent('.trio-kop strong'), '3/3')
        await p.clock.fastForward(61000)
        assert.notDeepEqual(await selectie(), rij)
        assert.equal(await p.textContent('.trio-kop strong'), '0/3')
        assert.equal(await p.locator('.trio-week li.vol').count(), 1)
        assert.equal(await p.locator('.trio-week li').count(), 7)
        assert.equal(await p.textContent('.trio-week li:nth-child(6) strong'), '3/3')
        assert.equal(await p.evaluate(() => JSON.parse(localStorage.slopify_spelweek)['2026-07-07'].length), 3)
        assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true)
    })
}
