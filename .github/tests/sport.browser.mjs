import test from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site, serveGames } from './local-page.mjs'
import { ids, sports, key } from '../../sport/series.js'
import { relay, assignment } from '../../sport/estafette.js'
import { Penalties, flight, wallDepth } from '../../sport/voetbal.js'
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
      const dir =
        (await p.getAttribute('[data-spin].green', 'data-spin')) === '1' ? 'ArrowRight' : 'ArrowLeft'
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
    const top =
      document.getElementById('hud').getBoundingClientRect().bottom + Math.min(22, innerHeight * 0.026)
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
    engine.name() + ' · herstel de offlinekopie en speel alle vier de spellen en de beker zonder server',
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
        assert.ok(
          await p.evaluate(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0)),
        )
        await p.keyboard.press('p')
        assert.equal(await p.innerText('#heading'), 'Pauze')
        await p.goto('about:blank')
      }
      const team = await p.goto(url + 'sport/#estafette')
      assert.ok(team.fromServiceWorker())
      await p.click('#actions a[href$="#estafette/1"]')
      await p.waitForSelector('body[data-id=trampoline] #start:visible')
      assert.match(await p.innerText('#tip'), /Estafette 1 \/ 4/)
      await p.click('#start')
      await p.keyboard.press('p')
      assert.equal(await p.innerText('#heading'), 'Pauze')
      await p.goto('about:blank')
      const cup = await p.goto(url + 'sport/#beker')
      assert.ok(cup.fromServiceWorker())
      await p.click('#events [href="#zwembad/beker/3"]')
      assert.equal(await p.locator('#events a').count(), 12)
      await p.click('#start')
      assert.equal(await p.locator('#grid button').count(), 25)
      assert.equal(await p.getByRole('button', { name: /tandwiel B/ }).count(), 2)
      await p.click('#hint')
      await p.click('#grid button[tabindex="0"]')
      assert.match(await p.innerText('#advice'), /^Zetten 1 /)
      await p.goto('about:blank')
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

test('chromium · hervat een onderbroken veegbeweging en wissel met één vinger op 320 pixels', async (t) => {
  const p = await player(
    t,
    engines.find((engine) => engine.name() === 'chromium'),
  )
  await p.setViewportSize({ width: 320, height: 568 })
  const screen = await p.context().newCDPSession(p)
  const touch = (type, x) =>
    screen.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: x === undefined ? [] : [{ x, y: 270, id: 7 }],
    })
  await p.goto(sport + '#trampoline/beker/3')
  await p.tap('#start')
  for (let i = 0; i < 3; i++) {
    const x = (await p.getAttribute('[data-spin].green', 'data-spin')) === '1' ? 260 : 60
    const turns = i === 1 ? 1 : 2
    await touch('touchStart', x)
    if (i === 0) {
      await run(p, 600)
      await touch('touchCancel')
      await run(p, 5000)
      assert.equal(await p.innerText('#heading'), 'Pauze')
      await p.tap('#actions .green')
      await run(p, 5000)
      assert.equal(await p.innerText('#turnCount'), 'Sprong 1 / 3')
      await touch('touchStart', x)
    }
    await run(p, turns * 765 + 180 - (i === 0 ? 600 : 0))
    assert.match(await p.innerText('#advice'), /Wissel!/)
    for (let j = 1; j <= 6; j++) {
      await touch('touchMove', x + ((320 - 2 * x) * j) / 6)
      await run(p, 23)
    }
    assert.match(await p.innerText('#advice'), /Nu /)
    await run(p, (3 - turns) * 765 - 60)
    await touch('touchEnd')
    await nextAttempt(p)
    assert.equal(await p.innerText('#score b'), i + 1 + ' / 3')
  }
  assert.equal(await p.innerText('#heading'), 'Foutloos!')
})

// Blijf aan de buitenkant van de pagina. Alleen de spelklok loopt
// versneld, ook wanneer onderweg het volgende level wordt geopend.
async function nextAttempt(p) {
  await p.evaluate(() => {
    const feedback = document.getElementById('feedback')
    for (let i = 0; i < 50 && feedback.hidden; i++) window.advance(90)
    for (let i = 0; i < 65 && !feedback.hidden; i++) window.advance(30)
  })
}

