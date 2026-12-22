// ── Afspeelchaos ─────────────────────────────────────────────────────────────
// Alles wat met het geluid rommelt. De geluidjes worden ter plekke gemaakt met Web
// Audio, dus er komt geen los bestand aan te pas. Zie kelder.js voor S.functie().

// ══ klavier ══
Slopify.module('klavier', S => {
    let ctx = null, uit = null, ruis = null;
    function klaar() {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        if (!ctx) {
            ctx = new Ctx();
            uit = ctx.createGain();
            const rem = ctx.createDynamicsCompressor();
            uit.connect(rem); rem.connect(ctx.destination);
            ruis = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
            const d = ruis.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        }
        if (ctx.state !== 'running') ctx.resume();
        uit.gain.value = S.audio.muted ? 0 : S.$('volume').value / 100 * 0.6;      // luistert naar de volumeknop
        return true;
    }
    // Toon van f naar g, begint op t, duurt d seconden
    function toon(soort, f, g, t, d, hard, filter) {
        const o = ctx.createOscillator(), v = ctx.createGain();
        o.type = soort;
        o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(g, t + d);
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(hard, t + 0.012); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(v); naar(v, filter);
        o.start(t); o.stop(t + d + 0.05);
        return o;
    }
    function sis(t, d, hard, filter) {
        const b = ctx.createBufferSource(), v = ctx.createGain();
        b.buffer = ruis; b.loop = true;
        v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(hard, t + 0.005); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
        b.connect(v); naar(v, filter);
        b.start(t, Math.random()); b.stop(t + d + 0.05);
    }
    function naar(v, filter) {
        if (!filter) return v.connect(uit);
        const f = ctx.createBiquadFilter(); f.type = filter[0]; f.frequency.value = filter[1]; f.Q.value = filter[2] || 1;
        v.connect(f); f.connect(uit);
    }
    const KLANK = {
        luchthoorn(t) { [[0, 0.16], [0.2, 0.16], [0.4, 0.8]].forEach(([w, d]) => [466, 471, 587].forEach(f => toon('sawtooth', f, f * 0.985, t + w, d, 0.32, ['lowpass', 3200]))); },
        koebel(t)     { toon('square', 540, 535, t, 0.32, 0.4, ['bandpass', 1500, 0.8]); toon('square', 800, 795, t, 0.32, 0.4, ['bandpass', 1500, 0.8]); },
        applaus(t)    { for (let i = 0; i < 70; i++) sis(t + Math.random() * 1.7, 0.05, 0.25 + Math.random() * 0.3, ['bandpass', 900 + Math.random() * 1400, 1.2]); },
        pah(t)        { sis(t, 0.05, 0.9, ['bandpass', 1300]); [730, 1100].forEach(f => toon('sawtooth', 190, 120, t + 0.02, 0.3, 1, ['bandpass', f, 5])); },
        sirene(t)     { for (let i = 0; i < 3; i++) { toon('triangle', 620, 1180, t + i * 0.7, 0.36, 0.5); toon('triangle', 1180, 620, t + i * 0.7 + 0.35, 0.36, 0.5); } },
        krekels(t)    { for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) toon('sine', 4400, 4500, t + i * 0.55 + k * 0.05, 0.035, 0.22); },
        badeend(t)    { toon('sawtooth', 620, 1150, t, 0.1, 0.6, ['bandpass', 1500, 2]); toon('sawtooth', 1150, 540, t + 0.1, 0.16, 0.6, ['bandpass', 1500, 2]); },
        roffel(t)     { for (let i = 0; i < 26; i++) sis(t + i * 0.045, 0.06, 0.12 + i * 0.014, ['bandpass', 1900, 0.7]); sis(t + 1.25, 0.6, 0.9, ['highpass', 3000]); toon('sine', 150, 45, t + 1.25, 0.4, 1); },
        // niet op het klavier, wel elders gebruikt
        boem(t)       { toon('sine', 150, 28, t, 1.3, 1); sis(t, 0.5, 0.8, ['lowpass', 900]); },
        tik(t)        { toon('square', 1200, 1100, t, 0.05, 0.25); },
        goed(t)       { [523, 659, 784].forEach((f, i) => toon('triangle', f, f, t + i * 0.09, 0.2, 0.5)); },
        fout(t)       { toon('sawtooth', 220, 210, t, 0.18, 0.4, ['lowpass', 1400]); toon('sawtooth', 165, 140, t + 0.2, 0.45, 0.4, ['lowpass', 1400]); },
        jingle(t)     { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => { toon('square', f, f, t + i * 0.12, 0.16, 0.22); toon('triangle', f / 2, f / 2, t + i * 0.12, 0.2, 0.4); }); },
        toets(t)      { sis(t, 0.03, 0.18, ['bandpass', 1600 + Math.random() * 1800, 1.5]); },
        printer(t)    { for (let i = 0; i < 14; i++) { toon('sawtooth', 170 + (i % 3) * 40, 160, t + i * 0.13, 0.11, 0.1, ['lowpass', 900]); sis(t + i * 0.13, 0.09, 0.07, ['highpass', 2500]); } },
        koffie(t)     { sis(t, 2.4, 0.16, ['bandpass', 700, 0.6]); toon('sawtooth', 62, 58, t, 2.2, 0.16, ['lowpass', 260]); },
        telefoon(t)   { for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) toon('sine', i % 2 ? 1050 : 850, i % 2 ? 1050 : 850, t + r * 1.4 + i * 0.07, 0.07, 0.12); },
        zucht(t)      { sis(t, 1.1, 0.13, ['bandpass', 620, 0.7]); },
    };
    S.klank = (naam, straks = 0) => { if (klaar()) KLANK[naam](ctx.currentTime + 0.01 + straks); };
    S.klankKlok = () => (klaar() ? ctx : null);

    const KNOPPEN = [['luchthoorn', '📯', 'Luchthoorn'], ['koebel', '🐄', 'Koebel'], ['applaus', '👏', 'Applaus'], ['pah', '🗣️', 'PAH!'],
        ['sirene', '🚨', 'Sirene'], ['krekels', '🦗', 'Krekels'], ['badeend', '🦆', 'Badeend'], ['roffel', '🥁', 'Roffel']];
    function druk(i) {
        const k = KNOPPEN[i]; if (!k) return;
        S.klank(k[0]); S.tel('klavier');
        const b = document.querySelector(`[data-k="kl${i}"]`);
        if (b && !S.rustig) b.animate([{ transform: 'scale(0.92)' }, { transform: 'none' }], 160);
    }
    S.functie({ id: 'klavier', groep: 'chaos', emoji: '🎹', naam: 'Slopklavier', uitleg: 'Acht geluiden die elk nummer beter maken', open() {
        S.venster({ titel: '🎹 Slopklavier', onder: 'Speelt dwars door de muziek heen.' + (S.vinger ? '' : ' Toetsen 1 tot en met 8 werken ook.'),
            html: `<div class="k-klavier">${KNOPPEN.map((k, i) => `<button data-k="kl${i}"><b aria-hidden="true">${k[1]}</b>${k[2]}<kbd>${i + 1}</kbd></button>`).join('')}</div>`,
            klik: k => druk(+k.slice(2)),
            toets: e => { if (/^[1-8]$/.test(e.key) && !e.repeat) druk(e.key - 1); } });
    } });
    S.$('podium').querySelector('.podium-kop [data-actie="effecten"]').insertAdjacentHTML('beforebegin', '<button class="site-btn" data-actie="k-klavier" aria-label="Slopklavier">🎹<span class="nav-label"> Klavier</span></button>');
});

