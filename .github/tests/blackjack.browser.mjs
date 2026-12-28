// Optional local browser checks. Run with Playwright, Chromium and WebKit
// installed in the test environment. No live tables or remote services.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createRequire} from 'node:module'

const {chromium,webkit}=createRequire(import.meta.url)('playwright')
const types={js:'text/javascript',html:'text/html',css:'text/css',svg:'image/svg+xml',woff2:'font/woff2',
    png:'image/png',webp:'image/webp',webmanifest:'application/manifest+json'}

async function localServer(t) {
    const server=createServer(async(req,res)=>{
        const {pathname}=new URL(req.url,'http://localhost/')
        const file=pathname==='/gokken/'?'/gokken/index.html':pathname
        const ext=file.split('.').at(-1)
        if(!/^\/(?:gokken|game\/fonts)\/[\w-]+\.\w+$/.test(file) || !Object.hasOwn(types,ext)) {
            res.writeHead(404).end()
            return
        }
        try {
            const data=await readFile(new URL('../..'+file,import.meta.url))
            res.writeHead(200,{'Content-Type':types[ext]})
            res.end(ext==='html'?String(data).replaceAll('?v=dev','?v=test123'):data)
        } catch {res.writeHead(404).end()}
    })
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    t.after(()=>server.close())
    return 'http://127.0.0.1:'+server.address().port+'/gokken/'
}

async function pair(page) {
    // Fix the beginning of exactly one shuffle to deal two eights against 19.
    await page.evaluate(()=>{
        const first=[7,9,20,8,2,10,3]
        let n=52
        const original=Math.random
        Math.random=()=>{
            if(!first.length) return original()
            const x=(first.shift()+.1)/n--
            if(!first.length) Math.random=original
            return x
        }
    })
}

for(const engine of [chromium,webkit]) test(engine.name()+' · fiches, animatie, split, herstel en spelstanden',async t=>{
    const url=await localServer(t)
    const browser=await engine.launch()
    t.after(()=>browser.close())
    const p=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'no-preference'})
    p.setDefaultTimeout(6000)
    const errors=[]
    p.on('pageerror',err=>errors.push(err.message))
    await p.addInitScript(()=>localStorage.setItem('bj-sound','off'))
    await p.goto(url)
    const click=selector=>p.click(selector)
    const act=action=>click('[data-action="'+action+'"]')
    const profile=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('bj-profile')))
    await p.waitForSelector('.chip')
    await p.evaluate(()=>document.fonts.ready)
    await click('.chip:last-child')
    await click('.chip:last-child')
    assert.equal(await p.textContent('#choice'),'Inzet 500')
    assert.equal(await p.textContent('#money'),'1.000')
    await pair(p)
    await click('#deal')
    assert.ok(await p.locator('#controls').evaluate(node=>node.inert))
    await p.waitForSelector('#controls:not([inert]) [data-action=split]')
    assert.equal(await p.locator('#house .card.back').count(),1)
    await p.locator('[data-action=split]').evaluate(b=>b.scrollIntoView({block:'center'}))
    assert.equal(await p.locator('main').evaluate(el=>el.scrollTop),0)
    assert.ok(await p.locator('header').evaluate(el=>el.getBoundingClientRect().top>=0))
    await p.emulateMedia({reducedMotion:'reduce'})
    await act('split')
    await act('stand')
    await p.reload()
    await p.waitForSelector('#hands .hand:nth-child(2).current')
    assert.equal(await p.textContent('#money'),'0')
    await act('stand')
    await p.waitForSelector('#reward')
    assert.equal((await profile()).stats.splits,1)
    await click('#controls .gold')
    await click('#deal')
    assert.equal(await p.textContent('#money'),'1.000')

    await click('#modes')
    assert.equal(await p.locator('.modeGrid button').count(),10)
    await click('[data-kind=tour]')
    await click('.stage:first-of-type')
    await click('#deal')
    await act('hit')
    await act('stand')
    await p.waitForSelector('#reward')
    assert.equal((await profile()).stars[0],3)
    assert.equal(await p.evaluate(()=>localStorage.getItem('bj-money')),'1000')

    await p.goto(url+'#stapel21')
    await p.getByRole('button',{name:'Begin met 52 kaarten'}).click()
    await p.keyboard.press('r')
    await p.keyboard.press('2')
    await p.reload()
    await click('#modes')
    await click('[data-kind=stacks]')
    await p.getByRole('button',{name:'Verder · 1/52 kaarten'}).click()
    assert.equal(await p.locator('.reserve .card').count(),1)
    assert.equal(await p.locator('.lane:nth-child(2) .card').count(),1)
    await click('#panel .close')
    await p.setViewportSize({width:568,height:320})
    await click('#friends')
    await click('#local button:last-child')
    assert.equal(await p.locator('.seats div').count(),4)
    assert.ok(await p.locator('#deal').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight))
    assert.deepEqual(errors,[])
})
