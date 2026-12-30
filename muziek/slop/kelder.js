// ── De Slopkelder 🕳️ ─────────────────────────────────────────────────────────
// De pagina #/kelder en alles wat je kunt verzamelen. Elke functie is een eigen
// module en meldt zich aan met S.functie(). De speler zelf zit in ../slopify.js.
// Alles wat je hier verzamelt blijft op dit apparaat (localStorage: slopify_kelder).

// ══ kelder ══
Slopify.module('kelder', S => {
    const { $, esc } = S;
    const GROEPEN = [
        ['chaos',    'Afspeelchaos',         'Voor als gewoon luisteren te goed ging.'],
        ['spel',     'Spelletjes',           'Onder werktijd heet dit teambuilding.'],
        ['nep',      'Nepdiensten',          'Alles hieronder is verzonnen. Ook de service.'],
        ['verzamel', 'Verzamelen en opscheppen', 'Bezit zonder waarde, precies zoals bedoeld.'],
    ];
    S.functies = [];
    S.blokken = [];                            // stukjes bovenaan de kelder, elk geeft HTML terug
    S.staat = Object.assign({ munten: 0, xp: 0, tel: {}, badges: {}, spullen: {}, records: {} }, S.lees('kelder', {}));
    S.opslaan = () => S.bewaar('kelder', S.staat);
    S.vandaag = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
    S.verdien = S.verdien || (() => {});

    // Hoe vaak is iets gebeurd? Badges en opdrachten kijken mee.
    S.tel = (wat, n = 1) => {
        S.staat.tel[wat] = (S.staat.tel[wat] || 0) + n;
        S.opslaan();
        S.meld('tel', wat, S.staat.tel[wat]);
    };

    S.functie = f => {
        S.functies.push(f);
        S.ACTIES['k-' + f.id] = b => { S.tel('open:' + f.id); f.open(b); };
    };

    const kaart = f => `<button class="k-kaart" data-actie="k-${f.id}">
        <b aria-hidden="true">${f.emoji}</b><span><strong>${esc(f.naam)}</strong><small>${esc(f.uitleg)}</small>
        ${f.groep === 'spel' && f.id !== 'topscores' ? '<small class="k-vandaag" hidden>✓ Vandaag gespeeld</small>' : ''}</span></button>`;

    const datum = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(new Date());
    const gespeeld = () => {
        const d = S.staat.speldag;
        return d?.datum === datum() && Array.isArray(d.gespeeld) ? d.gespeeld : [];
    };
    S.spelGedaan = id => {
        S.staat.speldag = { datum: datum(), gespeeld: [...new Set([...gespeeld(), id])] };
        S.meld('speeldag', S.staat.speldag.datum);
        S.tel('spel');
        S.ververs();
    };
    const spelStatus = () => {
        const klaar = gespeeld();
        S.meld('spelstatus');
        document.querySelectorAll('.k-kaart[data-actie] .k-vandaag').forEach(stempel => {
            stempel.hidden = !klaar.includes(stempel.closest('button').dataset.actie.slice(2));
        });
        if ($('k-speldag')) $('k-speldag').textContent = klaar.length ? `Vandaag ${klaar.length} van de 6 gespeeld` : 'Speel een ronde voor je dagkaart';
    };

    S.PAGINAS.kelder = id => {
        const direct = /^spel\/(echt|gotchi|bingo|raad|koebelheld|zin)$/.exec(id);
        const spellen = id === 'spel' || id === 'spel/trio' || !!direct;
        $('inhoud').innerHTML = `
            <div class="k-kop"><h1>${spellen ? 'Spelletjes' : 'De Slopkelder'}</h1>
                <p class="hero-sub">${spellen ? 'Drie quizzen, een koe, bingo en een hongerig huisdier.' : 'Hier staat alles wat we beter niet hadden kunnen bouwen. Pas op je hoofd.'}</p>
                <div class="k-snel"><a href="#/kelder${spellen ? '' : '/spel'}">${spellen ? 'De hele Slopkelder' : 'Naar de spelletjes'}</a><a href="/games/">Alle games ↗</a></div>
            </div>
            ${spellen ? '<p class="k-dag" id="k-speldag"></p><section id="dagtrio" aria-label="Dagtrio"></section>' : '<div class="k-blokken" id="k-blokken"></div>'}
            ${GROEPEN.filter(([groep]) => !spellen || groep === 'spel').map(([groep, naam, uitleg]) => {
                const lijst = S.functies.filter(f => f.groep === groep);
                const kop = spellen ? '' : `<div class="kop"><h2>${naam}</h2><p>${uitleg}</p></div>`;
                return lijst.length ? `<section class="plank">${kop}
                    <div class="k-kaarten">${lijst.map(kaart).join('')}</div></section>` : '';
            }).join('')}`;
        S.ververs();
        if (direct && S.ACTIES['k-' + direct[1]]) {
            // De speler tekent de pagina ook opnieuw bij het laden van de
            // ranglijst. Open het spel alleen bij het volgen van de link.
            history.replaceState(null, '', '#/kelder/spel');
            S.ACTIES['k-' + direct[1]]();
        }
    };
    S.ververs = () => { spelStatus(); if ($('k-blokken')) $('k-blokken').innerHTML = S.blokken.map(b => b()).join(''); };

    // Op de homepage: elke keer vier andere
    let keuze = null;
    S.op('getekend', r => {
        if (r.soort !== 'home' || !S.functies.length) return;
        keuze = keuze || S.hussel(S.functies.map(f => f.id)).slice(0, 4);
        const eerste = document.querySelector('#inhoud [data-plek="kelder"]') || document.querySelector('#inhoud section.plank');
        if (eerste) eerste.insertAdjacentHTML('beforebegin', `<section class="plank">
            <div class="kop"><h2>Uit de Slopkelder</h2><p><a class="k-link" href="#/kelder">Bekijk alle ${S.functies.length}</a></p></div>
            <div class="k-kaarten">${S.functies.filter(f => keuze.includes(f.id)).map(kaart).join('')}</div></section>`);
    });

    window.addEventListener('pageshow', spelStatus);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) spelStatus(); });

    // ── Eén venster voor alles ───────────────────────────────────────────────
    let opruimen = null;
    const ruimOp = () => { const f = opruimen; opruimen = null; if (f) f(); };
    S.venster = ({ titel, onder = '', html = '', klik, toets, sluit }) => {
        ruimOp();
        $('sv-kop').textContent = titel;
        $('sv-onder').textContent = onder;
        $('sv-onder').hidden = !onder;
        const el = $('sv-inhoud');
        el.innerHTML = html;
        el.onclick = klik ? e => { const b = e.target.closest('[data-k]'); if (b && !b.disabled) klik(b.dataset.k, b, e); } : null;
        $('slopvenster').onkeydown = toets || null;
        S.open('slopvenster');
        $('slopvenster').scrollTop = 0;
        opruimen = sluit || null;
        return el;
    };
    // 'close' komt net iets later. Staat er dan al een nieuw venster open, dan blijft dat met rust.
    $('slopvenster').addEventListener('close', () => { if (!$('slopvenster').open) ruimOp(); });
    S.op('werk', () => { if ($('slopvenster').open) $('slopvenster').close(); });
    S.sluitVenster = () => { ruimOp(); $('slopvenster').close(); };

    // Meldingen die netjes op hun beurt wachten
    const rij = [];
    S.fluister = tekst => { rij.push(tekst); };
    setInterval(() => { if (rij.length && !document.querySelector('.toast') && !S.aanHetWerk) S.toast(rij.shift()); }, 600);

    // Iets hardop zeggen. Klaar als het gezegd is, of meteen als er geen stem is.
    S.zeg = (tekst, { toon = 0.8, snelheid = 1 } = {}) => new Promise(klaar => {
        if (!('speechSynthesis' in window)) return klaar(false);
        const u = new SpeechSynthesisUtterance(tekst);
        u.lang = 'nl-NL';
        u.voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith('nl')) || null;
        u.pitch = toon; u.rate = snelheid;
        u.volume = S.audio.muted ? 0 : $('volume').value / 100;
        const t = setTimeout(() => klaar(false), 5000 + tekst.length * 130);
        u.onend = () => { clearTimeout(t); klaar(true); };
        u.onerror = () => { clearTimeout(t); klaar(false); };
        speechSynthesis.speak(u);
    });

    // Tellers die uit de speler zelf komen
    S.op('beurt', n => { S.tel('beurt'); if (n.slop >= 90) S.tel('puur'); const u = new Date().getHours(); if (u < 6) S.tel('nacht'); if (u < 9 && u >= 6) S.tel('vroeg'); });
    S.op('hart', (n, aan) => { if (aan) S.tel('hart'); });
    S.op('skip', () => S.tel('skip'));
    S.op('effect', id => { if (id !== 'normaal') S.tel('effect'); });
    ['wrapped', 'upload', 'deel', 'werk'].forEach(w => S.op(w, () => S.tel(w)));
});

