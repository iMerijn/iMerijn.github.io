// Een tijdstip en een optioneel label. De audiobestanden blijven bij de speler.
// Deelknoppen gebruiken alleen de bestaande nummerlink met ?t= in de hash.
Slopify.module('momenten', S => {
    const { $, esc, tijd } = S;
    const geldig = m => m && typeof m.id === 'string' && m.id.length <= 200 &&
        Number.isSafeInteger(m.t) && m.t >= 0 && m.t <= 86400 &&
        typeof m.naam === 'string' && m.naam.length <= 80 && Number.isFinite(m.op);
    const sleutel = (id, t) => JSON.stringify([id, t]);
    const key = m => sleutel(m.id, m.t);
    function lees() {
        const opgeslagen = S.lees('momenten', []);
        return new Map((Array.isArray(opgeslagen) ? opgeslagen : []).filter(geldig).map(m => [key(m), m]));
    }

    let momenten = lees(), tijdelijk = false, verwijderd = null;
    let zoek = '', sorteer = 'nieuw';
    const huidig = id => S.huidig?.id === id;
    const begintijd = id => huidig(id) ? Math.floor(S.nuOp()) : Number(S.route().vanaf) || 0;
    const duur = n => huidig(n.id) ? S.duur() : n.duur;
    const maximum = n => Math.max(0, Math.ceil(duur(n) || 86401) - 1);
    const deTijd = (n, t) => Math.min(maximum(n), Math.max(0, t));
    const plat = tekst => tekst.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    const weergave = () => $('moment-lijst') && S.route().soort === 'momenten';

    function bewaar() {
        tijdelijk = !S.bewaar('momenten', [...momenten.values()]);
        if (tijdelijk) S.toast('Opslag is geblokkeerd. Wijzigingen gelden alleen op deze pagina.');
        if (weergave()) tekenLijst();
        else if (S.route().soort === 'nummer') nummer(S.route().id);
        teller();
    }

    function teller() {
        if ($('moment-tel')) $('moment-tel').textContent = momenten.size || '';
    }
    S.op('zijbalk', teller);
    window.addEventListener('storage', e => {
        if (tijdelijk || (e.key !== 'slopify_momenten' && e.key !== null)) return;
        momenten = lees();
        verwijderd = null;
        teller();
        if (weergave()) tekenLijst();
        if (S.route().soort === 'nummer') nummer(S.route().id);
    });

    function leesTijd(tekst) {
        const m = /^(\d{1,5})(?::([0-5]\d))?$/.exec(tekst.trim());
        if (!m) return NaN;
        return m[2] == null ? Number(m[1]) : Number(m[1]) * 60 + Number(m[2]);
    }

    S.bewaarMoment = (n, t = begintijd(n.id), bestaand) => {
        const start = deTijd(n, Math.floor(t));
        const oud = bestaand || momenten.get(sleutel(n.id, start));
        const el = S.venster({
            titel: oud ? 'Moment wijzigen' : 'Moment bewaren',
            onder: n.titel + ' · ' + n.artiest,
            html: `<form id="moment-form">
                <label>Naam voor jezelf
                    <input type="text" class="veld" name="label" placeholder="Bijv. de beste grap" maxlength="80" autocomplete="off" value="${esc(oud?.naam || '')}">
                </label>
                <label>Starttijd <small>minuten:seconden</small>
                    <input type="text" class="veld" name="tijd" required value="${tijd(start)}" aria-describedby="moment-fout">
                </label>
                <p id="moment-fout" role="alert"></p>
                <div class="voet"><button class="btn-rainbow-border rainbow-border">Opslaan</button>
                <a class="site-btn" href="#/momenten">Alle momenten</a></div>
                <p class="k-klein">Je naam voor dit moment blijft op dit apparaat. Als je een moment deelt, stuur je alleen de link naar het tijdstip.</p>
            </form>`
        });
        const form = el.querySelector('form');
        const naam = form.elements.label, invoer = form.elements.tijd;
        naam.focus();
        naam.select();
        form.querySelector('a').onclick = () => S.sluitVenster();
        form.onsubmit = e => {
            e.preventDefault();
            const t = leesTijd(invoer.value);
            const fout = bericht => {
                $('moment-fout').textContent = bericht;
                invoer.focus();
            };
            if (!Number.isFinite(t) || t > maximum(n)) {
                return fout(`Kies een tijd van 0:00 tot ${tijd(maximum(n))}, bijvoorbeeld ${tijd(Math.min(12, maximum(n)))}.`);
            }
            const m = { id: n.id, t, naam: naam.value.trim(), op: Date.now() };
            if (oud && momenten.get(key(oud)) !== oud) {
                return fout('Dit moment is inmiddels gewijzigd. Sluit het venster en open het opnieuw.');
            }
            if (momenten.has(key(m)) && momenten.get(key(m)) !== oud) {
                return fout('Dat tijdstip is al bewaard. Kies een ander moment.');
            }
            if (oud) momenten.delete(key(oud));
            momenten.set(key(m), m);
            verwijderd = null;
            S.sluitVenster();
            bewaar();
            if (!tijdelijk) S.toast(`${tijd(m.t)} ${oud ? 'bijgewerkt' : 'bewaard'} in Momenten.`);
        };
    };

    S.ACTIES['moment-nieuw'] = b => {
        const n = b.dataset.id ? S.vind(b.dataset.id) : S.huidig;
        if (n) S.bewaarMoment(n);
    };

    function rij(m, compact = false) {
        const n = S.vind(m.id), t = tijd(m.t);
        const naam = m.naam || 'Moment op ' + t;
        const omschrijving = n ? n.titel + ' · ' + n.artiest : 'Nummer niet beschikbaar';
        const k = esc(key(m));
        return `<li class="moment-rij" data-moment="${k}">
            <button type="button" class="moment-speel" data-actie="moment-speel" aria-label="Speel ${esc(naam)} vanaf ${t}" ${!n ? 'disabled' : ''}>
                ${S.IC.play}<span>${t}</span>
            </button>
            <div class="moment-naam">
                <strong>${esc(naam)}</strong>
                ${!compact && n ? `<a href="#/nummer/${encodeURIComponent(n.id)}?t=${m.t}">${esc(omschrijving)}</a>` : !n ? `<small>${omschrijving}</small>` : ''}
            </div>
            <div class="moment-acties">
                ${n ? '<button class="site-btn" data-actie="moment-wijzig">Wijzig</button>' : ''}
                ${n && !n.eigen ? '<button class="site-btn" data-actie="moment-deel">Deel</button>' : ''}
                ${!compact ? `<button type="button" class="site-btn" data-actie="moment-wis" aria-label="Verwijder ${esc(naam)}" title="Verwijderen">✕</button>` : ''}
            </div>
        </li>`;
    }

    const pak = b => momenten.get(b.closest('[data-moment]').dataset.moment);
    S.ACTIES['moment-wijzig'] = b => {
        const m = pak(b);
        if (m && S.vind(m.id)) S.bewaarMoment(S.vind(m.id), m.t, m);
    };
    S.ACTIES['moment-deel'] = b => {
        const m = pak(b), n = m && S.vind(m.id);
        if (n && !n.eigen) S.deel(n.id, m.t);
    };
    S.ACTIES['moment-speel'] = b => {
        const m = pak(b), n = m && S.vind(m.id);
        if (!n) return;
        if (!huidig(m.id)) S.speel(m.id);
        else if (!S.speelt()) S.start();
        S.spoel(deTijd(n, m.t));
    };
    S.ACTIES['moment-wis'] = b => {
        const m = pak(b);
        if (!m) return;
        verwijderd = m;
        momenten.delete(key(m));
        bewaar();
        $('moment-herstel')?.focus({ preventScroll: true });
    };
    S.ACTIES['moment-herstel'] = () => {
        if (!verwijderd) return;
        momenten.set(key(verwijderd), verwijderd);
        verwijderd = null;
        bewaar();
        $('moment-zoek')?.focus({ preventScroll: true });
    };

    function tekenLijst() {
        $('moment-vind').hidden = !!momenten.size;
        const woorden = plat(zoek).trim().split(/\s+/).filter(Boolean);
        const titel = m => S.vind(m.id)?.titel || '';
        const lijst = [...momenten.values()].filter(m => {
            const n = S.vind(m.id);
            const tekst = plat([m.naam, n?.titel, n?.artiest, tijd(m.t)].join(' '));
            return woorden.every(w => tekst.includes(w));
        }).sort((a, b) => sorteer === 'nummer'
            ? titel(a).localeCompare(titel(b), 'nl') || a.t - b.t
            : sorteer === 'oud' ? a.op - b.op : b.op - a.op);
        $('moment-status').textContent = tijdelijk ? 'Je wijzigingen blijven alleen op deze pagina bewaard.'
            : !momenten.size ? 'Open tijdens het luisteren het menu met de drie puntjes of druk op B. Geef het moment een naam zodat je het later direct terugvindt.'
            : woorden.length ? `${lijst.length} van ${momenten.size} momenten gevonden` : S.meervoud(lijst.length, 'moment', 'momenten');
        $('moment-ongedaan').hidden = !verwijderd;
        $('moment-lijst').innerHTML = lijst.map(m => rij(m)).join('');
    }

    function nu() {
        const b = $('moment-nu');
        if (b) {
            b.hidden = !S.huidig;
            const tekst = '＋ Bewaar op ' + tijd(S.nuOp());
            if (S.huidig && b.textContent !== tekst) b.textContent = tekst;
        }
    }
    S.op('nummer', nu);
    S.op('klaar', nu);
    S.audio.addEventListener('timeupdate', () => { if ($('moment-nu')) nu(); });
    S.PAGINAS.momenten = () => {
        $('inhoud').innerHTML = `<div class="moment-kop">
            <div class="moment-titel"><h1>Momenten</h1><p>Bewaar je favoriete seconden op dit apparaat.</p></div>
            <svg class="moment-golf" viewBox="0 0 130 56" role="presentation" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round">
                <path d="M4 23v10m9-14v18m9-29v40m9-30v20m9-26v32m9-38v44m9-30v16m9-10v4m9-16v28m9-32v36m9-28v20m9-34v48m9-34v20m9-16v12"/>
                <path d="M49 3v50" stroke="var(--text)" stroke-width="3"/><circle cx="49" cy="12" r="8" fill="var(--sunny)" stroke="var(--text)" stroke-width="3"/>
            </svg>
            <button id="moment-nu" type="button" class="site-btn" data-actie="moment-nieuw" hidden></button>
        </div>
        <div class="filters">
            <input id="moment-zoek" type="search" class="veld" aria-label="Zoek in momenten" value="${esc(zoek)}" placeholder="Zoek op naam, nummer, artiest of tijd">
            <select id="moment-sort" class="veld" aria-label="Sorteer momenten">
                <option value="nieuw">Nieuwste eerst</option><option value="oud">Oudste eerst</option><option value="nummer">Per nummer</option>
            </select>
        </div>
        <p id="moment-status" role="status"></p>
        <a id="moment-vind" class="site-btn" href="#/" hidden>Kies een nummer →</a>
        <div id="moment-ongedaan" hidden>Moment verwijderd. <button class="site-btn" id="moment-herstel" data-actie="moment-herstel">Herstel</button></div>
        <ul class="moment-lijst" id="moment-lijst"></ul>`;
        $('moment-zoek').oninput = e => { zoek = e.target.value; tekenLijst(); };
        $('moment-sort').value = sorteer;
        $('moment-sort').onchange = e => { sorteer = e.target.value; tekenLijst(); };
        nu();
        tekenLijst();
    };

    function nummer(id) {
        const plek = $('nummer-momenten');
        if (!plek) return;
        const lijst = [...momenten.values()].filter(m => m.id === id).sort((a, b) => a.t - b.t);
        plek.innerHTML = lijst.length ? `<div class="kop"><h2>Jouw momenten</h2><a href="#/momenten">Alle momenten</a></div>
            <ul class="moment-lijst">${lijst.map(m => rij(m, true)).join('')}</ul>` : '';
        plek.hidden = !lijst.length;
    }
    S.op('getekend', r => { if (r.soort === 'nummer') nummer(r.id); });
});
