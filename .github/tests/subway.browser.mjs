import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'

for (const engine of engines)
  test(engine.name() + ' · één aanraking wisselt één baan en pauze houdt de afstand vast', async (t) => {
    const p = await localPage(t, engine, 320, 568)
    await p.goto(site + 'subway/#oefenen')
    await p.waitForSelector('#action', { timeout: 15000 })
    await p.check('#padOn')
    await p.click('#action')
    const lane = async (index) => p.waitForSelector('#lane[data-index="' + index + '"]')
    await lane(1)
    for (const [direction, target] of [
      ['right', 2],
      ['left', 1],
      ['left', 0],
      ['right', 1],
    ]) {
      await p.tap('[data-dir="' + direction + '"]')
      await lane(target)
    }
    await p.locator('[data-dir=right]').press('Enter')
    await lane(2)
    await p.locator('[data-dir=left]').press('Space')
    await lane(1)
    await p.keyboard.press('ArrowLeft')
    await lane(0)
    await p.keyboard.press('ArrowRight')
    await lane(1)
    assert.ok(
      await p.locator('#pad button').evaluateAll((nodes) =>
        nodes.every((n) => {
          const r = n.getBoundingClientRect()
          return r.width >= 44 && r.left >= 0 && r.right <= innerWidth
        }),
      ),
    )
    await p.keyboard.press('p')
    const distance = await p.textContent('#meters')
    await p.waitForTimeout(150)
    assert.equal(await p.textContent('#meters'), distance)
    await p.click('#action')
    await p.waitForSelector('#count')
    assert.equal(await p.textContent('#meters'), distance)
    await p.waitForSelector('#count', { state: 'hidden' })
    await p.waitForFunction((old) => document.getElementById('meters').textContent !== old, distance)
    await p.keyboard.press('p')
    await p.click('#home')
    assert.equal(await p.evaluate(() => localStorage.getItem('parkRun.best')), null)
  })

for (const engine of engines)
  test(engine.name() + ' · Parkduel geeft het toestel door, hervat de tweede beurt en houdt records gescheiden', async t => {
    const p = await localPage(t, engine, 320, 568)
    await p.addInitScript(() => { localStorage['parkRun.best'] = '12765' })
    await p.goto(site + 'subway/#parkduel')
    await p.waitForSelector('#action', { timeout: 15000 })
    assert.equal(await p.textContent('#heading'), 'Parkduel')
    await p.click('[data-duel=series]')
    assert.match(await p.textContent('#duel-note'), /600/)
    await p.click('[data-duel=short]')
    await p.click('#action')
    await p.waitForSelector('#target')
    assert.equal(await p.textContent('#routeName'), 'Speler 1')
    // Zonder te sturen is de tweede hindernis fataal. Speel de twee beurten echt uit.
    await p.waitForSelector('#duel-change', { timeout: 18000 })
    assert.equal(await p.textContent('#heading'), 'Geef door!')
    assert.equal(await p.textContent('#action'), 'Start speler 2')
    const first = await p.textContent('.duel-comparison .stat:first-of-type b')
    await p.reload()
    await p.waitForSelector('#duel-change', { timeout: 15000 })
    assert.equal(await p.textContent('#action'), 'Start speler 2')
    assert.equal(await p.textContent('.duel-comparison .stat:first-of-type b'), first)
    await p.click('#action')
    await p.waitForSelector('#duel-marker')
    assert.equal(await p.textContent('#routeName'), 'Speler 2')
    await p.waitForSelector('#duel-change', { timeout: 18000 })
    assert.equal(await p.textContent('#action'), 'Revanche')
    assert.equal(await p.textContent('#heading'), 'Gelijkspel!')
    assert.equal(await p.evaluate(() => sessionStorage.getItem('parkRun.duel')), null)
    assert.deepEqual(await p.evaluate(() => ['best','days','coins','streak'].map(k => localStorage.getItem('parkRun.' + k))), ['12765', null, null, null])
    await p.click('#duel-change')
    assert.equal(await p.textContent('#heading'), 'Parkduel')
    await p.click('#home')
    assert.ok(await p.locator('header :is(button,a):visible').evaluateAll(nodes =>
      nodes.every(el => { const r = el.getBoundingClientRect(); return r.width >= 40 && r.right <= innerWidth })))
    await p.click('#duel')
    assert.equal(await p.textContent('#heading'), 'Parkduel')
  })
