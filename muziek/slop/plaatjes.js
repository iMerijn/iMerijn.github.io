// ── Slopkelder: plaatjes 🖼️ ──────────────────────────────────────────────────
// Alles wordt in de browser getekend. Er gaat niks naar een server.

// ══ deelplaatje ══
Slopify.module('deelplaatje', S => {
    const { $, esc } = S, FONT = '"Segoe UI", Tahoma, Verdana, sans-serif';

    // Hoezen komen soms van Cloudinary. Mag de browser ze niet lezen, dan tekenen we er zelf een.
    const laad = (src, reserve) => new Promise(ok => {
        const i = new Image();
        i.crossOrigin = 'anonymous';
        i.onload = () => ok(i);
        i.onerror = () => (reserve ? laad(reserve).then(ok) : ok(null));
        i.src = src;
    });
    S.laadHoes = n => laad(S.hoes(n), S.maakHoes(n.id + n.titel));

    // Tekst over meerdere regels, zo groot als past. Geeft de onderkant terug.
    S.schrijf = (x, tekst, { midden, boven, breed, hoog, maat, dik = 700, letter = FONT }) => {
        let regels;
        for (; maat > 18; maat -= 4) {
            x.font = `${dik} ${maat}px ${letter}`;
            regels = [''];
            tekst.split(/\s+/).forEach(w => {
                const r = regels[regels.length - 1], nieuw = r ? r + ' ' + w : w;
                if (r && x.measureText(nieuw).width > breed) regels.push(w); else regels[regels.length - 1] = nieuw;
            });
            if (regels.length * maat * 1.2 <= hoog && regels.every(r => x.measureText(r).width <= breed)) break;
        }
        x.textAlign = 'center'; x.textBaseline = 'top';
        regels.forEach((r, i) => x.fillText(r, midden, boven + i * maat * 1.2));
        return boven + regels.length * maat * 1.2;
    };

    async function plaat({ hoes, emoji, kop, tekst, tint }) {
        const c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = 1080; c.height = 1350;
        const g = x.createLinearGradient(0, 0, 700, 1350);
        g.addColorStop(0, `hsl(${tint}, 70%, 34%)`); g.addColorStop(1, `hsl(${(tint + 60) % 360}, 75%, 26%)`);
        x.fillStyle = g; x.fillRect(0, 0, 1080, 1350);
        x.fillStyle = '#fff';
        if (hoes) {
            const img = await S.laadHoes(hoes), kant = img && Math.min(img.naturalWidth, img.naturalHeight);
            x.save(); x.beginPath(); x.roundRect(290, 130, 500, 500, 36); x.clip();
            if (img) x.drawImage(img, (img.naturalWidth - kant) / 2, (img.naturalHeight - kant) / 2, kant, kant, 290, 130, 500, 500);
            x.restore();
        } else { x.font = `260px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(emoji || '🎧', 540, 390); }
        const onder = S.schrijf(x, kop, { midden: 540, boven: 710, breed: 920, hoog: 330, maat: 92 });
        x.globalAlpha = 0.88;
        S.schrijf(x, tekst, { midden: 540, boven: onder + 28, breed: 860, hoog: 1220 - onder - 28, maat: 44, dik: 400 });
        S.schrijf(x, '🎧 Slopify, 100% slop', { midden: 540, boven: 1262, breed: 900, hoog: 50, maat: 34, dik: 600 });
        return c;
    }

    S.toonPlaat = (c, { titel, onder, naam, boven = '', klik, alt }) => new Promise(ok => c.toBlob(blob => {
        const url = URL.createObjectURL(blob), bestand = new File([blob], naam + '.png', { type: 'image/png' });
        const kanDelen = !!(navigator.canShare && navigator.canShare({ files: [bestand] }));
        const el = S.venster({ titel, onder, sluit: () => URL.revokeObjectURL(url), klik(k, b) {
            if (k === 'deel') { S.meld('deel'); return navigator.share({ files: [bestand] }).catch(() => {}); }
            if (klik) klik(k, b);
        }, html: `${boven}<img class="k-plaat" src="${url}" alt="${esc(alt)}"><div class="voet">
            <a class="btn-rainbow-border rainbow-border" href="${url}" download="${esc(naam)}.png">Opslaan</a>${kanDelen ? '<button class="btn-stil" data-k="deel">Delen</button>' : ''}</div>` });
        ok(el);
    }, 'image/png'));

    // Een regel uit een songtekst
    async function regel(n, i) {
        const regels = [...new Set(S.regelsVan(n))];
        if (!regels.length) return S.toast('Dit nummer heeft geen tekst. Wees blij.');
        i = i == null ? S.hash(n.id + Math.random()) % regels.length : i;
        const c = await plaat({ hoes: n, kop: `“${regels[i].replace(/[,;:]$/, '')}”`, tekst: `${n.artiest}, ${n.titel}`, tint: S.hash(n.id) % 360 });
        const el = await S.toonPlaat(c, { titel: '🖼️ Deelplaatje', onder: 'Kies de regel waar je collega\'s het minst op zitten te wachten.', naam: 'slopify-' + n.id, alt: `${regels[i]}, uit ${n.titel}`,
            boven: `<select class="veld k-regelkeuze" aria-label="Regel uit de songtekst">${regels.map((r, j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>` });
        el.querySelector('select').onchange = e => regel(n, +e.target.value);
    }
    S.functie({ id: 'deelplaatje', groep: 'verzamel', emoji: '🖼️', naam: 'Deelplaatje', uitleg: 'Maak een plaatje van een songtekstregel', open(b) {
        const n = (b && b.dataset.id && S.vind(b.dataset.id)) || (S.huidig && S.huidig.tekst && S.huidig) || S.kies(S.online.filter(x => x.tekst));
        if (n) regel(n); else S.toast('Er is nog geen songtekst om te delen.');
    } });

    // Knoppen op de nummerpagina en in Wrapped
    S.nummerKnop = (actie, tekst, mag = () => true) => S.op('getekend', r => {
        const n = r.soort === 'nummer' && S.vind(r.id), hart = n && document.querySelector('#inhoud .knoppenrij .hartje');
        if (hart && mag(n)) hart.insertAdjacentHTML('beforebegin', `<button class="site-btn" data-actie="${actie}" data-id="${esc(n.id)}">${tekst}</button>`);
    });
    S.nummerKnop('k-deelplaatje', '🖼️ Plaatje', n => S.regelsVan(n).length);
    $('wr-terug').insertAdjacentHTML('afterend', '<button data-actie="k-wrappedplaat">🖼️ Plaatje</button>');
    S.ACTIES['k-wrappedplaat'] = async () => {
        const { alles, nu } = S.dias, d = alles[nu];
        const c = await plaat({ hoes: d.hoes, emoji: d.emoji || '⏱️', kop: d.kop, tekst: d.tekst, tint: (nu * 55 + 265) % 360 });
        S.toonPlaat(c, { titel: '🖼️ Jouw Wrapped', onder: 'Bewijs van wat je hebt gedaan.', naam: 'slopify-wrapped-' + (nu + 1), alt: `${d.kop} ${d.tekst}` });
    };
});

// ══ platen ══
Slopify.module('platen', S => {
    // Vanaf 25 luisterbeurten van iedereen samen is het goud, vanaf 100 platina
    const soort = id => { const p = S.stat(id, 'plays'); return p >= 100 ? ['platina', '💿 Platina plaat', 100] : p >= 25 ? ['goud', '📀 Gouden plaat', 25] : null; };
    function hang() {
        S.$$('#inhoud .nummer-hoes[data-speel]').forEach(h => {
            const s = soort(h.dataset.speel);
            h.classList.toggle('plaat-goud', !!s && s[0] === 'goud'); h.classList.toggle('plaat-platina', !!s && s[0] === 'platina');
        });
        const r = S.route(), kop = r.soort === 'nummer' && document.querySelector('#inhoud .detail-kop'), s = kop && soort(r.id);
        if (!s) return;
        kop.querySelector('img').classList.add('plaat-' + s[0]);
        if (!kop.querySelector('.k-plaatchip')) kop.querySelector('.chips').insertAdjacentHTML('beforeend', `<span class="chip k-plaatchip" title="Vanaf ${s[2]} luisterbeurten">${s[1]}</span>`);
    }
    S.op('getekend', hang); S.op('stats', hang);
    S.functie({ id: 'platen', groep: 'verzamel', emoji: '📀', naam: 'Gouden platen', uitleg: 'Goud vanaf 25 luisterbeurten, platina vanaf 100', open() {
        if (!S.stats) return S.toast('De platenkast is even op slot. Probeer het later nog eens.');
        const lijst = [...S.online].sort((a, b) => S.stat(b.id, 'plays') - S.stat(a.id, 'plays'));
        S.venster({ titel: '📀 De platenkast', onder: 'Uitgereikt door ons, aan onszelf.', html: `<ul class="k-rijen">${lijst.map(n => {
            const p = S.stat(n.id, 'plays'), s = soort(n.id);
            return `<li><b aria-hidden="true">${s ? s[1].slice(0, 2) : '⚫'}</b><span><strong>${S.esc(n.titel)}</strong><small>${S.meervoud(p, 'luisterbeurt', 'luisterbeurten')}. ${p >= 100 ? 'Platina. Meer kunnen we niet voor je doen.' : p >= 25 ? `Goud. Nog ${100 - p} tot platina.` : `Nog ${25 - p} tot goud.`}</small></span></li>`;
        }).join('')}</ul>` });
    } });
});
