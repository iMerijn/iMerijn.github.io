// Bewaar alleen een complete Slopify-versie. De offline audiobibliotheek
// blijft in IndexedDB en de expliciet bewaarde hoezen hebben een eigen cache.
const versie = new URL(self.location.href).search;
const map = self.registration.scope;
const prefix = 'slopify-schil-';
const schil = prefix + 'v2' + versie;
const hoezen = 'slopify-hoezen';
const catalogus = ['/muziek/nummers.json', '/muziek/artiesten.json'];
const absoluut = pad => new URL(pad, map).href;

function bestanden(html) {
    const urls = new Set([...catalogus, '/game/fonts/outfit.woff2',
        '/muziek/app/icoon-192.png', '/muziek/app/icoon-512.png', '/muziek/app/icoon-maskable.png']);
    // Geen externe scripts, uploadconfig, audiobestanden of API-verzoeken.
    const lokaal = /(?:src|href)="(\/(?:assets|muziek)\/[\w/-]+\.(?:js|css|svg|png|webmanifest)(?:\?v=[\w-]+)?)(?:#[\w-]+)?"/g;
    for (const [, pad] of html.matchAll(lokaal)) urls.add(pad);
    return [...urls].map(absoluut);
}

function geldig(url, data) {
    return url === catalogus[0] ? Array.isArray(data) : !!data && typeof data === 'object' && !Array.isArray(data);
}

async function installeer() {
    const pagina = await fetch(map + versie, { cache: 'no-store' });
    if (!pagina.ok) throw new Error('Slopify is niet bereikbaar');
    const urls = bestanden(await pagina.clone().text());
    if (!versie || !urls.includes(absoluut('offline.js' + versie))) throw new Error('De pagina is intussen bijgewerkt');
    const cache = await caches.open(schil);
    // addAll slaat de reeks in één keer op. Pas na de laatste geslaagde
    // schrijfactie mag de nieuwe worker de vorige vervangen.
    await cache.addAll(urls);
    for (const pad of catalogus) {
        const data = await (await cache.match(pad)).json();
        if (!geldig(pad, data)) throw new Error('Ongeldige catalogus');
    }
    await cache.put(map, pagina);
    await self.skipWaiting();
}

async function activeer() {
    for (const naam of await caches.keys()) {
        if (naam.startsWith(prefix) && naam !== schil) await caches.delete(naam);
    }
    await self.clients.claim();
}

self.addEventListener('install', e => e.waitUntil(installeer()));
self.addEventListener('activate', e => e.waitUntil(activeer()));

async function controleer() {
    const cache = await caches.open(schil);
    const pagina = await cache.match(map);
    if (pagina) {
        const aanwezig = new Set((await cache.keys()).map(v => v.url));
        if (bestanden(await pagina.text()).every(u => aanwezig.has(u))) return true;
    }
    await installeer();
    return true;
}

self.addEventListener('message', e => {
    if (e.data?.type !== 'controleer-slopify' || !e.ports[0] || !e.source?.url.startsWith(map)) return;
    const meld = ok => e.ports[0].postMessage(ok);
    e.waitUntil(controleer().then(meld, () => meld(false)));
});

async function lees(cache, verzoek) {
    try { return await (await caches.open(cache)).match(verzoek); }
    catch { return undefined; }
}

async function actueel(verzoek, pagina) {
    // De HTML wordt uitsluitend door installeer() vervangen. Zo blijft de
    // laatst werkende pagina bruikbaar bij een onderbroken volgende release.
    let antwoord;
    try {
        antwoord = await fetch(verzoek, { cache: 'no-cache' });
        if (antwoord.ok) {
            if (!pagina) {
                try {
                    const data = await antwoord.clone().json();
                    if (!geldig(new URL(verzoek.url).pathname, data)) return await lees(schil, verzoek) || antwoord;
                } catch { return await lees(schil, verzoek) || antwoord; }
                try { await (await caches.open(schil)).put(verzoek, antwoord.clone()); }
                catch { /* De online lijst werkt ook bij te weinig opslag. */ }
            }
            return antwoord;
        }
    } catch { /* De browser heeft geen verbinding. */ }
    return await lees(schil, pagina ? map : verzoek) || antwoord || Response.error();
}

self.addEventListener('fetch', e => {
    const v = e.request;
    if (v.method !== 'GET' || v.headers.has('range')) return;
    const url = new URL(v.url);
    if (url.hostname === 'res.cloudinary.com' && url.pathname.includes('/image/')) {
        e.respondWith(lees(hoezen, v.url).then(x => x || fetch(v)));
        return;
    }
    if (url.origin !== self.location.origin) return;
    const pagina = url.pathname === '/muziek/' || url.pathname === '/muziek/index.html';
    if (pagina || catalogus.includes(url.pathname)) {
        const net = actueel(v, pagina);
        e.waitUntil(net.then(() => {}, () => {}));
        const traag = new Promise(ok => setTimeout(ok, 6000)).then(() => lees(schil, pagina ? map : v));
        e.respondWith(Promise.race([net, traag.then(x => x || net)]));
        return;
    }
    if (!/^\/(?:muziek|assets)\/[\w/-]+\.(?:js|css|svg|png|webmanifest)$/.test(url.pathname)
        && url.pathname !== '/game/fonts/outfit.woff2') return;
    // Geen oude scripts gebruiken als een nieuwe pagina al online is.
    // Vraag in de lokale ontwikkelomgeving de meest recente code op.
    e.respondWith((async () => {
        if (versie === '?v=dev') {
            try { return await fetch(v); } catch { /* Offlinekopie. */ }
        }
        return await lees(schil, v) || fetch(v);
    })());
});