// ══ drop ══
Slopify.module('drop', S => {
    let bezig = false;
    const groot = tekst => {
        const e = document.createElement('div');
        e.className = 'k-groot'; e.textContent = tekst; e.setAttribute('role', 'status');
        (S.$$('dialog[open]').pop() || document.body).appendChild(e);
        setTimeout(() => e.remove(), 900);
    };
    async function drop() {
        if (bezig) return;
        if (!S.speelt()) return S.toast('Zet eerst iets op. Een drop zonder muziek is gewoon vallen.');
        bezig = true;
        if ($open()) S.sluitVenster();
        const wacht = ms => new Promise(ok => setTimeout(ok, ms));
        const nummer = S.huidig, tempo = S.audio.playbackRate, voor = S.effect;
        const door = () => S.huidig === nummer && S.speelt() && !S.aanHetWerk;
        for (let i = 0; i < 12 && door(); i++) {           // drie seconden spanning
            if (i % 4 === 0) { groot(3 - i / 4); S.klank('tik'); }
            S.zetDemping(1 - i * 0.075);
            S.audio.playbackRate = tempo * (1 + i * 0.012);
            await wacht(250);
        }
        S.zetDemping(1);
        if (S.huidig === nummer) S.audio.playbackRate = tempo;
        if (door()) {
            S.klank('boem'); groot('BOEM'); S.confetti(); S.tel('drop');
            S.zetEffect('bas');
            await wacht(9000);
            if (S.effect === 'bas') S.zetEffect(voor);
        }
        bezig = false;
    }
    const $open = () => S.$('slopvenster').open;
    S.functie({ id: 'drop', groep: 'chaos', emoji: '💣', naam: 'De drop', uitleg: 'Drie, twee, één, BOEM. Ook bij smartlappen', open: drop });
});

