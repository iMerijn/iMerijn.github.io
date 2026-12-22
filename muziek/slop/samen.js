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
