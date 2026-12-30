// ── Je bieb 📚 ───────────────────────────────────────────────────────────────
// Alles rond een nummer: het menu achter de drie puntjes, de wachtrij, eigen playlists,
// offline bewaren, vegen op je telefoon en het scherm dat aan blijft bij karaoke.
// De speler zelf zit in slopify.js, het venster (S.venster) in slop/kelder.js.
// Playlists staan op dit apparaat (localStorage: slopify_lijsten).

// ══ playlists ══
Slopify.module('playlists', S => {
    const { $, esc } = S;
    let lijsten = S.lees('lijsten', []);
    lijsten = (Array.isArray(lijsten) ? lijsten : []).filter(l => l && l.id && Array.isArray(l.ids));
    const opslaan = () => S.bewaar('lijsten', lijsten);
    const vindLijst = id => lijsten.find(l => l.id === id);
    const nummers = ids => ids.map(S.vind).filter(Boolean);
    const url = l => '#/mijn/' + l.id;
    const VOORBEELDEN = ['Muziek om bij te printen', 'Vrijdagmiddag, vier uur', 'Niet waar de baas bij is', 'Voor in de lift', 'Lunch met spijt', 'Hoofdpijn deel 2', 'Afwasmachine uitruimen', 'File op de A73'];
    const duurTekst = n => { const d = n.reduce((s, x) => s + x.duur, 0); return `${S.meervoud(n.length, 'nummer', 'nummers')}${d ? `, samen ${S.tijd(d)}` : ''}`; };

    // Vier hoezen in een vierkant, of een vlak met een emoji zolang er weinig in staat
    function omslag(l) {
        const n = nummers(l.ids);
        if (n.length < 4) return `<div class="lijst-hoes" style="background:${S.verloop(l.id)}" aria-hidden="true">${l.emoji || '📼'}</div>`;
        return `<div class="lijst-hoes b-vier" aria-hidden="true">${n.slice(0, 4).map(x => S.plaat(S.hoes(x), 240, 'alt="" loading="lazy"')).join('')}</div>`;
    }

    function vraagNaam(titel, waarde, klaar) {
        const el = S.venster({ titel, onder: 'Een goede naam verhult de inhoud.', html: `<form class="b-naam">
            <input class="veld" maxlength="40" aria-label="Naam van de playlist" placeholder="bijv. ${esc(S.kies(VOORBEELDEN))}" value="${esc(waarde)}">
            <div class="voet"><button class="btn-rainbow-border rainbow-border">Opslaan</button></div></form>` });
        const f = el.querySelector('form'), v = f.querySelector('input');
        v.focus(); v.select();
        f.addEventListener('submit', e => {
            e.preventDefault();
            const naam = v.value.trim() || v.placeholder.replace('bijv. ', '');
            S.sluitVenster();
            klaar(naam);
        });
    }
    function maak(naam, ids) {
        const l = { id: Date.now().toString(36), naam, emoji: S.kies(['📼', '💿', '📻', '🎷', '🪩', '🎻', '🪕', '🥁']), ids };
        lijsten.push(l);
        opslaan();
        return l;
    }
    S.nieuweLijst = (ids = [], klaar) => vraagNaam('➕ Nieuwe playlist', '', naam => {
        const l = maak(naam, ids);
        if (klaar) klaar(l); else location.hash = url(l);
        S.teken();
    });
    S.ACTIES['lijst-nieuw'] = () => S.nieuweLijst();

    // Kiezen op welke playlist een nummer komt
    S.zetOpLijst = n => {
        const toon = () => S.venster({ titel: '📁 Op een playlist', onder: n.titel,
            html: `<div class="b-menu">${lijsten.map((l, i) => { const erop = l.ids.includes(n.id); return `<button data-k="${i}" aria-pressed="${erop}"><b aria-hidden="true">${erop ? '✅' : '⬜'}</b><span>${esc(l.naam)}<small>${S.meervoud(nummers(l.ids).length, 'nummer', 'nummers')}</small></span></button>`; }).join('')}
                <button data-k="nieuw"><b aria-hidden="true">➕</b><span>Nieuwe playlist</span></button></div>`,
            klik(k) {
                if (k === 'nieuw') return S.nieuweLijst([n.id], l => S.toast(`Staat op ${l.naam}.`));
                const l = lijsten[k];
                l.ids = l.ids.includes(n.id) ? l.ids.filter(x => x !== n.id) : l.ids.concat(n.id);
                opslaan();
                toon();
                document.querySelector(`#slopvenster [data-k="${k}"]`).focus();
                if (S.route().soort === 'mijn') S.teken();
            } });
        toon();
    };

    const KNOPPEN = `<button class="btn-rainbow-border rainbow-border" data-actie="getoond-speel">Afspelen</button>
        <button class="site-btn" data-actie="getoond-hussel">🔀 Husselen</button>`;
    const getoond = () => S.$$('#inhoud [data-rij]').map(r => r.dataset.rij);
    S.ACTIES['getoond-speel'] = () => { const ids = getoond(); if (ids.length) S.speel(ids[0], ids); };
    S.ACTIES['getoond-hussel'] = () => { const ids = S.hussel(getoond()); if (ids.length) S.speel(ids[0], ids); };

    S.PAGINAS.mijn = id => {
        const l = vindLijst(id);
        if (!l) { $('inhoud').innerHTML = '<h1>Weg</h1><p class="leeg">Deze playlist bestaat niet op dit apparaat. Misschien is dat beter.<br><a class="site-btn" href="#/">Naar de muziek</a></p>'; return; }
        const n = nummers(l.ids);
        $('inhoud').innerHTML = `<div class="detail-kop">${omslag(l)}<div>
                <h1>${esc(l.naam)}</h1><p class="regel">Samengesteld door jou, dus niemand anders de schuld geven.<br>${duurTekst(n)}</p>
                <div class="knoppenrij">${n.length ? `${KNOPPEN}<button class="site-btn" data-actie="lijst-deel" data-id="${esc(id)}">🔗 Delen</button>` : ''}
                <button class="site-btn" data-actie="lijst-naam" data-id="${esc(id)}">✏️ Naam</button>
                <button class="site-btn" data-actie="lijst-weg" data-id="${esc(id)}">🗑️ Weggooien</button></div>
            </div></div>
            ${S.nummerLijst(n, 'Nog leeg. Tik bij een nummer op de drie puntjes en kies "Op een playlist zetten".<br><a class="site-btn" href="#/">Nummers zoeken</a>')}`;
    };
    S.ACTIES['lijst-naam'] = b => { const l = vindLijst(b.dataset.id); vraagNaam('✏️ Andere naam', l.naam, naam => { l.naam = naam; opslaan(); S.teken(); }); };
    S.ACTIES['lijst-weg'] = b => {
        const l = vindLijst(b.dataset.id);
        if (!confirm(`"${l.naam}" weggooien? De nummers zelf blijven staan.`)) return;
        lijsten = lijsten.filter(x => x !== l);
        opslaan();
        location.hash = '#/';
    };

    // Delen: de hele playlist zit in de link, dus er hoeft niks voor bewaard te worden
    S.ACTIES['lijst-deel'] = async b => {
        const l = vindLijst(b.dataset.id), ids = nummers(l.ids).filter(n => !n.eigen).map(n => encodeURIComponent(n.id));
        if (!ids.length) return S.toast('Er staan alleen eigen uploads op. Die blijven op dit apparaat.');
        const link = `${location.origin}/muziek/#/mix/${encodeURIComponent(l.naam)}/${ids.join(',')}`;
        S.meld('deel', l.id);
        if (navigator.share && S.vinger) { try { await navigator.share({ title: `${l.naam} op Slopify`, url: link }); } catch (e) {} }
        else S.kopieer(link, ids.length < l.ids.length ? 'Link gekopieerd. Je eigen uploads gaan niet mee.' : 'Link naar je playlist gekopieerd.');
    };
    const leesMix = rest => { const i = rest.lastIndexOf('/'); return { naam: (i > 0 ? rest.slice(0, i) : 'Mysterieuze mix').slice(0, 40), ids: [...new Set(rest.slice(i + 1).split(','))].slice(0, 200) }; };
    S.PAGINAS.mix = rest => {
        const { naam, ids } = leesMix(rest), n = nummers(ids);
        $('inhoud').innerHTML = `<div class="detail-kop">${omslag({ id: naam, ids })}<div>
                <h1>${esc(naam)}</h1><p class="regel">Iemand vond dat jij dit moest horen. Dat zegt iets over jullie band.<br>${duurTekst(n)}</p>
                ${n.length ? `<div class="knoppenrij">${KNOPPEN}<button class="site-btn" data-actie="mix-bewaar">💾 Bewaren</button></div>` : ''}
            </div></div>${S.nummerLijst(n, 'Deze nummers bestaan niet meer. Soms wint de goede smaak.')}`;
    };
    S.ACTIES['mix-bewaar'] = () => {
        const { naam, ids } = leesMix(S.route().id);
        location.hash = url(maak(naam, nummers(ids).map(n => n.id)));
        S.toast('Bewaard. Hij is nu ook jouw probleem.');
    };
    // Van een eigen playlist halen of een plek omhoog, vanuit het menu van een nummer
    S.lijstActies = n => {
        const l = S.route().soort === 'mijn' && vindLijst(S.route().id);
        if (!l || !l.ids.includes(n.id)) return [];
        const klaar = () => { opslaan(); S.teken(); };
        return [
            ['⬆️', 'Eén plek omhoog', () => { const i = l.ids.indexOf(n.id); if (i > 0) { l.ids.splice(i, 1); l.ids.splice(i - 1, 0, n.id); klaar(); } }],
            ['✂️', 'Van deze playlist halen', () => { l.ids = l.ids.filter(x => x !== n.id); klaar(); }],
        ];
    };

    S.zetEigenLinks(r => lijsten.map(l => `<a class="zij-link" href="${esc(url(l))}" ${r.soort === 'mijn' && r.id === l.id ? 'aria-current="page"' : ''}>
            <span aria-hidden="true">${esc(l.emoji || '📼')}</span><span class="b-lijstnaam">${esc(l.naam)}</span><span class="tel">${nummers(l.ids).length}</span></a>`).join('')
        + '<button class="zij-link" data-actie="lijst-nieuw"><span aria-hidden="true">➕</span>Nieuwe playlist</button>');
    S.op('getekend', r => {
        const plek = r.soort === 'home' && document.querySelector('#inhoud .lijsten');
        if (!plek) return;
        plek.insertAdjacentHTML('afterbegin', lijsten.map(l => `<a class="lijst-kaart" href="${esc(url(l))}">${omslag(l)}<strong>${esc(l.naam)}</strong><span class="uitleg">Van jou, ${S.meervoud(nummers(l.ids).length, 'nummer', 'nummers')}</span></a>`).join(''));
        plek.insertAdjacentHTML('beforeend', '<button class="lijst-kaart b-nieuw" data-actie="lijst-nieuw"><span class="lijst-hoes" aria-hidden="true">➕</span><strong>Nieuwe playlist</strong><span class="uitleg">Zelf kiezen. Kan het algoritme even zitten.</span></button>');
    });
});