// ══ roulette ══
Slopify.module('roulette', S => {
    function draai() {
        const n = S.kies(S.alle());
        if (!n) return S.toast('Er valt nog niks te gokken.');
        const e = S.kies(S.EFFECTEN), start = Math.round((n.duur || 60) * (0.1 + Math.random() * 0.6));
        const rol = (kop, w, i) => `<div class="rol" data-rol="${i}"><span>${kop}</span><strong>${S.esc(w)}</strong></div>`;
        const el = S.venster({ titel: '🎡 Sloproulette', onder: 'Het lot kiest. Ruilen kan niet.',
            html: `<div class="rollen" aria-live="polite">${rol('Nummer', '...', 0)}${rol('Effect', '...', 1)}${rol('Vanaf', '...', 2)}</div>
                <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="nog" disabled>Nog een keer</button><button class="btn-stil" data-k="normaal">Doe maar normaal</button></div>`,
            klik(k) { if (k === 'nog') draai(); else { S.zetEffect('normaal'); S.sluitVenster(); } },
            sluit() { clearInterval(t); } });
        const vak = i => el.querySelector(`[data-rol="${i}"] strong`);
        let stap = 0;
        const eind = [n.titel, `${e.emoji} ${e.naam}`, S.tijd(start)];
        const rad = () => [S.kies(S.alle()).titel, S.kies(S.EFFECTEN).naam, S.tijd(Math.random() * 180)];
        const t = setInterval(() => {
            stap++;
            const r = rad();
            [0, 1, 2].forEach(i => { vak(i).textContent = S.rustig || stap >= 6 + i * 5 ? eind[i] : r[i]; });
            if (stap < 17 && !S.rustig) { if (stap % 2) S.klank('tik'); return; }
            clearInterval(t);
            el.querySelector('[data-k="nog"]').disabled = false;
            S.tel('roulette');
            S.speel(n.id, S.hussel(S.alle()).map(x => x.id));
            S.zetEffect(e.id);
            const naar = () => { if (S.huidig === n) S.spoel(start); };
            if (S.audio.readyState) naar(); else S.audio.addEventListener('loadedmetadata', naar, { once: true });
        }, 75);
    }
    S.functie({ id: 'roulette', groep: 'chaos', emoji: '🎡', naam: 'Sloproulette', uitleg: 'Willekeurig nummer, effect en startpunt', open: draai });
});

