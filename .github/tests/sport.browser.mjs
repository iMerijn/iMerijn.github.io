import test from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site, serveGames } from './local-page.mjs'
import { ids, sports, key } from '../../sport/series.js'
import { Penalties, flight } from '../../sport/voetbal.js'
import { Hoops, origin, gravity } from '../../sport/basketbal.js'
import { Pool, adjustment } from '../../sport/zwembad.js'

const date = '2026-12-29'
const sport = site + 'sport/'

// Alleen de tijd versnellen. Alle invoer loopt door de echte knoppen en
// browsergebeurtenissen. Geen toegang tot de toestand van de actieve wedstrijd.
async function player(t, engine) {
  const p = await localPage(t, engine)
  await p.clock.setFixedTime(new Date(date + 'T12:00:00Z'))
  await p.addInitScript(() => {
    if (location.pathname !== '/sport/') return
    localStorage.setItem('exit-sportdag.sound', 'off')
    let time = 0,
      id = 0
    const frames = new Map()
    Object.defineProperty(performance, 'now', { value: () => time })
    window.requestAnimationFrame = (callback) => {
      frames.set(++id, callback)
      return id
    }
    window.cancelAnimationFrame = (key) => frames.delete(key)
    window.advance = (ms) => {
      while (ms > 0) {
        const dt = Math.min(100, ms)
        time += dt
        ms -= dt
        const batch = Array.from(frames.values())
        frames.clear()
        for (const callback of batch) callback(time)
      }
    }
  })
  return p
}
const run = (p, ms) => p.evaluate((ms) => window.advance(ms), ms)
async function shot(p, button, ms) {
  const box = await p.locator(button).boundingBox()
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await p.mouse.down()
  await run(p, ms)
  await p.mouse.up()
}

async function flips(p) {
  for (let i = 0; i < 6; i++) {
    assert.equal(await p.innerText('#turnCount'), 'Sprong ' + (i + 1) + ' / 6')
    if (i % 2) await shot(p, '[data-spin].green', 1525)
    else {
      const dir = (await p.getAttribute('[data-spin].green', 'data-spin')) === '1' ? 'ArrowRight' : 'ArrowLeft'
      await p.keyboard.down(dir)
      await run(p, 1525)
      await p.keyboard.up(dir)
    }
    await run(p, 2300)
  }
}

async function penalties(p) {
  const model = new Penalties(date)
  const { s, cx, cy } = await p.evaluate(() => {
    const top = document.getElementById('hud').getBoundingClientRect().bottom + Math.min(22, innerHeight * 0.026)
    const bottom =
      document.getElementById('dock').getBoundingClientRect().top - Math.min(22, innerHeight * 0.026) * 0.66
    const s = innerWidth / 6.92
    return { s, cx: innerWidth / 2, cy: top + 3 * s + (bottom - top - 4.94 * s) * 0.41 }
  })
  for (let i = 0; i < 7; i++) {
    assert.equal(await p.innerText('#turnCount'), 'Schot ' + (i + 1) + ' / 7')
    model.index = i
    model.reset()
    let time = i ? 0.125 : 0
    while (time < 6 && Math.abs(model.keeperAt(time + flight) - model.targetX) < 1.6) time += 0.1
    await run(p, Math.round((time - (i ? 0.125 : 0)) * 1000))
    const { x, y } = model.starAt(time + flight)
    if (i > 1) await p.tap('[data-curl="' + -model.side + '"]')
    await p.touchscreen.tap(cx + x * s, cy - y * s)
    await run(p, 2000)
  }
}

async function hoops(p) {
  const model = new Hoops(date)
  for (let i = 0; i < 7; i++) {
    assert.equal(await p.innerText('#turnCount'), 'Worp ' + (i + 1) + ' / 7')
    model.index = i
    model.reset()
    const { x, y } = model.hoop
    const h = model.star.y + model.star.vy ** 2 / (2 * gravity)
    const t = Math.sqrt((2 * (h - origin.y)) / gravity) + Math.sqrt((2 * (h - y)) / gravity)
    const vx = (x - origin.x) / t - (model.wind * t) / 2
    const s = 390 / 10.57
    await p.mouse.move(160, 400)
    await p.mouse.down()
    await p.mouse.move(160 + (vx - model.vx) * s * 1.49, 400 - (h - model.height) * s, { steps: 2 })
    await p.mouse.up()
    if (i % 2) await p.keyboard.press('Space')
    else await p.tap('#throw')
    await run(p, 3700)
  }
}

async function pools(p) {
  const model = new Pool(date)
  await p.keyboard.press('Space')
  await p.tap('#undoMove')
  assert.match(await p.innerText('#advice'), /^Zetten 0/)
  for (let i = 0; i < 4; i++) {
    model.index = i
    model.reset()
    const { n, route, tiles, solution } = model.board
    assert.equal(await p.locator('#grid button').count(), n * n)
    for (const index of route) {
      const k = adjustment(tiles[index], solution[index])
      if (!k) continue
      const dir = await p.innerText('#direction')
      if (dir.trim() !== (k < 0 ? 'Links' : 'Rechts')) await p.tap('#direction')
      for (let j = 0; j < Math.abs(k); j++) await p.locator('#grid button').nth(index).tap()
    }
    await run(p, 1800)
  }
}