// ══ munten ══
Slopify.module('munten', S => {
    // Je krijgt ze voor luisteren, spelen en opdrachten. Inwisselbaar voor niks.
    const toon = () => { const e = S.$('zij-munten'); if (e) e.textContent = `🪙 ${S.staat.munten}`; };
    S.verdien = (n, waarom) => {
        n = Math.round(n);
        if (!n) return;
        S.staat.munten = Math.max(0, S.staat.munten + n);
        if (n > 0) S.staat.xp += n;
        S.opslaan();
        if (waarom) S.fluister(`🪙 ${n > 0 ? '+' : ''}${n}: ${waarom}`);
        toon(); S.ververs();
        S.meld('munten', n);
    };
    S.betaal = n => { if (S.staat.munten < n) return false; S.verdien(-n); return true; };
    S.op('zijbalk', toon);
    S.op('beurt', n => S.verdien(5, `je hield ${n.titel} vol`));
    S.blokken.push(() => `<div class="k-blok"><span>Slopmunten</span><strong>🪙 ${S.staat.munten.toLocaleString('nl-NL')}</strong><small>Koers vandaag: €&nbsp;0,00</small></div>`);
});

// ══ levels ══
Slopify.module('levels', S => {
    const LEVELS = [[0, 'Stagiair Slop'], [25, 'Junior Promptplakker'], [75, 'Medior Meezinger'], [150, 'Senior Smartlapper'], [300, 'Teamlead Toeter'],
        [500, 'Hoofd Hersenpap'], [800, 'Directeur Dreun'], [1200, 'VP of Vibes'], [1800, 'Chief Slop Officer'], [2600, 'Slopmagnaat']];
    const nr = xp => LEVELS.filter(l => xp >= l[0]).length - 1;
    S.level = () => ({ nr: nr(S.staat.xp) + 1, naam: LEVELS[nr(S.staat.xp)][1] });
    S.op('munten', n => {
        if (n > 0 && nr(S.staat.xp) > nr(S.staat.xp - n)) { S.confetti(); S.fluister(`🎉 Promotie: je bent nu ${S.level().naam}. Je salaris blijft gelijk.`); }
    });
    S.blokken.push(() => {
        const i = nr(S.staat.xp), van = LEVELS[i][0], tot = LEVELS[i + 1] && LEVELS[i + 1][0];
        const p = tot ? Math.round((S.staat.xp - van) / (tot - van) * 100) : 100;
        return `<div class="k-blok"><span>Level ${i + 1}</span><strong>${LEVELS[i][1]}</strong><div class="meter"><i style="width:${p}%"></i></div>
            <small>${tot ? `Nog ${tot - S.staat.xp} munten verdienen tot ${LEVELS[i + 1][1]}` : 'Hoger bestaat niet. Ga naar buiten.'}</small></div>`;
    });
});