// ══ slaaptimer ══
Slopify.module('slaaptimer', S => {
    let eind = 0, klok = null, toeter = null;
    const stop = () => { clearInterval(klok); clearTimeout(toeter); klok = toeter = null; eind = 0; S.zetDemping(1); };
    function tik() {
        const rest = eind - Date.now();
        if (rest > 0) return S.zetDemping(Math.min(1, rest / 60000));      // laatste minuut steeds zachter
        clearInterval(klok); klok = null;
        const speelde = S.speelt();
        S.audio.pause(); S.zetDemping(1);
        if (!speelde || S.aanHetWerk) return stop();
        toeter = setTimeout(() => { stop(); if (S.aanHetWerk) return; S.klank('luchthoorn'); S.toast('📯 GOEDEMORGEN. Je was bijna weg.'); S.tel('gewekt'); }, 8000);
    }
    function toon() {
        const loopt = !!(klok || toeter);
        S.venster({ titel: '😴 Averechtse slaaptimer', onder: 'Laat je zachtjes in slaap vallen. Acht seconden na het laatste geluid volgt de luchthoorn.',
            html: loopt ? `<p class="k-midden">Hij loopt. Nog ${S.meervoud(Math.max(1, Math.ceil((eind - Date.now()) / 60000)), 'minuut', 'minuten')} rust.</p>
                    <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="stop">Stop, ik wil echt slapen</button></div>`
                : `<div class="k-keuzes">${[1, 5, 15, 30].map(m => `<button data-k="${m}">${S.meervoud(m, 'minuut', 'minuten')}</button>`).join('')}</div>
                    <p class="tip k-midden">De luchthoorn is nooit harder dan je volumeknop. Koptelefoon op? Zet hem dan zachter.</p>`,
            klik(k) {
                stop();
                if (k !== 'stop') { S.klankKlok(); eind = Date.now() + k * 60000; klok = setInterval(tik, 1000); }
                S.sluitVenster();
                S.toast(k === 'stop' ? 'Timer uit. Welterusten.' : 'Timer loopt. Slaap lekker, voor zolang het duurt.');
            } });
    }
    S.functie({ id: 'slaaptimer', groep: 'chaos', emoji: '😴', naam: 'Averechtse slaaptimer', uitleg: 'Sust je in slaap en maakt je dan wakker', open: toon });
});

// ══ sleutelwissel ══
Slopify.module('sleutelwissel', S => {
    let aan = S.lees('sleutelwissel', false), gedaan = false;
    S.op('nummer', () => { gedaan = false; });
    S.op('tijd', t => {
        if (!aan || gedaan || !(t > S.duur() * 0.75) || t < 10) return;
        gedaan = true;
        S.zetTempo(Math.pow(2, 1 / 12));                   // precies een halve toon omhoog
        S.toast('🎤 SLEUTELWISSEL! Aanstekers in de lucht.');
    });
    S.functie({ id: 'sleutelwissel', groep: 'chaos', emoji: '🎤', naam: 'Automatische sleutelwissel', uitleg: 'Elk nummer gaat op driekwart een halve toon omhoog', open() {
        aan = !aan; S.bewaar('sleutelwissel', aan);
        if (!aan) S.zetTempo(1);
        S.toast(aan ? 'Sleutelwissel staat aan. Elk nummer wordt nu Eurovisie.' : 'Sleutelwissel staat uit. Alles blijft op de begane grond.');
    } });
});

// ══ kantoorruis ══
Slopify.module('kantoorruis', S => {
    // Blijft bewust doorlopen als je Esc drukt: een spreadsheet hoort zo te klinken
    let klok = null;
    function tik() {
        for (let i = 0, n = Math.floor(Math.random() * 9); i < n; i++) S.klank('toets', Math.random() * 0.9);
        const r = Math.random();
        if (r < 0.03) S.klank('printer'); else if (r < 0.05) S.klank('koffie'); else if (r < 0.065) S.klank('telefoon'); else if (r < 0.1) S.klank('zucht');
    }
    S.functie({ id: 'kantoorruis', groep: 'chaos', emoji: '⌨️', naam: 'Kantoorruis', uitleg: 'Getyp, printers en diepe zuchten. Blijft aan als je op Esc drukt', open() {
        if (klok) { clearInterval(klok); klok = null; return S.toast('Kantoorruis uit. Iedereen is naar huis.'); }
        klok = setInterval(tik, 1000); tik(); S.klank('zucht');
        S.toast('Kantoorruis aan. Je klinkt nu ontzettend druk.');
    } });
});

