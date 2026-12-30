import { test } from 'node:test'
import assert from 'node:assert/strict'
import { engines, serveGames } from './local-page.mjs'

const cacheName = 'slopify-schil-v2?v=test123'
const tracks = ['Alfa','Bèta','Gamma'].map((titel,i) => ({
  id:'test'+i, titel, artiest: i === 1 ? 'Café' : 'Studio', genre:'Test', duur:120, audio:'/stil'+i
}))

for (const engine of engines) {
  test(engine.name()+' · Slopify bewaart een complete versie, herstelt een bestand en overleeft een onderbroken update',async t=>{
    const fixture={tracks}
    const {url,stop}=await serveGames(t,fixture)
    const b=await engine.launch()
    t.after(()=>b.close())
    const p=await b.newPage({viewport:{width:360,height:740},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
    p.setDefaultTimeout(11000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
    await p.addInitScript(()=>{
      window.started=0
      HTMLMediaElement.prototype.play=function(){started++;return Promise.resolve()}
    })
    await p.goto(url+'assets/rocket.svg')
    // De inhoud is synthetisch. Alleen de bronverwijzing en de bytegrootte tellen.
    await p.evaluate(async()=>{
      await (await caches.open('slopify-schil-1')).put('/klantparels/config.js?v=oud',new Response('voorbeeld'))
      await caches.open('slopify-hoezen')
      await caches.open('quote-rush.offline.?v=apart')
    })
    const link=url+'muziek/#/offline'
    const ready=()=>p.waitForFunction(()=>document.querySelector('#offline-app')?.textContent.includes('klaar voor offline'))
    await p.goto(url+'muziek/#/lijst/alles')
    for(const n of tracks) {
      await p.click('[data-rij="'+n.id+'"] [data-actie="meer"]')
      await p.locator('#slopvenster .b-menu button').filter({hasText:'Bewaren voor offline'}).click()
      await p.waitForFunction(id=>Slopify.bewaard.has(id),n.id)
    }
    await p.click('a[href="#/offline"]')
    await ready()
    const rows=p.locator('#offline-lijst [data-rij]')
    await rows.last().waitFor()
    assert.equal(await rows.count(),3)
    assert.match(await p.textContent('#offline-aantal'),/3 nummers · 6 kB/)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    const cached=()=>p.evaluate(async name=>(await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname),cacheName)
    const manifest=await p.evaluate(async name=>{
      const cache=await caches.open(name)
      const res=await cache.match(document.querySelector('[rel=manifest]').href)
      if(!res) return null
      const {icons}=await res.json()
      return Promise.all(icons.map(async icon=>!!await cache.match(icon.src)))
    },cacheName)
    assert.ok(manifest?.length && manifest.every(Boolean))
    assert.ok(!(await cached()).includes('/klantparels/config.js'))
    assert.ok(!(await cached()).some(path=>path.startsWith('/stil')))
    assert.deepEqual(await p.evaluate(async()=>(await caches.keys()).sort()),['quote-rush.offline.?v=apart','slopify-hoezen',cacheName])
    assert.equal(await p.evaluate(async name=>(await caches.open(name)).delete('/muziek/momenten.js?v=test123'),cacheName),true)
    await p.reload()
    await ready()
    assert.ok((await cached()).includes('/muziek/momenten.js'))
    // Eén ontbrekend script mag niet tot een halve nieuwe installatie leiden.
    fixture.version='poging'
    fixture.skip='/muziek/momenten.js'
    const survived=await p.evaluate(async()=>{
      const reg=await navigator.serviceWorker.register('/muziek/sw.js?v=poging')
      const next=reg.installing
      if(next && next.state!=='redundant') await new Promise(ok=>next.addEventListener('statechange',()=>{
        if(['activated','redundant'].includes(next.state)) ok()
      }))
      return reg.active?.scriptURL
    })
    assert.equal(survived,url+'muziek/sw.js?v=test123')
    await p.goto('about:blank')
    await stop()
    const offline=await p.goto(link)
    assert.ok(offline.fromServiceWorker())
    await rows.last().waitFor()
    assert.equal(await rows.count(),3)
    await p.selectOption('#offline-volgorde','ruimte')
    assert.equal(await rows.first().getAttribute('data-rij'),'test2')
    await p.fill('#offline-zoek','cafe beta')
    assert.equal(await rows.count(),1)
    assert.equal(await rows.first().getAttribute('data-rij'),'test1')
    await p.click('#offline-lijst [data-actie="meer"]')
    await p.getByText('Offline kopie weghalen',{exact:false}).last().click()
    await p.waitForFunction(()=>document.querySelector('#offline-aantal').textContent.includes('2 nummers'))
    assert.match(await p.textContent('#offline-aantal'),/4 kB/)
    await p.click('a[href="#/momenten"]')
    await p.waitForSelector('#moment-zoek')
    await p.goto(url+'muziek/#/kelder/spel/trio')
    await p.waitForSelector('#dagtrio details[open]')
    assert.equal(await p.evaluate(()=>window.started),0)
    assert.deepEqual(errors,[])
  })
}
