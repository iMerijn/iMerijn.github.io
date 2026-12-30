// ── Slopify zonder internet ──────────────────────────────────────────────────
// Met internet haalt deze altijd eerst de nieuwste versie op. Alleen als dat niet lukt
// (of heel lang duurt) komt de bewaarde pagina tevoorschijn. Geldt alleen voor /muziek/.
// De nummers zelf staan in IndexedDB, zie bieb.js. Hoezen van bewaarde nummers staan in
// 'slopify-hoezen'.
const SCHIL = 'slopify-schil-1', HOEZEN = 'slopify-hoezen';
const hoortErbij = u => u.origin === location.origin && /^\/(muziek\/|assets\/|game\/fonts\/outfit\.woff2$)/.test(u.pathname) && !/\.(m4a|mp3|mp4|webm)$/.test(u.pathname);

async function bewaar(verzoek, antwoord) {
    const c = await caches.open(SCHIL), pad = new URL(verzoek.url || verzoek, location.origin).pathname;
    for (const oud of await c.keys()) if (new URL(oud.url).pathname === pad) await c.delete(oud);     // één versie per bestand
    await c.put(verzoek, antwoord);
}

self.addEventListener('install', e => {
    self.skipWaiting();
    // Meteen alles pakken wat de pagina nodig heeft, zodat één bezoek al genoeg is
    e.waitUntil((async () => {
        const r = await fetch('/muziek/');
        if (!r.ok) return;
        const html = await r.clone().text();
        const bij = [...html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css|svg)(?:\?[^"]*)?)"/g)].map(m => m[1]).concat('/muziek/nummers.json', '/muziek/artiesten.json', '/game/fonts/outfit.woff2');
        await bewaar('/muziek/', r);
        await Promise.all([...new Set(bij.map(u => u.split('#')[0]))].filter(u => hoortErbij(new URL(u, location.origin))).map(u => fetch(u).then(x => x.ok && bewaar(u, x)).catch(() => {})));
    })().catch(() => {}));
});

self.addEventListener('activate', e => e.waitUntil((async () => {
    for (const naam of await caches.keys()) if (naam.startsWith('slopify-schil') && naam !== SCHIL) await caches.delete(naam);
    // De openbare uploadconfig is alleen online nodig. Wis ook oude kopieën.
    await (await caches.open(SCHIL)).delete('/klantparels/config.js', { ignoreSearch: true });
    await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
    const v = e.request, u = new URL(v.url);
    if (v.method !== 'GET' || v.headers.has('range')) return;
    if (u.hostname === 'res.cloudinary.com' && u.pathname.includes('/image/')) {
        return e.respondWith(caches.open(HOEZEN).then(c => c.match(v.url)).then(x => x || fetch(v)));
    }
    if (!hoortErbij(u)) return;
    e.respondWith((async () => {
        const uitCache = losjes => caches.open(SCHIL).then(c => c.match(v, { ignoreSearch: losjes }));
        const net = fetch(v).then(r => {
            if (r.ok && r.type === 'basic') { const kopie = r.clone(); e.waitUntil(bewaar(v.mode === 'navigate' ? u.pathname : v, kopie).catch(() => {})); }
            return r;
        });
        // Traag internet: scripts alleen uit de cache als het precies deze versie is, anders past oud niet bij nieuw
        const traag = new Promise(ok => setTimeout(ok, 6000)).then(() => uitCache(!u.searchParams.has('v'))).then(x => x || net);
        try { return await Promise.race([net, traag]); }
        catch (fout) { const x = await uitCache(true); if (x) return x; throw fout; }
    })());
});
