// Klassieke serviceworker met uitsluitend de scope van deze game.
// De Pages-workflow zet dezelfde versie in de importmap en in onze script-URL.
const root=self.registration.scope;
const version=new URL(self.location.href).search;
const prefix='quote-rush.offline.';
const key=prefix+version;
const absolute=path=>new URL(path,root).href;

function resources(html) {
  // Uit de HTML komen de cacheversies van de scripts en stijlen. Onderstaande
  // bestanden zijn ook nodig, maar worden pas tijdens het spelen opgevraagd.
  const paths=new Set([
    './fonts/outfit.woff2','./art/icon-512.png',
    ...['daken','depot','api','tombola','kantoor','lancering','markt','rif','glitch',
        'hero-disco','hero-fritto','hero-kiwi','hero-melon','hero-quote','hero-robo',
        'hero-tralalero','hero-tung'].map(name=>'./art/'+name+'.webp'),
  ]);
  const links=/"(\.\/[\w/-]+\.(?:js|css|woff2|webmanifest|svg|png|webp)(?:\?v=[\w-]+)?)"/g;
  for(const [,path] of html.matchAll(links)) {
    if(!path.endsWith('.js')) paths.add(path); // De linkerkant van de importmap overslaan.
  }
  return [...paths].map(absolute);
}

async function install() {
  const page=await fetch(root+version,{cache:'no-store'});
  if(!page.ok) throw new Error('Spel niet bereikbaar');
  const html=await page.clone().text();
  const files=resources(html);
  if(!files.includes(absolute('./game.js'+version))) throw new Error('Spelversie is gewijzigd');
  const cache=await caches.open(key);
  // addAll is atomair. Een mislukte download kan de vorige versie niet vervangen.
  await cache.addAll(files);
  await cache.put(root,page);
  await self.skipWaiting();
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
      const current=await fetch(request);
      if(current.ok || current.status<500) return current;
    } catch { /* Offline verder met de laatste complete versie. */ }
    return await caches.match(root,{cacheName:key}) || Response.error();
  }
  return await caches.match(request,{cacheName:key}) || fetch(request);
}

self.addEventListener('install',event=>event.waitUntil(install()));
self.addEventListener('activate',event=>event.waitUntil(activate()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(root)) return;
  const path=new URL(request.url).pathname;
  const page=path===new URL(root).pathname || path===new URL('index.html',root).pathname;
  event.respondWith(load(request,page));
});