async function cupJump(p, level, index) {
  const button = p.locator('[data-spin].green')
  const b = await button.boundingBox()
  const x = b.x + b.width / 2
  const y = b.y + b.height / 2
  const first = level === 1 ? [1, 1, 2][index] : level === 2 || index === 1 ? 1 : 2
  await p.mouse.move(x, y)
  await p.mouse.down()
  if (level > 1) {
    await run(p, first * 765 + 270)
    assert.match(await p.innerText('#advice'), /Wissel!/)
    await p.mouse.move(390 - x, y)
    await run(p, (level - first) * 765)
  } else await run(p, first * 910)
  await p.mouse.up()
}

async function cupGoal(p, level, index) {
  const g = new Penalties('beker' + level, undefined, level)
  g.index = index
  g.reset()
  let t = 0
  while (t < 12) {
    const { x, y } = g.starAt(t + flight)
    g.aim(x, y)
    g.curl = level < 2 ? 0 : -g.side
    if (
      Math.abs(g.keeperAt(t + flight) - x) > 1.65 &&
      (!g.gate || g.inGate({ ...g.gateAt(t + flight * wallDepth), radius: 0.25 }))
    )
      break
    t += 0.05
  }
  assert.ok(t < 12)
  await run(p, Math.round(t * 1000))
  if (g.curl) await p.tap('[data-curl="' + g.curl + '"]')
  const [x, y] = await p.evaluate(
    ({ x, y }) => {
      const gap = Math.min(22, innerHeight * 0.026)
      const top = document.getElementById('hud').getBoundingClientRect().bottom + gap
      const bottom = document.getElementById('dock').getBoundingClientRect().top - gap * 0.66
      const s = innerWidth / 6.92
      return [innerWidth / 2 + x * s, top + (3 - y) * s + (bottom - top - 4.94 * s) * 0.41]
    },
    { x: g.x, y: g.y },
  )
  await p.touchscreen.tap(x, y)
}

async function cupBasket(p, level, index) {
  const [dx, dy] = [
    [
      [-10, 1],
      [-11, 1],
      [18, 5],
    ],
    [
      [10, 7],
      [6, 8],
      [7, 2],
    ],
    [
      [12, 12],
      [11, 4],
      [0, 10],
    ],
  ][level - 1][index]
  for (let i = 0; i < Math.abs(dx); i++) await p.keyboard.press(dx < 0 ? 'ArrowLeft' : 'ArrowRight')
  for (let i = 0; i < dy; i++) await p.keyboard.press('ArrowUp')
  await p.keyboard.press('Space')
}

async function cupWater(p, level, index) {
  if (level === 3 && index === 0) {
    const lock = p.getByRole('button', { name: /zit vast/ }).first()
    assert.ok(await lock.isDisabled())
    const { x, y, width, height } = await lock.boundingBox()
    await p.touchscreen.tap(x + width / 2, y + height / 2)
    assert.match(await p.innerText('#advice'), /zit vast/)
    assert.ok(await p.isDisabled('#undoMove'))
    const gears = p.getByRole('button', { name: /tandwiel A/ })
    const before = await gears.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
    await gears.first().tap()
    assert.match(await p.innerText('#advice'), /^Zetten 1 /)
    assert.equal(await p.locator('#grid .blocked').count(), 0)
    const after = await gears.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
    assert.ok(after.every((label, i) => before[i] !== label))
    await p.tap('#resetBoard')
    await p.tap('#undoMove')
    assert.match(await p.innerText('#advice'), /^Zetten 1/)
    await p.tap('#undoMove')
    assert.deepEqual(
      await gears.evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label'))),
      before,
    )
  }
  for (let i = 0; i < 40 && (await p.isHidden('#feedback')); i++) {
    await p.tap('#hint')
    await p.tap('#grid button[tabindex="0"]')
  }
}

