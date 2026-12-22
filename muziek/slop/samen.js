// ── Slopkelder: samen 👥 ─────────────────────────────────────────────────────
// Firebase: muziek_reacties en muziek_scores, zie database.rules.json. Staan die
// regels nog niet live, dan blijven reacties en topscores gewoon weg.

// ══ kantoordoel ══
Slopify.module('kantoordoel', S => {
    const DOELEN = [[50, 'een digitaal schouderklopje'], [100, 'een applaus van niemand'], [250, 'een denkbeeldige taart'], [500, 'een vrije dag voor de koe'], [1000, 'een standbeeld van karton'], [2500, 'eeuwige roem op de gang'], [10000, 'een gesprek met HR']];
    S.blokken.push(() => {
        if (!S.stats) return '';
        const som = S.online.reduce((s, n) => s + S.stat(n.id, 'plays'), 0), i = DOELEN.findIndex(d => som < d[0]);
        const [doel, prijs] = DOELEN[i < 0 ? DOELEN.length - 1 : i];
        return `<div class="k-blok breed"><span>Kantoordoel, met z'n allen</span><strong>🎯 ${som.toLocaleString('nl-NL')} van ${doel.toLocaleString('nl-NL')} luisterbeurten</strong>
            <div class="meter"><i style="width:${Math.min(100, som / doel * 100)}%"></i></div><small>${i < 0 ? 'Alle doelen gehaald. Het kantoor is verloren.' : `De beloning: ${prijs}`}</small></div>`;
    });
    S.op('stats', S.ververs);
});

// ══ reacties ══
Slopify.module('reacties', S => {
    const { $ } = S, BLOK = 5;
    const SOORT = { vuur: ['🔥', 'Vuur'], huil: ['😭', 'Huilen'], schedel: ['💀', 'Dood'], smelt: ['🫠', 'Smelten'], koebel: ['🐄', 'Koebel'], klap: ['👏', 'Klappen'] };
    let ref = null, data = {}, vorig = -1, laatst = -1000;
    $('pod-extra').innerHTML = `<div class="k-reageer" hidden role="group" aria-label="Reageer op dit moment">${Object.entries(SOORT).map(([k, [e, naam]]) => `<button data-reactie="${k}" aria-label="${naam}">${e}</button>`).join('')}</div>`;
    const balk = $('pod-extra').firstElementChild;

    function zweef(emoji, i = 0) {
        if (S.aanHetWerk || document.hidden) return;
        const s = document.createElement('span');
        s.className = 'k-zweef'; s.textContent = emoji; s.setAttribute('aria-hidden', 'true');
        s.style.left = 8 + Math.random() * 40 + '%';
        (S.$$('dialog[open]').pop() || document.body).appendChild(s);
        s.animate(S.rustig ? [{ opacity: 1 }, { opacity: 1 }, { opacity: 0 }] : [{ opacity: 0, transform: 'none' }, { opacity: 1, offset: 0.15 }, { opacity: 0, transform: `translate(${(Math.random() - 0.5) * 80}px, -45vh)` }],
            { duration: 2600, delay: i * 260, fill: 'backwards' }).onfinish = () => s.remove();
    }

    function volg(n) {
        if (ref) ref.off();
        ref = null; data = {}; vorig = -1; balk.hidden = true;
        if (!S.db || !n || n.eigen) return;
        const deze = ref = S.db.ref('muziek_reacties/' + n.id);
        deze.on('value', s => { if (ref === deze) { data = s.val() || {}; balk.hidden = false; } }, () => { if (ref === deze) balk.hidden = true; });
    }
    S.op('nummer', volg);

    // Kom je langs een moment waar iemand reageerde, dan zie je het voorbij zweven
    S.op('tijd', t => {
        const b = Math.floor(t / BLOK);
        if (b === vorig) return;
        vorig = b;
        const hier = data[b] || {};
        S.hussel(Object.keys(SOORT).flatMap(k => Array(Math.max(0, Math.min(3, Math.floor(Number(hier[k]) || 0)))).fill(SOORT[k][0]))).slice(0, 6).forEach(zweef);
    });

    balk.addEventListener('click', e => {
        const b = e.target.closest('[data-reactie]');
        if (!b || !ref || e.timeStamp - laatst < 400) return;
        laatst = e.timeStamp;
        const k = b.dataset.reactie;
        zweef(SOORT[k][0]); S.tel('reactie');
        if (S.proef) return;                           // op localhost tellen we niet mee
        ref.child(`${Math.floor(S.audio.currentTime / BLOK)}/${k}`).transaction(nu => (Number(nu) || 0) + 1).catch(() => {});
    });
});

// ══ topscores ══
Slopify.module('topscores', S => {
    const { $, esc, kies } = S;
    // Alleen bijnamen uit onze eigen lijst. Wat er verder in de database staat, tonen we niet.
    const slug = t => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z0-9]+/).filter(Boolean).join('-').slice(0, 40);
    const NAMEN = new Map(S.BIJNAMEN.map(b => [slug(b), b]));
    const SPELLEN = { raad: ['🕵️ Raad de slop', 15], zin: ['✍️ Maak de zin af', 6], echt: ['🤔 Echt of slop?', 8], koebel: ['🐄 Koebelheld', 100] };
    let scores = null;
    const ik = () => { let n = S.lees('bijnaam', ''); if (!NAMEN.has(n)) { n = kies([...NAMEN.keys()]); S.bewaar('bijnaam', n); } return n; };
    const top = id => Object.entries((scores && scores[id]) || {}).filter(([n, p]) => NAMEN.has(n) && typeof p === 'number' && p > 0 && p <= SPELLEN[id][1]).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const lijst = id => { const t = top(id); return t.length ? `<ol class="k-top">${t.map(([n, p]) => `<li class="${n === ik() ? 'k-jij' : ''}"><b>${p}</b>${esc(NAMEN.get(n))}</li>`).join('')}</ol>` : '<p class="k-klein">Nog niemand. Dit is je kans.</p>'; };

    function toon() {
        S.venster({ titel: '🏆 Topscores van kantoor', onder: `Jij speelt als "${NAMEN.get(ik())}". Klopt dat niet, dan klopt het juist wel.`,
            html: `${Object.keys(SPELLEN).map(id => `<h3>${SPELLEN[id][0]}</h3>${lijst(id)}`).join('')}<div class="voet"><button class="btn-stil" data-k="naam">Andere bijnaam</button></div>`,
            klik() { S.bewaar('bijnaam', kies([...NAMEN.keys()].filter(n => n !== ik()))); toon(); } });
    }

    S.op('score', (id, score) => {
        if (!scores || !SPELLEN[id]) return;
        const plek = $('k-na'), teken = () => { if (plek.isConnected) plek.innerHTML = `<h3>Topscores van kantoor</h3>${lijst(id)}`; };
        teken();
        if (S.proef || !(score > 0)) return;
        S.db.ref(`muziek_scores/${id}/${ik()}`).transaction(nu => (score > (Number(nu) || 0) ? score : undefined)).then(teken).catch(() => {});
    });

    if (!S.db) return;
    S.db.ref('muziek_scores').on('value', s => {
        const eerste = !scores;
        scores = s.val() || {};
        if (!eerste) return;
        S.functie({ id: 'topscores', groep: 'spel', emoji: '🏆', naam: 'Topscores', uitleg: 'Wie van kantoor heeft het beste slopgehoor', open: toon });
        if (S.route().soort === 'kelder') S.teken();
    }, () => { scores = null; });
});
