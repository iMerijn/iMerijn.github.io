import { test } from 'node:test'
import assert from 'node:assert/strict'
import { startPost, postKey } from '../../game/post.js'
import { dayKey } from '../../game/storage.js'
import { engines, localPage, site } from './local-page.mjs'

const panel = (p, mode) => p.waitForSelector('#panel[open][data-mode="' + mode + '"]')
const button = (p, action, value) =>
  p
    .locator('#panel [data-action="' + action + '"]' + (value === undefined ? '' : '[data-value="' + value + '"]'))
    .first()

for (const engine of engines) {
  test(engine.name() + ' · na Kijk mee en zelf oefenen blijft de oorspronkelijke ronde intact', async (t) => {
    const p = await localPage(t, engine, 375, 667)
    await p.addInitScript(() => {
      localStorage.setItem(
        'quote-rush.v1',
        JSON.stringify({
          options: { sound: false },
          records: [
            { score: 71, time: 10, clean: true, gems: false },
            { score: 24, time: 25, gems: true, clean: false },
          ],
        }),
      )
    })
    await p.goto(site + 'game/#sterren')
    await panel(p, 'stars')
    await button(p, 'star-start', 0).tap()
    await p.keyboard.down('ArrowRight')
    await p.waitForFunction(() => parseFloat(document.getElementById('travel').style.transform.slice(7)) > 0.01)
    await p.keyboard.up('ArrowRight')
    await p.keyboard.press('p')
    await panel(p, 'pause')
    const state = () =>
      p.evaluate(() => [
        document.getElementById('clock').textContent,
        document.getElementById('travel').style.transform,
        localStorage.getItem('quote-rush.v1'),
      ])
    const before = await state()
    await button(p, 'lesson', 2).tap()
    await p.keyboard.press('p')
    await panel(p, 'lesson-pause')
    await button(p, 'lesson-demo').tap()
    await panel(p, 'lesson-end')
    assert.equal(await p.textContent('#dialog-title'), 'Nu jij!')
    await button(p, 'lesson').tap()
    await p.keyboard.press('p')
    await panel(p, 'lesson-pause')
    await button(p, 'lesson-exit').tap()
    await panel(p, 'pause')
    assert.deepEqual(await state(), before)
    await button(p, 'resume').tap()
    await p.keyboard.press('p')
    await panel(p, 'pause')
    await button(p, 'stars').tap()
    await button(p, 'star-start', 1).tap()
    const hint = await p.textContent('#tutorial')
    assert.match(hint, /Geen schade/)
    assert.doesNotMatch(hint, /Volg de parels/)
  })

  test(engine.name() + ' · toetsen op de zichtbare aanraakknoppen sturen de gekozen actie', async (t) => {
    const p = await localPage(t, engine)
    await p.goto(site + 'game/#sterren')
    await button(p, 'star-start', 0).tap()
    await p.focus('#stage [data-hold=right]')
    await p.keyboard.down('Space')
    await p.waitForFunction(() => parseFloat(document.getElementById('travel').style.transform.slice(7)) > 0.01)
    await p.keyboard.up('Space')
    await p.locator('#stage [data-hold=dash]').press('Enter')
    await p.waitForFunction(() => Number(document.querySelector('.dash-meter').getAttribute('aria-valuenow')) < 100)
    await p.locator('#stage [data-action=pause]').press('Space')
    await panel(p, 'pause')
    await button(p, 'resume').tap()
    await p.waitForSelector('.dash-meter[aria-valuenow="100"]')
    assert.match(await p.getAttribute('#hearts', 'aria-label'), /van 3 levens/)
  })

  test(engine.name() + ' · dagrun hervatten bij de opgeslagen ronde', async (t) => {
    const p = await localPage(t, engine)
    const now = new Date('2026-07-07T22:45:00Z')
    const save = { date: dayKey(now), position: 2, score: 4000, gems: 5, time: 45.5 }
    await p.clock.setFixedTime(now)
    await p.addInitScript((day) => localStorage.setItem('quote-rush.v1.day', JSON.stringify(day)), save)
    await p.goto(site + 'game/#dagrun')
    await panel(p, 'daily')
    assert.match(await p.innerText('#panel'), /2 van de 3 rondes voltooid/)
    await button(p, 'daily-resume').tap()
    assert.match(await p.innerText('#level-title'), /Dagrun 3\/3/)
    await p.keyboard.press('p')
    await panel(p, 'pause')
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('quote-rush.v1.day'))), save)
  })

  for (const duo of [false, true]) {
    test(
      engine.name() + ' · drie cuprondes, pauzes en eindstand voor ' + (duo ? 'twee spelers' : 'solo'),
      async (t) => {
        const p = await localPage(t, engine, duo ? 1280 : 320, duo ? 800 : 568)
        await p.addInitScript(() => {
          localStorage.setItem('quote-rush.v1', JSON.stringify({ options: { sound: false } }))
          // Doorloop de echte spelstappen met een versnelde schermklok.
          let clock = performance.now(),
            pending = [],
            id = 0
          window.requestAnimationFrame = (cb) => {
            pending.push(cb)
            return ++id
          }
          window.advance = (count) => {
            for (let i = 0; i < count; i++) {
              clock = Math.max(clock + 81, performance.now() + 81)
              const next = pending
              pending = []
              for (const cb of next) cb(clock)
            }
          }
        })
        const advance = async (count) => {
          for (let i = 0; i < count; i += 90) await p.evaluate((n) => window.advance(n), Math.min(90, count - i))
        }
        const act = (action, n) => button(p, action, n).evaluate((e) => e.click())
        await p.goto(site + 'game/#arena')
        await panel(p, 'arena')
        await act('cup')
        await panel(p, 'cup')
        assert.equal(await p.evaluate(() => document.activeElement.dataset.action), 'cup-start')
        await act('circuit', 2)
        await p.evaluate(() => document.fonts.ready)
        assert.ok(
          await button(p, 'cup-start', '').evaluate((e) => {
            const box = e.getBoundingClientRect(),
              panel = e.closest('dialog').getBoundingClientRect()
            return box.top >= panel.top && box.bottom <= panel.bottom
          }),
        )
        await act('cup-start', duo ? 'duo' : '')
        await panel(p, 'cup-board')
        for (let i = 0; i < 3; i++) {
          assert.match(await p.textContent('#dialog-title'), new RegExp('Ronde ' + (i + 1)))
          await act('cup-play')
          await advance(60)
          if (!duo && i === 0) assert.match(await p.innerText('#ring-score'), /0\/5 goed/)
          if (!duo && i === 1) assert.equal(await p.getAttribute('#ring-score progress', 'max'), '5500')
          await p.keyboard.press('p')
          await panel(p, i === 2 ? 'race-pause' : 'ring-pause')
          await p.keyboard.press('p')
          await advance(i === 1 ? 850 : i === 0 && !duo ? 500 : 1600)
          await panel(p, 'cup-board')
        }
        assert.equal(await button(p, 'cup-start').textContent(), 'Revanche')
        assert.equal(await p.locator('.cup-list .next-event').count(), 0)
        await act('arena')
        await panel(p, 'arena')
      },
    )
  }
}

