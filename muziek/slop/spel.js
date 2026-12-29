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
        if (!oefening) S.meld('score', id, score, max);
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

    async function open() {
        const lijst = S.online.filter(n => n.audio), n = S.huidig && !S.huidig.eigen ? S.huidig : S.kies(lijst);
        S.stilte();
        const ctx = S.klankKlok();
        if (!ctx) return S.toast('Deze browser heeft geen gevoel voor ritme.');
        let bron = null, dicht = false, raf = 0;
        const sluit = () => { dicht = true; cancelAnimationFrame(raf); if (bron) try { bron.stop(); } catch (e) {} };
        S.venster({ titel: '🐄 Koebelheld', onder: 'Even de maat zoeken. Die was zoek.', html: '<p class="k-midden">Nummer wordt nageteld…</p>', sluit });
        let stuk = null, van = 0, maat = { bpm: 120, eerste: 0 };
        try {
            const r = await fetch(S.bron(n));
            if (!r.ok) throw new Error(r.status);
            stuk = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await r.arrayBuffer());
            van = Math.max(0, Math.min(stuk.duration * 0.35, stuk.duration - LENGTE - 1));
            maat = zoekMaat(stuk.getChannelData(0), van);
        } catch (e) { stuk = null; }                       // geen geluid te pakken: dan een droge tik
        if (dicht) return;

        S.venster({ titel: '🐄 Koebelheld', onder: stuk ? `${n.titel}, ongeveer ${Math.round(maat.bpm)} tikken per minuut.` : 'Het nummer wilde niet, dus je krijgt een kale tik.', sluit,
            html: `<p class="k-midden" id="k-hint">Tik twintig seconden mee op de maat, met de koe of de spatiebalk. De eerste acht tikken knikt de koe mee.</p>
                <button class="k-koe" data-k="koe" aria-label="Sla op de koebel">🐄</button><div class="meter"><i id="k-tijd" style="width:0"></i></div>`,
            klik: () => {},
            toets(e) { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); sla(); } } });
        const koe = document.querySelector('.k-koe');
        koe.addEventListener('pointerdown', e => { e.preventDefault(); sla(); });
        dicht = false;
        let t0 = 0; const slagen = [], stap = 60 / maat.bpm, tikken = [];
        for (let t = maat.eerste; t < LENGTE - 0.2; t += stap) tikken.push(t);
        function sla() {
            if (!t0) return begin();
            const t = ctx.currentTime - t0;
            if (t < 0 || t > LENGTE) return;
            slagen.push(t); S.klank('koebel');
            if (!S.rustig) koe.animate([{ transform: 'rotate(-9deg) scale(1.06)' }, { transform: 'none' }], 130);
        }
        function begin() {
            t0 = ctx.currentTime + 0.3;
            if (stuk) {
                const g = ctx.createGain(); g.gain.value = S.volume() * 0.8;
                bron = ctx.createBufferSource(); bron.buffer = stuk; bron.connect(g).connect(ctx.destination); bron.start(t0, van, LENGTE);
            } else tikken.forEach(t => S.klank('tik', t + 0.3));
            let knik = 0;
            $('k-hint').textContent = 'Koe knikt mee…';
            (function beeld() {
                if (dicht) return;
                const t = ctx.currentTime - t0;
                if (t >= LENGTE) return klaar();
                $('k-tijd').style.width = Math.max(0, t / LENGTE * 100) + '%';
                while (knik < tikken.length && tikken[knik] <= t) {
                    if (knik < 8) koe.animate([{ opacity: 0.45 }, { opacity: 1 }], 220);
                    if (knik === 8) $('k-hint').textContent = 'Nu zonder hulp.';
                    knik++;
                }
                raf = requestAnimationFrame(beeld);
            })();
        }
        function klaar() {
            // Bluetooth en trage oren schuiven alles evenveel op. Dat trekken we er weer af.
            const af = slagen.map(s => tikken.reduce((b, t) => (Math.abs(s - t) < Math.abs(b) ? s - t : b), 9)).sort((a, b) => a - b);
            const schuif = af.length ? S.klem(af[Math.floor(af.length / 2)], -0.2, 0.2) : 0;
            const raak = tikken.filter(t => slagen.some(s => Math.abs(s - schuif - t) < 0.11)).length;
            const score = Math.round(Math.max(0, raak - Math.max(0, slagen.length - tikken.length) * 0.5) / tikken.length * 100);
            if (score >= 80) S.tel('koebelheld');
            S.uitslag({ id: 'koebel', titel: '🐄 Koebelheld', score, max: 100, opnieuw: open,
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
        if (!S.staat.bingo) nieuw();
        const b = S.staat.bingo, lijn = LIJNEN.find(l => l.every(i => b.aan.includes(i))) || [];
        S.venster({ titel: '🔠 Slopbingo', onder: b.klaar ? 'BINGO! De prijs is dat je dit mocht meemaken.' : 'Streep af wat je hoort. Vier op een rij is bingo.',
            html: `<div class="k-bingo">${b.vak.map((v, i) => `<button data-k="${i}" aria-pressed="${b.aan.includes(i)}" class="${lijn.includes(i) ? 'lijn' : ''}">${esc(VAKJES[v])}</button>`).join('')}</div>
                <div class="voet"><button class="btn-stil" data-k="nieuw">Nieuwe kaart</button></div>`,
            klik(k) {
                if (k === 'nieuw') { nieuw(); return toon(); }
                if (b.klaar) return;
                if (!S.speelt()) return S.toast('Er staat geen muziek aan. Dit heet valsspelen.');
                const i = +k;
                b.aan = b.aan.includes(i) ? b.aan.filter(x => x !== i) : [...b.aan, i];
                if (LIJNEN.some(l => l.every(x => b.aan.includes(x)))) { b.klaar = true; S.tel('bingo'); S.tel('spel'); S.verdien(15, 'bingo gehaald'); S.confetti(); S.klank('applaus'); }
                S.opslaan(); toon();
                const f = document.querySelector(`.k-bingo [data-k="${k}"]`); if (f) f.focus();
            } });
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
    S.op('beurt', () => {
        const oud = fase()[2];
        g().gegeten++; g().laatst = Date.now(); S.opslaan(); S.ververs();
        if (fase()[2] !== oud) S.fluister(`${fase()[1]} ${g().naam} is nu een ${fase()[2]}.`);
    });
    function toon(zegt) {
        const [p, gezicht, tekst] = humeur(), [, dier, soort] = fase();
        const volgend = FASE.find(f => f[0] > g().gegeten);
        S.venster({ titel: `🐣 ${g().naam}`, onder: `Jouw Slopgotchi is nu een ${soort}. Hij ${tekst}.`,
            html: `<button class="k-dier" data-k="aai" aria-label="Aai ${esc(g().naam)}">${S.heeft('hoedje') ? '<i>🎩</i>' : ''}<b>${dier}</b><em>${gezicht}</em></button>
                <p class="k-midden" aria-live="polite">${esc(typeof zegt === 'string' ? zegt : 'Hij leeft van luisterbeurten. Van stilte gaat hij mokken.')}</p>
                <div class="meter"><i style="width:${p}%"></i></div>
                <p class="k-midden k-klein">${S.meervoud(g().gegeten, 'nummer', 'nummers')} gegeten${volgend ? `, bij ${volgend[0]} wordt hij een ${volgend[2]}` : ''}.</p>
                <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="aai">Aaien</button><button class="btn-stil" data-k="voer">Snack voor 🪙 5</button><button class="btn-stil" data-k="naam">Andere naam</button></div>`,
            klik(k) {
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
    S.functie({ id: 'gotchi', groep: 'spel', emoji: '🐣', naam: 'Slopgotchi', uitleg: 'Een huisdier dat leeft van slechte muziek', open: () => toon() });
});
