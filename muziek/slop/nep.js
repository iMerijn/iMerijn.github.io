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
