// The deployment versions the page's styles and import map. Cache exactly one
// complete version of Blackjack, never routes or assets belonging to other games.
const root=self.registration.scope
const version=new URL(self.location.href).search
const prefix='brainrot-blackjack.offline.'
const key=prefix+version
const absolute=path=>new URL(path,root).href
const fonts=['outfit','pixelify','press-start'].map(id=>absolute('/game/fonts/'+id+'.woff2'))

function resources(html) {
    const urls=new Set([...fonts,absolute('./felt.svg'),absolute('./icon-192.png'),absolute('./icon-512.png')])
    // Versioned right-hand sides of the import map only.
    const links=/"(\.\/[\w.-]+\.(?:js|css|webmanifest|svg|webp|png)(?:\?v=[\w-]+)?)"/g
    for(const [,path] of html.matchAll(links)) if(!path.endsWith('.js')) urls.add(absolute(path))
    return [...urls]
}

async function install() {
    const page=await fetch(root+version,{cache:'no-store'})
    if(!page.ok) throw Error('Spel niet bereikbaar')
    const files=resources(await page.clone().text())
    if(!version || !files.includes(absolute('./game.js'+version))) throw Error('Versie gewijzigd')
    const cache=await caches.open(key)
    // A failed download must never replace a complete older version.
    await cache.addAll(files)
    await cache.put(root,page)
    await self.skipWaiting()
}

async function activate() {
    for(const name of await caches.keys()) {
        if(name.startsWith(prefix) && name!==key) await caches.delete(name)
    }
    await self.clients.claim()
}

async function navigate(request) {
    try {
        const response=await fetch(request,{cache:'no-cache'})
        if(response.status<500) return response
    } catch { /* No network. Use the installed page. */ }
    return await caches.match(root,{cacheName:key}) || Response.error()
}

self.addEventListener('install',event=>event.waitUntil(install()))
self.addEventListener('activate',event=>event.waitUntil(activate()))
self.addEventListener('fetch',event=>{
    const {request}=event
    if(request.method!=='GET' || (!request.url.startsWith(root) && !fonts.includes(request.url))) return
    const path=new URL(request.url).pathname
    const page=path===new URL(root).pathname || path===new URL('index.html',root).pathname
    if(page) event.respondWith(navigate(request))
    else event.respondWith(caches.match(request,{cacheName:key}).then(file=>file||fetch(request)))
})
