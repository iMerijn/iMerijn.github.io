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
                el.src = n.audio;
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