// ══ offline ══
Slopify.module('offline', S => {
    // De mp3 gaat in IndexedDB, de hoes in een cache waar sw.js hem uit haalt.
    if (!('indexedDB' in window)) return;
    const CACHE = 'slopify-hoezen';
    let db = null;
    const open = () => db = db || new Promise((ok, fout) => {
        const v = indexedDB.open('slopify-offline', 1);
        v.onupgradeneeded = () => v.result.createObjectStore('audio', { keyPath: 'id' });
        v.onsuccess = () => ok(v.result);
        v.onerror = () => fout(v.error);
    });
    const doe = async (modus, fn) => { const d = await open(); return new Promise((ok, fout) => { const t = d.transaction('audio', modus), v = fn(t.objectStore('audio')); t.oncomplete = () => ok(v.result); t.onerror = t.onabort = () => fout(t.error || new Error('Geen ruimte')); }); };
    const zet = (id, blob) => S.bewaard.set(id, URL.createObjectURL(blob));
    const hoezen = n => [120, 480, 600].map(px => S.maat(S.hoes(n), px)).concat(S.hoes(n)).filter(u => u.startsWith('http'));

    async function begin() {
        for (const rij of await doe('readonly', s => s.getAll())) {
            const n = S.vind(rij.id);
            if (n && n.audio === rij.van) zet(rij.id, rij.blob);
            else if (S.online.length) await doe('readwrite', s => s.delete(rij.id));      // offline gehaald of vervangen
        }
        if (S.bewaard.size) S.teken();
    }
    async function bewaar(n) {
        const r = await fetch(S.bron(n));
        if (!r.ok) throw new Error('Bestand niet te krijgen');
        const blob = await r.blob();
        await doe('readwrite', s => s.put({ id: n.id, van: n.audio, blob }));
        zet(n.id, blob);
        if ('caches' in window) { const c = await caches.open(CACHE); await Promise.all(hoezen(n).map(u => fetch(u, { mode: 'cors' }).then(x => x.ok && c.put(u, x)).catch(() => {}))); }
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    }
    async function weg(n) {
        await doe('readwrite', s => s.delete(n.id));
        S.bewaard.delete(n.id);                // speelt hij nu, dan speelt hij gewoon door
        if ('caches' in window) { const c = await caches.open(CACHE); await Promise.all(hoezen(n).map(u => c.delete(u))); }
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
            ? ['📤', 'Offline kopie weghalen', async () => { await weg(n).catch(() => {}); S.toast('Weg. Alleen nog te horen met internet.'); S.teken(); }]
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
    S.klaar.then(begin).catch(e => console.warn('Slopify: offline niet beschikbaar', e));

    if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('/muziek/sw.js').catch(() => {}));
});