// ══ badges ══
Slopify.module('badges', S => {
    const t = w => S.staat.tel[w] || 0;
    const BADGES = [
        ['eerste',    '👂', 'Eerste schade',        'Luister één nummer lang genoeg.',             () => t('beurt') >= 1],
        ['tien',      '🎧', 'Dit was geen ongeluk',  'Tien luisterbeurten.',                        () => t('beurt') >= 10],
        ['vijftig',   '🧠', 'Hersenpap',             'Vijftig luisterbeurten.',                     () => t('beurt') >= 50],
        ['honderd',   '🏛️', 'Cultureel erfgoed',     'Honderd luisterbeurten.',                     () => t('beurt') >= 100],
        ['trouw',     '🔂', 'Vastgelopen plaat',     'Eén nummer tien keer.',                       () => Object.values(S.gehoord.keer).some(k => k >= 10)],
        ['allemaal',  '🗺️', 'Alles gehad',           'Luister elk nummer minstens één keer.',       () => S.online.length > 0 && S.online.every(n => S.gehoord.keer[n.id])],
        ['puur',      '🫠', 'Puur natuur',           'Vijf beurten met 90% slop of meer.',          () => t('puur') >= 5],
        ['nacht',     '🌙', 'Nachtdienst',           'Luister tussen 0.00 en 6.00 uur.',            () => t('nacht') >= 1],
        ['vroeg',     '🐓', 'Ochtendmens',           'Luister vóór 9.00 uur. Vrijwillig.',          () => t('vroeg') >= 1],
        ['hart',      '❤️', 'Zacht gekookt',         'Geef vijf hartjes.',                          () => t('hart') >= 5],
        ['skip',      '⏭️', 'Geen geduld',           'Klik 25 keer door.',                          () => t('skip') >= 25],
        ['effect',    '🎛️', 'Knoppendraaier',  'Kies tien keer een slopknop.',                () => t('effect') >= 10],
        ['werk',      '📊', 'Betrapt',               'Vlucht vijf keer in de spreadsheet.',         () => t('werk') >= 5],
        ['upload',    '🎤', 'Medeplichtig',          'Upload zelf een nummer.',                     () => t('upload') >= 1],
        ['deel',      '🔗', 'Verspreider',           'Deel een nummer met een onschuldig iemand.',  () => t('deel') >= 1],
        ['wrapped',   '🎁', 'Zelfkennis',            'Open je Wrapped.',                            () => t('wrapped') >= 1],
        ['klavier',   '📯', 'Toeteraar',             'Druk honderd keer op het slopklavier.',       () => t('klavier') >= 100],
        ['roulette',  '🎡', 'Gokverslaafd',          'Speel tien keer sloproulette.',               () => t('roulette') >= 10],
        ['hoek',      '📐', 'De hoek!',              'Zie de hoes precies de hoek raken.',          () => t('hoek') >= 1],
        ['raad',      '🕵️', 'Absoluut slopgehoor',   'Raad vijf nummers in één seconde.',           () => t('raad1') >= 5],
        ['koebel',    '🐄', 'Meer koebel',           'Haal 80% bij Koebelheld.',                    () => t('koebelheld') >= 1],
        ['bingo',     '🔠', 'BINGO!',                'Haal een bingo.',                             () => t('bingo') >= 1],
        ['gotchi',    '🐣', 'Verantwoordelijkheid',  'Aai je Slopgotchi twintig keer.',             () => t('aai') >= 20],
        ['service',   '☎️', 'Doorverbonden',         'Stel de klantenservice vijf vragen.',         () => t('service') >= 5],
        ['reeks',     '📆', 'Gewoontedier',          'Luister vijf dagen op rij.',                  () => (S.staat.reeks || {}).dagen >= 5],
        ['steen',     '🪨', 'Steenrijk',             'Koop de steen.',                              () => !!S.staat.spullen.steen],
    ];
    function kijk() {
        BADGES.forEach(([id, emoji, naam, , ok]) => {
            if (S.staat.badges[id] || !ok()) return;
            S.staat.badges[id] = Date.now();
            S.opslaan();
            S.fluister(`${emoji} Badge behaald: ${naam}`);
            S.verdien(10);
        });
    }
    S.op('tel', kijk); S.op('munten', kijk);
    const aantal = () => BADGES.filter(b => S.staat.badges[b[0]]).length;
    S.blokken.push(() => `<button class="k-blok" data-actie="k-badges"><span>Badges</span><strong>🏅 ${aantal()} van ${BADGES.length}</strong><small>Bekijk wat je nog niet hebt</small></button>`);
    S.functie({ id: 'badges', groep: 'verzamel', emoji: '🏅', naam: 'Prestaties', uitleg: `${BADGES.length} badges voor dingen waar je moeder niks van hoeft te weten`, open() {
        S.venster({ titel: '🏅 Prestaties', onder: `${aantal()} van de ${BADGES.length} behaald.`, html: `<ul class="k-badges">${BADGES.map(([id, emoji, naam, uitleg]) => {
            const op = S.staat.badges[id];
            return `<li class="${op ? '' : 'dicht'}"><b aria-hidden="true">${op ? emoji : '🔒'}</b><strong>${naam}</strong><small>${uitleg}${op ? `<br>Behaald op ${new Date(op).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' })}` : ''}</small></li>`;
        }).join('')}</ul>` });
    } });
});