for (const engine of engines) {
  test(
    engine.name() + ' · alle twaalf bekerlevels via slepen, tikken en toetsen, met behoud van de vierkamp',
    async (t) => {
      const p = await player(t, engine)
      await p.goto(site + 'games/')
      await p.tap('.cupJump')
      await p.waitForSelector('#events a')
      assert.equal(await p.locator('#events a').count(), 12)
      for (const [i, play] of [cupJump, cupGoal, cupBasket, cupWater].entries()) {
        const id = ids[i]
        for (const level of [1, 2, 3]) {
          const href = '#' + id + '/beker/' + level
          if (level === 1) await p.tap('#events [href="' + href + '"]')
          await p.waitForURL(sport + href)
          await p.waitForSelector('#tip b')
          assert.match(await p.innerText('#tip'), new RegExp('Beker ' + level))
          await p.tap('#start')
          for (let index = 0; index < 3; index++) {
            assert.equal(await p.innerText('#turnCount'), sports[id].unit + ' ' + (index + 1) + ' / 3')
            await play(p, level, index)
            await nextAttempt(p)
            const status = await p.textContent('#announce')
            assert.equal(await p.innerText('#score b'), index + 1 + ' / 3', href + ' ' + index + ' ' + status)
          }
          await p.waitForSelector('#panel[open]')
          assert.equal(
            await p.innerText('#heading'),
            id === 'zwembad' && level === 3 ? 'Beker gewonnen!' : 'Foutloos!',
          )
          if (id === 'zwembad' && level === 3) {
            assert.ok(await p.isVisible('#content .award'))
            await p.evaluate(() => Object.defineProperty(navigator, 'clipboard', { value: null }))
            await p.getByText('Kopieer bekeruitslag', { exact: true }).click()
            const invitation = await p.inputValue('#content textarea')
            assert.match(invitation, /36\/36 sterren/)
            assert.equal(invitation.split('\n').at(-1), sport + '#beker')
          }
          if (level === 2) {
            await p.getByRole('button', { name: 'Oefenen', exact: true }).click()
            await p.locator('.exercises button').nth(1).tap()
            assert.equal(await p.innerText('#score b'), 'Oefenen')
            assert.equal(await p.innerText('#turnCount'), sports[id].unit + ' 2 / 3')
            if (id === 'basketbal') await p.tap('#throw')
            else await play(p, level, 1)
            await nextAttempt(p)
            assert.ok(await p.isVisible('body[data-mode=review] #panel[open]'))
            assert.match(await p.innerText('#content'), /Nu\s+1 ster/)
            await p.getByRole('button', { name: 'Terug naar uitslag', exact: true }).last().click()
            assert.equal(await p.innerText('#heading'), 'Foutloos!')
          }
          await p.click('#actions .green')
        }
        await p.waitForSelector('#events a:visible')
        assert.equal(await p.innerText('#cupTotal'), (i + 1) * 9 + ' / 36')
        assert.equal(await p.evaluate((k) => localStorage.getItem(k), key + '.' + id), null)
      }
      await p.reload()
      await p.waitForSelector('#won:not([hidden])', { state: 'attached' })
      assert.equal(await p.locator('#events a.perfect').count(), 12)
      await p.click('#back')
      await p.waitForSelector('#home:visible')
      assert.equal(await p.locator('#library .played').count(), 0)
      await p.click('#back')
      await p.waitForSelector('#cupStand[aria-busy=false]', { state: 'attached' })
      assert.match(await p.textContent('#cupStand'), /36\/36/)
    },
  )
}

for (const engine of engines) {
  test(engine.name() + ' · oefenen na een misser kan de ronde niet wijzigen', async (t) => {
    const p = await player(t, engine)
    await p.goto(sport + '#trampoline')
    await p.tap('#start')
    for (let i = 0; i < 6; i++) {
      await p.keyboard.press('ArrowLeft')
      await nextAttempt(p)
    }
    const saved = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k + '.trampoline')), key)
    const result = await saved()
    assert.equal(result.score, 0)
    await p.getByText('Oefenen', { exact: true }).click()
    assert.equal(await p.locator('.exercises button').count(), 6)
    await p.locator('.exercises button').nth(2).tap()
    await p.keyboard.press('p')
    await p.getByText('Poging opnieuw', { exact: true }).click()
    await shot(p, '[data-spin].green', 1525)
    await nextAttempt(p)
    assert.match(await p.innerText('#content'), /Nu\s+300 pt/)
    await p.getByText('Kies een andere poging', { exact: true }).click()
    await p.keyboard.press('Escape')
    assert.equal(await p.innerText('.total'), '0 punten')
    assert.deepEqual(await saved(), result)
    await p.getByText('Opnieuw', { exact: true }).click()
    assert.equal(await p.innerText('#turnCount'), 'Sprong 1 / 6')
    assert.equal(await p.innerText('#score b'), '0')
  })
  test(engine.name() + ' · een bekerduel toont het doel en bewaart geen solosterren', async (t) => {
    const p = await player(t, engine)
    await p.goto(sport + '#trampoline/beker/3')
    await p.tap('#duel')
    for (let i = 0; i < 3; i++) {
      await cupJump(p, 3, i)
      await nextAttempt(p)
    }
    assert.equal(await p.innerText('#heading'), 'Geef het scherm door')
    await p.click('#actions .green')
    assert.equal(await p.innerText('#goal'), 'P1 · 3')
    for (let i = 0; i < 3; i++) {
      await p.keyboard.press('ArrowLeft')
      await nextAttempt(p)
    }
    assert.equal(await p.innerText('#heading'), 'Speler 1 wint!')
    assert.equal(await p.locator('.attempts').count(), 2)
    await p.click('#actions a[href$="#beker"]')
    await p.waitForSelector('#cupMenu:visible')
    assert.equal(await p.innerText('#cupTotal'), '0 / 36')
  })
}

