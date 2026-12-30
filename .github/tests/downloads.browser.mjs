import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, serveGames } from './local-page.mjs'

const names = { games: 'dnssec-arcade', sport: 'exit-sportdag', game: 'quote-rush', subway: 'park-run', gokken: 'brainrot-blackjack' }
const cache = id => names[id] + '.offline.?v=test123'

for (const engine of engines) {
  test(engine.name() + ' · vanuit de Arcade kiezen, alles bewaren, herstellen en zonder server een spel openen', { timeout: 100000 }, async t => {
    const { url, stop } = await serveGames(t)
    const b = await engine.launch({ args: engine.name() === 'chromium' ? ['--enable-unsafe-swiftshader'] : [] })
    t.after(() => b.close())
    const p = await b.newPage({ viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' })
    p.setDefaultTimeout(16000)
    const errors = []
    p.on('pageerror', e => errors.push(e.message))
    await p.route('**/*', r => r.request().url().startsWith(url) ? r.continue() : r.abort())
    const hub = url + 'games/'
    const keys = () => p.evaluate(async () => (await caches.keys()).sort())
    const row = id => p.locator('#downloadList [data-game="' + id + '"]')
    const done = () => p.getByText('Alles is offline beschikbaar!', { exact: true }).waitFor()
    const ready = () => p.waitForSelector('#saveGames:enabled')
    await p.goto(hub + '#offline')
    await ready()
    assert.deepEqual(await keys(), [])
    assert.equal(await p.locator('#downloadList li').count(), 5)
    assert.equal(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0)
    await p.evaluate(() => {
      localStorage.setItem('parkRun.best', '568')
      localStorage.setItem('exit-sportdag.v1.cup.voetbal.1', '3')
      localStorage.setItem('parkRun.sound', 'off')
    })
    await row('sport').locator('.save').click()
    await p.waitForSelector('[data-game=sport].stored .remove:enabled')
    assert.deepEqual(await keys(), [cache('sport')])
    await p.click('#saveGames')
    await done()
    const all = Object.keys(names).map(cache).sort()
    assert.deepEqual(await keys(), all)
    const scopes = await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map(r => r.scope).sort())
    assert.deepEqual(scopes, Object.keys(names).map(id => url + id + '/').sort())
    const missing = await p.evaluate(async key => {
      const c = await caches.open(key)
      const urls = (await c.keys()).map(x => x.url)
      return performance.getEntriesByType('resource').map(e => e.name)
        .filter(path => !urls.includes(path) && !path.includes('/offline-worker.js') && !path.includes('/favicon.ico'))
    }, cache('games'))
    assert.deepEqual(missing, [])
    for (const width of [320, 360, 390, 540, 1024, 1051, 1200, 1440]) {
      await p.setViewportSize({ width, height: 675 })
      assert.ok(await p.evaluate(() => {
        const d = document.getElementById('downloads')
        const icon = document.getElementById('openDownloads').getBoundingClientRect()
        const title = document.querySelector('header h1').getBoundingClientRect()
        const clear = icon.bottom <= title.top || title.bottom <= icon.top || icon.right <= title.left || title.right <= icon.left
        return d.scrollWidth <= d.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth && clear
      }), 'Breedte ' + width)
    }
    await p.setViewportSize({ width: 360, height: 750 })
    await row('sport').locator('.remove').click()
    await ready()
    assert.deepEqual(await keys(), all.filter(key => key !== cache('sport')))
    assert.equal(await p.evaluate(() => localStorage.getItem('exit-sportdag.v1.cup.voetbal.1')), '3')
    await row('sport').locator('.save').click()
    await done()
    await p.evaluate(key => caches.open(key).then(c => c.delete('/game/post.js?v=test123')), cache('game'))
    await p.reload()
    await ready()
    await row('game').getByRole('button', { name: /Herstellen/ }).click()
    await done()
    assert.ok(await p.evaluate(key => caches.match('/game/post.js?v=test123', { cacheName: key }).then(Boolean), cache('game')))
    await p.waitForFunction(() => !!navigator.serviceWorker.controller)
    await stop()
    await p.reload()
    await done()
    await p.keyboard.press('Escape')
    await p.waitForSelector('#downloads', { state: 'hidden' })
    await p.click('#openFinder')
    await p.waitForSelector('#finder[open] #results li')
    await p.fill('#term', 'teammaten')
    await p.click('#leaveFinder')
    await p.click('#openDownloads')
    await done()
    await row('sport').locator('.play').click()
    await p.waitForSelector('#home:visible')
    assert.equal(await p.textContent('#cupStat'), '3 / 36 ★')
    await p.click('#back')
    await p.waitForURL(hub)
    await p.waitForSelector('#surprise:visible')
    assert.equal(await p.evaluate(() => localStorage.getItem('parkRun.best')), '568')
    assert.deepEqual(errors, [])
  })
}

for (const engine of engines) {
  test(engine.name() + ' · bij een mislukte download kan alleen het ontbrekende spel opnieuw worden opgehaald', { timeout: 70000 }, async t => {
    const fixture = { skip: '/gokken/trio-game.js' }
    const { url } = await serveGames(t, fixture)
    const b = await engine.launch()
    t.after(() => b.close())
    const p = await b.newPage({ viewport: { width: 320, height: 640 }, isMobile: true, hasTouch: true })
    p.setDefaultTimeout(18000)
    await p.goto(url + 'games/#offline')
    await p.click('#saveGames')
    const summary = p.locator('#downloadStatus')
    await summary.getByText('4 van 5 bewaard', { exact: true }).waitFor()
    await p.waitForSelector('#saveGames:enabled')
    const detail = p.locator('[data-game=gokken] small')
    assert.match(await detail.textContent(), /mislukt/)
    assert.match(await p.textContent('#downloadSize'), /0,4 MB/)
    assert.equal(await p.locator('#downloadList .stored').count(), 4)
    assert.equal(await p.evaluate(() => document.getElementById('downloads').scrollWidth <= document.getElementById('downloads').clientWidth), true)
    fixture.skip = '/sport/game.js'
    await p.click('#saveGames')
    await p.getByText('Alles is offline beschikbaar!', { exact: true }).waitFor()
    assert.equal(await p.locator('#downloadList .stored').count(), 5)
    assert.equal(await p.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 5)
  })
}