// ══ opdracht ══
Slopify.module('opdracht', S => {
    const OPDRACHTEN = [
        ['Luister drie nummers uit. Of doe alsof, maar dan met geluid aan.', 'beurt', 3],
        ['Geef twee nummers een hartje dat ze niet verdienen.', 'hart', 2],
        ['Druk dertig keer op het slopklavier. De collega\'s wennen eraan.', 'klavier', 30],
        ['Laat drie keer het lot beslissen met sloproulette.', 'roulette', 3],
        ['Kies vijf keer een slopknop.', 'effect', 5],
        ['Speel twee spelletjes uit.', 'spel', 2],
        ['Laat twee keer een drop vallen.', 'drop', 2],
        ['Aai je Slopgotchi vijf keer. Hij telt mee.', 'aai', 5],
    ];
    function vandaag() {
        const d = S.vandaag(), nr = S.hash('opdracht' + d) % OPDRACHTEN.length;
        if (!S.staat.dag || S.staat.dag.datum !== d) { S.staat.dag = { datum: d, start: S.staat.tel[OPDRACHTEN[nr][1]] || 0, klaar: false }; S.opslaan(); }
        const [tekst, wat, doel] = OPDRACHTEN[nr];
        return { tekst, wat, doel, nu: Math.min(doel, (S.staat.tel[wat] || 0) - S.staat.dag.start), klaar: S.staat.dag.klaar };
    }
    vandaag();
    S.op('tel', wat => {
        const o = vandaag();
        if (wat !== o.wat) return;
        if (!o.klaar && o.nu >= o.doel) { S.staat.dag.klaar = true; S.opslaan(); S.tel('opdracht'); S.verdien(20, 'dagelijkse opdracht volbracht'); }
        S.ververs();
    });
    S.blokken.push(() => {
        const o = vandaag();
        return `<div class="k-blok breed"><span>Opdracht van vandaag</span><strong>${o.klaar ? '✅ ' : ''}${S.esc(o.tekst)}</strong>
            <div class="meter"><i style="width:${o.klaar ? 100 : Math.round(o.nu / o.doel * 100)}%"></i></div><small>${o.klaar ? 'Klaar. Morgen weer een nieuwe.' : `${o.nu} van ${o.doel}, goed voor 20 munten`}</small></div>`;
    });
});

