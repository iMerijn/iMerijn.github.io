// ── Slopkelder: nepdiensten 🧾 ───────────────────────────────────────────────
// Alles hier is verzonnen en dat mag je zien. Er wordt niks betaald, geboekt of verstuurd.

// ══ radio ══
Slopify.module('radio', S => {
    const { kies, trek } = S;
    let aan = false, beurt = 0;
    const JINGLES = ['Slopradio. Non-stop, helaas.', 'Slopradio. De zender die je collega aanzet.', 'Je luistert naar Slopradio, of je dat nu wilt of niet.', 'Slopradio! Nul procent talent, honderd procent stroom.'];
    const FILES = ['Op de gang tussen de koffieautomaat en de vergaderzaal staat zes minuten file. Er wordt bijgepraat.', 'Bij de printer is de rijstrook dicht. Oorzaak: papier.', 'Rond de lunch loopt het vast bij de magnetron. Er staat iets met vis in.', 'Op de trap langzaam rijdend verkeer. Iemand kijkt op zijn telefoon.', 'Er zijn geen files. Iedereen werkt thuis en niemand geeft het toe.'];
    const WEER = ['Het weer: binnen eenentwintig graden, behalve bij het raam.', 'Het weer: kans op een bui van de afdeling Finance.', 'Het weer: zonnig, maar jij hebt een overleg.', 'Het weer: mist. Vooral in de planning.', 'Het weer: de airco staat op zeventien. Trek iets aan.'];
    const NIEUWS = ['Het nieuws: een vergadering is vandaag vijf minuten eerder afgelopen. Deskundigen zoeken naar een verklaring.', 'Het nieuws: iemand heeft de laatste koffie gepakt en niks gezegd. Het onderzoek loopt.', 'Het nieuws: een AI heeft een liedje geschreven over de regen. Er was geen regen.', 'Het nieuws: de plant op de tweede is overleden. Hij was van plastic.', 'Het nieuws: een spreadsheet met de naam definitief 7 blijkt niet definitief.'];
    const SOORT = [['jingle', JINGLES], ['nieuws', NIEUWS], ['files', FILES], ['weer', WEER]];

    const volgende = () => {
        const [straks] = S.hierna();           // staat er iets in de wachtrij, dan gaat dat voor
        if (straks) return S.speel(straks);
        const lijst = S.online.filter(n => !S.huidig || n.id !== S.huidig.id);
        const n = kies(lijst.length ? lijst : S.online);
        if (n) S.speel(n.id, S.hussel(S.online.map(x => x.id)));
    };
    async function praat() {
        const [naam, zinnen] = SOORT[beurt++ % SOORT.length], tekst = trek('radio-' + naam, zinnen), was = S.huidig;
        S.klank('jingle');
        await new Promise(r => setTimeout(r, 1100));
        S.toast('📻 ' + tekst);
        if (!await S.zeg(tekst, { toon: 0.7 })) await new Promise(r => setTimeout(r, 3500));
        // Heeft iemand intussen zelf iets gekozen, dan houdt de radio zijn mond
        if (aan && S.huidig === was && !S.speelt()) volgende();
    }
    function zet(v) {
        aan = v;
        S.zetTussenstuk(aan ? () => { praat(); return true; } : null);
        S.toast(aan ? '📻 Slopradio staat aan. Tussen de nummers wordt gepraat.' : '📻 Slopradio uit. De stilte neemt het over.');
        if (!aan && 'speechSynthesis' in window) speechSynthesis.cancel();
        if (aan && !S.speelt()) volgende();
    }
    S.functie({ id: 'radio', groep: 'nep', emoji: '📻', naam: 'Slopradio', uitleg: 'Muziek met jingles, nepfiles, nepweer en nepnieuws. Aan of uit', open() {
        if (!S.online.length) return S.toast('Er is niks om uit te zenden.');
        zet(!aan);
    } });
});