for (const engine of engines) {
  test(
    engine.name() + ' · midden in een salto hervatten wacht op invoer en kost geen vliegtijd',
    async (t) => {
      const p = await player(t, engine)
      await p.goto(sport + '#trampoline')
      await p.tap('#start')
      const key =
        (await p.getAttribute('[data-spin].green', 'data-spin')) === '1' ? 'ArrowRight' : 'ArrowLeft'
      await p.keyboard.down(key)
      await run(p, 970)
      await p.keyboard.press('p')
      await p.keyboard.up(key)
      await p.click('#actions .green')
      await run(p, 10000)
      assert.match(await p.innerText('#advice'), /om door te gaan/)
      assert.equal(await p.innerText('#turnCount'), 'Sprong 1 / 6')
      await p.keyboard.down(key)
      await run(p, 555)
      await p.keyboard.up(key)
      await run(p, 800)
      assert.equal(await p.innerText('#score b'), '300')
      await run(p, 1000)
      await p.locator('[data-spin].green').evaluate((button) => button.click())
      await run(p, 1525)
      await p.locator('[data-spin].green').evaluate((button) => button.click())
      await run(p, 800)
      assert.equal(await p.innerText('#score b'), '625')
      assert.match(await p.innerText('#advice'), /2 op rij/)
    },
  )
}

for (const engine of engines) {
  test(engine.name() + ' · alle drie de estafettes uitspelen, een herkansing en hervatten zonder bekersterren', async t => {
    const p = await player(t, engine)
    await p.goto(sport)
    await p.tap('#relayLink')
    await p.waitForSelector('.relay-choice')
    for (const level of [1, 2, 3]) {
      await p.tap(`#actions [href$="#estafette/${level}"]`)
      for (const [i, play] of [cupJump, cupGoal, cupBasket, cupWater].entries()) {
        const { index } = assignment({ ...relay(level, date), hits: Array(i).fill(1) })
        await p.waitForSelector(`body[data-id=${ids[i]}] #start:visible`)
        assert.match(await p.innerText('#tip'), new RegExp('Estafette ' + (i + 1) + ' / 4'))
        assert.ok(await p.isHidden('#duel'))
        assert.ok(await p.isHidden('#levels'))
        await p.tap('#start')
        if (i === 0 && level === 1) {
          await shot(p, '[data-spin].green', 130)
          await nextAttempt(p)
          assert.equal(await p.innerText('#heading'), 'Ster gemist')
          await p.reload()
          await p.getByRole('button', { name: 'Herkansing inzetten' }).click()
          await p.tap('#start')
          assert.equal(await p.innerText('#goal'), '0 herkansingen')
        }
        assert.equal(await p.innerText('#turnCount'), 'Etappe ' + (i + 1) + ' / 4')
        await play(p, level, index)
        await nextAttempt(p)
        await p.waitForSelector('#panel[open]')
        assert.equal(await p.innerText('#heading'), i === 3 ? 'Foutloos!' : 'Ster verdiend!',
          ids[i] + ' ' + level + ' ' + index + ' ' + await p.innerText('#content'))
        assert.equal(await p.locator('#content .values span').filter({ hasText: 'Gelukt' }).count(), i + 1)
        if (i < 3) await p.tap('#actions .green')
      }
      await p.tap('#actions [href$="#estafette"]')
      await p.waitForSelector('.relay-choice')
      assert.equal(await p.innerText(`.relay-choice:nth-child(${level}) span`), 'Vandaag · 4/4 ★')
    }
    await p.tap('#panelClose')
    await p.waitForURL(sport + '#sportdag')
    assert.match(await p.innerText('#relayStat'), /12 \/ 12/)
    assert.equal(await p.innerText('#cupStat'), '12 levels')
    assert.equal(await p.locator('#library .played').count(), 0)
    await p.tap('#library [href="#basketbal"]')
    await p.waitForSelector('#duel:visible')
    assert.ok(await p.isVisible('#levels'))
    await p.tap('#start')
    assert.equal(await p.innerText('#turnCount'), 'Worp 1 / 7')
  })
}
