import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, serveGames } from './local-page.mjs'

for (const engine of engines) {
  test(engine.name() + ' · drie optionele downloads, herstel en spelen zonder server', async (t) => {
    const { url, stop } = await serveGames(t)
    const b = await engine.launch({ args: engine.name() === 'chromium' ? ['--enable-unsafe-swiftshader'] : [] })
    t.after(() => b.close())
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'reduce',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript(() => {
      if (location.protocol !== 'http:') return
      localStorage.setItem('parkRun.sound', 'off')
      localStorage.setItem('bj-sound', 'off')
    })
    p.setDefaultTimeout(15000)
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    const keys = () => p.evaluate(async () => (await caches.keys()).sort())
    const saved = () => p.getByText('Offlinekopie verwijderen', { exact: true }).waitFor()
    const quote = 'quote-rush.offline.?v=test123'
    const cards = 'brainrot-blackjack.offline.?v=test123'
    const park = 'park-run.offline.?v=test123'

    await p.goto(url + 'game/')
    assert.deepEqual(await keys(), [])
    await p.click('[data-action=settings]')
    await p.click('[data-action=offline]')
    await p.waitForSelector('[data-action=offline][aria-pressed=true]:enabled')
    await p.goto(url + 'gokken/')
    await p.click('#style')
    await click('Spel')
    await click('Bewaar voor offline spelen')
    await saved()
    await p.goto(url + 'subway/')
    await p.click('#help')
    await p.click('#offline')
    await saved()
    assert.deepEqual(await keys(), [cards, park, quote])

    // De browser kan een cache opruimen terwijl de registratie nog bestaat.
    // Verlies van één module moet ook worden opgemerkt.
    for (const [game, name, path] of [
      ['subway', park, ''],
      ['game', quote, 'cup.js?v=test123'],
      ['gokken', cards, 'coach.js?v=test123'],
    ]) {
      const file = url + game + '/' + path
      const removed = await p.evaluate(
        async ({ name, file, path }) => (path ? (await caches.open(name)).delete(file) : caches.delete(name)),
        { name, file, path },
      )
      assert.equal(removed, true)
      await p.goto(url + game + '/')
      if (game === 'game') {
        await p.click('[data-action=settings]')
        await p.waitForSelector('[data-action=offline][aria-pressed=true]:enabled')
      } else {
        if (game === 'subway') await p.click('#help')
        else {
          await p.click('#style')
          await click('Spel')
        }
        await saved()
      }
      assert.equal(
        await p.evaluate(async ({ name, file }) => !!(await caches.match(file, { cacheName: name })), {
          name,
          file,
        }),
        true,
      )
    }

    // Sluit ook alle open verbindingen. De documenten en modules moeten nu
    // uit de juiste gedownloade versie komen.
    await p.goto('about:blank')
    await stop()
    const open = async (path) => {
      const response = await p.goto(url + path)
      assert.ok(response.fromServiceWorker(), path)
    }
    await open('game/#postkamer')
    await p.click('[data-action=post-start][data-value="3"]')
    await p.click('[data-action=post-open][data-value="0"]')
    assert.equal(await p.locator('.envelope.open').count(), 1)
    await open('gokken/#trio21')
    await p.click('[data-trio="5"]')
    await click('Hint')
    assert.equal(await p.locator('.trioBoard .suggested').count(), 3)
    await open('subway/#parkduel')
    await p.click('[data-duel=series]')
    await p.click('#action')
    await p.waitForSelector('#target')
    assert.equal(await p.textContent('#routeName'), 'Speler 1')
    await open('game/#cup')
    await p.click('[data-action=cup-start]')
    await p.click('[data-action=cup-play]')
    await p.waitForSelector('#ring-score')
    await p.keyboard.press('p')
    await open('gokken/#dagstapel')
    await click('Begin met 52 kaarten')
    await p.keyboard.press('1')
    assert.ok(await p.evaluate(() => localStorage.getItem('bj-resume-dagstapel')))
    await open('game/#sterren')
    await p.click('[data-action=star-start]')
    await p.keyboard.press('p')
    await p.click('[data-action=lesson]')
    assert.match(await p.innerText('#level-title'), /Oefenen/)
    await open('subway/#dagrit')
    await p.click('#action')
    await p.waitForSelector('#target')
    await p.keyboard.press('p')
    assert.equal(await p.textContent('#heading'), 'Pauze')
    await p.click('#home')
    await p.click('#help')
    await click('Offlinekopie verwijderen')
    await p.waitForSelector('#offline:enabled')
    assert.deepEqual(await keys(), [cards, quote])
    assert.ok(await p.evaluate(() => localStorage.getItem('bj-resume-dagstapel')))
    assert.deepEqual(errors, [])
  })
}