// ══ scanner ══
Slopify.module('scanner', S => {
    const { esc, kies, hash } = S;
    function rapport() {
        const g = S.gehoord, keer = Object.entries(g.keer).map(([id, k]) => [S.vind(id), k]).filter(([n]) => n).sort((a, b) => b[1] - a[1]);
        const totaal = keer.reduce((s, [, k]) => s + k, 0);
        if (!totaal) return { cijfer: '10', oordeel: 'Je hebt nog niks geluisterd. Beter wordt je smaak niet.', regels: [] };
        const slop = Math.round(keer.reduce((s, [n, k]) => s + n.slop * k, 0) / totaal);
        const [top, k] = keer[0], uren = Object.entries(g.uren).sort((a, b) => b[1] - a[1])[0];
        const min = Math.round(Object.values(g.sec).reduce((s, x) => s + x, 0) / 60);
        const cijfer = Math.max(1, 7 - slop / 20 - k / totaal * 1.5).toFixed(1).replace('.', ',');
        const zorg = hash(top.id + totaal) % 3;
        return { cijfer, oordeel: ['Er is behandeling mogelijk, maar geen budget.', 'De scanner heeft om een vrije dag gevraagd.', 'Dit is geen smaak meer, dit is een patroon.'][zorg], regels: [
            ['🫠', `${slop}% slop gemiddeld`, S.slopUitleg(slop)],
            ['🔂', `${top.titel}: ${S.meervoud(k, 'keer', 'keer')}`, k > 4 ? 'De eerste keer was nieuwsgierigheid. De rest is keuze.' : 'Je favoriet. Dat zegt iets over je en over de rest.'],
            ['🕰️', `Vooral rond ${uren ? uren[0] : 12}:00`, 'Je weerstand is dan kennelijk het laagst.'],
            ['⏳', S.meervoud(min, 'minuut', 'minuten') + ' luistertijd', 'In die tijd had je ook een cursus kunnen volgen. Ook met AI gemaakt, maar toch.'],
        ] };
    }
    function open() {
        const STAPPEN = ['Trommelvliezen controleren…', 'Excuses verzamelen…', 'Vergelijken met normale mensen…', 'Resultaat verzachten…'];
        let i = 0;
        const klok = setInterval(() => {
            if (++i < STAPPEN.length) { S.$('k-stap').textContent = STAPPEN[i]; S.$('k-balk').style.width = i * 25 + 15 + '%'; return; }
            clearInterval(klok);
            const r = rapport();
            S.klank('goed');
            S.venster({ titel: '🩻 Slopscanner', onder: 'Gebaseerd op wat je hier echt hebt geluisterd.', html: `<p class="k-midden k-score">${r.cijfer}<small> voor je smaak</small></p>
                <p class="k-midden">${esc(r.oordeel)}</p><ul class="k-rijen">${r.regels.map(([e, k, t]) => `<li><b aria-hidden="true">${e}</b><span><strong>${esc(k)}</strong><small>${esc(t)}</small></span></li>`).join('')}</ul>
                <div class="voet"><button class="btn-stil" data-k="deel">Kopieer diagnose</button></div>`,
                klik: () => S.kopieer(`De Slopscanner gaf mijn muzieksmaak een ${r.cijfer}. ${r.oordeel}`, '🩻 Diagnose gekopieerd. Deel hem met je huisarts.') });
        }, 650);
        S.venster({ titel: '🩻 Slopscanner', onder: 'Blijf stil zitten. Dit doet alleen de anderen pijn.', html: '<p class="k-midden" id="k-stap" aria-live="polite">' + STAPPEN[0] + '</p><div class="meter"><i id="k-balk" style="width:10%"></i></div>', sluit: () => clearInterval(klok) });
    }
    S.functie({ id: 'scanner', groep: 'nep', emoji: '🩻', naam: 'Slopscanner', uitleg: 'Een keiharde diagnose van je muzieksmaak', open });
});

