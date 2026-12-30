import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, localPage, site } from './local-page.mjs'
import { catalog } from '../../games/spellen.js'

const finder = site + 'games/#spelzoeker'
const panels = { levels: 'levels', tour: 'levels', dagrun: 'daily', cup: 'cup', arena: 'arena', race: 'race-setup',
  pareljacht: 'hunt', bazen: 'battles', sterren: 'stars', studio: 'studio', postkamer: 'post' }
const titles = { kaartles: 'Leer spelen', tour: 'De tour', dagstapel: 'Dagstapel' }

for (const engine of engines) {
  test(engine.name() + ' · spelzoeker combineert filters, bewaart favorieten en kiest alleen uit de selectie', async t => {
    const p = await localPage(t, engine, 320, 568)
    await p.goto(site + 'games/')
    await p.waitForSelector('#surprise:visible')
    await p.keyboard.press('/')
    await p.waitForSelector('#finder[open]')
    assert.equal(await p.locator('#results li:visible').count(), catalog.length)
    await p.selectOption('#people','2')
    await p.selectOption('#duration','kort')
    await p.fill('#term','enveloppen')
    assert.equal(await p.locator('#results li:visible').count(),1)
    await p.tap('#results li:visible button')
    await p.tap('#leaveFinder')
    await p.reload()
    await p.tap('#openFinder')
    await p.tap('#pinned')
    assert.equal(await p.textContent('#results li:visible strong'),'Postkamer')
    for (const [width, height] of [[320,568],[667,375],[390,844],[768,980],[1366,850]]) {
      await p.setViewportSize({ width, height })
      assert.ok(await p.locator('#finder').evaluate(e => e.scrollWidth <= e.clientWidth+1))
      assert.ok(await p.locator('#results').evaluate(e => e.scrollWidth <= e.clientWidth+1))
    }
    await p.selectOption('#series','cards')
    assert.ok(await p.isVisible('#noGames'))
    assert.ok(await p.isDisabled('#shuffle'))
    await p.selectOption('#series','rush')
    await p.click('#shuffle')
    await p.waitForSelector('#panel[open][data-mode=post]')
  })

  test(engine.name() + ' · speelweek bewaart alleen de dagkaart en uitschakelen laat spelstanden intact', async t => {
    const p=await localPage(t,engine,320,568)
    await p.clock.setFixedTime(new Date('2026-03-29T12:00:00Z'))
    await p.goto(site+'games/')
    await p.waitForSelector('#week')
    await p.click('#week summary')
    await p.evaluate(() => {
      localStorage.setItem('bj-profile', JSON.stringify({day:{date:'2026-03-29', best:100}}))
      localStorage.setItem('bj-trio-4', JSON.stringify({date:'2026-03-29',best:2}))
      sessionStorage.setItem('parkRun.duel',JSON.stringify({kind:'short',seed:123,turns:[{meters:2,coins:0,hoops:0}]}))
      window.dispatchEvent(new Event('storage'))
    })
    const memory = () => p.evaluate(()=>localStorage.getItem('dnssec.arcade.week'))
    assert.equal(await p.innerText('#cardHint'),'2/9 sterren')
    assert.equal(await p.innerText('#duelHint'),'Speler 2 is aan zet')
    assert.equal(await p.innerText('#weekTotal'),'1 / 28 vinkjes')
    assert.deepEqual(JSON.parse(await memory()),{'2026-03-29':'0010'})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth))
    await p.clock.setFixedTime(new Date('2026-03-29T22:00:00Z'))
    await p.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
    assert.equal(await p.innerText('#progress'),'0 / 4 gehaald')
    assert.equal(await p.innerText('#cardHint'),'Kaartpuzzel')
    assert.equal(await p.locator('#days li:nth-child(6) .filled').count(),1)
    await p.uncheck('#keepWeek')
    assert.equal(await memory(),'off')
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('bj-profile')).day.best),100)
    await p.reload()
    await p.click('#week summary')
    assert.ok(!await p.isChecked('#keepWeek'))
    assert.ok(!await p.isVisible('#days'))
  })

  test(engine.name() + ' · iedere keuze in de spelzoeker bereikt de bijbehorende spelstand',async t=>{
    const p=await localPage(t,engine)
    const songs=Array.from({ length: 10 }, (_, i) => ({
      id: 'm'+i,titel:'Voorbeeld '+i,artiest:'Test',duur:15,audio:'/stil',
      tekst:'Vraag '+i+' gaat over antwoord'+i+'\nDit is de tweede oefenregel nummer'+i
    }))
    await p.route('**/muziek/nummers.json',r=>r.fulfill({ json:songs }))
    for (const { href, group, name } of catalog) {
      await p.goto(finder)
      await p.click('#results [href="'+href+'"]')
      const id=href.split('#')[1]
      try {
        if (group==='rush') await p.waitForSelector('#panel[open][data-mode="'+panels[id]+'"]')
        if (group==='park') await p.waitForSelector(id?'#panel[open] #heading':'#start:enabled')
        if (group==='relay') {
          if (id==='estafette') await p.waitForSelector('#actions a[href$="#estafette/1"]')
          else if (id==='beker') await p.waitForSelector('#events a')
          else await p.waitForSelector('body[data-id='+id+'] #start:visible')
        }
        if (group==='cards') {
          if (!id) await p.waitForSelector('.chip')
          else if (id==='samenspelen') await p.waitForSelector('#together[open]')
          else {
            await p.waitForSelector('#panel[open] #panelTitle')
            assert.equal(await p.textContent('#panelTitle'), titles[id] || name)
          }
        }
        if (group==='slop') await p.waitForSelector(id.endsWith('/trio')?'#dagtrio details[open]':'#slopvenster[open]')
      } catch (e) { throw new Error(href+' · '+e.message, { cause:e }) }
    }
  })
}

for (const engine of engines) {
  test(engine.name() + ' · de bekerstand en dagkaart werken ook bij een onderbroken download van de spelzoeker', { timeout: 30000 }, async t => {
    const p = await localPage(t, engine)
    await p.addInitScript(() => {
      for (const id of ['trampoline', 'voetbal', 'basketbal', 'zwembad']) {
        for (let level = 1; level <= 3; level++) localStorage.setItem('exit-sportdag.v1.cup.' + id + '.' + level, '3')
      }
    })
    let allow, blocked
    const interrupted = new Promise(resolve => { blocked = resolve })
    const release = new Promise(resolve => { allow = resolve })
    await p.route('**/game/data.js*', async route => {
      blocked()
      await release
      await route.abort()
    })
    try {
      await p.goto(site + 'games/', { waitUntil: 'commit' })
      await p.waitForSelector('#cupStand[aria-busy=false]')
      assert.match(await p.textContent('#cupStand'), /36\/36/)
      assert.equal(await p.textContent('#progress'), '0 / 4 gehaald')
      await interrupted
      assert.equal(await p.textContent('#gameCount'), 'Laden…')
    } finally { allow() }
    await p.getByText('Opnieuw laden', { exact: true }).waitFor()
    await p.unroute('**/game/data.js*')
    await p.click('#openFinder')
    await p.waitForSelector('#surprise:visible')
    assert.match(await p.textContent('#cupStand'), /36\/36/)
    await p.click('#openFinder')
    await p.waitForSelector('#finder[open]')
  })
}