// ══ menu ══
Slopify.module('menu', S => {
    // De drie puntjes achter elk nummer
    S.ACTIES.meer = b => {
        const n = S.vind(b.dataset.id) || S.huidig;
        if (!n) return;
        const nu = S.huidig && S.huidig.id === n.id, t = S.nuOp();
        const acties = [
            !nu && ['⏭️', 'Hierna spelen', () => { const al = !!S.huidig; S.inRij([n.id]); S.toast(al ? `${n.titel} komt hierna. Je bent gewaarschuwd.` : 'Er speelde niks, dus hij begint meteen.'); }],
            !nu && S.huidig && ['➕', 'Achteraan in de wachtrij', () => { S.inRij([n.id], true); S.toast('Sluit netjes achteraan.'); }],
            nu && S.bewaarMoment && ['📌', `Moment bewaren (${S.tijd(t)})`, () => S.bewaarMoment(n, t)],
            ['📁', 'Op een playlist zetten', () => S.zetOpLijst(n)],
            ...S.lijstActies(n),
            n.tekst && ['🎤', 'Karaoke', () => S.ACTIES.karaoke({ dataset: { id: n.id } })],
            nu && !n.eigen && t > 3 && ['📍', `Dit moment delen (${S.tijd(t)})`, () => S.deel(n.id, t)],
            !n.eigen && ['🔗', 'Nummer delen', () => S.deel(n.id)],
            S.offline && S.offline.actie(n),
            ['👤', `Naar ${n.artiest}`, () => { location.hash = S.artiestUrl(n.artiest); }],
            S.route().id !== n.id && ['📄', 'Naar de songtekst en het slopgehalte', () => { location.hash = '#/nummer/' + encodeURIComponent(n.id); }],
        ].filter(Boolean);
        S.venster({ titel: n.titel, onder: n.artiest, html: `<div class="b-menu">${acties.map((a, i) => `<button data-k="${i}"><b aria-hidden="true">${a[0]}</b><span>${S.esc(a[1])}</span></button>`).join('')}</div>`,
            klik(k) { S.sluitVenster(); acties[k][2](); } });
    };
});