// ══ horoscoop ══
Slopify.module('horoscoop', S => {
    const { esc, hash } = S;
    const TEKENS = [['♈', 'Ram'], ['♉', 'Stier'], ['♊', 'Tweelingen'], ['♋', 'Kreeft'], ['♌', 'Leeuw'], ['♍', 'Maagd'], ['♎', 'Weegschaal'], ['♏', 'Schorpioen'], ['♐', 'Boogschutter'], ['♑', 'Steenbok'], ['♒', 'Waterman'], ['♓', 'Vissen']];
    const BEGIN = ['Mercurius staat in de wachtrij.', 'De maan staat op repeat.', 'Saturnus heeft je playlist gezien.', 'De sterren bufferen nog.', 'Venus staat in het huis van de lift-jazz.', 'Je ascendant is een accordeon.', 'Jupiter vraagt of het zachter kan.'];
    const WERK = ['Op het werk zegt iemand "even kort". Dat is een leugen.', 'Een collega neuriet jouw nummer. Ontken alles.', 'Je krijgt een mail met "zie bijlage" zonder bijlage.', 'Vandaag lukt alles, behalve wat op de lijst staat.', 'Een overleg wordt verplaatst naar een ander overleg.', 'Je hebt gelijk, maar in de verkeerde chat.'];
    const LIEFDE = ['In de liefde: niet meezingen.', 'In de liefde: deel vandaag geen links.', 'In de liefde helpt een koebel zelden.', 'In de liefde: iemand vindt je smaak "interessant".', 'In de liefde: zet eerst de hardstyle uit.'];
    const RAAD = ['Vermijd refreinen na drieën.', 'Drink water en sla het tweede couplet over.', 'Zeg vandaag nee tegen de extended version.', 'Draag iets waar de bas niet doorheen komt.', 'Koop niks met een autotune erin.'];
    function toon(i) {
        S.bewaar('sterrenbeeld', i);
        const d = 'horoscoop' + S.vandaag() + i, pak = (r, z) => r[hash(d + z) % r.length], n = S.online[hash(d + 'n') % (S.online.length || 1)];
        const html = i == null ? '' : `<div class="kader"><h3>${TEKENS[i][0]} ${TEKENS[i][1]}</h3><p>${esc([pak(BEGIN, 'a'), pak(WERK, 'b'), pak(LIEFDE, 'c'), pak(RAAD, 'd')].join(' '))}</p>
            ${n ? `<p class="k-klein">Geluksnummer: <button class="k-tekstknop" data-k="speel">${esc(n.titel)}</button>. Geluksgetal: ${hash(d + 'g') % 98 + 1}% slop.</p>` : ''}</div>`;
        S.venster({ titel: '🔮 Slophoroscoop', onder: 'Elke dag nieuw. Berekend met sterren en een rekenfout.', html: `<div class="k-tekens">${TEKENS.map((t, j) => `<button data-k="${j}" aria-pressed="${j === i}"><b aria-hidden="true">${t[0]}</b>${t[1]}</button>`).join('')}</div>${html}`,
            klik(k) { if (k === 'speel') { S.sluitVenster(); S.speel(n.id, S.online.map(x => x.id)); } else { toon(+k); document.querySelector(`.k-tekens [data-k="${k}"]`).focus(); } } });
    }
    S.functie({ id: 'horoscoop', groep: 'nep', emoji: '🔮', naam: 'Slophoroscoop', uitleg: 'Wat de sterren van je playlist vinden', open: () => toon(S.lees('sterrenbeeld', null)) });
});

// ══ voordracht ══
Slopify.module('voordracht', S => {
    const { $, esc } = S;
    const INTRO = ['Dames en heren. Een gedicht.', 'Wij vragen uw aandacht voor het volgende werk.', 'Dit stuk ontstond in elf seconden en een datacentrum.'];
    function open() {
        const metTekst = S.online.filter(n => S.regelsVan(n).length > 3);
        const n = metTekst.find(x => S.huidig && x.id === S.huidig.id) || S.kies(metTekst);
        if (!n) return S.toast('Er is geen songtekst om voor te dragen. De dichter zwijgt.');
        S.stilte();
        let bezig = true;
        S.venster({ titel: '🎭 Dramatische voordracht', onder: `${n.titel}, van ${n.artiest}. Graag stilte in de zaal.`,
            html: '<blockquote class="k-citaat k-toneel" id="k-regel" aria-live="off"></blockquote><div class="voet"><button class="btn-stil" data-k="stop">Doek</button></div>',
            klik: () => S.sluitVenster(),
            sluit() { bezig = false; if ('speechSynthesis' in window) speechSynthesis.cancel(); } });
        (async () => {
            const wacht = ms => new Promise(r => setTimeout(r, ms));
            for (const r of [S.kies(INTRO), ...S.regelsVan(n).slice(0, 14), 'Einde.']) {
                if (!bezig) return;
                $('k-regel').innerHTML = esc(r);
                const begin = Date.now();
                await S.zeg(r, { toon: 0.4, snelheid: 0.78 });
                await wacht(Math.max(700, 1400 + r.length * 35 - (Date.now() - begin)));    // zonder stem is het een stomme film
            }
            if (!bezig) return;
            S.klank('applaus');
            $('k-regel').textContent = 'De zaal is er stil van. Of weg.';
        })();
    }
    S.functie({ id: 'voordracht', groep: 'nep', emoji: '🎭', naam: 'Dramatische voordracht', uitleg: 'Songteksten voorgelezen alsof het poëzie is', open });
});

