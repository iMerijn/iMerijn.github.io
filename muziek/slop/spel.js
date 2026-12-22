// ── Slopkelder: spelletjes 🎮 ────────────────────────────────────────────────
// Spelletjes tellen nooit mee als luisterbeurt: ze hebben hun eigen geluid.

// ══ raad ══
Slopify.module('raad', S => {
    const { $, esc, kies, hussel } = S;
    // ── Gedeeld door alle spelletjes ─────────────────────────────────────────
    S.regelsVan = n => S.leesTekst(n.tekst || '').regels.map(r => r.tekst.trim()).filter(t => t && !/^[\[(]/.test(t));
    S.stilte = () => { if (S.speelt()) S.audio.pause(); };
    S.volume = () => (S.audio.muted ? 0 : $('volume').value / 100);

    S.uitslag = ({ id, titel, score, max, tekst, opnieuw }) => {
        const vorig = S.staat.records[id] || 0, record = score > vorig;
        if (record) S.staat.records[id] = score;
        S.opslaan();
        S.tel('spel');
        S.verdien(score / max * 10, score ? titel.replace(/^\S+\s/, '') + ' gespeeld' : '');
        if (record && score >= max * 0.6) S.confetti();
        const el = S.venster({ titel, onder: tekst, html: `<p class="k-midden k-score">${score}<small> van ${max}</small></p>
            <p class="k-midden">${record ? 'Een nieuw persoonlijk record. Bel iemand.' : `Je record blijft ${vorig}.`}</p><div id="k-na"></div>
            <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="weer">Nog een keer</button><button class="btn-stil" data-k="klaar">Genoeg cultuur</button></div>`,
            klik: k => (k === 'weer' ? opnieuw() : S.sluitVenster()) });
        S.meld('score', id, score, max);
        el.querySelector('[data-k="weer"]').focus();
    };

    // Een quiz: maak(ronde) geeft { vraag, opties, goed, na }. Punten standaard 1 per goed antwoord.
    S.quiz = ({ id, titel, onder, rondes, maak, max = rondes, punten = () => 1, oordeel, sluit }) => {
        let ronde = 0, score = 0, v, open = false;
        const antwoord = i => {
            if (!open || !v.opties[i]) return;
            open = false;
            const goed = i === v.goed;
            if (goed) score += punten();
            S.klank(goed ? 'goed' : 'fout');
            S.$$('#sv-inhoud .k-keuzes button').forEach((b, j) => {
                b.disabled = true;
                if (j === v.goed) { b.classList.add('goed'); b.prepend('✅ '); } else if (j === i) { b.classList.add('fout'); b.prepend('❌ '); }
            });
            if (v.naAntwoord) v.naAntwoord(goed);
            $('k-na').innerHTML = `<p class="k-midden">${esc(goed ? kies(['Klopt. Verontrustend.', 'Goed! Zeg maar tegen niemand.', 'Juist. Dit zit dus in je hoofd.']) : kies(['Helaas. Eigenlijk een compliment.', 'Fout, en dat siert je.', 'Nee. Nog een keer luisteren, sorry.']))} ${esc(v.na || '')}</p>
                <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="verder">${ronde + 1 < rondes ? 'Volgende' : 'Naar de uitslag'}</button></div>`;
            $('k-na').querySelector('button').focus();
        };
        const toon = () => {
            v = maak(ronde); open = true;
            S.venster({ titel, onder: `${onder} Vraag ${ronde + 1} van ${rondes}.`, sluit,
                html: `${v.vraag}<div class="k-keuzes">${v.opties.map((o, i) => `<button data-k="a${i}">${esc(o)}</button>`).join('')}</div><div id="k-na" aria-live="polite"></div>`,
                klik(k, b) {
                    if (k === 'verder') return ++ronde < rondes ? toon() : S.uitslag({ id, titel, score, max, tekst: oordeel(score / max), opnieuw: () => S.quiz(zelf) });
                    if (/^a\d$/.test(k)) return antwoord(+k[1]);
                    if (v.klik) v.klik(k, b);
                },
                toets(e) { if (/^[1-9]$/.test(e.key)) antwoord(e.key - 1); } });
            if (v.start) v.start();
        };
        const zelf = { id, titel, onder, rondes, maak, max, punten, oordeel, sluit };
        toon();
    };

    // ── Raad de slop ─────────────────────────────────────────────────────────
    const SEC = [1, 3, 7];
    let el = null, klok = 0;
    const stil = () => { clearTimeout(klok); if (el) el.pause(); };
    function open() {
        const lijst = S.online.filter(n => n.audio);
        if (lijst.length < 2) return S.toast('Er zijn te weinig nummers om te raden. Upload er een.');
        S.stilte();
        el = el || new Audio();
        const vragen = hussel(lijst);
        let poging = 0, van = 0;
        const laat = () => {
            stil();
            const speel = () => {
                el.currentTime = van; el.volume = S.volume();
                el.play().then(() => { clearTimeout(klok); klok = setTimeout(() => el.pause(), SEC[poging] * 1000); }).catch(() => S.toast('Het fragment wil niet. Druk nog een keer.'));
            };
            if (el.readyState >= 1) speel(); else el.addEventListener('loadedmetadata', speel, { once: true });
        };
        const knop = () => { $('k-meer').textContent = poging < 2 ? `Ik hoor niks, geef ${SEC[poging + 1]} seconden` : 'Meer krijg je niet'; $('k-meer').disabled = poging > 1; };
        S.quiz({ id: 'raad', titel: '🕵️ Raad de slop', onder: 'Eén seconde is genoeg voor drie punten.', rondes: Math.min(5, vragen.length), max: Math.min(5, vragen.length) * 3,
            punten() { if (!poging) S.tel('raad1'); return 3 - poging; },
            oordeel: p => (p > 0.8 ? 'Je herkent dit te snel. Praat met iemand.' : p > 0.4 ? 'Redelijk slopgehoor.' : 'Je hebt gezonde oren.'),
            sluit: stil,
            maak(i) {
                const n = vragen[i], opties = hussel([n, ...hussel(lijst.filter(x => x !== n)).slice(0, 3)]);
                poging = 0; van = (n.duur || 60) * (0.2 + Math.random() * 0.5);
                el.src = S.bron(n);
                return { opties: opties.map(x => x.titel), goed: opties.indexOf(n), na: `Dit was ${n.titel} van ${n.artiest}.`,
                    vraag: '<div class="voet k-boven"><button class="btn-stil" data-k="weer">🔊 Speel fragment</button><button class="btn-stil" data-k="meer" id="k-meer"></button></div>',
                    start() { knop(); laat(); },
                    naAntwoord() { S.$$('.k-boven button').forEach(b => { b.disabled = true; }); },
                    klik(k) { if (k === 'meer' && poging < 2) { poging++; knop(); } laat(); } };
            } });
    }
    S.functie({ id: 'raad', groep: 'spel', emoji: '🕵️', naam: 'Raad de slop', uitleg: 'Herken een nummer aan één seconde ellende', open });
});

// ══ zin ══
Slopify.module('zin', S => {
    const { esc, kies, hussel } = S;
    const schoon = w => w.replace(/[^\p{L}\p{N}'’-]/gu, '');
    function open() {
        const regels = [];
        S.online.forEach(n => new Set(S.regelsVan(n)).forEach(t => {
            const w = t.split(/\s+/), eind = schoon(w[w.length - 1]);
            if (w.length >= 5 && eind.length > 2) regels.push({ n, begin: w.slice(0, -1).join(' '), eind: eind.toLowerCase() });
        }));
        const einden = [...new Set(regels.map(r => r.eind))];
        if (regels.length < 6 || einden.length < 4) return S.toast('Er is nog te weinig songtekst. Dichters gezocht.');
        const vragen = hussel(regels).slice(0, 6);
        S.stilte();
        S.quiz({ id: 'zin', titel: '✍️ Maak de zin af', onder: 'De dichter was een taalmodel, dus alles kan.', rondes: 6,
            oordeel: p => (p > 0.8 ? 'Je kent de teksten uit je hoofd. Dat gaat er nooit meer uit.' : p > 0.4 ? 'Half goed, net als de teksten.' : 'Jouw versies waren waarschijnlijk beter.'),
            maak(i) {
                const r = vragen[i], opties = hussel([r.eind, ...hussel(einden.filter(e => e !== r.eind)).slice(0, 3)]);
                return { vraag: `<blockquote class="k-citaat">${esc(r.begin)} <span aria-label="puntje puntje puntje">…</span></blockquote>`, opties, goed: opties.indexOf(r.eind), na: `Uit ${r.n.titel}.` };
            } });
    }
    S.functie({ id: 'zin', groep: 'spel', emoji: '✍️', naam: 'Maak de zin af', uitleg: 'Vul het laatste woord van een songtekst in', open });
});

// ══ echt ══
Slopify.module('echt', S => {
    const { esc, kies, hussel } = S;
    const WIE = ['De printer', 'Mijn agenda', 'De teamleider', 'Een verdwaalde kaasplank', 'De wifi', 'Jouw spreadsheet', 'De koffieautomaat', 'Het intranet'];
    const DOET = ['danst in de regen', 'huilt om kwart voor vier', 'fluistert mijn wachtwoord', 'zingt over synergie', 'gaat nooit meer uit', 'wacht op akkoord', 'rijdt achteruit door Zutphen', 'staat nog op concept'];
    const SLOT = ['en niemand die het ziet', 'oh wat een lunchpauze', 'tot de laatste sprint', 'met een hart van karton', 'en de bas gaat door', 'want de cloud is vol', 'in een zee van actiepunten', 'zonder btw'];
    function open() {
        const echt = hussel([...new Set(S.online.flatMap(n => S.regelsVan(n).filter(t => t.split(' ').length > 4).map(t => t + '\u0000' + n.titel)))]);
        if (echt.length < 8) return S.toast('Er is nog te weinig echte slop om mee te vergelijken.');
        S.stilte();
        S.quiz({ id: 'echt', titel: '🤔 Echt of slop?', onder: 'Staat deze regel in een nummer, of is hij net verzonnen?', rondes: 8,
            oordeel: p => (p > 0.8 ? 'Je ziet het verschil. Dat is meer dan de makers kunnen.' : p > 0.4 ? 'Ongeveer even goed als een muntje opgooien.' : 'Er is ook geen verschil, eerlijk gezegd.'),
            maak(i) {
                const waar = Math.random() < 0.5, [tekst, titel] = waar ? echt[i].split('\u0000') : [`${kies(WIE)} ${kies(DOET)}, ${kies(SLOT)}`];
                return { vraag: `<blockquote class="k-citaat">${esc(tekst)}</blockquote>`, opties: ['Staat echt in een nummer', 'Net verzonnen'], goed: waar ? 0 : 1,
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