for (const engine of engines) {
  test(engine.name() + ' · een volledige vierkamp, door naar het volgende spel en delen', async (t) => {
    const p = await player(t, engine)
    await p.goto(sport + '#trampoline')
    for (const [index, play] of [flips, penalties, hoops, pools].entries()) {
      const id = ids[index]
      await p.waitForSelector('body[data-mode=intro][data-id=' + id + ']')
      await p.tap('#start')
      await play(p)
      assert.equal(await p.innerText('#heading'), 'Goud!', id + ' · ' + (await p.innerText('#content')))
      const saved = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key + '.' + id)
      assert.ok(saved.score >= sports[id].goals[2])
      await p.click('#actions .green')
    }
    await p.waitForURL(sport + '#scores')
    await p.waitForSelector('#panel[open] .values')
    assert.match(await p.innerText('#content'), /12 \/ 12 sterren/)
    await p.getByText('Records', { exact: true }).click()
    assert.match(await p.innerText('#content'), /2150 pt/)
    await p.getByText('Vandaag', { exact: true }).click()
    await p.evaluate(() =>
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (text) => {
            window.score = text
          },
        },
      }),
    )
    await p.getByText('Kopieer score', { exact: true }).click()
    const copied = await p.evaluate(() => window.score)
    for (const id of ids) assert.ok(copied.includes(sports[id].title))
    await p.click('#actions .green')
    assert.equal(await p.locator('#library .played').count(), 4)
  })

  test(engine.name() + ' · pauze, hervatten, gelijkspel en geen soloscore uit een duel', async (t) => {
    const p = await player(t, engine)
    await p.goto(sport + '#trampoline')
    await p.tap('#duel')
    await p.keyboard.press('p')
    await run(p, 8000)
    assert.equal(await p.innerText('#heading'), 'Pauze')
    await p.keyboard.press('Escape')
    await flips(p)
    assert.equal(await p.innerText('#heading'), 'Geef het scherm door')
    await p.click('#actions .green')
    assert.equal(await p.innerText('#player'), 'Speler 2')
    await flips(p)
    assert.equal(await p.innerText('#heading'), 'Gelijkspel!')
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), key + '.trampoline'), null)
  })

  test(engine.name() + ' · alle velden blijven binnen beeld, met tips en toetsenbord', async (t) => {
    const p = await localPage(t, engine, 320, 568)
    await p.goto(sport)
    for (const id of ids) {
      await p.tap('#library [href="#' + id + '"]')
      await p.waitForSelector('#duel:visible')
      await p.tap('#duel')
      if (id === 'zwembad') {
        await p.tap('#hint')
        assert.match(await p.innerText('#advice'), /gele vak/)
        await p.keyboard.press('ArrowRight')
        assert.match(await p.getAttribute('#grid :focus', 'aria-label'), /kolom 2/)
        await p.keyboard.press('Space')
        await p.keyboard.press('z')
        assert.match(await p.innerText('#advice'), /Zetten 0/)
      }
      for (const [width, height] of [
        [320, 568],
        [568, 320],
        [844, 390],
        [1366, 768],
      ]) {
        await p.setViewportSize({ width, height })
        // Wacht op de nieuwe tekenbuffer. Het CSS-vak verandert vóór ResizeObserver.
        await p.waitForFunction(() => {
          const field = document.getElementById('field')
          return field.width === innerWidth && field.height === innerHeight
        })
        assert.ok(await p.evaluate(() => document.documentElement.scrollWidth === innerWidth))
        const layout = await p.evaluate(() => {
          const nodes = [...document.querySelectorAll('#toolbar > *,#hud,.row button,#advice,#grid')].filter(
            (n) => n.getClientRects().length,
          )
          const issues = []
          for (const [i, node] of nodes.entries()) {
            const a = node.getBoundingClientRect()
            if (a.left < -0.5 || a.right > innerWidth + 0.5 || a.top < 0 || a.bottom > innerHeight)
              issues.push(node.id + ' buiten beeld')
            for (const other of nodes.slice(i + 1)) {
              const b = other.getBoundingClientRect()
              if (
                a.left < b.right - 0.5 &&
                a.right > b.left + 0.5 &&
                a.top < b.bottom - 0.5 &&
                a.bottom > b.top + 0.5
              )
                issues.push(node.id + ' en ' + other.id)
            }
          }
          return issues
        })
        assert.deepEqual(layout, [], id + ' ' + width)
      }
      await p.click('#pause')
      await p.click('#actions a')
      await p.waitForSelector('#home:visible')
      await p.setViewportSize({ width: 320, height: 568 })
    }
  })
}

