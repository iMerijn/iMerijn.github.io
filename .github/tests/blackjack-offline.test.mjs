import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

const folder=new URL('../../gokken/',import.meta.url)
const read=file=>readFileSync(new URL(file,folder),'utf8')
const root='https://example.test/gokken/'
const version='?v=ab7057d'
const page=read('index.html').replaceAll('?v=dev',version)
function worker(api={}) {
    const handlers={}
    const self={registration:{scope:root},location:new URL(root+'offline-worker.js'+version),
        addEventListener:(event,fn)=>{handlers[event]=fn},
        skipWaiting:()=>api.skip?.(),clients:{claim:()=>api.claim?.()}}
    const importScripts=path=>assert.equal(path,'../game/offline-worker.js'+version)
    runInNewContext(read('offline-worker.js'),{self,URL,importScripts})
    const resources=runInNewContext(read('../game/offline-worker.js')+'\nresources',{self,URL,...api})
    return {handlers,resources}
}

test('Importmap en offlinekopie bevatten precies de spelbestanden van dezelfde Pages-versie',()=>{
    const {resources}=worker()
    const files=resources(page)
    const imports=JSON.parse(page.match(/<script type="importmap">([^]*?)<\/script>/)[1]).imports
    for(const file of readdirSync(folder)) {
        if(['index.html','package.json','offline-worker.js'].includes(file)) continue
        if(file.endsWith('.js')) assert.equal(imports['./'+file],'./'+file+version)
        const suffix=/\.(css|js|webp|webmanifest)$/.test(file)?version:''
        assert.ok(files.includes(root+file+suffix),file)
    }
    assert.equal(files.length,new Set(files).size)
    assert.deepEqual([...files].filter(u=>!u.startsWith(root)).sort(),
        [...['outfit','pixelify','press-start'].map(x=>'https://example.test/game/fonts/'+x+'.woff2'),
            'https://example.test/game/offline.js'+version])
    for(const file of files) assert.ok(readFileSync(new URL('../..'+new URL(file).pathname,import.meta.url)).length)
})

test('De offlinekopie blijft binnen de eigen scope en bewaart geen externe verzoeken',()=>{
    const {handlers}=worker()
    const respondWith=()=>assert.fail('Onderschepte een verzoek buiten het spel')
    for(const url of ['https://example.test/game/','https://example.test/overzicht/','https://elsewhere.test/gokken/',
        'https://cdn.jsdelivr.net/npm/peerjs','https://example.test/gokken-ander/']) {
        handlers.fetch({request:{method:'GET',url},respondWith})
    }
    handlers.fetch({request:{method:'POST',url:root},respondWith})
})

test('Een mislukte download kan de vorige offlineversie niet vervangen',async()=>{
    let pending
    const invalid=()=>assert.fail('De nieuwe game is nog niet compleet')
    const {handlers}=worker({fetch:async()=>new Response(page),Response,
        caches:{open:async()=>({addAll:async()=>{throw Error('Geen ruimte')},put:invalid})},skip:invalid})
    handlers.install({waitUntil:p=>{pending=p}})
    await assert.rejects(pending,/Geen ruimte/)
    const changed=worker({fetch:async()=>new Response(page.replaceAll(version,'?v=anders')),Response,skip:invalid})
    changed.handlers.install({waitUntil:p=>{pending=p}})
    await assert.rejects(pending,/Versie gewijzigd/)
})

test('De snelkoppelingen blijven in Blackjack, en de app-pictogrammen hebben de opgegeven maten',()=>{
    const manifest=JSON.parse(read('app.webmanifest'))
    for(const k of ['id','scope','start_url']) assert.equal(new URL(manifest[k],root).href,root)
    for(const item of manifest.shortcuts) {
        const url=new URL(item.url,root)
        assert.ok(url.href.startsWith(root+'#'))
        assert.ok(read('game.js').includes(url.hash.slice(1).toUpperCase()+':menus.'))
    }
    for(const icon of manifest.icons) {
        const file=readFileSync(new URL(icon.src,folder))
        assert.equal(file.readUInt32BE(16)+'x'+file.readUInt32BE(20),icon.sizes)
    }
})
