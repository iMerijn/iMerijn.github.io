// ── Songtekst uit een bestand ─────────────────────────────────────────────────
// Gedeeld door Slopify (uploaden) en Beheer. Leest .txt, .lrc, .srt en .vtt en
// geeft tekst terug zoals de karaoke hem wil: één regel per zin, met [mm:ss.xx]
// ervoor als het bestand tijden heeft.
(function () {
    'use strict';

    const MAX = 10000;                         // zelfde grens als in database.rules.json

    const stempel = t => `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]`;

    // Ondertiteling (.srt of .vtt): blokjes met "00:01:02,500 --> 00:01:05,000"
    function uitOndertitels(tekst) {
        const TIJD = /(?:(\d+):)?(\d+):(\d+[.,]\d+)\s*-->/;
        const blokken = [];
        tekst.split(/\n\s*\n/).forEach(blok => {
            const regels = blok.split('\n').map(r => r.trim());
            const i = regels.findIndex(r => TIJD.test(r));
            if (i < 0) return;
            const m = regels[i].match(TIJD);
            const zin = regels.slice(i + 1).map(r => r.replace(/<[^>]*>|♪/g, '').trim()).filter(Boolean);
            if (zin.length) blokken.push({ t: (m[1] || 0) * 3600 + m[2] * 60 + parseFloat(m[3].replace(',', '.')), zin });
        });

        // Schuift de tekst door (vorige, huidige en volgende regel samen in beeld)? Dan
        // telt per blok alleen wat nieuw is, en zeggen de tijden niks over de zang.
        const overlap = (a, b) => {
            let n = Math.min(a.length, b.length);
            while (n && a.slice(-n).join('\n') !== b.slice(0, n).join('\n')) n--;
            return n;
        };
        const schuift = blokken.some((b, i) => i && b.zin.length > 1 && overlap(blokken[i - 1].zin, b.zin));
        return schuift
            ? blokken.flatMap((b, i) => b.zin.slice(i ? overlap(blokken[i - 1].zin, b.zin) : 0)).join('\n')
            : blokken.map(b => `${stempel(b.t)} ${b.zin.join(' ')}`).join('\n');
    }

    // LRC: infotags ([ar:...]) eruit, en regels met meerdere tijden uitschrijven
    function uitLrc(tekst) {
        const uit = [];
        tekst.split('\n').forEach(regel => {
            const tijden = [...regel.matchAll(/\[(\d+):(\d+(?:[.,:]\d+)?)\]/g)];
            const zin = regel.replace(/\[[^\]]*\]|<\d+:[^>]*>/g, '').trim();
            if (zin) tijden.forEach(m => uit.push({ t: m[1] * 60 + parseFloat(m[2].replace(/[,:]/, '.')), zin }));
        });
        return uit.sort((a, b) => a.t - b.t).map(r => `${stempel(r.t)} ${r.zin}`).join('\n');
    }

    window.leesSongtekstBestand = async function (bestand) {
        if (!/\.(txt|lrc|srt|vtt)$/i.test(bestand.name)) throw new Error('Kies een .txt-, .lrc-, .srt- of .vtt-bestand.');
        if (bestand.size > 200 * 1024) throw new Error('Dit bestand is te groot voor een songtekst.');
        const bytes = await bestand.arrayBuffer();
        let tekst;
        try { tekst = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
        catch (e) { tekst = new TextDecoder('windows-1252').decode(bytes); }     // oude Windows-bestanden
        tekst = tekst.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim();

        if (/-->/.test(tekst)) tekst = uitOndertitels(tekst);
        else if (/^\s*\[\d+:\d+/m.test(tekst)) tekst = uitLrc(tekst);

        if (!tekst) throw new Error('Er staat geen songtekst in dit bestand.');
        if (tekst.length > MAX) throw new Error(`Deze songtekst is te lang (max ${MAX.toLocaleString('nl-NL')} tekens).`);
        return { tekst, metTijd: /^\[\d+:/.test(tekst) };
    };
})();
