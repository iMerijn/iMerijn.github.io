// Klassieke serviceworker met uitsluitend de scope van deze game.
// De Pages-workflow zet dezelfde versie in de importmap en in onze script-URL.
const root=self.registration.scope;
const version=new URL(self.location.href).search;
const prefix=self.gameCache?.prefix ?? 'quote-rush.offline.';
const key=prefix+version;
const absolute=path=>new URL(path,root).href;

// Een ander spel kan deze worker in zijn eigen map laden en de extra
// bestanden opgeven. Alleen deze expliciete URLs mogen buiten de scope vallen.
const shared=(self.gameCache?.shared ?? []).map(absolute);

function resources(html) {
  // Uit de HTML komen de cacheversies van de scripts en stijlen. Onderstaande
  // bestanden zijn ook nodig, maar worden pas tijdens het spelen opgevraagd.
  const paths=new Set(self.gameCache?.files ?? [
    './fonts/outfit.woff2','./art/icon-512.png',
    ...['daken','depot','api','tombola','kantoor','lancering','markt','rif','glitch',
        'hero-disco','hero-fritto','hero-kiwi','hero-melon','hero-quote','hero-robo',
        'hero-tralalero','hero-tung'].map(name=>'./art/'+name+'.webp'),
  ]);
  const links=/"(\.\/[\w/-]+\.(?:js|css|woff2|webmanifest|svg|png|webp|jpg)(?:\?v=[\w-]+)?)"/g;
  for(const [,path] of html.matchAll(links)) {
    if(!path.endsWith('.js')) paths.add(path); // De linkerkant van de importmap overslaan.
  }
  return [...paths].map(absolute).concat(shared);
}

async function install() {
  const page=await fetch(root+version,{cache:'no-store'});
  if(!page.ok) throw new Error('Spel niet bereikbaar');
  const html=await page.clone().text();
  const files=resources(html);
  const entry=self.gameCache?.entry ?? './game.js';
  if(!version || !files.includes(absolute(entry+version))) throw new Error('Versie gewijzigd');
  const cache=await caches.open(key);
  // addAll is atomair. Een mislukte download kan de vorige versie niet vervangen.
  await cache.addAll(files);
  await cache.put(root,page);
  await self.skipWaiting();
}

async function verify(repair) {
  const page=await caches.match(root,{cacheName:key});
  if(page) {
    // Alleen de namen vergelijken. De spelbestanden zelf hoeven niet
    // opnieuw gelezen te worden bij iedere start.
    const cache=await caches.open(key);
    const saved=new Set((await cache.keys()).map(request=>request.url));
    if(resources(await page.text()).every(url=>saved.has(url))) return true;
  }
  if(!repair) return false;
  await install();
  return true;
}

async function activate() {
  for(const name of await caches.keys()) {
    if(name.startsWith(prefix) && name!==key) await caches.delete(name);
  }
  await self.clients.claim();
}

async function load(request,page) {
  if(page) {
    // Online altijd de actuele startpagina ophalen, zodat updates binnenkomen.
    try {
      const current=await fetch(request,{cache:'no-cache'});
      if(current.ok || current.status<500) return current;
    } catch { /* Offline verder met de laatste complete versie. */ }
    return await caches.match(root,{cacheName:key}) || Response.error();
  }
  return await caches.match(request,{cacheName:key}) || fetch(request);
}

self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil(activate()));
self.addEventListener('message',event=>{
  const from=event.source?.url;
  if(event.data?.type!=='check-game' || !event.ports[0] || !from) return;
  // De Arcade mag de staat van de kopie opvragen of dezelfde versie herstellen.
  // Een reparatie haalt uitsluitend de vaste bestanden van dit spel op.
  if(!from.startsWith(root) && !from.startsWith(absolute('../games/'))) return;
  const reply=ok=>event.ports[0].postMessage(ok);
  event.waitUntil(verify(event.data.repair===true).then(reply,()=>reply(false)));
});
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||(!request.url.startsWith(root) && !shared.includes(request.url))) return;
  const path=new URL(request.url).pathname;
  const page=path===new URL(root).pathname || path===new URL('index.html',root).pathname;
  event.respondWith(load(request,page));
});