// ══ kaartjes ══
Slopify.module('kaartjes', S => {
    const { esc, hash } = S;
    const euro = n => '€ ' + n.toFixed(2).replace('.', ',');
    const KOSTEN = [['Servicekosten', 4.5], ['Servicekosten over de servicekosten', 2.25], ['Toeslag omdat je klikte', 1.95], ['Milieubijdrage voor het datacentrum', 3.1], ['Digitale verzending van niks', 2.5], ['Garantie dat het tegenvalt', 1]];
    function open(naam, nr = 0) {
        const namen = [...new Set(S.online.map(n => n.artiest.trim()))];
        naam = naam || S.kies(namen);
        const o = naam && S.tourdata(naam)[nr];
        if (!o) return S.toast('Er treedt niemand op. Er is dus nog hoop.');
        const [zaal, sub] = S.PODIA[o.zaal], datum = o.dag.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' });
        let aantal = 2;
        const toon = () => {
            const totaal = KOSTEN.reduce((s, k) => s + k[1], 0) * aantal;
            S.venster({ titel: '🎟️ Nepkaartjes', onder: `${naam}, ${datum}, ${zaal}. ${sub}.`,
                html: `<div class="k-aantal"><button class="btn-stil" data-k="min" aria-label="Kaartje minder" ${aantal < 2 ? 'disabled' : ''}>−</button><strong aria-live="polite">${S.meervoud(aantal, 'kaartje', 'kaartjes')}</strong><button class="btn-stil" data-k="plus" aria-label="Kaartje meer" ${aantal > 7 ? 'disabled' : ''}>+</button></div>
                    <table class="k-bon"><tbody><tr><td>${aantal} × kaartje</td><td>${euro(0)}</td></tr>${KOSTEN.map(k => `<tr><td>${k[0]}</td><td>${euro(k[1] * aantal)}</td></tr>`).join('')}
                    <tr><td>Korting omdat het concert niet bestaat</td><td>−${euro(totaal)}</td></tr></tbody><tfoot><tr><td>Te betalen</td><td>${euro(0)}</td></tr></tfoot></table>
                    <div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="koop">Bestel nepkaartjes</button></div>`,
                klik(k) {
                    if (k === 'koop') return kaart();
                    aantal = S.klem(aantal + (k === 'plus' ? 1 : -1), 1, 8); toon();
                    const b = document.querySelector(`[data-k="${k}"]`); if (b && !b.disabled) b.focus();
                } });
        };
        const kaart = () => {
            const h = hash(naam + zaal + datum + aantal);
            S.klank('goed'); S.confetti();
            S.venster({ titel: '🎟️ Je bent erbij (niet)', onder: 'Dit concert bestaat niet. Ga er dus niet heen.',
                html: `<div class="k-ticket"><small>Nepkaartje, geldig voor niks</small><strong>${esc(naam)}</strong><span>${esc(zaal)}</span><span>${esc(datum)}</span>
                    <p>Rij ${h % 90 + 10}, stoel: ${['zelf meenemen', 'achter de pilaar', 'bezet door een jas', 'verkeerde kant op'][h % 4]}</p></div>
                    <div class="voet"><button class="btn-stil" data-k="deel">Nodig iemand uit</button></div>`,
                klik: () => S.kopieer(`Ik heb ${S.meervoud(aantal, 'kaartje', 'kaartjes')} voor ${naam} op ${datum} in ${zaal}. Het concert bestaat niet, dus we kunnen allebei.`, '🎟️ Uitnodiging gekopieerd.') });
        };
        toon();
    }
    S.functie({ id: 'kaartjes', groep: 'nep', emoji: '🎟️', naam: 'Nepconcertkaartjes', uitleg: 'Nul euro, exclusief zes soorten servicekosten', open: b => open(b && b.dataset.naam, b && b.dataset.nr ? +b.dataset.nr : 0) });
    // Op de artiestpagina is elke tourdatum te boeken
    S.op('getekend', r => {
        if (r.soort !== 'artiest') return;
        const h1 = document.querySelector('#inhoud h1');
        S.$$('#inhoud .tour .chip').forEach((c, i) => {
            const b = document.createElement('button');
            b.className = 'chip k-boek'; b.textContent = c.textContent; b.title = 'Bestel nepkaartjes';
            b.dataset.actie = 'k-kaartjes'; b.dataset.naam = h1.textContent; b.dataset.nr = i;
            c.replaceWith(b);
        });
    });
});

