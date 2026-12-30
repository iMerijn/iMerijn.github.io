// ── Slopkelder: spelletjes 🎮 ────────────────────────────────────────────────
// Spelletjes tellen nooit mee als luisterbeurt: ze hebben hun eigen geluid.

// ══ raad ══
Slopify.module('raad', S => {
    const { $, esc, kies, hussel } = S;
    S.regelsVan = n => S.leesTekst(n.tekst || '').regels.map(r => r.tekst.trim()).filter(t => t && !/^[\[(]/.test(t));
    S.stilte = () => { if (S.speelt()) S.audio.pause(); };
    S.volume = () => (S.audio.muted ? 0 : $('volume').value / 100);
    S.spelToets = e => !(e.repeat || e.isComposing || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey);

    // Een herkansing is een oefening. Alleen het originele spel telt voor de
    // ranglijst, dagkaart, verdiensten, records en badges.
    S.uitslag = ({ id, titel, score, max, tekst, opnieuw, extra = '', herkans, oefening = false }) => {
        const vorig = S.staat.records[id] || 0, record = score > vorig;
        if (!oefening) {
            if (record) S.staat.records[id] = score;
            S.spelGedaan(id === 'koebel' ? 'koebelheld' : id);
            S.verdien(score / max * 10, score ? titel.replace(/^\S+\s/, '') + ' gespeeld' : '');
            if (record && score >= max * 0.6) S.confetti();
        }
        const el = S.venster({ titel, onder: tekst, html: `<p class="k-midden k-score">${score}<small> van ${max}</small></p>
            <p class="k-midden">${oefening ? 'Oefenronde afgerond. Je originele score blijft staan.' : record ? 'Een nieuw persoonlijk record. Bel iemand.' : `Je record blijft ${vorig}.`}</p>
            ${extra}
            <div class="voet">
                ${herkans ? '<button class="btn-stil" data-k="herkans">Oefen gemiste vragen</button>' : ''}
                <button class="btn-rainbow-border rainbow-border" data-k="weer">Nieuw spel</button>
                <button class="btn-stil" data-k="klaar">Genoeg cultuur</button>
            </div><div id="k-na"></div>`,
            klik(k) {
                if (k === 'herkans') return herkans();
                if (k === 'weer') return opnieuw();
                S.sluitVenster();
            } });
        if (!oefening) {
            S.meld('score', id, score, max);
            S.trioVervolg?.(el, id === 'koebel' ? 'koebelheld' : id);
        }
        el.querySelector('[data-k="weer"]').focus({ preventScroll: true });
    };

    // Elke vraag beheert zijn eigen geluidsfragment. Bewaar voor herkansingen
    // alleen de index, zodat de antwoorden vers gehusseld worden.
    S.quiz = ({ id, titel, onder, rondes, maak, perVraag = 1, oordeel, opnieuw }) => {
        function speel(nummers, oefening) {
            const aantal = nummers.length, max = aantal * perVraag, uitslagen = [];
            let ronde = 0, score = 0, reeks = 0, beste = 0;
            function stand() {
                $('k-stand').innerHTML = `<div><b>${score} / ${max} punten</b><span>${oefening ? 'Oefenen · ' : ''}${reeks} op rij</span></div>
                    <div class="k-stappen" aria-hidden="true">${nummers.map((_, i) => `<i class="${uitslagen[i] ? uitslagen[i].goed ? 'raak' : 'mis' : i === ronde ? 'bezig' : ''}"></i>`).join('')}</div>`;
            }
            function klaar() {
                const gemist = uitslagen.filter(u => !u.goed);
                const extra = `<p class="k-midden k-klein">${aantal - gemist.length} van ${aantal} goed · Beste reeks ${beste}</p>
                    ${gemist.length ? `<details class="k-terugblik"><summary>Bekijk je missers (${gemist.length})</summary><ol>${gemist.map(u => `<li><b>${esc(u.vraag)}</b><small>Jij koos ${esc(u.keuze)}</small><span>✓ ${esc(u.juist)}</span></li>`).join('')}</ol></details>` : ''}`;
                S.uitslag({ id, titel, score, max, tekst: oordeel(score / max), opnieuw, oefening, extra,
                    herkans: gemist.length ? () => speel(hussel(gemist.map(u => u.nr)), true) : null });
            }
            function toon() {
                const nr = nummers[ronde], v = maak(nr);
                let open = true;
                function antwoord(i) {
                    if (!open || !v.opties[i]) return;
                    open = false;
                    const goed = i === v.goed, punten = goed ? (v.punten ? v.punten(oefening) : 1) : 0;
                    score += punten;
                    reeks = goed ? reeks + 1 : 0;
                    beste = Math.max(beste, reeks);
                    uitslagen.push({ nr, goed, keuze: v.opties[i], juist: v.opties[v.goed], vraag: v.terug || v.na });
                    if (v.naAntwoord) v.naAntwoord();
                    stand();
                    S.klank(goed ? 'goed' : 'fout');
                    S.$$('#sv-inhoud .k-keuzes button').forEach((b, j) => {
                        b.disabled = true;
                        if (j === v.goed) { b.classList.add('goed'); b.prepend('✅ '); }
                        else if (j === i) { b.classList.add('fout'); b.prepend('❌ '); }
                    });
                    const reactie = goed ? kies(['Klopt. Verontrustend.', 'Goed! Zeg maar tegen niemand.', 'Juist. Dit zit dus in je hoofd.']) : kies(['Helaas. Eigenlijk een compliment.', 'Fout, en dat siert je.', 'Net mis.']);
                    $('k-na').innerHTML = `<p class="k-midden">${goed ? `<b>+${punten}</b> ` : ''}${esc(reactie)} ${esc(v.na || '')}</p>
                        <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="verder">${ronde + 1 < aantal ? 'Volgende' : 'Naar de uitslag'}</button></div>`;
                    $('k-na').querySelector('button').focus();
                }
                const paneel = S.venster({ titel, onder: `Vraag ${ronde + 1} van ${aantal}. ${oefening ? 'Oefenronde zonder beloningen.' : onder}`, sluit: v.sluit,
                    html: `<div id="k-stand"></div>${v.vraag}<div class="k-keuzes">${v.opties.map((o, i) => `<button data-k="a${i}" aria-keyshortcuts="${i + 1}"><kbd aria-hidden="true">${i + 1}</kbd>${esc(o)}</button>`).join('')}</div><div id="k-na" aria-live="polite"></div>`,
                    klik(k, b) {
                        if (k === 'verder' && !open) return ++ronde < aantal ? toon() : klaar();
                        if (/^a\d$/.test(k)) return antwoord(+k[1]);
                        if (open && v.klik) v.klik(k, b);
                    },
                    toets(e) {
                        if (!S.spelToets(e) || !open || !/^[1-4]$/.test(e.key)) return;
                        e.preventDefault();
                        antwoord(Number(e.key) - 1);
                    } });
                stand();
                if (v.start) v.start();
                paneel.querySelector('button').focus({ preventScroll: true });
            }
            toon();
        }
        speel(Array.from({ length: rondes }, (_, i) => i), false);
    };

    // ── Raad de slop ─────────────────────────────────────────────────────────
    const SEC = [1, 3, 7];
    function open() {
        const namen = new Map(), uniek = new Map();
        for (const n of S.online.filter(n => n.audio && n.titel)) {
            const titel = n.titel.trim().toLowerCase(), sleutel = titel + '\n' + (n.artiest || '').trim().toLowerCase();
            if (uniek.has(sleutel)) continue;
            uniek.set(sleutel, n);
            namen.set(titel, (namen.get(titel) || 0) + 1);
        }
        const lijst = [...uniek.values()];
        if (lijst.length < 2) return S.toast('Er zijn te weinig nummers om te raden. Upload er een.');
        S.stilte();
        const naam = n => namen.get(n.titel.trim().toLowerCase()) > 1 ? `${n.titel} · ${n.artiest || 'Onbekend'}` : n.titel;
        const vragen = hussel(lijst).slice(0, 5).map(n => ({ n, deel: 0.2 + Math.random() * 0.5 }));
        S.quiz({ id: 'raad', titel: '🕵️ Raad de slop', onder: 'Eén seconde is genoeg voor drie punten.', rondes: vragen.length, perVraag: 3, opnieuw: open,
            oordeel: p => (p > 0.8 ? 'Je herkent dit te snel. Praat met iemand.' : p > 0.4 ? 'Redelijk slopgehoor.' : 'Je hebt gezonde oren.'),
            maak(i) {
                const { n, deel } = vragen[i], opties = hussel([n, ...hussel(lijst.filter(x => x !== n)).slice(0, 3)]);
                const audio = new Audio();
                let poging = 0, klok, verzoek = 0, klaar = false;
                function stil() {
                    verzoek++;
                    clearTimeout(klok);
                    audio.onloadedmetadata = null;
                    audio.pause();
                }
                function pauze() { if (document.hidden) stil(); }
                function sluit() {
                    if (klaar) return;
                    klaar = true;
                    stil();
                    document.removeEventListener('visibilitychange', pauze);
                    audio.onerror = null;
                    audio.removeAttribute('src');
                    audio.load();
                }
                function laat() {
                    stil();
                    const beurt = verzoek;
                    $('k-fragment').textContent = 'Fragment laden…';
                    const speel = () => {
                        if (beurt !== verzoek || klaar || document.hidden) return;
                        audio.onloadedmetadata = null;
                        const duur = Number.isFinite(audio.duration) ? audio.duration : (n.duur || 60);
                        const lengte = Math.min(duur, SEC[poging]);
                        audio.currentTime = Math.max(0, Math.min(duur * deel, duur - SEC.at(-1)));
                        audio.volume = S.volume();
                        audio.play().then(() => {
                            if (beurt !== verzoek) return;
                            $('k-fragment').textContent = `${lengte.toLocaleString('nl-NL', { maximumFractionDigits: 1 })} s · ${3 - poging} ${poging === 2 ? 'punt' : 'punten'} te verdienen`;
                            klok = setTimeout(stil, lengte * 1000);
                        }).catch(() => {
                            if (beurt === verzoek) $('k-fragment').textContent = 'Tik op Speel fragment om te starten.';
                        });
                    };
                    if (audio.readyState >= 1) speel();
                    else { audio.onloadedmetadata = speel; if (audio.error) audio.load(); }
                }
                function knop() {
                    $('k-meer').textContent = poging < 2 ? `${SEC[poging + 1]} s voor ${2 - poging} ${poging ? 'punt' : 'punten'}` : 'Maximale lengte';
                    $('k-meer').disabled = poging >= 2;
                }
                return { opties: opties.map(naam), goed: opties.indexOf(n), na: `Dit was ${n.titel} van ${n.artiest || 'een onbekende artiest'}.`,
                    vraag: '<div class="voet k-boven"><button class="btn-stil" data-k="weer">🔊 Speel fragment</button><button class="btn-stil" data-k="meer" id="k-meer"></button></div><p class="k-midden k-klein" id="k-fragment" role="status"></p>',
                    punten(oefening) { if (!oefening && !poging) S.tel('raad1'); return 3 - poging; },
                    start() {
                        document.addEventListener('visibilitychange', pauze);
                        audio.onerror = () => { if (!klaar) $('k-fragment').textContent = 'Laden mislukt. Tik op Speel fragment om het opnieuw te proberen.'; };
                        audio.src = S.bron(n);
                        knop(); laat();
                    },
                    sluit,
                    naAntwoord() { sluit(); S.$$('.k-boven button').forEach(b => { b.disabled = true; }); },
                    klik(k) {
                        if (k === 'meer' && poging < 2) {
                            poging++;
                            knop();
                            if (poging === 2) document.querySelector('.k-boven [data-k="weer"]').focus({ preventScroll: true });
                        }
                        laat();
                    } };
            } });
    }
    S.functie({ id: 'raad', groep: 'spel', emoji: '🕵️', naam: 'Raad de slop', uitleg: 'Herken een nummer aan één seconde ellende', open });
});

// ══ zin ══
Slopify.module('zin', S => {
    const { esc, hussel } = S;
    const schoon = w => w.replace(/[^\p{L}\p{N}'’-]/gu, '');
    function open() {
        // Een regel die met meer dan één woord kan eindigen is geen eerlijke vraag.
        const uniek = new Map(), dubbel = new Set();
        S.online.forEach(n => S.regelsVan(n).forEach(t => {
            const w = t.split(/\s+/), eind = schoon(w.pop()).toLowerCase();
            const begin = w.join(' '), sleutel = w.map(schoon).join(' ').toLowerCase();
            if (w.length < 4 || !eind) return;
            if (uniek.has(sleutel) && uniek.get(sleutel).eind !== eind) dubbel.add(sleutel);
            uniek.set(sleutel, { n, begin, eind });
        }));
        const regels = [...uniek].filter(([k, r]) => !dubbel.has(k) && r.eind.length > 2).map(([, r]) => r);
        const einden = [...new Set(regels.map(r => r.eind))];
        if (regels.length < 6 || einden.length < 4) return S.toast('Er is nog te weinig songtekst. Dichters gezocht.');
        const vragen = hussel(regels).slice(0, 6);
        S.stilte();
        S.quiz({ id: 'zin', titel: '✍️ Maak de zin af', onder: 'De dichter was een taalmodel, dus alles kan.', rondes: 6, opnieuw: open,
            oordeel: p => (p > 0.8 ? 'Je kent de teksten uit je hoofd. Dat gaat er nooit meer uit.' : p > 0.4 ? 'Half goed, net als de teksten.' : 'Jouw versies waren waarschijnlijk beter.'),
            maak(i) {
                const r = vragen[i], opties = hussel([r.eind, ...hussel(einden.filter(e => e !== r.eind)).slice(0, 3)]);
                return { terug: r.begin + ' …', vraag: `<blockquote class="k-citaat">${esc(r.begin)} <span aria-label="puntje puntje puntje">…</span></blockquote>`, opties, goed: opties.indexOf(r.eind), na: `Uit ${r.n.titel}.` };
            } });
    }
    S.functie({ id: 'zin', groep: 'spel', emoji: '✍️', naam: 'Maak de zin af', uitleg: 'Vul het laatste woord van een songtekst in', open });
});

// ══ echt ══
Slopify.module('echt', S => {
    const { esc, hussel } = S;
    const WIE = ['De printer', 'Mijn agenda', 'De teamleider', 'Een verdwaalde kaasplank', 'De wifi', 'Jouw spreadsheet', 'De koffieautomaat', 'Het intranet'];
    const DOET = ['danst in de regen', 'huilt om kwart voor vier', 'fluistert mijn wachtwoord', 'zingt over synergie', 'gaat nooit meer uit', 'wacht op akkoord', 'rijdt achteruit door Zutphen', 'staat nog op concept'];
    const SLOT = ['en niemand die het ziet', 'oh wat een lunchpauze', 'tot de laatste sprint', 'met een hart van karton', 'en de bas gaat door', 'want de cloud is vol', 'in een zee van actiepunten', 'zonder btw'];
    function open() {
        const sleutel = t => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        const regels = new Map();
        S.online.forEach(n => S.regelsVan(n).forEach(tekst => {
            if (tekst.split(/\s+/).length > 4) regels.set(sleutel(tekst), { tekst, titel: n.titel, waar: true });
        }));
        const echt = hussel([...regels.values()]).slice(0, 4);
        const opties = WIE.flatMap(w => DOET.flatMap(d => SLOT.map(e => `${w} ${d}, ${e}`)));
        const nep = hussel(opties.filter(t => !regels.has(sleutel(t)))).slice(0, 4);
        if (echt.length < 4 || nep.length < 4) return S.toast('Er is nog te weinig echte slop om mee te vergelijken.');
        const vragen = hussel([...echt, ...nep.map(tekst => ({ tekst, waar: false }))]);
        S.stilte();
        S.quiz({ id: 'echt', titel: '🤔 Echt of slop?', onder: 'Staat deze regel in een nummer, of is hij net verzonnen?', rondes: 8, opnieuw: open,
            oordeel: p => (p > 0.8 ? 'Je ziet het verschil. Dat is meer dan de makers kunnen.' : p > 0.4 ? 'Ongeveer even goed als een muntje opgooien.' : 'Er is ook geen verschil, eerlijk gezegd.'),
            maak(i) {
                const { waar, tekst, titel } = vragen[i];
                return { terug: tekst, vraag: `<blockquote class="k-citaat">${esc(tekst)}</blockquote>`, opties: ['Staat echt in een nummer', 'Net verzonnen'], goed: waar ? 0 : 1,
                    na: waar ? `Komt letterlijk uit ${titel}.` : 'Deze is ter plekke in elkaar gedraaid.' };
            } });
    }
    S.functie({ id: 'echt', groep: 'spel', emoji: '🤔', naam: 'Echt of slop?', uitleg: 'Echte songtekst of ter plekke verzonnen onzin', open });
});

// ══ koebelheld ══
Slopify.module('koebelheld', S => {
    const { $ } = S, LENGTE = 20, HZ = 22050, HOP = 512;

    // Zoek het tempo: waar wordt het geluid ineens harder, en met welke regelmaat?
    function zoekMaat(data, van) {
        const n = Math.floor(LENGTE * HZ / HOP), start = Math.floor(van * HZ), e = new Float32Array(n);
        let vorig = 0;
        for (let i = 0; i < n; i++) {
            let som = 0;
            for (let j = 0; j < HOP; j++) { const x = data[start + i * HOP + j] || 0; som += x * x; }
            som = Math.log(1e-6 + som);
            e[i] = i ? Math.max(0, som - vorig) : 0; vorig = som;
        }
        const op = f => { const k = Math.floor(f); return k + 1 < n ? e[k] + (e[k + 1] - e[k]) * (f - k) : 0; };
        const midden = e.reduce((a, b) => a + b, 0) / n;
        let best = { punten: -1 };
        for (let bpm = 80; bpm <= 165; bpm += 0.5) {
            const stap = 60 / bpm * HZ / HOP, aantal = Math.floor(n / stap) - 1;
            for (let fase = 0; fase < stap; fase += 1) {
                let som = 0;
                for (let k = 0; k < aantal; k++) som += op(fase + k * stap);
                const punten = (som / aantal - midden) * Math.sqrt(aantal);      // anders wint traag altijd
                if (punten > best.punten) best = { punten, bpm, eerste: fase * HOP / HZ };
            }
        }
        return best;
    }

    // Dezelfde correctie voor vertraging als bij de eindscore. Eén tel kan
    // maar één keer geraakt worden, ook als je er heel vaak op drukt.
    function telSlagen(tikken, slagen) {
        const dichtste = t => Math.max(0, Math.min(tikken.length - 1, Math.round((t - tikken[0]) / (tikken[1] - tikken[0]))));
        const af = slagen.map(t => t - tikken[dichtste(t)]).sort((a, b) => a - b);
        const schuif = af.length ? S.klem(af[Math.floor(af.length / 2)], -0.2, 0.2) : 0;
        const geraakt = new Set();
        let laatste = -2, beste = 0, reeks = 0, tekst = '';
        for (const t of slagen) {
            const i = dichtste(t - schuif), verschil = t - schuif - tikken[i];
            if (Math.abs(verschil) >= 0.11) {
                tekst = verschil < 0 ? 'Te vroeg' : 'Te laat';
                reeks = 0;
            } else if (geraakt.has(i)) {
                tekst = 'Dubbele tik';
            } else {
                tekst = Math.abs(verschil) < 0.045 ? 'Perfect!' : 'Raak!';
                geraakt.add(i);
                reeks = i === laatste + 1 ? reeks + 1 : 1;
                laatste = i;
                beste = Math.max(beste, reeks);
            }
        }
        const raak = geraakt.size, teveel = Math.max(0, slagen.length - tikken.length);
        const score = Math.round(Math.max(0, raak - teveel * 0.5) / tikken.length * 100);
        return { score, raak, reeks, beste, laatste, tekst };
    }

    async function open() {
        const lijst = S.online.filter(n => n.audio), n = S.huidig && !S.huidig.eigen ? S.huidig : S.kies(lijst);
        S.stilte();
        const ctx = S.klankKlok();
        if (!ctx) return S.toast('Deze browser heeft geen gevoel voor ritme.');
        const stop = new AbortController();
        let afgebroken = false;
        S.venster({ titel: '🐄 Koebelheld', onder: 'Even de maat zoeken. Die was zoek.',
            html: '<div class="voet"><button class="btn-stil" data-k="tik">Meteen met losse tikken spelen</button></div>',
            klik() { stop.abort(); },
            sluit() { afgebroken = true; stop.abort(); } });
        let stuk = null, van = 0, maat = { bpm: 120, eerste: 0 };
        const timeout = setTimeout(() => stop.abort(), 10000);
        try {
            if (n) {
                const r = await fetch(S.bron(n), { signal: stop.signal });
                if (!r.ok) throw new Error(r.status);
                const audio = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await r.arrayBuffer());
                if (audio.duration >= LENGTE && !stop.signal.aborted) {
                    const begin = Math.max(0, Math.min(audio.duration * 0.35, audio.duration - LENGTE - 1));
                    const m = zoekMaat(audio.getChannelData(0), begin);
                    if (m.punten > 0) { stuk = audio; van = begin; maat = m; }
                }
            }
        } catch { /* De losse tikken werken ook zonder verbinding. */ }
        finally { clearTimeout(timeout); }
        if (afgebroken) return;
        speel(ctx, n, stuk, van, maat);
    }

    function speel(ctx, n, stuk, van, maat) {
        const slagen = [], stap = 60 / maat.bpm, tikken = [];
        for (let t = maat.eerste; t < LENGTE - 0.2; t += stap) tikken.push(t);
        let t0 = 0, gespeeld = 0, knik = 0, bron = null, raf = 0, stand = 'klaar';
        let reeksTot = -1, laatsteInvoer = -Infinity;
        const paneel = S.venster({ titel: '🐄 Koebelheld',
            onder: stuk ? `${n.titel}, ongeveer ${Math.round(maat.bpm)} tikken per minuut.` : 'Losse tikken · 120 per minuut.',
            html: `<div class="k-ritme"><b id="k-raak">0 / ${tikken.length} raak</b><span id="k-combo">0 op rij</span><b id="k-seconden">20 s</b></div>
                <div class="meter"><i id="k-tijd" style="width:0"></i></div>
                <button class="k-koe" data-k="koe" aria-label="Sla op de koebel" aria-keyshortcuts="Space">🐄</button>
                <p class="k-midden" id="k-tik" role="status">Tik met de koe of de spatiebalk.</p>
                <p class="k-midden k-klein" id="k-hint">De eerste acht tellen helpt de koe mee. Met P pauzeer je.</p>
                <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="start">Begin de ronde</button>
                <button class="btn-stil" data-k="pauze" hidden>Pauze</button></div>`,
            klik(k, b, e) {
                if (k === 'start') begin();
                if (k === 'pauze') pauze();
                // Een tik kan na pointerdown alsnog een synthetische klik met
                // detail 0 sturen. Laat losse schermlezerklikken wel door.
                if (k === 'koe' && !e.detail && !e.pointerType && e.timeStamp - laatsteInvoer > 350) sla();
            },
            toets(e) {
                if (e.repeat && e.target === koe) { e.preventDefault(); return; }
                if (!S.spelToets(e)) return;
                if (e.key.toLowerCase() === 'p') {
                    e.preventDefault();
                    if (stand === 'pauze') begin(); else pauze();
                } else if ((e.key === ' ' || e.key === 'Enter') && (e.target === koe || !e.target.closest('button'))) {
                    e.preventDefault();
                    laatsteInvoer = e.timeStamp;
                    sla();
                }
            },
            sluit() {
                stand = 'dicht';
                stil();
                document.removeEventListener('visibilitychange', zicht);
            } });
        const koe = paneel.querySelector('.k-koe'), start = paneel.querySelector('[data-k="start"]'), pauzeknop = paneel.querySelector('[data-k="pauze"]');
        koe.addEventListener('pointerdown', e => {
            if (e.button !== 0 || !e.isPrimary) return;
            e.preventDefault();
            laatsteInvoer = e.timeStamp;
            sla();
        });
        document.addEventListener('visibilitychange', zicht);
        start.focus({ preventScroll: true });

        function zicht() { if (document.hidden) pauze(); }
        function stil() {
            cancelAnimationFrame(raf);
            if (bron) { bron.stop(); bron.disconnect(); bron = null; }
        }
        function pauze() {
            if (stand !== 'speelt') return;
            gespeeld = S.klem(ctx.currentTime - t0, gespeeld, LENGTE);
            if (gespeeld >= LENGTE) return klaar();
            stand = 'pauze';
            stil();
            $('k-tik').textContent = 'Gepauzeerd';
            $('k-hint').textContent = 'De klok staat stil. Ga verder wanneer je wilt.';
            start.hidden = false;
            start.textContent = 'Verder';
            pauzeknop.hidden = true;
            start.focus({ preventScroll: true });
        }
        function sla() {
            if (stand === 'klaar' || stand === 'pauze') return begin();
            const t = ctx.currentTime - t0;
            if (stand !== 'speelt' || t < gespeeld || t >= LENGTE) return;
            slagen.push(t);
            const { raak, reeks, tekst, laatste } = telSlagen(tikken, slagen);
            $('k-raak').textContent = `${raak} / ${tikken.length} raak`;
            $('k-combo').textContent = `${reeks} op rij`;
            reeksTot = laatste >= 0 ? tikken[laatste] + stap + 0.31 : -1;
            $('k-tik').textContent = tekst;
            S.klank('koebel');
            if (!S.rustig) koe.animate([{ transform: 'rotate(-9deg) scale(1.06)' }, { transform: 'none' }], 130);
        }
        function begin() {
            if (stand === 'speelt' || stand === 'dicht' || document.hidden) return;
            S.klankKlok();
            stand = 'speelt';
            t0 = ctx.currentTime + 0.5 - gespeeld;
            if (stuk) {
                const g = ctx.createGain(); g.gain.value = S.volume() * 0.8;
                bron = ctx.createBufferSource(); bron.buffer = stuk; bron.connect(g).connect(ctx.destination);
                bron.start(t0 + gespeeld, van + gespeeld, LENGTE - gespeeld);
            }
            start.hidden = true;
            pauzeknop.hidden = false;
            koe.focus({ preventScroll: true });
            $('k-tik').textContent = 'Klaar voor de volgende tel…';
            $('k-hint').textContent = knik < 8 ? 'Koe telt mee…' : 'Nu zonder hulp.';
            beeld();
        }
        function beeld() {
            if (stand !== 'speelt') return;
            const t = ctx.currentTime - t0;
            if (t >= LENGTE) return klaar();
            $('k-seconden').textContent = Math.ceil(LENGTE - Math.max(t, gespeeld)) + ' s';
            $('k-tijd').style.width = Math.max(t, gespeeld) / LENGTE * 100 + '%';
            if (reeksTot >= 0 && t > reeksTot) {
                $('k-combo').textContent = '0 op rij';
                reeksTot = -1;
            }
            // Plan geen tikken ver vooruit. Na pauzeren of sluiten moet het ook stil zijn.
            while (knik < tikken.length && tikken[knik] <= t) {
                if (!stuk && t - tikken[knik] < 0.1) S.klank('tik');
                if (knik < 8) {
                    if (!S.rustig) koe.animate([{ opacity: 0.45 }, { opacity: 1 }], 220);
                    $('k-hint').textContent = `De koe telt mee · ${knik + 1} / 8`;
                } else if (knik === 8) $('k-hint').textContent = 'Nu zonder hulp.';
                knik++;
            }
            raf = requestAnimationFrame(beeld);
        }
        function klaar() {
            const { score, raak, beste } = telSlagen(tikken, slagen);
            if (score >= 80) S.tel('koebelheld');
            S.uitslag({ id: 'koebel', titel: '🐄 Koebelheld', score, max: 100, opnieuw: open,
                extra: `<p class="k-midden k-klein">${raak} van ${tikken.length} tellen geraakt · Beste reeks ${beste}</p>`,
                tekst: score >= 80 ? 'De koe is trots op je.' : score >= 40 ? 'Er zat ritme in. Niet hetzelfde ritme, maar toch.' : 'De koe kijkt weg.' });
        }
    }
    S.functie({ id: 'koebelheld', groep: 'spel', emoji: '🐄', naam: 'Koebelheld', uitleg: 'Twintig seconden meetikken op de maat', open });
});

// ══ bingo ══
Slopify.module('bingo', S => {
    const { esc } = S;
    const VAKJES = ['Iemand rijmt "hart" op "smart"', 'Een woord dat niet bestaat', 'Refrein komt nóg een keer', 'Ademhaling op een rare plek', 'Autotune zonder aanleiding', 'Zanger wisselt van stem',
        'Halve toon omhoog', 'Je voet beweegt mee', 'Collega kijkt om', 'Klemtoon verkeerd', '"Oh-oh-oh"', 'Trompet uit het niets', 'Engels woord in de tekst', 'Koortje van acht dezelfde mensen', 'Het stopt ineens',
        'Rijm klopt net niet', 'Er wordt geroepen in plaats van gezongen', 'Kantoorwoord in een liedje', 'Applaus dat niemand gaf', 'Je zingt het later terug', 'Gitaar met zes vingers', 'Iemand vraagt wat dit is', 'Te lang intro', 'Je zet het harder'];
    const LIJNEN = [0, 1, 2, 3].flatMap(i => [[0, 1, 2, 3].map(j => i * 4 + j), [0, 1, 2, 3].map(j => j * 4 + i)]).concat([[0, 5, 10, 15], [3, 6, 9, 12]]);
    const nieuw = () => { S.staat.bingo = { vak: S.hussel(VAKJES.map((_, i) => i)).slice(0, 16), aan: [], klaar: false }; S.opslaan(); };
    function toon() {
        const kaart = S.staat.bingo;
        const geldig = (lijst, max) => Array.isArray(lijst) && new Set(lijst).size === lijst.length &&
            lijst.every(v => Number.isInteger(v) && v >= 0 && v < max);
        if (!kaart || !geldig(kaart.vak, VAKJES.length) || kaart.vak.length !== 16 || !geldig(kaart.aan, 16)) nieuw();
        const b = S.staat.bingo;
        let vast;
        const el = S.venster({ titel: '🔠 Slopbingo', onder: 'Streep af wat je hoort. Vier op een rij is bingo. Speel daarna door voor een volle kaart.',
            html: `<div class="k-bingokop">
                    <p id="k-lijnen" role="status"></p><button class="btn-stil" data-k="speel"></button>
                </div>
                <div class="k-bingo">${b.vak.map((v, i) => `<button data-k="${i}">${esc(VAKJES[v])}</button>`).join('')}</div>
                <p id="k-bingotip" class="k-midden k-klein"></p>
                <div class="voet"><button class="btn-stil" data-k="nieuw">Nieuwe kaart</button></div>
                <div id="k-wissen" hidden><p>Je verliest de vinkjes op deze kaart.</p><div class="voet">
                    <button class="btn-stil" data-k="hou">Houd deze kaart</button>
                    <button class="btn-stil" data-k="vervang">Kaart vervangen</button>
                </div></div>`,
            klik(k) {
                if (k === 'speel') { S.wissel(); speler(); return; }
                if (k === 'vervang' || (k === 'nieuw' && !b.aan.length)) { nieuw(); return toon(); }
                if (k === 'nieuw' || k === 'hou') {
                    const vraag = k === 'nieuw';
                    el.querySelector('#k-wissen').hidden = !vraag;
                    el.querySelector('[data-k="nieuw"]').hidden = vraag;
                    el.querySelector(vraag ? '[data-k="hou"]' : '[data-k="nieuw"]').focus();
                    return;
                }
                const i = Number(k);
                if (!vakjes[i] || vast.has(i)) return;
                if (!S.speelt() && !b.aan.includes(i)) {
                    el.querySelector('#k-bingotip').textContent = 'Zet eerst muziek aan om een vakje af te strepen.';
                    return;
                }
                b.aan = b.aan.includes(i) ? b.aan.filter(x => x !== i) : [...b.aan, i];
                werkBij(true);
                S.opslaan();
            },
            toets(e) {
                if (!S.spelToets(e)) return;
                const i = vakjes.indexOf(e.target);
                if (i < 0 || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
                e.preventDefault();
                const d = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 }[e.key];
                if (Math.abs(d) === 1 && Math.floor((i + d) / 4) !== Math.floor(i / 4)) return;
                vakjes[i + d]?.focus();
            },
            sluit() {
                S.audio.removeEventListener('play', speler);
                S.audio.removeEventListener('pause', speler);
            } });
        const vakjes = [...el.querySelectorAll('.k-bingo button')];
        function speler() {
            el.querySelector('[data-k="speel"]').textContent = S.speelt() ? 'Pauzeer muziek' : 'Start muziek';
        }
        function werkBij(nieuwVak) {
            const lijnen = LIJNEN.filter(l => l.every(i => b.aan.includes(i)));
            const bijna = new Set(LIJNEN.flatMap(l => {
                const leeg = l.filter(i => !b.aan.includes(i));
                return leeg.length === 1 ? leeg : [];
            }));
            vast = new Set(lijnen.flat());
            if (lijnen.length && !b.klaar && nieuwVak) {
                b.klaar = true;
                S.tel('bingo'); S.spelGedaan('bingo'); S.verdien(15, 'bingo gehaald'); S.confetti(); S.klank('applaus');
                S.trioVervolg?.(el, 'bingo');
            }
            if (nieuwVak && b.aan.length === 16) S.confetti();
            vakjes.forEach((v, i) => {
                v.setAttribute('aria-pressed', b.aan.includes(i));
                v.setAttribute('aria-disabled', vast.has(i));
                v.classList.toggle('lijn', vast.has(i));
                v.classList.toggle('bijna', bijna.has(i));
                v.setAttribute('aria-label', VAKJES[b.vak[i]] + (vast.has(i) ? ' · Bingo' : bijna.has(i) ? ' · Maakt een lijn af' : ''));
            });
            el.querySelector('#k-lijnen').textContent = (lijnen.length ? 'Bingo! ' : '') +
                S.meervoud(lijnen.length, 'lijn', 'lijnen') + ' · ' + b.aan.length + '/16';
            el.querySelector('#k-bingotip').textContent = b.aan.length === 16 ? 'Volle kaart! Je hebt werkelijk alles gehoord.' :
                bijna.size ? 'Een vakje met een gestippelde rand maakt een lijn af.' :
                lijnen.length ? 'Volle lijnen blijven staan. Hoeveel kun je er maken?' : 'Je kaart wordt vanzelf bewaard.';
        }
        S.audio.addEventListener('play', speler);
        S.audio.addEventListener('pause', speler);
        speler();
        werkBij(false);
    }
    S.functie({ id: 'bingo', groep: 'spel', emoji: '🔠', naam: 'Slopbingo', uitleg: 'Streep clichés af terwijl je luistert', open: toon });
});

// ══ gotchi ══
Slopify.module('gotchi', S => {
    const { kies, esc } = S;
    const NAMEN = ['Dreun', 'Prompt', 'Pixel', 'Bliep', 'Galm', 'Wubwub', 'Refrein', 'Knetter'];
    const FASE = [[0, '🥚', 'ei'], [3, '🐣', 'kuiken'], [15, '🐥', 'puber'], [40, '🦆', 'volwassen eend'], [100, '🦚', 'diva']];
    const g = () => (S.staat.gotchi = S.staat.gotchi || { naam: kies(NAMEN), gegeten: 0, laatst: Date.now() });
    const fase = () => FASE.filter(f => g().gegeten >= f[0]).pop();
    // Hij gaat niet dood. Hij onthoudt het alleen.
    function humeur() {
        const uur = (Date.now() - g().laatst) / 36e5;
        return uur < 3 ? [100, '🎶', 'straalt'] : uur < 24 ? [70, '🙂', 'heeft het naar zijn zin'] : uur < 72 ? [35, '😒', 'mokt een beetje'] : [8, '🙄', 'doet alsof hij je niet kent'];
    }
    const dieren = [['🐣', 'Kuiken'], ['🦆', 'Eend'], ['🐸', 'Kikker'], ['🐱', 'Kat']];
    const record = () => Number.isInteger(g().geheugen) && g().geheugen >= 3 && g().geheugen <= 8 ? g().geheugen : 0;
    function geheugen() {
        const reeks = [];
        let dagGeteld = false;
        function langer() {
            do {
                const opties = [0, 1, 2, 3].filter(i => i !== reeks.at(-1));
                reeks.push(kies(opties));
            } while (reeks.length < 3);
            ronde();
        }
        function ronde() {
            const invoer = [];
            let aanZet = false;
            const venster = S.venster({ titel: '🐣 Dierenrij', onder: `Onthoud de rij en tik de dieren in dezelfde volgorde aan. Gebruik de knoppen of 1 t/m 4.`,
                html: `<div class="k-ritme"><b>Ronde ${reeks.length - 2} / 6</b><span>Record · ${record()} / 8</span></div>
                    <div class="k-dierenrij"></div><p class="k-midden" id="k-dierenstatus" role="status">Kijk goed. Je hebt alle tijd.</p>
                    <div class="k-dierenkeus" hidden>${dieren.map(([dier, naam], i) => `<button data-k="d${i}" aria-label="${naam}, toets ${i + 1}" aria-keyshortcuts="${i + 1}">${dier}<kbd>${i + 1}</kbd></button>`).join('')}</div>
                    <div class="voet">
                        <button class="btn-rainbow-border rainbow-border" data-k="start">Ik weet het</button>
                        <button class="btn-stil" data-k="terug">Naar ${esc(g().naam)}</button>
                    </div>`,
                klik(k) {
                    if (k === 'terug') return toon();
                    if (k === 'start') {
                        aanZet = true;
                        actie.hidden = true;
                        knoppen.hidden = false;
                        teken();
                        knoppen.querySelector('button').focus({ preventScroll: true });
                    }
                    if (k === 'herhaal') ronde();
                    if (k === 'volgende') langer();
                    if (k === 'nieuw') geheugen();
                    if (/^d[0-3]$/.test(k)) kiesDier(Number(k[1]));
                },
                toets(e) {
                    if (!aanZet || !S.spelToets(e) || !/^[1-4]$/.test(e.key)) return;
                    e.preventDefault();
                    kiesDier(Number(e.key) - 1);
                } });
            const actie = venster.querySelector('[data-k="start"]'), knoppen = venster.querySelector('.k-dierenkeus');
            const rij = venster.querySelector('.k-dierenrij'), status = venster.querySelector('#k-dierenstatus');
            function teken(fout = -1) {
                rij.innerHTML = reeks.map((d, i) => {
                    const zichtbaar = !aanZet || i < invoer.length;
                    const toestand = i === fout ? 'mis' : i < invoer.length ? 'raak' : '';
                    return `<span class="${toestand}" role="img" aria-label="${zichtbaar ? dieren[d][1] : 'Onbekend'}">${zichtbaar ? dieren[d][0] : '·'}</span>`;
                }).join('');
                if (aanZet) status.textContent = `Dier ${invoer.length + 1} van ${reeks.length}`;
            }
            function kiesDier(i) {
                if (!aanZet) return;
                const positie = invoer.length;
                const goed = i === reeks[positie];
                if (goed) invoer.push(i);
                if (goed && invoer.length < reeks.length) return teken();
                aanZet = false;
                const gewonnen = goed && reeks.length === 8;
                if (goed) {
                    g().geheugen = Math.max(record(), reeks.length);
                    g().laatst = Date.now();
                    if (!dagGeteld) { dagGeteld = true; S.spelGedaan('gotchi'); }
                    S.trioVervolg?.(venster, 'gotchi');
                    S.opslaan();
                    S.ververs();
                    if (gewonnen) S.confetti();
                    venster.querySelector('.k-ritme span').textContent = `Record · ${record()} / 8`;
                }
                teken(goed ? -1 : positie);
                status.textContent = !goed ? `Bij ${positie + 1} koos je ${dieren[i][0]}. Daar hoorde ${dieren[reeks[positie]][0]}.` :
                    gewonnen ? `Alle acht goed! ${g().naam} straalt.` : `Alle ${reeks.length} goed! ${g().naam} is weer blij.`;
                knoppen.hidden = true;
                actie.hidden = false;
                actie.textContent = !goed ? 'Probeer deze rij opnieuw' : gewonnen ? 'Nieuw spel' : 'Eén dier erbij';
                actie.dataset.k = !goed ? 'herhaal' : gewonnen ? 'nieuw' : 'volgende';
                actie.focus({ preventScroll: true });
            }
            teken();
            actie.focus({ preventScroll: true });
        }
        langer();
    }

    S.op('beurt', () => {
        const oud = fase()[2];
        g().gegeten++; g().laatst = Date.now(); S.opslaan(); S.ververs();
        if (document.querySelector('#slopvenster[open] .k-dier')) toon();
        if (fase()[2] !== oud) S.fluister(`${fase()[1]} ${g().naam} is nu een ${fase()[2]}.`);
    });
    function toon(zegt) {
        const [, gezicht, tekst] = humeur(), [minimum, dier, soort] = fase();
        S.opslaan();
        const volgend = FASE.find(f => f[0] > g().gegeten);
        const groei = volgend ? Math.round((g().gegeten - minimum) / (volgend[0] - minimum) * 100) : 100;
        S.venster({ titel: `🐣 ${g().naam}`, onder: `Jouw Slopgotchi is nu een ${soort}. Hij ${tekst}.`,
            html: `<button class="k-dier" data-k="aai" aria-label="Aai ${esc(g().naam)}">${S.heeft('hoedje') ? '<i>🎩</i>' : ''}<b>${dier}</b><em>${gezicht}</em></button>
                <p class="k-midden" aria-live="polite">${esc(typeof zegt === 'string' ? zegt : 'Hij leeft van luisterbeurten. Van stilte gaat hij mokken.')}</p>
                <div class="meter" role="progressbar" aria-label="Groei" aria-valuenow="${groei}"><i style="width:${groei}%"></i></div>
                <p class="k-midden k-klein">${S.meervoud(g().gegeten, 'nummer', 'nummers')} gegeten. ${volgend ? `Nog ${volgend[0] - g().gegeten} tot ${volgend[1]} ${volgend[2]}.` : 'Helemaal uitgegroeid!'}</p>
                <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="memory">Speel Dierenrij · ${record()} / 8</button></div>
                <p class="k-midden k-klein">Onthoud de rij om ${esc(g().naam)} blij te maken.</p>
                <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="aai">Aaien</button><button class="btn-stil" data-k="voer">Snack voor 🪙 5</button><button class="btn-stil" data-k="naam">Andere naam</button></div>`,
            klik(k) {
                if (k === 'memory') return geheugen();
                if (k === 'aai') { S.tel('aai'); S.klank('badeend'); toon(kies(['Kwek.', 'Hij doet of hij het niet fijn vindt.', 'Hij zoemt het refrein.', 'Hij wil nu ook een playlist.', 'Aaien gelukt. Hand wassen.'])); }
                if (k === 'voer') {
                    if (!S.betaal(5)) return S.toast('Geen munten. Hij kijkt je aan.');
                    g().laatst = Date.now(); S.opslaan(); toon('Hij at een losse mp3. Hij is weer blij.');
                }
                if (k === 'naam') { g().naam = kies(NAMEN.filter(n => n !== g().naam)); S.opslaan(); toon('Prima, dan heet hij zo. Hij luistert toch niet.'); }
                S.ververs();
            } });
        const d = document.querySelector('.k-dier');
        if (typeof zegt === 'string' && !S.rustig) d.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-12px)' }, { transform: 'translateY(0)' }], 260);
    }
    S.blokken.push(() => `<button class="k-blok" data-actie="k-gotchi"><span>Slopgotchi</span><strong>${fase()[1]} ${esc(g().naam)}</strong><small>${humeur()[1]} Hij ${humeur()[2]}</small></button>`);
    S.functie({ id: 'gotchi', groep: 'spel', emoji: '🐣', naam: 'Slopgotchi', uitleg: 'Verzorg je huisdier en onthoud de Dierenrij', open: () => toon() });
});