// ══ skipboete ══
Slopify.module('skipboete', S => {
    let aan = S.lees('skipboete', true);
    const PREEK = ['Nu al? Hij was net aan het opwarmen.', 'De AI heeft hier acht seconden aan gewerkt.', 'Het refrein was nota bene het minst erge stuk.',
        'Genoteerd in je dossier.', 'Een heel datacenter kijkt je nu teleurgesteld aan.', 'Jij kijkt zeker ook alleen het begin van een vergadering.'];
    S.op('skip', (n, t) => {
        if (!aan || t > 10) return;
        const kan = S.staat.munten > 0;
        if (kan) S.verdien(-1);
        S.toast(`⏭️ ${S.kies(PREEK)}${kan ? ' Boete: 1 munt.' : ''}`);
    });
    S.functie({ id: 'skipboete', groep: 'chaos', emoji: '👮', naam: 'Skipboete', uitleg: 'Binnen tien seconden doorklikken kost een munt. Aan of uit', open() {
        aan = !aan; S.bewaar('skipboete', aan);
        S.toast(aan ? 'Skipboete aan. We houden je in de gaten.' : 'Skipboete uit. Doe maar, het maakt ons niks uit.');
    } });
});

// ══ schermbeveiliger ══
Slopify.module('schermbeveiliger', S => {
    const d = document.createElement('dialog');
    d.className = 'k-scherm'; d.setAttribute('aria-label', 'Schermbeveiliger');
    d.innerHTML = '<button aria-label="Schermbeveiliger sluiten"><img alt=""></button><p></p>';
    document.body.appendChild(d);
    d.addEventListener('click', () => d.close());
    S.op('werk', () => d.close());
    const img = d.querySelector('img'), tekst = d.querySelector('p');
    S.functie({ id: 'schermbeveiliger', groep: 'chaos', emoji: '📺', naam: 'Schermbeveiliger', uitleg: 'Kijk naar een stuiterende hoes tot hij de hoek raakt', open() {
        const n = S.huidig || S.kies(S.alle());
        if (!n) return S.toast('Geen hoes om te laten stuiteren.');
        img.src = S.hoes(n);
        let hoeken = 0, x = Math.random() * 200, y = Math.random() * 150, dx = 150, dy = 118, vorige = performance.now(), tint = 0;
        const stand = () => { tekst.textContent = S.rustig ? 'Je apparaat staat op minder beweging. Dit is dus een stilstaande schermbeveiliger.' : `Hoeken geraakt: ${hoeken}. Klik om te stoppen.`; };
        stand();
        d.showModal();
        if (S.rustig) return;
        requestAnimationFrame(function tik(nu) {
            if (!d.open) return;
            const s = Math.min(nu - vorige, 60) / 1000; vorige = nu;
            const W = d.clientWidth - img.offsetWidth, H = d.clientHeight - img.offsetHeight;
            x += dx * s; y += dy * s;
            const kx = x <= 0 || x >= W, ky = y <= 0 || y >= H;
            if (kx) { dx = Math.abs(dx) * (x <= 0 ? 1 : -1); x = S.klem(x, 0, W); }
            if (ky) { dy = Math.abs(dy) * (y <= 0 ? 1 : -1); y = S.klem(y, 0, H); }
            if (kx || ky) {
                img.style.borderColor = `hsl(${tint = (tint + 67) % 360}, 90%, 60%)`;
                // Een hoek telt met een kleine marge, anders zit je hier maandag nog
                if (Math.min(x, W - x) < 9 && Math.min(y, H - y) < 9) { hoeken++; stand(); S.confetti(); S.klank('applaus'); S.tel('hoek'); S.verdien(25, 'DE HOEK!'); }
            }
            img.style.transform = `translate(${x}px, ${y}px)`;
            requestAnimationFrame(tik);
        });
    } });
});