// ══ wachtrij ══
Slopify.module('wachtrij', S => {
    const { $, esc } = S;
    const naam = n => `${S.plaat(S.hoes(n), 120, 'alt="" loading="lazy"')}<span><strong>${esc(n.titel)}</strong><small>${esc(n.artiest)}</small></span>`;
    const plat = tekst => tekst.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    let open = false, zoek = '', limiet = 60, geschiedenis = [], zelf = false;

    function vul() {
        const ids = S.hierna();
        const woorden = plat(zoek).trim().split(/\s+/).filter(Boolean);
        // Sorteer en verwijder op de originele index, ook na een zoekopdracht.
        const items = ids.map((id, i) => ({ i, n: S.vind(id) })).filter(({ n }) =>
            woorden.every(w => plat(n.titel + ' ' + n.artiest).includes(w)));
        $('rij-aantal').textContent = zoek ? `${items.length} van ${ids.length} gevonden` : S.meervoud(ids.length, 'nummer', 'nummers');
        $('rij-lijst').innerHTML = items.slice(0, limiet).map(({ n, i }) => `<li>
            <button class="b-speel" data-k="s${i}" aria-label="Nu spelen: ${esc(n.titel)}">${naam(n)}</button>
            <button class="b-klein" data-k="o${i}" aria-label="${esc(n.titel)} naar voren" ${i ? '' : 'disabled'}>↑</button>
            <button class="b-klein" data-k="a${i}" aria-label="${esc(n.titel)} naar achteren" ${i < ids.length - 1 ? '' : 'disabled'}>↓</button>
            <button class="b-klein" data-k="w${i}" aria-label="${esc(n.titel)} uit de wachtrij">✕</button></li>`).join('');
        $('rij-meer').hidden = items.length <= limiet;
    }

    function wijzig(ids, opslaan = true) {
        if (opslaan) geschiedenis = [...geschiedenis.slice(-19), S.hierna()];
        zelf = true;
        try { S.zetHierna(ids); } finally { zelf = false; }
    }

    function klik(k) {
        const ids = S.hierna(), i = Number(k.slice(1));
        let focus = k;
        if (k === 'bewaar') return S.nieuweLijst([S.huidig.id].concat(ids));
        if (k === 'stop') S.zetStopNa(!S.stopNa);
        else if (k === 'meer') {
            const aantal = $('rij-lijst').children.length;
            limiet += 60;
            vul();
            return $('rij-lijst').children[aantal]?.querySelector('button').focus();
        } else if (k === 'leeg') {
            zoek = '';
            wijzig([]);
            focus = 'herstel';
        } else if (k === 'herstel' && geschiedenis.length) {
            zoek = '';
            wijzig(geschiedenis.pop().filter(S.vind), false);
            if (!geschiedenis.length) focus = 's0';
        } else if (k[0] === 's') S.speel(ids[i]);
        else if (k[0] === 'w') {
            ids.splice(i, 1);
            wijzig(ids);
            focus = 'herstel';
        } else if (k[0] === 'o' || k[0] === 'a') {
            const doel = i + (k[0] === 'o' ? -1 : 1);
            if (doel < 0 || doel >= ids.length) return;
            ids.splice(doel, 0, ids.splice(i, 1)[0]);
            wijzig(ids);
            focus = k[0] + doel;
            if (doel === 0 || doel === ids.length - 1) focus = 's' + doel;
        }
        const terug = document.querySelector(`#slopvenster [data-k="${focus}"]:not(:disabled)`)
            || $('rij-zoek') || document.querySelector('#slopvenster .sluit');
        terug.focus({ preventScroll: true });
    }

    function toon() {
        const nu = S.huidig, ids = S.hierna();
        const einde = S.stopNa ? 'Na dit nummer stopt de muziek, dus dit komt pas als je zelf verdergaat.' : { een: 'Dit nummer staat op herhalen, dus de rest wacht nog even. Heel lang even.', alles: 'Daarna begint alles weer opnieuw.', uit: 'Daarna is het stil. Geniet ervan.' }[S.herhaal];
        S.venster({ titel: '🗒️ Wachtrij', onder: nu ? '' : 'Er speelt niks, dus er wacht ook niks.',
            html: !nu ? '' : `<div class="b-nu">${naam(nu)}</div>
                <button class="btn-stil b-stop" data-k="stop" aria-pressed="${S.stopNa}">😴 Stoppen na dit nummer${S.stopNa ? ' · aan' : ''}</button>
                <div class="b-rij-kop"><h3>Hierna</h3>${geschiedenis.length ? '<button class="btn-stil" data-k="herstel">↶ Herstel</button>' : ''}</div>
                ${ids.length ? `<input class="veld" id="rij-zoek" type="search" value="${esc(zoek)}" placeholder="Zoek in de wachtrij" aria-label="Zoek in de wachtrij">
                    <p class="k-klein" role="status" id="rij-aantal"></p>
                    <ol class="b-rij" id="rij-lijst"></ol>
                    <button class="btn-stil" id="rij-meer" data-k="meer" hidden>Toon meer</button>
                    <p class="k-klein">${einde}</p>
                    <div class="voet"><button class="btn-stil" data-k="bewaar">💾 Bewaren als playlist</button><button class="btn-stil" data-k="leeg">Leegmaken</button></div>`
                : `<p class="leeg">Niks meer. ${einde.replace('Daarna is', 'Na dit nummer is').replace('Daarna begint', 'Na dit nummer begint')}</p>`}`,
            klik,
            sluit() { open = false; } });
        open = true;
        if ($('rij-zoek')) {
            $('rij-zoek').oninput = e => { zoek = e.target.value; limiet = 60; vul(); };
            vul();
        }
    }
    S.ACTIES.rij = () => {
        if (open && $('slopvenster').open) return S.sluitVenster();
        zoek = '';
        limiet = 60;
        geschiedenis = [];
        toon();
    };
    S.op('rij', () => {
        if (!open || !$('slopvenster').open) return;
        if (!zelf) geschiedenis = [];
        const stand = $('slopvenster').scrollTop;
        toon();
        $('slopvenster').scrollTop = stand;
    });
});

