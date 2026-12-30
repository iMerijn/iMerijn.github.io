// Eén korte route door de zes spellen. Dezelfde selectie voor iedereen in Nederland.
// Alleen afgeronde spellen tellen. Er zijn geen extra punten of luisterbeurten.
Slopify.module('dagtrio', S => {
    const { $, esc } = S;
    const spellen = ['zin', 'echt', 'raad', 'gotchi', 'bingo', 'koebelheld'];
    const spel = id => S.functies.find(f => f.id === id);
    const eenDag = 86400000;
    const terug = (dag, n) => new Date(Date.parse(dag) - n * eenDag).toISOString().slice(0, 10);
    const vandaag = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Amsterdam' }).format(new Date());
    const weekdag = new Intl.DateTimeFormat('nl-NL', { weekday: 'short', timeZone: 'UTC' });
    const lang = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' });

    function opdracht(dag) {
        const nr = Math.floor(Date.parse(dag) / eenDag);
        // Eén taalspel, één herkennings- of geheugenspel en één muziekspel.
        const groep = [spellen[nr % 2], spellen[2 + (Math.floor(nr / 2) % 2)], spellen[4 + (Math.floor(nr / 4) % 2)]];
        return groep.slice(nr % 3).concat(groep.slice(0, nr % 3));
    }

    const lees = () => {
        const dagen = S.lees('spelweek', {});
        return dagen && typeof dagen === 'object' && !Array.isArray(dagen) ? dagen : {};
    };
    let dagen = lees();
    const nieuw = lijst => (Array.isArray(lijst) ? lijst : []).filter(id => spellen.includes(id));
    function gespeeld(dag) {
        const laatst = S.staat.speldag;
        return [...new Set([...nieuw(dagen[dag]), ...nieuw(laatst?.datum === dag ? laatst.gespeeld : [])])];
    }

    S.op('speeldag', dag => {
        const opgeslagen = lees();
        const bij = {};
        for (let i = 0; i < 7; i++) {
            const d = terug(dag, i);
            const alle = [...new Set([...gespeeld(d), ...nieuw(opgeslagen[d])])];
            if (alle.length) bij[d] = alle;
        }
        dagen = bij;
        S.bewaar('spelweek', dagen);
    });

    function stand(dag) {
        const gedaan = gespeeld(dag), taken = opdracht(dag);
        const nog = taken.filter(id => !gedaan.includes(id));
        return { gedaan, taken, nog, aantal: 3 - nog.length };
    }

    S.ACTIES['trio-start'] = knop => {
        const id = knop.dataset.spel;
        if (!spellen.includes(id)) return;
        if ($('slopvenster').open) S.sluitVenster();
        S.ACTIES['k-' + id]?.();
    };

    // Ook beschikbaar vanuit de uitslag, zonder de volgende ronde vanzelf te starten.
    S.trioVervolg = (el, id) => {
        const { taken, nog, aantal } = stand(vandaag());
        if (!taken.includes(id) || el.querySelector('.trio-vervolg')) return;
        const volgende = nog[0] && spel(nog[0]);
        el.insertAdjacentHTML('beforeend', volgende
            ? `<div class="trio-vervolg"><span>Dagtrio · ${aantal}/3</span>
                <button class="btn-stil" data-actie="trio-start" data-spel="${volgende.id}">Verder met ${esc(volgende.naam)} →</button></div>`
            : '<p class="trio-vervolg" role="status">🏆 Dagtrio compleet. Morgen staan er drie nieuwe opdrachten klaar.</p>');
    };

    function maakWeek(dag) {
        let klaar = 0;
        const lijst = Array.from({ length: 7 }, (_, i) => {
            const d = terug(dag, 6 - i);
            const { aantal } = stand(d);
            if (aantal === 3) klaar++;
            const datum = new Date(d);
            return `<li class="${aantal === 3 ? 'vol' : ''}" ${i === 6 ? 'aria-current="date"' : ''} title="${lang.format(datum)}">
                <span>${weekdag.format(datum)}</span><strong>${aantal}/3</strong></li>`;
        });
        return `<summary>Speelweek · ${klaar} van 7 trio’s compleet</summary>
            <ol class="trio-week">${lijst.join('')}</ol>
            <p>Elke dag om middernacht komt er een nieuw trio. Je speelweek blijft op dit apparaat.</p>`;
    }

    function toon() {
        const plek = $('dagtrio');
        if (!plek || !spellen.every(spel)) return;
        const dag = vandaag();
        const data = JSON.stringify([dag, ...Array.from({ length: 7 }, (_, i) => gespeeld(terug(dag, i)))]);
        if (plek.dataset.stand === data) return;
        plek.dataset.stand = data;
        const { gedaan, taken, aantal } = stand(dag);
        const open = plek.querySelector('details')?.open || S.route().id === 'spel/trio';
        plek.innerHTML = `<div class="trio-kop"><h2>${aantal === 3 ? '🏆 Dagtrio compleet' : 'Dagtrio'}</h2>
                <strong aria-label="${aantal} van de 3 gehaald">${aantal}/3</strong></div>
            <div class="trio-keuze">${taken.map(id => {
                const f = spel(id), klaar = gedaan.includes(id);
                return `<button type="button" class="${klaar ? 'klaar' : ''}" data-actie="trio-start" data-spel="${id}">
                    <b aria-hidden="true">${klaar ? '✓' : f.emoji}</b>
                    <span>${esc(f.naam)}${klaar ? '<small class="onzichtbaar"> voltooid</small>' : ''}</span></button>`;
            }).join('')}</div>
            <details ${open ? 'open' : ''}>${maakWeek(dag)}</details>`;
    }
    S.op('spelstatus', toon);
    window.addEventListener('storage', e => {
        if (e.key === 'slopify_spelweek' || e.key === null) {
            dagen = lees();
            toon();
        }
    });
    let dag = vandaag();
    setInterval(() => {
        if (!document.hidden && $('dagtrio') && dag !== vandaag()) { dag = vandaag(); S.ververs(); }
    }, 30000);
});