// ══ service ══
Slopify.module('service', S => {
    const { $, esc, trek } = S;
    const VRAGEN = ['Kan het zachter?', 'Ik wil mijn oren terug', 'Wie heeft dit gemaakt?', 'Kan ik een mens spreken?'];
    const ANTWOORD = ['Bedankt voor je bericht. Ik heb het niet gelezen, maar wel gewaardeerd.', 'Heb je al geprobeerd je oren uit en weer aan te zetten?', 'Ik verbind je door met een collega. Hallo, ik ben de collega. Waarmee kan ik niet helpen?', 'Dat is geen fout. Dat is het refrein.', 'Ik snap je frustratie. Dat is een zin die ik mag gebruiken.', 'Je vraag is belangrijk voor ons. Daarom bewaren we hem voor niemand.', 'Volgens ons systeem ben je tevreden. Wil je dat ik het systeem aanpas of jou?',
        'Je staat nu op plek 4.812 in de rij. Voor je staat een andere chatbot.', 'Ik heb een ticket aangemaakt. Het is een nepkaartje.', 'Goed nieuws: ik heb je klacht omgezet in een liedje. Het komt vrijdag uit.', 'Een mens spreken kan van maandag tot en met nooit.', 'Hiermee sluit ik je vraag. Was dit gesprek nuttig? Ik heb alvast "ja" ingevuld.'];
    function open() {
        let bezig = 0;
        const el = S.venster({ titel: '☎️ Klantenservice', onder: 'Je praat met Sloppie, een bot zonder bevoegdheden. Wat je typt gaat nergens heen.',
            html: `<div class="k-chat" id="k-chat" role="log" aria-label="Gesprek"><p>Hoi! Ik ben Sloppie. Waarmee kan ik je niet helpen?</p></div>
                <div class="k-snel">${VRAGEN.map((v, i) => `<button class="chip" data-k="${i}">${v}</button>`).join('')}</div>
                <form class="k-form"><input class="veld" id="k-bericht" aria-label="Je bericht" maxlength="160" autocomplete="off" placeholder="Typ je klacht"><button class="btn-rainbow-border rainbow-border">Stuur</button></form>`,
            klik: k => stuur(VRAGEN[k]), sluit: () => clearTimeout(bezig) });
        const chat = $('k-chat');
        const zet = (t, ik) => { const p = document.createElement('p'); p.textContent = t; if (ik) p.className = 'k-van-mij'; chat.appendChild(p); chat.scrollTop = chat.scrollHeight; return p; };
        function stuur(t) {
            t = t.trim(); if (!t || bezig) return;
            zet(t, true); S.tel('service');
            const p = zet('Sloppie doet alsof hij typt…');
            bezig = setTimeout(() => { bezig = 0; p.textContent = trek('service', ANTWOORD); chat.scrollTop = chat.scrollHeight; }, 1100);
        }
        el.querySelector('form').onsubmit = e => { e.preventDefault(); if (!bezig) { stuur($('k-bericht').value); $('k-bericht').value = ''; } };
    }
    S.functie({ id: 'service', groep: 'nep', emoji: '☎️', naam: 'Klantenservice', uitleg: 'Een bot die altijd antwoordt en nooit helpt', open });
});