for (const engine of engines) {
  test(engine.name()+' · Postkamer herstelt een duel en houdt oefenen en het dagrecord apart',async t=>{
    const p=await localPage(t,engine,320,568)
    await p.clock.setFixedTime(new Date('2026-03-29T10:00:00Z'))
    await p.goto(site+'game/#arena')
    const click=(action,n)=>button(p,action,n).click()
    await click('post')
    await click('post-mode',1)
    await click('post-start',6)
    const g=startPost('2026-03-29',6,true)
    const mismatched=g.letters[0]===g.letters[1]?3:1
    await p.keyboard.press('1')
    await p.keyboard.press(String((mismatched+1)/2))
    assert.equal(await p.locator('.envelope.wrong').count(),2)
    await p.keyboard.press('Enter')
    assert.match(await p.textContent('#dialog-title'),/Speler 2/)
    await click('post-open',0)
    await p.goto(site+'game/#postkamer')
    await p.reload()
    await click('post-mode',1)
    assert.match(await button(p,'post-start',6).textContent(),/Verder/)
    await click('post-start',6)
    assert.match(await p.textContent('#dialog-title'),/Speler 2/)
    assert.equal(await p.locator('.envelope.open').count(),1)
    for(let i=0;i<g.letters.length;i+=2) {
      if(i) await click('post-open',i)
      await click('post-open',g.letters.findIndex((id,j)=>j%2&&id===g.letters[i]))
      assert.equal(await p.locator('.envelope.right').count(),2)
      assert.ok(await p.locator('#panel').evaluate(n=>n.scrollWidth<=n.clientWidth+1))
      await click('post-send')
    }
    await panel(p,'post-end')
    assert.match(await p.textContent('#dialog-title'),/Speler 2 wint/)
    const read=()=>p.evaluate(key=>localStorage.getItem(key),postKey(6,true))
    const saved=await read()
    await click('post-practice')
    assert.equal(await p.locator('.envelope').count(),4)
    await p.keyboard.press('Escape')
    await click('post-mode',0)
    await click('post-start',3)
    const solo=startPost('2026-03-29',3)
    for(let i=0;i<6;i+=2) {
      await click('post-open',i)
      await click('post-open',solo.letters.findIndex((id,j)=>j%2 && id===solo.letters[i]))
      await click('post-send')
    }
    assert.match(await p.textContent('#panel'),/Dagrecord · 3 beurten/)
    assert.equal(await read(),saved)
    await click('post-replay')
    await p.clock.setFixedTime(new Date('2026-03-30T10:00:00Z'))
    await click('post-open',0)
    await panel(p,'post')
    assert.match(await p.textContent('#panel'),/nieuwe post/)
  })
}
