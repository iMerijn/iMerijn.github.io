// ══ offline ══
Slopify.module('offline', S => {
const { $, esc } = S;
    const versie = new URL(document.currentScript.src).search;
    let gereed = false, toegang = true;
    let melding = 'De offlineversie wordt voorbereid…';
    function status(tekst) {
        melding = tekst;
        if ($('offline-app')) $('offline-app').textContent = toegang ? tekst : 'De browser geeft geen toegang tot je offlinebibliotheek.';
    }
    function controleer() {
        const werker = navigator.serviceWorker.controller;
        if (!werker || new URL(werker.scriptURL).search !== versie) return;
        const kanaal = new MessageChannel();
        const klok = setTimeout(() => {
            kanaal.port1.close();
            status('De offlineversie reageert niet. Probeer het opnieuw met internet.');
        }, 8000);
        kanaal.port1.onmessage = e => {
            clearTimeout(klok);
            kanaal.port1.close();
            status(e.data ? 'De app is klaar voor offline gebruik.' : 'De app is nog niet compleet. Open Slopify opnieuw met internet.');
        };
        werker.postMessage({ type: 'controleer-slopify' }, [kanaal.port2]);
    }
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.addEventListener('controllerchange', controleer);
        window.addEventListener('load', async () => {
            try {
                const registratie = await navigator.serviceWorker.register('/muziek/sw.js' + versie);
                const bezig = registratie.installing || registratie.waiting;
                if (bezig) bezig.addEventListener('statechange', () => {
                    if (bezig.state === 'redundant') status('Bijwerken mislukt. Open Slopify opnieuw met internet.');
                });
                controleer();
            } catch {
                if (navigator.serviceWorker.controller) controleer();
                else status('Deze browser kan de app nu niet offline bewaren.');
            }
        });
    } else status('Deze browser ondersteunt geen offlineversie van de app.');

    let zoek = '', volgorde = 'titel';
    const grootte = new Map();
    const plat = tekst => String(tekst).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const formaat = bytes => bytes < 1000000 ?
        Math.ceil(bytes / 1000).toLocaleString('nl-NL') + ' kB' :
        (bytes / 1000000).toLocaleString('nl-NL', { maximumFractionDigits: 1 }) + ' MB';
    function vul() {
        const lijst = $('offline-lijst');
        if (!lijst) return;
        const woorden = plat(zoek).trim().split(/\s+/).filter(Boolean);
        const alle = S.online.filter(n => S.bewaard.has(n.id));
        $('offline-vind').hidden = !gereed || alle.length > 0;
        $('offline-hulp').hidden = !alle.length;
        const nummers = alle.filter(n => woorden.every(w => plat(n.titel + ' ' + n.artiest + ' ' + n.genre).includes(w)));
        const bytes = n => grootte.get(n.id) || 0;
        nummers.sort((a, b) => volgorde === 'ruimte' ? bytes(b) - bytes(a) : a[volgorde].localeCompare(b[volgorde], 'nl'));
        const geen = !gereed ? 'Bibliotheek openen…' : !toegang ? 'Probeer het in een venster dat lokale opslag toestaat.' : alle.length ? 'Geen bewaarde nummers voor deze zoekopdracht.' :
            'Open ⋯ bij een nummer en kies ‘Bewaren voor offline’. Alleen jouw lokale kopieën verschijnen hier.';
        $('offline-aantal').textContent = S.meervoud(alle.length, 'nummer', 'nummers') + ' · ' + formaat(alle.reduce((t, n) => t + bytes(n), 0)) + ' aan audio op dit apparaat';
        $('offline-speel').disabled = !nummers.length;
        $('offline-speel').textContent = nummers.length ? 'Afspelen (' + nummers.length + ')' : 'Afspelen';
        $('offline-form').hidden = !alle.length;
        lijst.innerHTML = S.nummerLijst(nummers, geen);
        if (!toegang) $('offline-app').textContent = 'De browser geeft geen toegang tot je offlinebibliotheek.';
        lijst.querySelectorAll('[data-rij]').forEach((rij, i) => {
            const plek = rij.querySelector('.slop');
            if (plek) {
                plek.textContent = formaat(bytes(nummers[i]));
                plek.title = 'Opslag op dit apparaat';
            }
        });
    }
    S.PAGINAS.offline = () => {
        $('inhoud').innerHTML = `<div class="moment-kop">
            <div><h1>Offline</h1><p id="offline-aantal"></p></div>
            <a class="site-btn" href="#/lijst/alles" id="offline-vind" hidden>Naar alle nummers →</a>
            <button type="button" class="site-btn" id="offline-speel" disabled>Afspelen</button>
        </div>
        <div id="offline-form" hidden>
            <input id="offline-zoek" type="search" class="veld" placeholder="Zoek in bewaarde nummers" aria-label="Zoek in bewaarde nummers" value="${esc(zoek)}">
            <select id="offline-volgorde" class="veld" aria-label="Sortering">
                <option value="titel">Titel</option><option value="artiest">Artiest</option><option value="ruimte">Grootste eerst</option>
            </select>
        </div>
        <p role="status" id="offline-app">${esc(melding)}</p>
        <div id="offline-lijst"></div>
        <p id="offline-hulp" class="offline-info" hidden>Via ⋯ kun je een offline kopie verwijderen. Je playlists, hartjes en momenten blijven bestaan.</p>`;
        $('offline-volgorde').value = volgorde;
        $('offline-volgorde').onchange = e => { volgorde = e.target.value; vul(); };
        $('offline-zoek').oninput = e => { zoek = e.target.value; vul(); };
        $('offline-speel').onclick = () => {
            const ids = S.$$('#offline-lijst [data-rij]').map(r => r.dataset.rij);
            if (ids.length) S.speel(ids[0], ids);
        };
        vul();
    };

    // De mp3 gaat in IndexedDB, de hoes in een cache waar sw.js hem uit haalt.
    if (!('indexedDB' in window)) {
        toegang = false;
        gereed = true;
        status('Deze browser ondersteunt geen offlinebibliotheek.');
        return;
    }
    const CACHE = 'slopify-hoezen';
    let db = null;
    const open = () => db = db || new Promise((ok, fout) => {
        const v = indexedDB.open('slopify-offline', 1);
        v.onupgradeneeded = () => v.result.createObjectStore('audio', { keyPath: 'id' });
        v.onsuccess = () => ok(v.result);
        v.onerror = () => fout(v.error);
    });
    async function doe(modus, fn) {
        const d = await open();
        return new Promise((ok, fout) => {
            const t = d.transaction('audio', modus);
            const v = fn(t.objectStore('audio'));
            t.oncomplete = () => ok(v.result);
            t.onerror = t.onabort = e => fout(e.target.error || t.error || new Error('Geen ruimte'));
        });
    }
    // Sommige WebKit-profielen kunnen geen Blob naar IndexedDB schrijven.
    // Probeer dan een ArrayBuffer met hetzelfde type. Bestaande Blobs blijven leesbaar.
    let alsBytes = false;
    async function opslaan(n, blob) {
        const basis = { id: n.id, van: n.audio };
        if (!alsBytes) {
            try { await doe('readwrite', s => s.put({ ...basis, blob })); return; }
            catch (e) {
                if (!['UnknownError', 'DataCloneError', 'NotSupportedError'].includes(e.name)) throw e;
            }
        }
        const bytes = await blob.arrayBuffer();
        await doe('readwrite', s => s.put({ ...basis, bytes, type: blob.type }));
        alsBytes = true;
    }
    function vergeet(id) {
        const url = S.bewaard.get(id);
        if (!url) return;
        if (S.audio.src === url) S.audio.addEventListener('emptied', () => URL.revokeObjectURL(url), { once: true });
        else URL.revokeObjectURL(url);
        S.bewaard.delete(id);
        grootte.delete(id);
    }
    function zet(id, blob) {
        if (!(blob instanceof Blob) || !blob.size) return;
        vergeet(id);
        grootte.set(id, blob.size);
        S.bewaard.set(id, URL.createObjectURL(blob));
    }
    const hoezen = n => [120, 480, 600].map(px => S.maat(S.hoes(n), px)).concat(S.hoes(n)).filter(u => u.startsWith('http'));

    async function begin() {
        for (const rij of await doe('readonly', s => s.getAll())) {
            const n = S.vind(rij.id);
            if (n && n.audio === rij.van) {
                const blob = rij.bytes instanceof ArrayBuffer ? new Blob([rij.bytes], { type: rij.type }) : rij.blob;
                zet(rij.id, blob);
            }
            else if (S.online.length) await doe('readwrite', s => s.delete(rij.id));      // offline gehaald of vervangen
        }
        gereed = true;
        if (S.bewaard.size) S.teken();
        else vul();
    }
    async function bewaar(n) {
        const r = await fetch(S.bron(n));
        if (!r.ok) throw new Error('Bestand niet te krijgen');
        const blob = await r.blob();
        if (!blob.size || /^(text\/|application\/json)/i.test(blob.type)) throw new Error('Geen audiobestand');
        await opslaan(n, blob);
        zet(n.id, blob);
        if ('caches' in window) try {
            const c = await caches.open(CACHE);
            await Promise.all(hoezen(n).map(u => fetch(u, { mode: 'cors' }).then(x => x.ok && c.put(u, x)).catch(() => {})));
        } catch { /* De audio is al bewaard. */ }
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    }
    async function weg(n) {
        await doe('readwrite', s => s.delete(n.id));
        vergeet(n.id);
        if ('caches' in window) try {
            const c = await caches.open(CACHE);
            const nodig = new Set(S.online.filter(ander => S.bewaard.has(ander.id)).flatMap(hoezen));
            await Promise.all(hoezen(n).filter(u => !nodig.has(u)).map(u => c.delete(u)));
        } catch { /* Een achtergebleven hoes verhindert het verwijderen niet. */ }
    }

    let bezig = false;
    async function haal(lijst) {
        if (bezig) return S.toast('Er wordt al iets bewaard. Eén ramp tegelijk.');
        lijst = lijst.filter(n => !n.eigen && !S.bewaard.has(n.id));
        if (!lijst.length) return S.toast('Staat er al op. Ook zonder internet ontkom je er niet aan.');
        bezig = true;
        let klaar = 0;
        try {
            for (const n of lijst) {
                S.toast(lijst.length > 1 ? `Bewaren: ${klaar + 1} van ${lijst.length}` : `${n.titel} wordt bewaard...`);
                await bewaar(n); klaar++;
            }
            S.toast(klaar === 1 ? 'Bewaard. Nu ook te horen in een tunnel.' : `${klaar} nummers bewaard. Ook in een tunnel ben je niet meer veilig.`);
        } catch (e) { console.warn('Slopify offline:', e); S.toast(`${klaar ? `${klaar} bewaard, daarna ging het mis.` : 'Bewaren lukte niet.'} Misschien is je opslag vol.`); }
        bezig = false;
        S.teken();
    }
    S.offline = {
        actie: n => (n.eigen ? null : S.bewaard.has(n.id)
            ? ['📤', 'Offline kopie weghalen', async () => {
                try { await weg(n); S.toast('Offline kopie verwijderd.'); S.teken(); }
                catch { S.toast('Verwijderen mislukt. Je kopie staat nog in je bieb.'); }
            }]
            : ['📥', 'Bewaren voor offline', () => haal([n])]),
    };
    S.ACTIES['offline-lijst'] = () => haal(S.$$('#inhoud [data-rij]').map(r => S.vind(r.dataset.rij)).filter(Boolean));
    S.op('getekend', r => {
        const rij = ['lijst', 'mijn', 'artiest', 'mix'].includes(r.soort) && document.querySelector('.detail-kop .knoppenrij');
        const ids = rij ? S.$$('#inhoud [data-rij]').map(x => x.dataset.rij).filter(id => { const n = S.vind(id); return n && !n.eigen; }) : [];
        if (ids.length) rij.insertAdjacentHTML('beforeend', ids.every(id => S.bewaard.has(id)) ? '<span class="chip">📥 Offline bewaard</span>' : '<button class="site-btn" data-actie="offline-lijst">📥 Offline</button>');
    });
    const verbinding = () => document.body.classList.toggle('offline', !navigator.onLine);
    ['online', 'offline'].forEach(e => window.addEventListener(e, verbinding));
    verbinding();
    S.klaar.then(begin).catch(e => {
        console.warn('Slopify: offline niet beschikbaar', e);
        toegang = false;
        gereed = true;
        status('Je browser geeft nu geen toegang tot de offlinebibliotheek.');
        vul();
    });
});