// ══ reeks ══
Slopify.module('reeks', S => {
    const dag = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
    S.op('beurt', () => {
        const r = S.staat.reeks || { dagen: 0, laatst: '' };
        if (r.laatst === dag(0)) return;
        S.staat.reeks = { dagen: r.laatst === dag(1) ? r.dagen + 1 : 1, laatst: dag(0) };
        S.opslaan();
        if (S.staat.reeks.dagen > 1) S.verdien(Math.min(S.staat.reeks.dagen, 10), `${S.staat.reeks.dagen} dagen op rij geluisterd`);
        S.ververs();
    });
    S.blokken.push(() => {
        const r = S.staat.reeks || { dagen: 0, laatst: '' }, telt = r.laatst === dag(0) || r.laatst === dag(1);
        return `<div class="k-blok"><span>Reeks</span><strong>🔥 ${S.meervoud(telt ? r.dagen : 0, 'dag', 'dagen')}</strong><small>${
            r.laatst === dag(0) ? 'Vandaag is al geregeld' : telt ? 'Luister vandaag, anders is hij weg' : 'Luister een nummer om te beginnen'}</small></div>`;
    });
});

// ══ winkel ══
Slopify.module('winkel', S => {
    const { $, esc } = S;
    // eenmalig: je blijft het bezitten en kunt het aan- en uitzetten. Anders is het op na gebruik.
    const SPULLEN = [
        { id: 'steen',   emoji: '🪨', naam: 'Een steen',             prijs: 40,  uitleg: 'Het is een steen. Hij ligt daarna onderaan de homepage.', eenmalig: true },
        { id: 'spoor',   emoji: '✨', naam: 'Cursorspoor',           prijs: 60,  uitleg: 'Je muis lekt noten. Werkt niet op een telefoon.', eenmalig: true },
        { id: 'logo',    emoji: '🥇', naam: 'Gouden logo',           prijs: 80,  uitleg: 'Verguld met 0 karaat.', eenmalig: true },
        { id: 'hoedje',  emoji: '🎩', naam: 'Hoedje',                prijs: 50,  uitleg: 'Voor je Slopgotchi. Hij heeft er niet om gevraagd.', eenmalig: true },
        { id: 'scheef',  emoji: '🥴', naam: 'Scheve hoezen',         prijs: 30,  uitleg: 'Elke hoes hangt net niet recht. Jij bent de enige die het ziet.', eenmalig: true },
        { id: 'schroef', emoji: '🔩', naam: 'Certificaat van een schroef', prijs: 250, uitleg: 'Niet de schroef zelf. Alleen dat hij van jou is.', eenmalig: true },
        { id: 'stilte',  emoji: '🤫', naam: 'Tien seconden stilte',  prijs: 15,  uitleg: 'Het duurste product per seconde. Direct verbruikt.' },
        { id: 'excuus',  emoji: '💐', naam: 'Excuusbrief voor collega\'s', prijs: 10, uitleg: 'Kant-en-klaar gekopieerd. Handtekening zelf toevoegen.' },
    ];
    S.heeft = id => S.staat.spullen[id] === 'aan';
    function pasToe() {
        document.body.classList.toggle('gouden-logo', S.heeft('logo'));
        document.body.classList.toggle('scheve-hoezen', S.heeft('scheef'));
    }
    pasToe();

    S.op('getekend', r => {
        if (r.soort === 'home' && S.heeft('steen')) $('inhoud').insertAdjacentHTML('beforeend', '<button class="k-steen" data-actie="k-steen" aria-label="Je steen">🪨</button>');
    });
    S.ACTIES['k-steen'] = () => S.toast(S.kies(['Het is een steen.', 'Nog steeds een steen.', 'De steen zegt niks. Verstandig.', 'Goede aankoop.']));

    let vorig = 0;
    document.addEventListener('pointermove', e => {
        if (!S.heeft('spoor') || S.rustig || S.aanHetWerk || e.pointerType !== 'mouse' || e.timeStamp - vorig < 70) return;
        vorig = e.timeStamp;
        const s = document.createElement('span');
        s.className = 'k-spoor'; s.textContent = S.kies(['🎵', '🎶', '✨', '🫠']);
        s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
        (S.$$('dialog[open]').pop() || document.body).appendChild(s);
        s.animate([{ opacity: 1, transform: 'translate(6px,6px)' }, { opacity: 0, transform: `translate(${(Math.random() - 0.5) * 40}px, 60px) rotate(60deg)` }], 900).onfinish = () => s.remove();
    });

    function gebruik(id) {
        if (id === 'stilte') {
            S.zetDemping(0); S.toast('🤫 Tien seconden stilte. Geniet.');
            setTimeout(() => { S.zetDemping(1); S.toast('De stilte is op.'); }, 10000);
        }
        if (id === 'excuus') S.kopieer(`Beste collega's,\n\nMijn excuses voor de muziek van vandaag${S.huidig ? `, en in het bijzonder voor "${S.huidig.titel}"` : ''}. Het had niet mogen gebeuren en het gaat vaker gebeuren.\n\nMet groene groet,`, '💐 Excuusbrief gekopieerd. Plakken en verzenden.');
    }

    function toon() {
        S.venster({ titel: '🛒 Winkel van Nutteloos', onder: `Je hebt 🪙 ${S.staat.munten}. Ruilen kan niet, spijt wel.`,
            html: `<ul class="k-rijen">${SPULLEN.map(p => {
                const s = S.staat.spullen[p.id];
                return `<li><b aria-hidden="true">${p.emoji}</b><span><strong>${esc(p.naam)}</strong><small>${esc(p.uitleg)}</small></span>
                    <button class="site-btn" data-k="${p.id}" ${!s && S.staat.munten < p.prijs ? 'disabled' : ''}>${s ? (p.id === 'schroef' ? 'Van jou' : s === 'aan' ? 'Uitzetten' : 'Aanzetten') : `🪙 ${p.prijs}`}</button></li>`;
            }).join('')}</ul>`,
            klik(id) {
                const p = SPULLEN.find(x => x.id === id), s = S.staat.spullen[id];
                if (id === 'schroef' && s) return S.toast('🔩 Schroef nr. 000417. Volledig van jou. Je mag hem niet zien.');
                if (s) S.staat.spullen[id] = s === 'aan' ? 'uit' : 'aan';
                else {
                    if (!S.betaal(p.prijs)) return S.toast('Te weinig munten. Luister harder.');
                    if (p.eenmalig) S.staat.spullen[id] = 'aan'; else gebruik(id);
                    S.tel('koop');
                    if (p.eenmalig) S.toast(`${p.emoji} Gekocht: ${p.naam}. Gefeliciteerd, denken we.`);
                }
                S.opslaan(); pasToe(); S.teken(); toon();
            } });
    }
    S.functie({ id: 'winkel', groep: 'verzamel', emoji: '🛒', naam: 'Winkel van Nutteloos', uitleg: 'Geef je slopmunten uit aan een steen', open: toon });
});