// ══ vegen ══
Slopify.module('vegen', S => {
    const { $ } = S;
    function veeg(el, richting) {
        let van = null, geveegd = 0;
        el.addEventListener('pointerdown', e => { van = e.pointerType === 'mouse' || e.target.closest('input') ? null : { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
        el.addEventListener('pointercancel', () => { van = null; });
        el.addEventListener('pointerup', e => {
            if (!van) return;
            const dx = e.clientX - van.x, dy = e.clientY - van.y, vlug = e.timeStamp - van.t < 700;
            van = null;
            const kant = !vlug || Math.max(Math.abs(dx), Math.abs(dy)) < 45 ? '' : Math.abs(dx) > Math.abs(dy) * 1.4 ? (dx < 0 ? 'links' : 'rechts') : Math.abs(dy) > Math.abs(dx) * 1.4 ? (dy < 0 ? 'op' : 'neer') : '';
            if (!kant || !richting[kant]) return;
            geveegd = e.timeStamp;
            richting[kant]();
        });
        // Na een veeg geen klik op wat er toevallig onder je vinger zat
        el.addEventListener('click', e => { if (geveegd && e.timeStamp - geveegd < 350) { e.preventDefault(); e.stopPropagation(); } geveegd = 0; }, true);
    }
    const volgende = () => S.ACTIES.volgende(), vorige = () => S.ACTIES.vorige();
    veeg(document.querySelector('.speler-info'), { links: volgende, rechts: vorige, op: () => S.openPodium() });
    veeg(document.querySelector('.podium-beeld'), { links: volgende, rechts: vorige, neer: () => $('podium').close() });
    veeg(document.querySelector('.podium-titel'), { neer: () => $('podium').close() });
    S.$$('dialog.venster').forEach(d => d.querySelectorAll('.modal-handle, h2').forEach(el => veeg(el, { neer: () => d.close() })));
});

// ══ scherm aan ══
Slopify.module('wakker', S => {
    // Midden in het refrein een zwart scherm is niemand tot nut
    if (!('wakeLock' in navigator)) return;
    let slot = null;
    async function kijk() {
        const nodig = S.$('podium').open && S.speelt() && !document.hidden;
        if (!nodig && slot) { slot.release().catch(() => {}); slot = null; }
        if (nodig && !slot) try { slot = await navigator.wakeLock.request('screen'); slot.addEventListener('release', () => { slot = null; }); } catch (e) {}
    }
    ['play', 'pause'].forEach(e => S.audio.addEventListener(e, kijk));
    document.addEventListener('visibilitychange', kijk);
    new MutationObserver(kijk).observe(S.$('podium'), { attributes: true, attributeFilter: ['open'] });
});