// ══ ultra ══
Slopify.module('ultra', S => {
    const SOORT = [
        { naam: 'Premium Plus', emoji: '🥉', punten: ['Alles wat je al had', 'Een plusje achter je naam, als je dat zelf typt', 'Reclame, maar met respect'] },
        { naam: 'Premium Plus Ultra', emoji: '🥈', punten: ['Alles uit Premium Plus, nog een keer', 'Voorrang in een rij die niet bestaat', 'Slop in 8K. Het is audio'] },
        { naam: 'Premium Plus Ultra Max Pro', emoji: '🥇', punten: ['Dezelfde muziek, langere naam', 'Persoonlijke accountmanager (een koebel)', 'Recht om "eigenlijk" te zeggen in discussies'] },
    ];
    const ZEKER = ['Weet je het zeker?', 'Echt heel zeker? De koebel huilt.', 'Laatste kans. We halen de helft van de prijs af. Dat is € 0,00.', 'Opzeggen moet per fax. Heb je een fax?'];
    function toon() {
        const nu = S.staat.ultra;
        S.venster({ titel: '👑 Premium Plus Ultra', onder: 'Drie abonnementen. Alle drie gratis, alle drie overbodig.',
            html: `<div class="k-plannen">${SOORT.map((p, i) => `<section class="${nu === i ? 'nu' : ''}"><b aria-hidden="true">${p.emoji}</b><h3>${p.naam}</h3><p class="k-prijs">€ 0,00<small> per maand, levenslang</small></p>
                <ul>${p.punten.map(x => `<li>${x}</li>`).join('')}</ul><button class="site-btn" data-k="${i}" ${nu === i ? 'disabled' : ''}>${nu === i ? 'Dit heb je al' : 'Kies dit'}</button></section>`).join('')}</div>
                ${nu == null ? '' : '<p class="k-midden"><button class="k-tekstknop" data-k="weg">Opzeggen</button></p>'}`,
            klik(k) {
                if (k === 'weg') return zegOp(0);
                S.staat.ultra = +k; S.opslaan(); S.ververs(); S.confetti(); toon();
                S.toast(`${SOORT[k].emoji} Welkom bij ${SOORT[k].naam}. Er verandert niks.`);
            } });
    }
    function zegOp(i) {
        if (i === ZEKER.length) { S.staat.ultra = null; S.opslaan(); S.ververs(); S.sluitVenster(); return S.toast('Opgezegd. Je merkt er niks van.'); }
        S.venster({ titel: '👑 Opzeggen', onder: `Stap ${i + 1} van ${ZEKER.length}`, html: `<p class="k-midden">${ZEKER[i]}</p><div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="blijf">Toch maar blijven</button><button class="btn-stil" data-k="door">Ja, opzeggen</button></div>`,
            klik: k => (k === 'door' ? zegOp(i + 1) : toon()) });
    }
    S.blokken.push(() => (S.staat.ultra == null ? '' : `<button class="k-blok" data-actie="k-ultra"><span>Abonnement</span><strong>${SOORT[S.staat.ultra].emoji} ${SOORT[S.staat.ultra].naam}</strong><small>€ 0,00 per maand. Loopt nooit af</small></button>`));
    S.functie({ id: 'ultra', groep: 'nep', emoji: '👑', naam: 'Premium Plus Ultra', uitleg: 'Drie abonnementen voor allemaal € 0,00', open: toon });
});

// ══ verzekering ══
Slopify.module('verzekering', S => {
    const { esc, hash, trek } = S;
    const NEE = ['Afgewezen. Je hebt het nummer zelf aangezet.', 'Afgewezen. Neuriën geldt als medeplichtigheid.', 'Afgewezen. De schade zat er al voor het refrein.', 'Afgewezen. Een oorwurm is volgens de polis een huisdier.', 'Goedgekeurd! Je krijgt € 0,00 terug, min het eigen risico.', 'Afgewezen. Je voet bewoog mee. Er zijn beelden.', 'In behandeling. Je hoort binnen 6 tot 8 refreinen van ons.'];
    function open(b) {
        const n = (S.huidig && !S.huidig.eigen && S.huidig) || S.kies(S.online);
        if (!n) return S.toast('Geen nummers, geen risico. Je bent veilig.');
        const nr = 'OOR-' + String(hash(n.id + S.vandaag()) % 1e6).padStart(6, '0');
        S.venster({ titel: '🛡️ Slopverzekering', onder: 'Een neppolis tegen oorwurmen. Dekt alles, vergoedt niks.',
            html: `<table class="k-bon"><tbody><tr><td>Polisnummer</td><td>${nr}</td></tr><tr><td>Verzekerd tegen</td><td>${esc(n.titel)}</td></tr><tr><td>Risicoklasse</td><td>${n.slop}% slop</td></tr>
                <tr><td>Verwachte duur oorwurm</td><td>${S.meervoud(Math.ceil(n.slop / 9), 'dag', 'dagen')}</td></tr><tr><td>Eigen risico</td><td>Je eigen schuld</td></tr></tbody><tfoot><tr><td>Premie per jaar</td><td>€ 0,00</td></tr></tfoot></table>
                <p class="k-midden" id="k-claim" aria-live="polite"></p><div class="voet"><button class="btn-rainbow-border rainbow-border" data-k="claim">Dien claim in</button></div>`,
            klik() { S.$('k-claim').textContent = trek('claim', NEE); S.klank('tik'); } });
    }
    S.functie({ id: 'verzekering', groep: 'nep', emoji: '🛡️', naam: 'Slopverzekering', uitleg: 'Neppolis tegen oorwurmen, claims worden afgewezen', open });
});