for (const engine of engines) {
  test(
    engine.name() + ' · download één sportdag, herstel een bestand en speel vier spellen zonder server',
    async (t) => {
      const { url, stop } = await serveGames(t)
      const b = await engine.launch()
      t.after(() => b.close())
      const p = await b.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
      p.setDefaultTimeout(15000)
      const errors = []
      p.on('pageerror', (err) => errors.push(err.message))
      await p.goto(url + 'sport/')
      await p.click('#help')
      await p.click('#offline')
      const cache = 'exit-sportdag.offline.?v=test123'
      await p.getByText('Offlinekopie verwijderen', { exact: true }).waitFor()
      const file = url + 'sport/zwembad.js?v=test123'
      assert.ok(
        await p.evaluate(async ({ cache, file }) => (await caches.open(cache)).delete(file), { cache, file }),
      )
      await p.reload()
      await p.click('#help')
      await p.getByText('Offlinekopie verwijderen', { exact: true }).waitFor()
      assert.ok(await p.evaluate(async (file) => Boolean(await caches.match(file)), file))
      await p.goto('about:blank')
      await stop()
      for (const id of ids) {
        const response = await p.goto(url + 'sport/#' + id)
        assert.ok(response.fromServiceWorker())
        await p.click('#start')
        assert.equal(await p.getAttribute('body', 'data-id'), id)
        assert.ok(await p.evaluate(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0)))
        await p.keyboard.press('p')
        assert.equal(await p.innerText('#heading'), 'Pauze')
        await p.goto('about:blank')
      }
      await p.goto(url + 'sport/')
      await p.click('#help')
      await p.getByText('Offlinekopie verwijderen', { exact: true }).click()
      await p.waitForSelector('#offline:enabled')
      assert.deepEqual(await p.evaluate(() => caches.keys()), [])
      assert.deepEqual(errors, [])
    },
  )
}

for (const engine of engines) {
  test(
    engine.name() + ' · een uitdaging op een andere dag en een vrije reeks laten de vierkamp intact',
    async (t) => {
      const p = await player(t, engine)
      await p.goto(sport + '#trampoline')
      await p.click('#start')
      await flips(p)
      await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }))
      await p.getByText('Kopieer uitdaging', { exact: true }).click()
      const invitation = await p.locator('#content textarea').inputValue()
      const link = invitation.split('\n').at(-1)
      assert.equal(link, sport + '#trampoline/' + date + '/2150')
      await p.goto(site + 'games/')
      await p.clock.setFixedTime(new Date('2026-12-30T12:00:00Z'))
      await p.goto(link)
      await p.waitForSelector('#tip b')
      assert.match(await p.innerText('#tip'), /2150 punten/)
      await p.tap('#start')
      await flips(p)
      assert.equal(await p.innerText('#heading'), 'Gehaald!')
      await p.getByText('Nieuwe reeks', { exact: true }).click()
      await p.waitForSelector('body[data-mode=intro]')
      assert.match(p.url(), /#trampoline\/r\d{6}$/)
      await p.tap('#start')
      await flips(p)
      await p.click('#actions a[href$="#sportdag"]')
      await p.waitForSelector('#home:visible')
      assert.equal(await p.locator('#library .played').count(), 0)
    },
  )
}

for (const engine of engines) {
  test(engine.name() + ' · wisselen tijdens de puntentelling wist ook de oude melding', async (t) => {
    const p = await player(t, engine)
    await p.goto(sport + '#trampoline')
    await p.click('#start')
    await shot(p, '[data-spin].green', 1525)
    await run(p, 490)
    assert.equal(await p.isVisible('#feedback'), true)
    await p.tap('#pause')
    await p.tap('#actions a')
    await p.tap('#library [href="#voetbal"]')
    await p.waitForSelector('body[data-id=voetbal] #start:visible')
    assert.equal(await p.isVisible('#feedback'), false)
    await p.tap('#start')
    assert.equal(await p.innerText('#score b'), '0')
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), key + '.trampoline'), null)
  })

  test(engine.name() + ' · spelen en tussen spellen wisselen bij geblokkeerde browseropslag', async (t) => {
    const p = await player(t, engine)
    await p.goto(sport + '#trampoline')
    await p.evaluate(() =>
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new Error('opslag geblokkeerd')
        },
      }),
    )
    await p.click('#start')
    await flips(p)
    assert.ok(await p.isVisible('#notice'))
    assert.equal(await p.locator('.attempts li').count(), 6)
    await p.click('#actions a[href$="#sportdag"]')
    await p.waitForSelector('#home:visible')
    assert.equal(await p.locator('.played').count(), 1)
    await p.tap('#ranking')
    await p.getByText('Records', { exact: true }).click()
    assert.match(await p.innerText('#content'), /2150 pt/)
  })
}
