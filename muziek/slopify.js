// ── Slopify 🎧 ────────────────────────────────────────────────────────────────
// Alles achter /muziek. In het kort:
//   nummers.json            de goedgekeurde nummers (bron, aangevuld door Beheer)
//   artiesten.json          profielfoto's van artiesten (te wijzigen in Beheer)
//   Cloudinary              audio en hoezen van ingestuurde nummers
//   Firebase pending_songs  ingestuurd, wacht op goedkeuring in Beheer
//   Firebase muziek_stats   aantal keer geluisterd en hartjes per nummer
//   IndexedDB               eigen uploads, zodat je ze meteen kunt luisteren
//   localStorage            hartjes, volume, premium en de cijfers voor Wrapped
(function () {
    'use strict';

    const FIREBASE_CONFIG = {
        apiKey:            'AIzaSyDeH8CLVTQBedgLrKNU3cvrpjs7J2eAL4o',
        authDomain:        'dnssec-quotes.firebaseapp.com',
        databaseURL:       'https://dnssec-quotes-default-rtdb.europe-west1.firebasedatabase.app',
        projectId:         'dnssec-quotes',
        storageBucket:     'dnssec-quotes.firebasestorage.app',
        messagingSenderId: '40756484574',
        appId:             '1:40756484574:web:95655704564cfac23d654f',
    };

    // Geen Firebase (geblokkeerd, offline)? Dan werkt de speler gewoon door.
    let db = null;
    try { firebase.initializeApp(FIREBASE_CONFIG); db = firebase.database(); }
    catch (e) { console.warn('Slopify: Firebase niet beschikbaar', e); }

    // Op je eigen computer tellen we niet mee, anders vervuilt testen de echte cijfers
    const proef = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

    // ── Aansluitpunten voor de Slopkelder (muziek/slop/) ─────────────────────
    // Modules luisteren met Slopify.op('beurt', fn) en krijgen het via meld() te horen.
    const luisteraars = {};
    const PAGINAS = {};                        // eigen pagina's: soort -> tekenfunctie
    let tussenstuk  = null;                    // mag tussen twee nummers komen (radio)
    let demping     = 1;                       // tijdelijk zachter, los van de volumeknop
    let extraTempo  = 1;                       // bovenop het effect, voor dit nummer
    function meld(wat, ...rest) {
        (luisteraars[wat] || []).forEach(fn => { try { fn(...rest); } catch (e) { console.error('Slopkelder:', e); } });
    }

    // ── Hulpjes ──────────────────────────────────────────────────────────────
    const $  = id => document.getElementById(id);
    const $$ = sel => Array.from(document.querySelectorAll(sel));
    const rustig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const vinger = window.matchMedia('(pointer: coarse)').matches;
    const kies = lijst => lijst[Math.floor(Math.random() * lijst.length)];
    const klem = (n, min, max) => Math.min(max, Math.max(min, n));

    function esc(tekst) {
        return String(tekst == null ? '' : tekst)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    // Vast getal per tekst, zodat grapjes en hoezen niet bij elke klik veranderen
    function hash(tekst) {
        let h = 2166136261;
        for (const c of String(tekst)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
        return h >>> 0;
    }

    function tijd(sec) {
        if (!isFinite(sec) || sec < 0) sec = 0;
        return Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
    }

    const meervoud = (n, een, meer) => `${n.toLocaleString('nl-NL')} ${n === 1 ? een : meer}`;

    function lees(sleutel, standaard) {
        try { const v = JSON.parse(localStorage.getItem('slopify_' + sleutel)); return v == null ? standaard : v; }
        catch (e) { return standaard; }
    }
    function bewaar(sleutel, waarde) {
        try { localStorage.setItem('slopify_' + sleutel, JSON.stringify(waarde)); return true; } catch (e) { return false; }
    }

    // Alleen bestanden van onszelf of van Cloudinary
    function veiligeUrl(url) {
        url = String(url || '');
        return /^\/(?!\/)/.test(url) || url.startsWith('https://res.cloudinary.com/') || url.startsWith('blob:') || url.startsWith('data:image/') ? url : '';
    }

    const IC = {
        play:    '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.500 3.640A1 1 0 0 0 7 4.500Z"/></svg>',
        pauze:   '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" rx="1.500"/><rect x="14" y="4" width="5" height="16" rx="1.500"/></svg>',
        vorige:  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5" width="3" height="14" rx="1"/><path d="M20 6v12a1 1 0 0 1-1.550.830l-9-6a1 1 0 0 1 0-1.660l9-6A1 1 0 0 1 20 6Z"/></svg>',
        volgende:'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="17" y="5" width="3" height="14" rx="1"/><path d="M4 6v12a1 1 0 0 0 1.550.830l9-6a1 1 0 0 0 0-1.660l-9-6A1 1 0 0 0 4 6Z"/></svg>',
        shuffle: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M3 7h3.500c2 0 3.300 1 4.300 2.600l2.400 4.800c1 1.600 2.300 2.600 4.300 2.600H21M3 17h3.500c1.500 0 2.600-.6 3.500-1.500M14 8.500C14.900 7.600 16 7 17.500 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',
        herhaal: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3"/></svg>',
        meer:    '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
        rij:     '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round"><path d="M4 6h16M4 12h10M4 18h10M17 14.500v5l4-2.500z"/></svg>',
        hart:    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500S3.500 15.500 3.500 9.300A4.800 4.800 0 0 1 12 6.300a4.800 4.800 0 0 1 8.500 3c0 6.200-8.500 11.200-8.500 11.200Z" stroke-linejoin="round"/></svg>',
        eq:      '<span class="eq" role="img" aria-label="Speelt nu"><i></i><i></i><i></i></span>',
    };

    const GENRES = ['Smartlap', 'Hardstyle', 'Levenslied', 'Happy hardcore', 'Kantoorhouse', 'Carnaval', 'Drill', 'Boze metal',
        'Zeemansgezang', 'Lift-jazz', 'Reggae voor op de tractor', 'Musical over spreadsheets', 'Kinderliedje (dreigend)', 'Onbestemd'];

    // ── Hoezen ───────────────────────────────────────────────────────────────
    const KLEUREN = [['#f42525', '#f3a016'], ['#3d3df5', '#11d4d4'], ['#f425f4', '#3d3df5'], ['#17a35a', '#d9e021'],
        ['#ff9f1c', '#f425a0'], ['#11a4d4', '#17cf6a'], ['#7b2ff7', '#f107a3'], ['#1a1a1a', '#e74c3c']];
    const HOES_EMOJI = ['🤖', '🎺', '🦆', '🧀', '🪩', '🐸', '🛸', '🥪', '🎹', '🧄', '🦾', '🐄', '🚜', '🧦', '🪗', '🦞', '📠', '🥴'];

    const verloop = zaad => {
        const [a, b] = KLEUREN[hash(zaad) % KLEUREN.length];
        return `linear-gradient(${hash(zaad + 'x') % 360}deg, ${a}, ${b})`;
    };

    // Zelfgemaakte hoes: een plaatje met te veel emoji's, precies zoals AI het zou doen
    function maakHoes(zaad, emoji) {
        const c = document.createElement('canvas');
        c.width = c.height = 500;
        const x = c.getContext('2d');
        let h = hash(zaad);
        const r = () => (h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0) / 4294967296;
        const [a, b] = KLEUREN[hash(zaad) % KLEUREN.length];
        const g = x.createLinearGradient(0, 0, 500 * r(), 500);
        g.addColorStop(0, a); g.addColorStop(1, b);
        x.fillStyle = g; x.fillRect(0, 0, 500, 500);
        x.textAlign = 'center'; x.textBaseline = 'middle';
        emoji = emoji || HOES_EMOJI[hash(zaad + 'e') % HOES_EMOJI.length];
        for (let i = 0; i < 9; i++) {
            x.save();
            x.globalAlpha = 0.35;
            x.translate(r() * 500, r() * 500); x.rotate((r() - 0.5) * 2);
            x.font = `${40 + r() * 70}px sans-serif`;
            x.fillText(emoji, 0, 0);
            x.restore();
        }
        x.translate(250, 262); x.rotate((r() - 0.5) * 0.5);
        x.font = '250px sans-serif';
        x.fillText(emoji, 0, 0);
        return c.toDataURL('image/jpeg', 0.85);
    }

    const hoesCache = {};
    function hoes(n) {
        return veiligeUrl(n.cover) || (hoesCache[n.id] = hoesCache[n.id] || maakHoes(n.id + n.titel));
    }

    // Een hoes op maat scheelt veel laden: Cloudinary verkleint hem en kiest het zuinigste
    // formaat. Lukt dat niet, dan pakt de browser het origineel uit data-vol.
    let verkleinen = true;
    function maat(url, px) {
        const m = verkleinen && url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(v\d+\/.+)$/);
        return m ? `${m[1]}c_fill,w_${px},h_${px},q_auto,f_auto/${m[2]}` : url;
    }
    const plaat = (url, px, rest) => `<img src="${esc(maat(url, px))}"${maat(url, px) !== url ? ` data-vol="${esc(url)}"` : ''} width="${px}" height="${px}" decoding="async" ${rest || ''}>`;
    document.addEventListener('error', e => {
        const vol = e.target.tagName === 'IMG' && e.target.dataset.vol;
        if (!vol) return;
        if (navigator.onLine) verkleinen = false;
        delete e.target.dataset.vol;
        e.target.src = vol;
    }, true);

    // ── Gegevens ─────────────────────────────────────────────────────────────
    let online  = [];                          // uit nummers.json
    let fotos   = new Map();                   // profielfoto's uit artiesten.json
    let lokaal  = [];                          // eigen uploads (IndexedDB)
    let stats   = null;                        // muziek_stats, null = niet beschikbaar
    let hartjes = lees('hartjes', {});
    let premium = lees('premium', false);
    let dj      = lees('dj', false);
    let gehoord = Object.assign({ keer: {}, sec: {}, uren: {}, sinds: Date.now() }, lees('gehoord', {}));

    const alle  = () => online.concat(lokaal);
    const vind  = id => alle().find(n => n.id === id);
    const stat  = (id, wat) => (stats && stats[id] && stats[id][wat]) || 0;
    const nieuwsteEerst = (a, b) => (b.toegevoegd || 0) - (a.toegevoegd || 0);

    function schoon(n) {
        return {
            id: String(n.id), bron: n.bron || null,
            titel: String(n.titel || 'Naamloos'), artiest: String(n.artiest || 'Onbekend'),
            genre: String(n.genre || 'Onbestemd'), slop: klem(Number(n.slop) || 0, 0, 100),
            duur: Number(n.duur) || 0, audio: veiligeUrl(n.audio), cover: veiligeUrl(n.cover),
            canvas: veiligeUrl(n.canvas), tekst: String(n.tekst || ''), tekstBron: String(n.tekstBron || ''),
            toegevoegd: typeof n.toegevoegd === 'number' ? n.toegevoegd : Date.parse(n.toegevoegd) || 0,
        };
    }

    async function laadOnline() {
        const foto = fetch('/muziek/artiesten.json', { cache: 'no-cache' }).then(r => r.ok ? r.json() : {}).catch(() => ({}));
        const r = await fetch('/muziek/nummers.json', { cache: 'no-cache' });
        if (!r.ok) throw new Error('nummers.json niet bereikbaar');
        const lijst = (await r.json()).map(schoon).filter(n => n.audio);
        // Zonder foto (of als het bestand stuk is) krijgt een artiest een gegenereerd portret
        fotos = new Map(Object.entries(await foto || {}).map(([k, a]) => [k, veiligeUrl(a && (a.foto || a.standaard))]).filter(f => f[1]));
        online = lijst;
    }

    // ── IndexedDB voor eigen uploads ─────────────────────────────────────────
    const idb = {
        open() {
            return this.p = this.p || new Promise((ok, fout) => {
                const v = indexedDB.open('slopify', 1);
                v.onupgradeneeded = () => v.result.createObjectStore('uploads', { keyPath: 'id' });
                v.onsuccess = () => ok(v.result);
                v.onerror = () => fout(v.error);
            });
        },
        async doe(modus, fn) {
            const d = await this.open();
            return new Promise((ok, fout) => {
                const t = d.transaction('uploads', modus), v = fn(t.objectStore('uploads'));
                t.oncomplete = () => ok(v.result);
                t.onerror = t.onabort = () => fout(t.error);
            });
        },
        alles()   { return this.doe('readonly',  s => s.getAll()); },
        zet(rij)  { return this.doe('readwrite', s => s.put(rij)); },
        weg(id)   { return this.doe('readwrite', s => s.delete(id)); },
    };

    let rijen = [];                            // ruwe IndexedDB-rijen, met de bestanden erin
    const blobUrls = {};

    async function laadLokaal() {
        try { rijen = await idb.alles(); } catch (e) { rijen = []; }

        // Goedgekeurd en online? Dan is de eigen kopie niet meer nodig.
        for (const rij of rijen.filter(r => r.bron && online.some(n => n.bron === r.bron))) {
            const nieuw = online.find(n => n.bron === rij.bron);
            if (hartjes[rij.id]) { hartjes[nieuw.id] = true; delete hartjes[rij.id]; bewaar('hartjes', hartjes); }
            if (huidig && huidig.id === rij.id) continue;      // speelt nu, ruimen we de volgende keer op
            await idb.weg(rij.id).catch(() => {});
            rijen = rijen.filter(r => r !== rij);
        }
        lokaal = rijen.map(rij => {
            blobUrls[rij.id] = blobUrls[rij.id] || URL.createObjectURL(rij.bestand);
            return Object.assign(schoon({ ...rij, audio: blobUrls[rij.id] }), { eigen: true, status: rij.status });
        });
    }

    // Wat vond de beheerder ervan?
    async function checkIngestuurd() {
        if (!db) return;
        for (const rij of rijen.filter(r => r.bron && r.status !== 'afgekeurd')) {
            try {
                const s = (await db.ref(`pending_songs/${rij.bron}/status`).once('value')).val();
                const status = s === 'rejected' ? 'afgekeurd' : s === 'approved' ? 'goedgekeurd' : 'wacht';
                if (status !== rij.status) {
                    rij.status = status;
                    await idb.zet(rij);
                    const n = lokaal.find(l => l.id === rij.id);
                    if (n) n.status = status;
                    teken();
                }
            } catch (e) { return; }
        }
    }

    const STATUS = {
        lokaal:      '🏠 Alleen voor jou',
        wacht:       '⏳ Wacht op goedkeuring',
        goedgekeurd: '✅ Goedgekeurd, komt eraan',
        afgekeurd:   '🗑️ Afgekeurd, je was je tijd vooruit',
    };

    // ── Playlists ────────────────────────────────────────────────────────────
    const LIJSTEN = [
        { id: 'alles',    emoji: '🔥', naam: 'Alle bangers',            uitleg: 'Kwaliteit niet gegarandeerd. Kwantiteit ook niet.', haal: () => alle().sort(nieuwsteEerst) },
        { id: 'geliked',  emoji: '❤️', naam: 'Geliefde ellende',        uitleg: 'Alles wat jij een hartje gaf. Dat blijft onder ons.', haal: () => alle().filter(n => hartjes[n.id]) },
        { id: 'uploads',  emoji: '🎤', naam: 'Mijn uploads',            uitleg: 'Jouw bijdrage aan het verval van de muziekindustrie.', haal: () => lokaal.slice().sort(nieuwsteEerst) },
        { id: 'recent',   emoji: '👣', naam: 'Onlangs geluisterd',      uitleg: 'Het spoor dat je achterliet. Alleen jij ziet het.', haal: () => (gehoord.recent || []).map(vind).filter(Boolean) },
        { id: 'top',      emoji: '🏆', naam: 'Top 50 van kantoor',      uitleg: 'Meest beluisterd, vrijwillig of via de speaker.', haal: () => online.slice().sort((a, b) => stat(b.id, 'plays') - stat(a.id, 'plays')).slice(0, 50) },
        { id: 'vers',     emoji: '♨️', naam: 'Vers uit de magnetron',   uitleg: 'De tien nieuwste. Pas op, heet.', haal: () => alle().sort(nieuwsteEerst).slice(0, 10) },
        { id: 'meezing',  emoji: '🎙️', naam: 'Meeblèren',               uitleg: 'Nummers met songtekst. Doe de deur dicht.', haal: () => alle().filter(n => n.tekst) },
        { id: 'puur',     emoji: '🫠', naam: '90% slop of meer',        uitleg: 'Ongefilterd, onbewerkt, onverantwoord.', haal: () => alle().filter(n => n.slop >= 90).sort((a, b) => b.slop - a.slop) },
        { id: 'dobbel',   emoji: '🎲', naam: 'Mix van de dag',          uitleg: 'Zorgvuldig samengesteld door een dobbelsteen.', haal: () => { const d = new Date().toDateString(); return alle().sort((a, b) => hash(d + a.id) - hash(d + b.id)); } },
    ];
    const vindLijst = id => LIJSTEN.find(l => l.id === id);

    // ── Nepreclame ───────────────────────────────────────────────────────────
    const RECLAMES = [
        ['⌚', "Lars' Horloges & Zo", 'Staan gegarandeerd twee keer per dag goed.'],
        ['🔐', 'DNSSEC Deluxe', 'Nu met extra SEC. Vraag niet wat het doet, dat weet niemand.'],
        ['🖐️', 'Handen van AI', 'Zeven vingers voor de prijs van vijf. Op is op.'],
        ['🔥', 'Tweedehands videokaart te koop', 'Heeft alleen maar smartlappen gegenereerd. Ophalen in Venlo.'],
        ['🥫', 'Slop in blik', 'De smaak van content, nu ook als maaltijd.'],
        ['🧘', 'Mindfulness voor chatbots', 'Adem in. Hallucineer uit.'],
        ['🪜', 'Carrièreladder, 3 treden', 'De bovenste is alleen voor intern gebruik.'],
        ['☕', 'Koffie zonder koffie', 'Voor vergaderingen zonder inhoud.'],
        ['🖨️', 'Printerfluisteraar aan huis', 'Hij komt langs, luistert, en zegt dat het aan de driver ligt.'],
        ['🧦', 'De Tweede Sok', 'Abonnement op precies de sok die je kwijt bent.'],
        ['🔌', 'Verlengsnoer Pro Max', 'Nu nog langer. Je kunt er zelf ook niet meer bij.'],
        ['🪑', 'Ergonomische kruk', 'Zit niet lekker, maar wel verantwoord.'],
        ['📎', 'Paperclip as a Service', 'Vanaf € 9 per maand, per hoek van het papier.'],
        ['🐌', 'Snelle Bezorging BV', 'Morgen in huis. Welke morgen kiezen wij.'],
        ['🧊', 'Warme IJsblokjes', 'Voor wie van drinken op kamertemperatuur houdt.'],
        ['🚪', 'Deur met pushmelding', 'Er staat iemand. Er stond iemand. Er staat niemand meer.'],
        ['🥄', 'Slimme lepel', 'Verbind met wifi om te kunnen roeren.'],
        ['📅', 'Meeting over de meeting', 'Boek nu en krijg er een follow-up bij.'],
    ];
    const reclame = kies(RECLAMES);
    let reclameWeg = false;

    // ── Weergave ─────────────────────────────────────────────────────────────
    let zoekterm = '';
    let sortering = 'nieuw';

    function route() {
        const [pad, vraag] = location.hash.slice(1).split('?');
        const [, soort, ...rest] = pad.split('/');
        let id = rest.join('/');
        try { id = decodeURIComponent(id); } catch (e) {}
        if (soort === 'lijst'  && vindLijst(id)) return { soort, id };
        if (soort === 'nummer' && vind(id))      return { soort, id, vanaf: Math.max(0, parseInt(new URLSearchParams(vraag).get('t'), 10) || 0) };
        if (soort === 'artiest' && vanArtiest(id).length) return { soort, id };
        if (Object.prototype.hasOwnProperty.call(PAGINAS, soort)) return { soort, id };
        return { soort: 'home' };
    }

    // ── Begroeting: elk bezoek een andere ────────────────────────────────────
    // Een opening plus een bijnaam. Veel ervan komt van de Quotes-pagina. Iets
    // toevoegen? Zet het er gewoon bij. {x} is de plek voor de bijnaam.
    // Je spreekt er een persoon mee aan, dus kies iets wat iemand kan zijn.
    const DAGDEEL = '';                        // leeg = Goedemorgen, Goedemiddag, ...
    const OPENINGEN = [DAGDEEL, DAGDEEL, DAGDEEL, DAGDEEL, DAGDEEL,
        'Hi {x},', 'Yusu, {x}', 'Aha oke, {x}', 'Spannend, {x}!', 'Happy larping, {x}!', 'Think before you larp, {x}',
        'Keep on pushing, {x}! 🚀', 'Thanks for touching base, {x}', 'Je staat weer op groen, {x}!', 'Houston, we hebben een {x}',
        'Even inchecken, {x}', 'Even intunen, {x}', 'Ben je daar weer, {x}?'];
    const BIJNAMEN = [
        // van de Quotes-pagina
        'tech-wizard', 'larper', 'mister GitHub', 'Valentino Rossi', 'marathonloper', 'enthousiaste jonge hond', 'detective',
        'grote banaan', 'quickfixer', 'D·L·A’er', 'Personal Commercial Advisor', 'Product Data Automation Specialist',
        'bierhalende stagiair', 'account manager in siesta', 'wandelende customer journey', 'data driven kanjer',
        'prime example', 'Houdini', 'loyale hond', 'key meeting',
        // huisgemaakt
        'slopkop', 'slopliefhebber', 'smaakvolle ziel', 'prompt-engineer', 'gebruiker nummer 1',
    ];

    // Trekt een kaart van een geschudde stapel, zodat alles aan de beurt komt voordat
    // er iets terugkomt. De stapel blijft bewaard tussen bezoeken.
    function trek(naam, kaarten) {
        let stapel = lees(naam, []);
        stapel = Array.isArray(stapel) ? stapel.filter(k => kaarten.includes(k)) : [];
        if (!stapel.length) {
            const vorige = lees(naam + '_vorige', null);
            stapel = hussel(kaarten);
            if (stapel[stapel.length - 1] === vorige) stapel.reverse();
        }
        const kaart = stapel.pop();
        bewaar(naam, stapel);
        bewaar(naam + '_vorige', kaart);
        return kaart;
    }

    let groet = '';
    function nieuweGroet() {
        const u = new Date().getHours();
        const dagdeel = (u < 6 ? 'Ga slapen' : u < 12 ? 'Goedemorgen' : u < 18 ? 'Goedemiddag' : 'Goedenavond') + ', {x}';
        groet = (trek('openingen', OPENINGEN) || dagdeel).replace('{x}', () => trek('bijnamen', BIJNAMEN));
    }

    // ── Artiesten: elke naam krijgt vanzelf een pagina ───────────────────────
    // De biografie is verzonnen, maar blijft per artiest steeds dezelfde. Zelf een
    // biografie schrijven? Zet hem hier neer, met de naam in kleine letters.
    const BIOGRAFIEEN = {
        'dj svenomenal': [
            'DJ Svenomenal brak door op een dinsdagmiddag, met drie nummers binnen tien seconden. De muziekwereld was er niet op voorbereid. De rest van de afdeling ook niet.',
            'Het oeuvre gaat over de grote thema’s van het leven: momentum behouden, de loop sluiten en even snel op een Teams call springen. Critici spreken van een eerlijk geluid. Vooral omdat de meeste zinnen letterlijk op kantoor zijn gezegd.',
            'DJ Svenomenal schrijft alles zelf, op de tekst, de muziek en de zang na.',
        ],
        'gemini ft. lars': [
            'Een samenwerking die niemand zag aankomen, en Lars al helemaal niet. Gemini leverde de stem, de band en de productie. Lars leverde zijn naam.',
            'Het debuut werd in één take opgenomen, omdat de gratis credits op waren. Sindsdien geldt het duo als de grondlegger van de larpcore, een genre met precies één nummer.',
            'Over een tweede single wordt nog onderhandeld. Door Gemini, met zichzelf.',
        ],
        'sjonnie slop': [
            'Sjonnie Slop komt uit Slopperveen, een dorp dat op geen enkele kaart staat. Volgens Sjonnie ligt dat aan de kaart.',
            'Jarenlang zat hij op de vrachtwagen, raam open, radio hard. Tot op een bruiloft de zanger uitviel en Sjonnie zei dat hij best één liedje wilde doen. Die microfoon heeft hij nooit teruggegeven.',
            'Op zijn persfoto kijkt hij alsof de tap net dicht is. Volgens de fotograaf was dit de vrolijke.',
            'Kleine onderwerpen bestaan voor hem niet. Een nep-Rolex bezingt hij alsof er iemand is overleden, en tijdens de opnames over DNSSEC moest hij even gaan zitten. Dat de zaal tranen in de ogen heeft, ziet hij als ontroering. Niemand heeft hem ooit verteld hoe het echt zit. Laat dat alsjeblieft zo.',
        ],
    };
    // Artiesten met een eigen verhaal. Hun foto staat in artiesten.json en is te wijzigen in Beheer.
    const STERREN = {
        'sjonnie slop': {
            chips: ['54 jaar', 'Slopperveen'],
            kreet: ['Sjonnie is d’r!', 'Zo komt hij op. Ook bij de bakker.'],
            eisen: [
                ['🧥', 'Eén stevige kledinghanger', 'Voor het bordeauxrode colbert. Het glimt uit zichzelf, dus niet poetsen.'],
                ['💇', 'Een eigen stopcontact voor de föhn', 'De grijze mat moet wapperen, ook binnen. De snor mag meeliften.'],
                ['👔', 'Niemand die een knoopje dichtdoet', 'Het zwarte overhemd hoort zo ver open. Het borsthaar is onderdeel van de act.'],
                ['🕶️', 'Iemand die waarschuwt voor afstapjes', 'De getinte bril gaat niet af. Ook niet in het donker.'],
                ['📿', 'Geen vragen over de gouden ketting', 'Hij is van goud. Dat zei de man op de markt zelf.'],
                ['🚛', 'Achttien meter parkeerruimte', 'Hij komt tegenwoordig met de Opel, maar het gaat om het gevoel.'],
            ],
            slot: ['Zo. Bier.', 'Sjonnies volledige nabespreking, na elke laatste klap'],
        },
    };
    const ster = naam => Object.prototype.hasOwnProperty.call(STERREN, sleutel(naam)) ? STERREN[sleutel(naam)] : null;

    // Voor alle andere artiesten: uit elke rij één zin. {x} is de naam.
    const BIO_ZINNEN = [
        ['{x} werd ontdekt in een vergadering die ook een mailtje had kunnen zijn.',
         '{x} begon ooit met één prompt en een halfvolle batterij.',
         'Weinig is bekend over het vroege leven van {x}. De chatgeschiedenis is gewist.',
         'Al op jonge leeftijd wist {x}: hier hoef ik geen instrument voor te leren.'],
        ['De doorbraak kwam toen iemand vergat de speaker uit te zetten.',
         'Het debuut kreeg een staande ovatie, al stond iedereen al bij de koffieautomaat.',
         'Kenners noemen het werk "aanwezig" en "van een zekere lengte".',
         'De eerste optredens waren uitverkocht, want er waren vier stoelen.'],
        ['Het grootste voorbeeld blijft de printer op de tweede verdieping: altijd lawaai, zelden resultaat.',
         'Inspiratie komt uit het dagelijks leven, en anders uit de knop "opnieuw genereren".',
         'Op de vraag naar een diepere betekenis volgde een verwijzing naar de algemene voorwaarden.',
         'Repeteren gebeurt niet. "Dat haalt de ziel eruit", aldus het management.'],
        ['Op dit moment werkt {x} aan een dubbelalbum, of aan de voorraadlijst. Dat was niet helemaal duidelijk.',
         '{x} is te boeken voor bruiloften, partijen en kwartaalcijfers.',
         'Een akoestische versie wordt uitgesloten. Er is namelijk niks akoestisch aan.',
         'De autobiografie verschijnt zodra de tokens zijn bijgevuld.'],
    ];
    const PODIA = [
        ['De kantine', 'Tijdens de lunch, helaas'], ['Vergaderzaal 2', 'Tot 14.00 uur, daarna zit Finance er'],
        ['De parkeerplaats', 'Alleen staanplaatsen'], ['Naast de printer', 'Voorprogramma: een papierstoring'],
        ['Het magazijn, gangpad 7', 'Veiligheidsschoenen verplicht'], ['Een Teams call', 'Artiest staat op mute'],
        ['De koffiehoek', 'Zolang het bekertje vol is'], ['De lift', 'Intiem optreden, max. 6 personen'],
        ['De trampoline in de showroom', 'Publiek beweegt vanzelf mee'], ['Het fietsenhok', 'Akoestiek: matig'],
    ];
    const KAARTEN = ['Uitverkocht', 'Laatste 400 kaarten', 'Verplaatst naar een mailtje', 'Gratis, en nog plek', 'Wachtlijst: 1 persoon', 'Kaarten verplicht'];

    const sleutel    = naam => naam.trim().toLowerCase();
    const vanArtiest = naam => alle().filter(n => sleutel(n.artiest) === sleutel(naam)).sort(nieuwsteEerst);
    const artiestUrl = naam => '#/artiest/' + encodeURIComponent(naam.trim());
    function artiesten() {
        const telling = new Map();             // sleutel -> [naam zoals het nieuwste nummer hem schrijft, aantal]
        alle().sort(nieuwsteEerst).forEach(n => { const k = sleutel(n.artiest), a = telling.get(k); if (a) a[1]++; else telling.set(k, [n.artiest.trim(), 1]); });
        return [...telling.values()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'nl')).map(a => a[0]);
    }
    const portret    = naam => { if (fotos.has(sleutel(naam))) return fotos.get(sleutel(naam)); const k = 'artiest:' + sleutel(naam); return hoesCache[k] = hoesCache[k] || maakHoes(k); };

    function biografie(naam) {
        const k = sleutel(naam);
        if (Object.prototype.hasOwnProperty.call(BIOGRAFIEEN, k)) return BIOGRAFIEEN[k];
        const zin = BIO_ZINNEN.map((rij, i) => rij[hash(k + 'bio' + i) % rij.length].replace('{x}', () => naam));
        return [zin[0] + ' ' + zin[1], zin[2] + ' ' + zin[3]];
    }

    // Ongeveer om de week een optreden. Dag en zaal hangen aan de week, dus de
    // tour verandert niet bij elke klik en schuift vanzelf op.
    function tourdata(naam) {
        const nu = new Date(), uit = [];
        const maandag = new Date(nu.getFullYear(), nu.getMonth(), nu.getDate() - (nu.getDay() + 6) % 7);
        let vorige = -1;
        for (let w = 0; uit.length < 4 && w < 40; w++) {
            const week = new Date(maandag.getFullYear(), maandag.getMonth(), maandag.getDate() + w * 7);
            const h = hash(sleutel(naam) + week.toDateString());
            if (h % 5 < 2) continue;
            const dag = new Date(week.getFullYear(), week.getMonth(), week.getDate() + (h >>> 4) % 5);
            if (dag <= nu) continue;
            let zaal = (h >>> 8) % PODIA.length;
            if (uit.some(o => o.zaal === zaal) || zaal === vorige) zaal = PODIA.findIndex((p, i) => !uit.some(o => o.zaal === i));
            vorige = zaal;
            uit.push({ dag, zaal, kaarten: KAARTEN[(h >>> 14) % KAARTEN.length] });
        }
        return uit;
    }

    function tekenArtiest(id) {
        const nummers = vanArtiest(id), naam = nummers[0].artiest.trim();
        const plays = nummers.reduce((s, n) => s + stat(n.id, 'plays'), 0);
        const slop = Math.round(nummers.reduce((s, n) => s + n.slop, 0) / nummers.length);
        const anderen = artiesten().filter(a => sleutel(a) !== sleutel(naam)).slice(0, 6);
        const extra = ster(naam);
        $('inhoud').innerHTML = `
            <div class="detail-kop">
                ${plaat(portret(naam), 480, 'class="portret" alt=""')}
                <div>
                    <p class="regel">Artiest, geverifieerd door niemand</p>
                    <h1>${esc(naam)}</h1>
                    ${extra ? `<p class="kreet"><q>${esc(extra.kreet[0])}</q> <span>${esc(extra.kreet[1])}</span></p>` : ''}
                    <div class="chips">
                        ${extra ? extra.chips.map(c => `<span class="chip">${esc(c)}</span>`).join('') : ''}
                        <span class="chip">${meervoud(nummers.length, 'nummer', 'nummers')}</span>
                        <span class="chip">Gemiddeld ${slop}% slop</span>
                        ${plays ? `<span class="chip">${meervoud(plays, 'keer', 'keer')} beluisterd, waarvan ${Math.floor(plays / 3)} vrijwillig</span>` : ''}
                    </div>
                    <div class="knoppenrij">
                        <button class="btn-rainbow-border rainbow-border" data-actie="artiest-speel" data-naam="${esc(naam)}">Afspelen</button>
                    </div>
                </div>
            </div>
            <div class="kop"><h2>Het complete oeuvre</h2></div>
            ${nummerLijst(nummers, '')}
            <div class="twee artiest-info">
                <section>
                    <div class="kop"><h2>Biografie</h2></div>
                    <div class="bio">${biografie(naam).map(a => `<p>${esc(a)}</p>`).join('')}</div>
                </section>
                <section>
                    <div class="kop"><h2>Op tournee</h2></div>
                    <ul class="tour">${tourdata(naam).map(o => `<li>
                        <time datetime="${o.dag.getFullYear()}-${String(o.dag.getMonth() + 1).padStart(2, '0')}-${String(o.dag.getDate()).padStart(2, '0')}"><b>${o.dag.getDate()}</b>${o.dag.toLocaleDateString('nl-NL', { month: 'short' }).replace('.', '')}</time>
                        <div><strong>${esc(PODIA[o.zaal][0])}</strong><span>${esc(PODIA[o.zaal][1])}</span></div>
                        <span class="chip">${esc(o.kaarten)}</span></li>`).join('')}</ul>
                </section>
            </div>
            ${extra ? `<section class="eisen">
                <div class="kop"><h2>Eisen voor de kleedkamer</h2></div>
                <ul>${extra.eisen.map(e => `<li><span aria-hidden="true">${e[0]}</span><div><strong>${esc(e[1])}</strong><p>${esc(e[2])}</p></div></li>`).join('')}</ul>
            </section>` : ''}
            ${anderen.length ? `<section class="plank" style="margin-top:36px"><div class="kop"><h2>Fans hebben ook last van</h2></div>${artiestKaarten(anderen)}</section>` : ''}
            ${extra ? `<p class="slotwoord"><q>${esc(extra.slot[0])}</q><span>${esc(extra.slot[1])}</span></p>` : ''}`;
    }

    const artiestKaarten = namen => `<div class="artiesten">${namen.map(a => `<a class="artiest-kaart" href="${esc(artiestUrl(a))}">
        ${plaat(portret(a), 260, 'alt="" loading="lazy"')}<strong>${esc(a)}</strong><span>${meervoud(vanArtiest(a).length, 'nummer', 'nummers')}</span></a>`).join('')}</div>`;

    const lijstHoes = l => `<div class="lijst-hoes" style="background:${verloop(l.id + 'slop')}" aria-hidden="true">${l.emoji}</div>`;

    function hartKnop(n) {
        const aan = !!hartjes[n.id], aantal = stat(n.id, 'likes');
        return `<button class="hartje" data-hart="${esc(n.id)}" aria-pressed="${aan}" aria-label="${aan ? 'Hartje weghalen bij' : 'Hartje geven aan'} ${esc(n.titel)}">${IC.hart}${!n.eigen && aantal ? aantal : ''}</button>`;
    }

    const meerKnop = n => `<button class="nummer-meer" data-actie="meer" data-id="${esc(n.id)}" aria-haspopup="dialog" aria-label="Meer opties voor ${esc(n.titel)}">${IC.meer}</button>`;

    function nummerRij(n, i) {
        const nu = huidig && huidig.id === n.id;
        return `<li class="nummer ${nu ? 'speelt' : ''}${n.eigen || bewaard.has(n.id) ? '' : ' alleen-online'}" data-rij="${esc(n.id)}">
            <span class="nummer-rang" data-nr="${i + 1}">${nu ? IC.eq : i + 1}</span>
            <button class="nummer-hoes" data-speel="${esc(n.id)}" aria-label="${nu && speelt() ? 'Pauzeer' : 'Speel'} ${esc(n.titel)}">
                ${plaat(hoes(n), 120, 'alt="" loading="lazy"')}${nu && speelt() ? IC.pauze : IC.play}</button>
            <div class="nummer-naam">
                <a class="nummer-titel" href="#/nummer/${encodeURIComponent(n.id)}">${esc(n.titel)}</a>
                <div class="nummer-artiest">${n.eigen ? `${esc(STATUS[n.status] || '')} · ` : bewaard.has(n.id) ? '<span title="Offline bewaard" role="img" aria-label="Offline bewaard">📥</span> ' : ''}<a href="${esc(artiestUrl(n.artiest))}">${esc(n.artiest)}</a></div>
                ${treffer(n)}
            </div>
            <span class="nummer-klein genre">${esc(n.genre)}</span>
            <span class="nummer-klein slop" title="Slopgehalte">🫠 ${n.slop}%</span>
            <span>${hartKnop(n)}</span>
            <span class="nummer-klein rechts">${tijd(n.duur)}</span>
            ${meerKnop(n)}
        </li>`;
    }

    function nummerLijst(nummers, legeTekst) {
        return nummers.length
            ? `<ol class="nummers">${nummers.map(nummerRij).join('')}</ol>`
            : `<p class="leeg">${legeTekst}</p>`;
    }

    let eigenLinks = () => '';                 // eigen playlists, ingevuld door bieb.js
    function tekenZijbalk(r) {
        const n = alle().length;
        $('zijbalk').innerHTML = `
            <a class="logo" href="#/" id="logo"><span class="logo-icoon">${premium ? '👑' : '🎧'}</span>Slopify</a>
            ${LIJSTEN.map(l => `<a class="zij-link" href="#/lijst/${l.id}" ${r.id === l.id ? 'aria-current="page"' : ''}>
                <span aria-hidden="true">${l.emoji}</span>${esc(l.naam)}<span class="tel">${n ? l.haal().length : ''}</span></a>`).join('')}
            ${PAGINAS.momenten ? `<a class="zij-link" href="#/momenten" ${r.soort === 'momenten' ? 'aria-current="page"' : ''}><span aria-hidden="true">📌</span>Momenten<span class="tel" id="moment-tel"></span></a>` : ''}
            ${PAGINAS.offline ? `<a class="zij-link" href="#/offline" ${r.soort === 'offline' ? 'aria-current="page"' : ''}><span aria-hidden="true">📥</span>Offline<span class="tel">${bewaard.size || ''}</span></a>` : ''}
            ${eigenLinks(r)}
            <div class="zij-streep"></div>
            ${PAGINAS.kelder ? `<a class="zij-link" href="#/kelder" ${r.soort === 'kelder' ? 'aria-current="page"' : ''}><span aria-hidden="true">🕳️</span>Slopkelder<span class="tel" id="zij-munten"></span></a>` : ''}
            <button class="zij-link" data-actie="wrapped"><span aria-hidden="true">🎁</span>Slopify Wrapped</button>
            <button class="zij-link" data-actie="prompt"><span aria-hidden="true">🎰</span>Promptmachine</button>
            <button class="zij-link" data-actie="dj" aria-pressed="${dj}"><span aria-hidden="true">🤖</span>DJ Slop<span class="tel">${dj ? 'aan' : 'uit'}</span></button>
            <button class="zij-link" data-actie="premium"><span aria-hidden="true">👑</span>Premium${premium ? '<span class="tel">actief</span>' : ''}</button>`;
        meld('zijbalk');
    }

    // Zoeken let niet op hoofdletters, accenten of de volgorde van je woorden
    const plat = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘`]/g, "'").toLowerCase();
    const woorden = () => plat(zoekterm).split(/\s+/).filter(Boolean);
    const zoekCache = new WeakMap();
    function doorzoek(n) {
        if (!zoekCache.has(n)) zoekCache.set(n, plat([n.titel, n.artiest, n.genre, ...leesTekst(n.tekst).regels.map(r => r.tekst)].join('\n')));
        return zoekCache.get(n);
    }

    // Zit het in de songtekst? Dan laten we de regel zien, met een tik ga je erheen.
    function treffer(n) {
        const w = route().soort === 'home' ? woorden() : [];
        if (!w.length || w.join('').length < 3 || !n.tekst) return '';
        if (w.every(x => plat([n.titel, n.artiest, n.genre].join(' ')).includes(x))) return '';
        const { regels, metTijd } = leesTekst(n.tekst), heel = w.join(' ');
        const punten = regels.map(r => { const p = plat(r.tekst); return (p.includes(heel) ? 100 : 0) + w.filter(x => p.includes(x)).length; });
        const beste = Math.max(...punten), regel = regels[punten.indexOf(beste)];
        if (!beste) return '';
        const plek = regel.tekst.toLowerCase().indexOf(zoekterm.trim().toLowerCase()), lang = zoekterm.trim().length;
        const tekst = plek < 0 ? esc(regel.tekst) : `${esc(regel.tekst.slice(0, plek))}<mark>${esc(regel.tekst.slice(plek, plek + lang))}</mark>${esc(regel.tekst.slice(plek + lang))}`;
        return metTijd ? `<div data-tekst="${esc(n.id)}"><button class="nummer-treffer" data-naar="${regel.t}" aria-label="Speel vanaf ${tijd(regel.t)}: ${esc(regel.tekst)}">${tijd(regel.t)} “${tekst}”</button></div>`
            : `<div class="nummer-treffer">“${tekst}”</div>`;
    }

    function gefilterd() {
        const w = woorden();
        const lijst = alle().filter(n => { const t = w.length ? doorzoek(n) : ''; return w.every(x => t.includes(x)); });
        const op = {
            nieuw:  nieuwsteEerst,
            plays:  (a, b) => stat(b.id, 'plays') - stat(a.id, 'plays'),
            slop:   (a, b) => b.slop - a.slop,
            az:     (a, b) => a.titel.localeCompare(b.titel, 'nl'),
        };
        return lijst.sort(op[sortering]);
    }

    const EERSTE = 12;                         // zoveel nummers op de homepage, de rest achter een knop
    let toonAlles = false;
    function zoekUitslag() {
        const lijst = gefilterd(), kort = !toonAlles && !zoekterm.trim() && lijst.length > EERSTE + 3;
        return `<p class="onzichtbaar" role="status">${zoekterm.trim() ? meervoud(lijst.length, 'nummer', 'nummers') + ' gevonden' : ''}</p>` + nummerLijst(kort ? lijst.slice(0, EERSTE) : lijst,
            zoekterm ? `Niks gevonden voor "${esc(zoekterm)}". Dat gat in de markt is van jou.` : 'Nog geen nummers. De stilte is bijna aangenaam.')
            + (kort ? `<button class="btn-stil toon-alles" data-actie="toon-alles">Toon alle ${lijst.length} nummers</button>` : '');
    }

    function tekenHome() {
        const nieuwste = online.slice().sort(nieuwsteEerst)[0] || lokaal[0];
        const n = alle().length;
        $('inhoud').innerHTML = `
            <div class="hero">
                <div>
                    <h1>${esc(groet)}</h1>
                    <p class="hero-sub">Zelfgemaakte AI-muziek. Er kwam geen artiest aan te pas, en dat hoor je.</p>
                    <div class="knoppenrij">
                        <button class="btn-rainbow-border rainbow-border" data-actie="upload">🎤 Upload je slop</button>
                        <button class="site-btn" data-actie="prompt">🎰 Geen inspiratie?</button>
                        <button class="site-btn" data-actie="wrapped">🎁 Wrapped</button>
                    </div>
                </div>
                ${nieuwste ? `<button class="uitgelicht" data-speel="${esc(nieuwste.id)}" aria-label="Speel ${esc(nieuwste.titel)}">
                    ${plaat(hoes(nieuwste), 600, `alt="Hoes van ${esc(nieuwste.titel)}" fetchpriority="high"`)}
                    <span class="rond-play rainbow-border" data-play-icoon="${esc(nieuwste.id)}">${huidig && huidig.id === nieuwste.id && speelt() ? IC.pauze : IC.play}</span>
                </button>` : ''}
            </div>
            ${premium || reclameWeg ? '' : `<aside class="reclame" aria-label="Nepreclame">
                <span class="reclame-emoji" aria-hidden="true">${reclame[0]}</span>
                <div class="reclame-tekst"><small>Reclame (nep)</small><strong>${esc(reclame[1])}</strong><br>${esc(reclame[2])}</div>
                <button class="site-btn" data-actie="premium">Weg ermee</button>
            </aside>`}
            <section class="plank">
                <div class="kop"><h2>Alle nummers</h2></div>
                <div class="filters">
                    <input class="veld" id="zoek" type="search" placeholder="Zoek op titel, artiest of een flard tekst" aria-label="Zoeken" value="${esc(zoekterm)}">
                    <select class="veld" id="sorteer" aria-label="Sorteren">
                        ${[['nieuw', 'Nieuwste eerst'], ['plays', 'Meest beluisterd'], ['slop', 'Meeste slop'], ['az', 'A tot Z']].map(([v, t]) => `<option value="${v}" ${v === sortering ? 'selected' : ''}>${t}</option>`).join('')}
                    </select>
                </div>
                <div id="uitslag">${zoekUitslag()}</div>
            </section>
            <section class="plank">
                <div class="kop"><h2>Speciaal voor jou gegenereerd</h2><p>${LIJSTEN.length} playlists, ${meervoud(n, 'nummer', 'nummers')}. Het algoritme doet zijn best.</p></div>
                <div class="lijsten">${LIJSTEN.map(l => `<a class="lijst-kaart" href="#/lijst/${l.id}">${lijstHoes(l)}<strong>${esc(l.naam)}</strong><span class="uitleg">${esc(l.uitleg)}</span></a>`).join('')}</div>
            </section>
            ${n ? `<section class="plank">
                <div class="kop"><h2>Artiesten</h2><p>Mensen, modellen en alles ertussenin.</p></div>
                ${artiestKaarten(artiesten().slice(0, 12))}
            </section>` : ''}
            <div data-plek="kelder"></div>
            <footer class="voettekst">
                <p>Sneltoetsen: <kbd>spatie</kbd> afspelen, <kbd>←</kbd> <kbd>→</kbd> 5 seconden, <kbd>N</kbd> volgende, <kbd>P</kbd> vorige, <kbd>L</kbd> hartje, <kbd>T</kbd> karaoke, <kbd>M</kbd> dempen, <kbd>Q</kbd> wachtrij, <kbd>F</kbd> volledig scherm, <kbd>/</kbd> zoeken. Komt er iemand aan? <kbd>Esc</kbd> of <button class="stille-link" data-actie="werk">hier</button>.</p>
                <p style="margin-top:8px">⚠️ Deze website is absoluut niet bedoeld om iets of iemand belachelijk te maken of slecht te zetten. Voelt iemand zich er niet prettig bij, dan gaat een nummer direct offline. Slopify is een grap en heeft niks met Spotify te maken.</p>
            </footer>`;
    }

    function tekenLijst(l) {
        const nummers = l.haal();
        const duur = nummers.reduce((s, n) => s + n.duur, 0);
        const leeg = {
            recent: 'Je hebt nog niks uitgeluisterd. Een beurt telt na 20 seconden, dus je kunt nog weg.',
            geliked: 'Nog geen hartjes uitgedeeld. Je smaak is in orde, of je hart is koud.',
            uploads: 'Je hebt nog niks geüpload. Dat is netjes, maar daar kom je hier niet ver mee.<br><button class="btn-rainbow-border rainbow-border" data-actie="upload">🎤 Upload je slop</button>',
        }[l.id] || 'Hier is nog niks. Heerlijk rustig.';
        $('inhoud').innerHTML = `
            <div class="detail-kop">
                ${lijstHoes(l)}
                <div>
                    <h1>${esc(l.naam)}</h1>
                    <p class="regel">${esc(l.uitleg)}<br>${meervoud(nummers.length, 'nummer', 'nummers')}${duur ? `, samen ${tijd(duur)} die je niet terugkrijgt` : ''}</p>
                    ${nummers.length ? `<div class="knoppenrij">
                        <button class="btn-rainbow-border rainbow-border" data-actie="lijst-speel" data-lijst="${l.id}">Afspelen</button>
                        <button class="site-btn" data-actie="lijst-shuffle" data-lijst="${l.id}">🔀 Husselen</button>
                    </div>` : ''}
                </div>
            </div>
            ${nummerLijst(nummers, leeg)}`;
    }

    // De recensent kiest op slopgehalte en titel, dus elk nummer houdt zijn eigen recensie
    function recensie(n) {
        const oordeel = n.slop >= 90
            ? ['Een nummer dat je bijblijft, ook als je het vriendelijk vraagt om weg te gaan.', 'Zelden zoveel rekenkracht gehoord met zo weinig reden.', 'Ik heb geen oren en toch deed het iets met me.']
            : n.slop >= 60
                ? ['Dit had een mens kunnen maken. Eentje met haast.', 'Sterke eerste vier seconden, daarna vooral veel moed.', 'De brug mist nog twee pijlers, maar je komt aan de overkant.']
                : ['Verdacht goed. Wij vermoeden menselijke betrokkenheid.', 'Te weinig slop. De redactie is teleurgesteld.', 'Dit is bijna muziek. Graag terug naar de tekentafel.'];
        return oordeel[hash(n.titel) % oordeel.length];
    }

    // Lang niks te zingen? Dan tellen er drie stippen af naar de volgende regel.
    const zingtTot = r => r.t + klem(r.tekst.length * 0.09, 1.5, 7);
    function stilte(regels, i) {
        if (!regels[i].tekst) return '';
        const vorige = regels.slice(0, i).filter(r => r.tekst).pop(), van = vorige ? zingtTot(vorige) : 0, tot = regels[i].t;
        return tot - van > 5 ? `<li class="stilte" data-van="${van}" data-tot="${tot}" aria-hidden="true"><i></i><i></i><i></i></li>` : '';
    }

    function tekstLijst(n, groot) {
        const t = leesTekst(n.tekst);
        return `<ol class="tekst-lijst ${t.metTijd ? '' : 'zonder-tijd'}" data-tekst="${esc(n.id)}">${t.regels.map((r, i) =>
            !r.tekst ? '<li class="witregel"></li>'
                : `${groot && t.metTijd ? stilte(t.regels, i) : ''}<li data-regel="${i}" class="${isHard(r.tekst) ? 'hard' : ''}"><button ${t.metTijd ? `data-naar="${r.t}"` : 'tabindex="-1"'}>${esc(r.tekst)}</button></li>`).join('')}</ol>`;
    }

    // Online en nog niet beluisterd door de AI? Dan komt de tekst er vanzelf aan.
    const geenTekst = n => n.eigen || n.tekstBron ? 'Geen tekst bekend. Neuriën mag.'
        : 'Een AI luistert nu mee en schrijft de tekst op.<br>Tot die tijd mag je neuriën.';

    function tekenNummer(n, vanaf) {
        const plays = stat(n.id, 'plays'), rij = rijen.find(r => r.id === n.id);
        const anderen = vanArtiest(n.artiest).filter(x => x.id !== n.id).slice(0, 4);
        $('inhoud').innerHTML = `
            <div class="detail-kop">
                ${plaat(hoes(n), 480, `alt="Hoes van ${esc(n.titel)}"`)}
                <div>
                    <h1>${esc(n.titel)}</h1>
                    <p class="regel"><a href="${esc(artiestUrl(n.artiest))}">${esc(n.artiest)}</a></p>
                    <div class="chips">
                        <span class="chip">${esc(n.genre)}</span><span class="chip">${tijd(n.duur)}</span>
                        ${n.eigen ? `<span class="chip">${esc(STATUS[n.status] || '')}</span>` : stats ? `<span class="chip" id="plays">${meervoud(plays, 'keer', 'keer')} beluisterd</span>` : ''}
                        ${n.toegevoegd ? `<span class="chip">${new Date(n.toegevoegd).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short', year: 'numeric' })}</span>` : ''}
                    </div>
                    <div class="knoppenrij">
                        <button class="btn-rainbow-border rainbow-border" data-speel="${esc(n.id)}" data-play-tekst="${esc(n.id)}" ${vanaf ? `data-vanaf="${vanaf}"` : ''}>${huidig && huidig.id === n.id && speelt() ? 'Pauzeren' : vanaf ? `Afspelen vanaf ${tijd(vanaf)}` : 'Afspelen'}</button>
                        ${PAGINAS.momenten ? `<button class="site-btn" data-actie="moment-nieuw" data-id="${esc(n.id)}">📌 Moment bewaren</button>` : ''}
                        ${n.tekst ? `<button class="site-btn" data-actie="karaoke" data-id="${esc(n.id)}">🎤 Karaoke</button>` : ''}
                        ${n.eigen ? '' : `<button class="site-btn" data-actie="deel" data-id="${esc(n.id)}">🔗 Delen</button>`}
                        ${rij && rij.status === 'lokaal' ? `<button class="site-btn" data-actie="insturen" data-id="${esc(n.id)}">🚀 Alsnog insturen</button>` : ''}
                        ${n.eigen ? `<button class="site-btn" data-actie="wis" data-id="${esc(n.id)}">🗑️ Verwijderen</button>` : ''}
                        <span class="bij">${hartKnop(n)}${meerKnop(n)}</span>
                    </div>
                </div>
            </div>
            <section id="nummer-momenten" hidden></section>
            <div class="twee">
                <section>
                    <div class="kop"><h2>Songtekst</h2>${n.tekst && n.tekstBron === 'ai' ? '<p>Meegeschreven door AI, dus ongeveer waar.</p>' : ''}</div>
                    ${n.tekst ? tekstLijst(n) : `<p class="leeg">${geenTekst(n)}</p>`}
                </section>
                <div>
                    <div class="kader"><h3>🫠 Slopgehalte</h3><div class="meter"><i style="width:${n.slop}%"></i></div>${n.slop}%. ${slopUitleg(n.slop)}</div>
                    <div class="kader"><h3>🤖 Recensie van DJ Slop</h3>"${esc(recensie(n))}"</div>
                </div>
            </div>
            ${anderen.length ? `<section class="plank meer-van"><div class="kop"><h2>Meer van ${esc(n.artiest.trim())}</h2></div>${nummerLijst(anderen, '')}</section>` : ''}`;
        volgTekst(true);
        if (vanaf && n.tekst) {                // gedeeld moment: laat alvast zien welke regel het is
            const t = leesTekst(n.tekst), i = t.metTijd ? t.regels.filter(r => r.t <= vanaf + 0.9).length - 1 : -1;
            const li = i >= 0 && document.querySelector(`#inhoud [data-regel="${i}"]`);
            if (li) li.classList.add('gedeeld');
        }
    }

    function slopUitleg(p) {
        return p >= 95 ? 'Zuivere slop, nat van de server.' : p >= 75 ? 'Romig, met een vleugje schaamte.' : p >= 50 ? 'Er zit ergens een idee in.'
            : p >= 25 ? 'Voorzichtig luisterbaar.' : 'Dit is gewoon muziek. Wat doe je hier?';
    }

    function teken() {
        const r = route();
        tekenZijbalk(r);
        if (r.soort === 'lijst') tekenLijst(vindLijst(r.id));
        else if (r.soort === 'nummer') tekenNummer(vind(r.id), r.vanaf);
        else if (r.soort === 'artiest') tekenArtiest(r.id);
        else if (PAGINAS[r.soort]) PAGINAS[r.soort](r.id);
        else {
            const zoek = document.activeElement && document.activeElement.id === 'zoek';
            tekenHome();
            if (zoek) { const z = $('zoek'); z.focus(); z.setSelectionRange(z.value.length, z.value.length); }
        }
        meld('getekend', r);
        toonTitel();
        const hier = document.querySelector('.zij-link[aria-current="page"]'), balk = $('zijbalk');
        if (hier && balk.scrollWidth > balk.clientWidth) balk.scrollLeft = hier.offsetLeft - balk.clientWidth / 2 + hier.offsetWidth / 2;
    }

    // ── Songtekst: gewone regels of LRC ([mm:ss.xx] regel) ───────────────────
    const tekstCache = new Map();
    function leesTekst(bron) {
        if (tekstCache.has(bron)) return tekstCache.get(bron);
        const LRC = /^\[(\d+):(\d+(?:[.,]\d+)?)\]\s*(.*)$/;
        const ruw = String(bron).split(/\r?\n/);
        const metTijd = ruw.some(r => LRC.test(r.trim()));
        let regels;
        if (metTijd) {
            regels = ruw.map(r => r.trim().match(LRC)).filter(Boolean)
                .map(m => ({ t: m[1] * 60 + parseFloat(m[2].replace(',', '.')), tekst: m[3] }))
                .sort((a, b) => a.t - b.t);
        } else {
            regels = ruw.map(r => ({ t: null, tekst: r.trim() }));
            while (regels.length && !regels[regels.length - 1].tekst) regels.pop();
        }
        const uit = { metTijd, regels };
        tekstCache.set(bron, uit);
        return uit;
    }

    // Schreeuwt de tekst (twee of meer woorden in hoofdletters)? Dan schudt het scherm mee.
    const isHard = t => (t.match(/\b[A-ZÀ-Ý]{3,}\b/g) || []).length >= 2;

    // ── Afspelen ─────────────────────────────────────────────────────────────
    const audio = $('audio');
    let huidig   = null;                       // nummer dat nu in de speler zit
    let wachtrij = [];                         // ids, in de volgorde waarin ze spelen
    let geteld   = false;                      // deze beurt al meegeteld als luisterbeurt?
    let beluisterd = 0, vorigeTijd = 0;
    let shuffle  = lees('shuffle', false);
    let herhaal  = lees('herhaal', 'uit');     // uit | alles | een

    let wil      = false;                      // hoort er nu muziek te klinken?
    let hervat   = null;                       // hier verder zodra het nummer geladen is
    let herladen = 0, vervolg = null;          // pogingen na een haperende verbinding

    const speelt = () => !audio.paused && !audio.ended;
    const nuOp = () => (hervat === null ? audio.currentTime || 0 : hervat);
    const duur = () => (isFinite(audio.duration) && audio.duration) || (huidig && huidig.duur) || 0;

    function hussel(lijst) {
        const a = lijst.slice();
        for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
        return a;
    }

    // crossOrigin is nodig om effecten op bestanden van Cloudinary te mogen toepassen
    function laad(speler, n) {
        const url = bron(n);
        if (url.startsWith('https:')) speler.crossOrigin = 'anonymous'; else speler.removeAttribute('crossorigin');
        speler.src = url;
    }
    const bewaard = new Map();                 // id -> blob, nummers die offline klaarstaan
    const bron = n => bewaard.get(n.id) || (zonderLicht.has(n.audio) ? n.audio : licht(n.audio));

    // Uploaden kan alleen als mp3, maar er staat nog een video van daarvoor. Cloudinary maakt
    // daar los geluid van, dat scheelt de helft. Lukt dat niet, dan spelen we het origineel.
    const zonderLicht = new Set();
    const licht = url => url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/)(v\d+\/.+)\.(mp4|mov|m4v|webm|mkv|wav|aiff?|flac)$/i, '$1br_192k/$2.m4a');

    // Tegen het einde halen we het volgende nummer vast op, zodat er geen stilte valt
    const straks = new Audio();
    let klaargezet = null;
    function zetKlaar() {
        const rest = duur() - audio.currentTime;
        if (klaargezet || !huidig || herhaal === 'een' || !(rest < 30)) return;
        const n = vind(hierna()[0] || (herhaal === 'alles' && !shuffle ? wachtrij[0] : ''));
        klaargezet = n ? n.id : '-';
        if (n && n !== huidig) { straks.preload = 'auto'; laad(straks, n); }
    }

    function speel(id, ids) {
        const n = vind(id);
        if (!n) return;
        if (ids) {
            volgorde = ids.slice();
            wachtrij = shuffle ? [id].concat(hussel(ids.filter(x => x !== id))) : ids.slice();
        }
        if (!wachtrij.includes(id)) wachtrij = [id];

        clearTimeout(vervolg); vervolg = null; herladen = 0; hersteld = false;
        huidig = n;
        geteld = false; beluisterd = 0; vorigeTijd = 0; hervat = null;
        laad(audio, n);
        audio.preload = 'auto';
        klaargezet = null;
        extraTempo = 1;
        pasEffectToe();
        start();
        if (dj) kondigAan(n);
        toonNummer();
        markeer();
        meld('nummer', n);
        meld('rij');
        bewaarPlek();
    }

    function start() {
        wil = true;
        if (hersteld) { hersteld = false; meld('nummer', huidig); }
        if (audio.error && huidig) { hervat = nuOp(); laad(audio, huidig); pasEffectToe(); }
        startGeluid();
        const p = audio.play();
        if (p) p.catch(e => { if (!['AbortError', 'NotAllowedError', 'NotSupportedError'].includes(e.name)) toast('Dit nummer weigert dienst. Begrijpelijk.'); });
    }

    function wissel() {
        if (!huidig) { const l = alle().sort(nieuwsteEerst); if (l.length) speel(l[0].id, l.map(n => n.id)); return; }
        if (speelt()) audio.pause();
        else if (wil && audio.error) { wil = false; clearTimeout(vervolg); vervolg = null; toonWacht(false); }
        else start();
    }

    function verder(richting, vanzelf) {
        if (!huidig) return wissel();
        if (vanzelf && herhaal === 'een') return speel(huidig.id);
        if (richting < 0 && audio.currentTime > 4) { audio.currentTime = 0; return; }
        if (richting > 0 && !vanzelf) meld('skip', huidig, audio.currentTime);
        const i = wachtrij.indexOf(huidig.id) + richting;
        if (i >= 0 && i < wachtrij.length) return speel(wachtrij[i]);
        if (vanzelf && herhaal === 'uit') { audio.pause(); audio.currentTime = 0; return; }
        if (richting > 0 && shuffle) wachtrij = hussel(wachtrij);
        speel(wachtrij[richting > 0 ? 0 : wachtrij.length - 1]);
    }

    function spoel(t) {
        if (!huidig || !Number.isFinite(t)) return;
        // Bij een gedeeld moment kan de speelduur nog onbekend zijn.
        t = Math.max(0, duur() ? Math.min(t, duur() - 0.1) : t);
        if (audio.readyState) audio.currentTime = t;
        else { hervat = t; toonTijd(); }       // nog niet geladen, dan zo meteen
    }
    audio.addEventListener('loadedmetadata', () => {
        if (hervat === null) return;
        const t = hervat;
        hervat = null;
        if (t > 0 && duur()) audio.currentTime = Math.max(0, Math.min(t, duur() - 0.1));
    });

    // ── De wachtrij ──────────────────────────────────────────────────────────
    let volgorde = [];                         // de lijst zoals hij was, voor als husselen weer uitgaat
    const hierna = () => (huidig ? wachtrij.slice(wachtrij.indexOf(huidig.id) + 1).filter(vind) : []);
    function zetHierna(ids) {
        if (!huidig) return;
        ids = ids.filter(x => x !== huidig.id);
        const geweest = wachtrij.slice(0, wachtrij.indexOf(huidig.id) + 1).filter(x => !ids.includes(x));
        wachtrij = geweest.concat(ids);
        klaargezet = null;
        meld('rij');
        bewaarPlek();
    }
    // Speel hierna of achteraan. Staat het nummer al in de rij, dan verhuist het.
    function inRij(ids, achteraan) {
        ids = ids.filter(vind);
        if (!ids.length) return;
        if (!huidig) return speel(ids[0], ids);
        const rest = hierna().filter(x => !ids.includes(x));
        zetHierna(achteraan ? rest.concat(ids) : ids.concat(rest));
    }

    // Morgen verder waar je was. Het nummer staat dan klaar, maar begint niet uit zichzelf.
    function bewaarPlek() {
        if (huidig) bewaar('verder', { id: huidig.id, t: Math.floor(nuOp()), rij: wachtrij.slice(0, 300) });
    }
    let hersteld = false;
    function hervatPlek() {
        const v = lees('verder', null), n = v && vind(v.id);
        if (!n || huidig) return;
        huidig = n;
        wachtrij = (Array.isArray(v.rij) ? v.rij : []).filter(vind);
        if (!wachtrij.includes(n.id)) wachtrij = [n.id];
        volgorde = wachtrij.slice();
        audio.preload = 'none';                // kost niks zolang je niet op play drukt
        laad(audio, n);
        pasEffectToe();
        hersteld = true;
        hervat = v.t > 5 && v.t < (n.duur || Infinity) - 5 ? v.t : 0;
        toonNummer();
        markeer();
        meld('rij');
    }

    // ── Haperende verbinding ─────────────────────────────────────────────────
    // Eerst een paar keer opnieuw vanaf dezelfde plek, daarna door naar het volgende.
    let wachtTimer, kapot = 0;
    function herlaad() {
        clearTimeout(vervolg); vervolg = null;
        if (!huidig || !wil) return;
        hervat = nuOp();
        laad(audio, huidig);
        pasEffectToe();
        start();
    }
    function haper() {
        toonWacht(true);
        if (!navigator.onLine) {
            const kan = hierna().find(id => bewaard.has(id) || vind(id).eigen);
            if (kan) { toast('Geen internet. We spelen wat je hebt bewaard.'); return speel(kan); }
            return toast('Geen internet. We gaan verder zodra het terug is.');
        }
        if (herladen < 3) { clearTimeout(vervolg); vervolg = setTimeout(herlaad, [800, 2500, 6000][herladen++]); return; }
        toonWacht(false);
        if (hierna().length && ++kapot < 3) { toast(`${huidig.titel} doet het niet. Door naar de volgende.`); return verder(1, true); }
        wil = false; kapot = 0;
        toast('Kan dit nummer niet laden. Misschien beter zo.');
        toonSpeelstand();
    }
    function toonWacht(aan) {
        clearTimeout(wachtTimer);
        if (!aan) return document.body.classList.remove('laadt');
        wachtTimer = setTimeout(() => {
            document.body.classList.add('laadt');
            wachtTimer = setTimeout(() => { if (wil && !vervolg && navigator.onLine) haper(); }, 15000);
        }, 300);
    }
    audio.addEventListener('waiting', () => { if (wil) toonWacht(true); });
    // Na een laadfout meldt de browser ook 'pause', maar dan heeft niemand op pauze gedrukt
    ['playing', 'pause', 'ended'].forEach(e => audio.addEventListener(e, () => { if (!audio.error) toonWacht(false); }));
    audio.addEventListener('pause', () => { if (!audio.error) { wil = false; bewaarPlek(); } });
    window.addEventListener('online', () => { if (wil && (audio.error || document.body.classList.contains('laadt'))) { herladen = 0; herlaad(); } });

    // Staat het nummer in de lijst die je nu ziet, dan speelt die lijst daarna door
    function zichtbareIds(id) {
        const r = route();
        const getoond = r.soort === 'home' ? gefilterd().map(n => n.id) : $$('#inhoud [data-rij]').map(x => x.dataset.rij);
        const ids = getoond.includes(id) ? getoond : alle().sort(nieuwsteEerst).map(n => n.id);
        return ids.includes(id) ? ids : [id].concat(ids);
    }

    let stopNa = false;                        // stoppen na dit nummer
    audio.addEventListener('ended', () => {
        meld('einde', huidig);
        if (stopNa) { stopNa = false; meld('rij'); toast('Klaar voor vandaag. Goed gedaan, van ons allebei.'); return; }
        if (!tussenstuk || !tussenstuk()) verder(1, true);
    });
    audio.addEventListener('error', () => {
        if (huidig && audio.error && licht(huidig.audio) !== huidig.audio && !zonderLicht.has(huidig.audio)) {
            zonderLicht.add(huidig.audio);
            laad(audio, huidig);
            pasEffectToe();
            return start();
        }
        if (huidig && audio.error && wil) haper();
    });
    ['play', 'pause'].forEach(e => audio.addEventListener(e, toonSpeelstand));
    ['timeupdate', 'loadedmetadata', 'seeked'].forEach(e => audio.addEventListener(e, toonTijd));

    audio.addEventListener('timeupdate', () => {
        const stap = audio.currentTime - vorigeTijd;
        vorigeTijd = audio.currentTime;
        if (stap > 0 && stap < 1.5 && beluisterd > 3) { herladen = 0; kapot = 0; }
        zetKlaar();
        if (!huidig || stap <= 0 || stap > 1.5) return;     // doorgespoeld telt niet mee
        beluisterd += stap;
        gehoord.sec[huidig.id] = (gehoord.sec[huidig.id] || 0) + stap;
        meld('tijd', audio.currentTime, stap);
        if (!geteld && beluisterd >= Math.min(20, duur() / 2)) {
            geteld = true;
            gehoord.keer[huidig.id] = (gehoord.keer[huidig.id] || 0) + 1;
            gehoord.recent = [huidig.id, ...(gehoord.recent || []).filter(x => x !== huidig.id)].slice(0, 50);
            const uur = new Date().getHours();
            gehoord.uren[uur] = (gehoord.uren[uur] || 0) + 1;
            if (!huidig.eigen) telBij(huidig.id, 'plays', 1);
            meld('beurt', huidig);
        }
    });
    const bewaarGehoord = () => bewaar('gehoord', gehoord);
    setInterval(() => { if (speelt()) { bewaarGehoord(); bewaarPlek(); } }, 10000);
    audio.addEventListener('pause', bewaarGehoord);
    window.addEventListener('pagehide', () => { bewaarGehoord(); bewaarPlek(); });

    // ── Speler tekenen ───────────────────────────────────────────────────────
    $$('[data-bediening]').forEach(el => {
        el.innerHTML = `
            <button class="ik" data-actie="shuffle" title="Husselen" aria-label="Husselen">${IC.shuffle}</button>
            <button class="ik" data-actie="vorige" title="Vorige (P)" aria-label="Vorige">${IC.vorige}</button>
            <button class="rond-play rainbow-border" data-actie="wissel" title="Afspelen (spatie)"></button>
            <button class="ik" data-actie="volgende" title="Volgende (N)" aria-label="Volgende">${IC.volgende}</button>
            <button class="ik" data-actie="herhaal" title="Herhalen"></button>`;
    });

    function toonStanden() {
        $$('[data-actie="shuffle"]').forEach(b => { b.setAttribute('aria-pressed', shuffle); b.classList.toggle('uit', !shuffle); });
        $$('[data-actie="herhaal"]').forEach(b => {
            b.innerHTML = IC.herhaal + (herhaal === 'een' ? '<span class="cijfer">1</span>' : '');
            b.setAttribute('aria-pressed', herhaal !== 'uit');
            b.classList.toggle('uit', herhaal === 'uit');
            b.setAttribute('aria-label', { uit: 'Herhalen staat uit', alles: 'Alles herhalen', een: 'Dit nummer herhalen' }[herhaal]);
        });
        $$('[data-actie="effecten"]').forEach(b => b.setAttribute('aria-pressed', effect !== 'normaal'));
    }

    function toonNummer() {
        const n = huidig;
        $('sp-hoes').innerHTML = plaat(hoes(n), 120, 'alt=""');
        $('sp-naam').innerHTML = `<strong>${esc(n.titel)}</strong><span>${esc(n.artiest)}</span>`;
        $('sp-hart').innerHTML = $('pod-hart').innerHTML = hartKnop(n);
        const klein = maat(hoes(n), 600), groot = $('pod-hoes');
        if (klein !== hoes(n)) groot.dataset.vol = hoes(n); else delete groot.dataset.vol;
        groot.src = klein;
        $('pod-achtergrond').style.backgroundImage = `url("${maat(hoes(n), 120).replace(/"/g, '%22')}")`;
        $('pod-titel').textContent = n.titel;
        $('pod-artiest').textContent = n.artiest;
        $('pod-artiest').href = artiestUrl(n.artiest);
        $('karaoke').innerHTML = n.tekst ? tekstLijst(n, true) : `<p class="leeg" style="padding-top:20vh">${geenTekst(n)}</p>`;
        $('karaoke').scrollTop = 0;
        const v = $('pod-video');
        v.hidden = !n.canvas || rustig;
        if (!v.hidden) v.src = n.canvas; else v.removeAttribute('src');
        volgTekst(true);
        toonTijd();
        mediaSessie(n);
    }

    // Een ander nummer? Dan alleen de rijen bijwerken, niet de hele pagina. Zo blijf je
    // staan waar je was en knippert er niks.
    function markeer() {
        $$('#inhoud [data-rij]').forEach(rij => {
            const nu = !!huidig && huidig.id === rij.dataset.rij, rang = rij.querySelector('.nummer-rang');
            if (rij.classList.contains('speelt') === nu) return;
            rij.classList.toggle('speelt', nu);
            if (rang) rang.innerHTML = nu ? IC.eq : rang.dataset.nr;
        });
        toonSpeelstand();
    }

    function toonSpeelstand() {
        const aan = speelt();
        document.body.classList.toggle('aan', aan);
        if (aan && huidig && !$('werk').open) document.title = `${huidig.titel} - Slopify`;
        $$('[data-actie="wissel"]').forEach(b => { b.innerHTML = aan ? IC.pauze : IC.play; b.setAttribute('aria-label', aan ? 'Pauzeren' : 'Afspelen'); });
        $$('[data-play-icoon]').forEach(b => { b.innerHTML = aan && huidig && huidig.id === b.dataset.playIcoon ? IC.pauze : IC.play; });
        $$('[data-play-tekst]').forEach(b => { 
            const dit = huidig && huidig.id === b.dataset.playTekst;
            if (dit && aan) delete b.dataset.vanaf;            // het gedeelde moment is geweest
            b.firstChild.nodeValue = dit && aan ? 'Pauzeren' : b.dataset.vanaf ? `Afspelen vanaf ${tijd(b.dataset.vanaf)}` : 'Afspelen';
        });
        $$('.nummer-hoes').forEach(b => {
            const dit = aan && huidig && huidig.id === b.dataset.speel;
            b.querySelector('svg').outerHTML = dit ? IC.pauze : IC.play;
            b.setAttribute('aria-label', b.getAttribute('aria-label').replace(/^\S+/, dit ? 'Pauzeer' : 'Speel'));
        });
        const v = $('pod-video');
        if (!v.hidden) { if (aan && $('podium').open) v.play().catch(() => {}); else v.pause(); }
        if (aan) golfStart();
        if ('mediaSession' in navigator) navigator.mediaSession.playbackState = aan ? 'playing' : 'paused';
    }

    let sleept = false, seconde = '';
    const klokken = $$('[data-tijd="nu"]'), totalen = $$('[data-tijd="totaal"]'), balken = $$('[data-tijdbalk]');
    function toonTijd() {
        const t = nuOp(), d = duur(), p = d ? t / d : 0;
        if (!sleept) balken.forEach(b => {
            b.value = Math.round(p * 1000);
            b.style.setProperty('--p', p * 100 + '%');
        });
        const nu = `${tijd(t)} van ${tijd(d)}`;
        if (nu !== seconde && !sleept) {
            seconde = nu;
            klokken.forEach(e => { e.textContent = tijd(t); });
            totalen.forEach(e => { e.textContent = tijd(d); });
            balken.forEach(b => b.setAttribute('aria-valuetext', nu));
        }
        volgTekst(false);
    }

    $$('[data-tijdbalk]').forEach(b => {
        b.addEventListener('input', () => {
            sleept = true;
            b.style.setProperty('--p', b.value / 10 + '%');
            $$('[data-tijd="nu"]').forEach(e => { e.textContent = tijd(b.value / 1000 * duur()); });
        });
        b.addEventListener('change', () => { sleept = false; seconde = ''; spoel(b.value / 1000 * duur()); toonTijd(); });
    });

    // ── Meelopende tekst ─────────────────────────────────────────────────────
    let regelNu = '';
    let zelfGescrold = 0;
    $('karaoke').addEventListener('wheel', () => { zelfGescrold = Date.now(); }, { passive: true });
    $('karaoke').addEventListener('touchmove', () => { zelfGescrold = Date.now(); }, { passive: true });

    function volgTekst(altijd) {
        if (!huidig || !huidig.tekst) return;
        const { metTijd, regels } = leesTekst(huidig.tekst);
        if (!metTijd) return;
        let i = -1;
        while (i + 1 < regels.length && regels[i + 1].t <= nuOp() + 0.15) i++;
        const nu = nuOp(), pauze = !$('podium').open ? null : [...$('karaoke').querySelectorAll('.stilte')].find(l => nu >= +l.dataset.van && nu < +l.dataset.tot);
        if (pauze) pauze.style.setProperty('--vol', (nu - pauze.dataset.van) / (pauze.dataset.tot - pauze.dataset.van));
        const stand = i + (pauze ? 'p' : '');
        if (stand === regelNu && !altijd) return;
        const nieuw = stand !== regelNu;
        regelNu = stand;
        $$('.tekst-lijst').filter(l => l.dataset.tekst === huidig.id).forEach(l => l.querySelectorAll('[data-regel]').forEach(li => {
            li.classList.toggle('nu', +li.dataset.regel === i && !(pauze && $('karaoke').contains(li)));
            li.classList.toggle('geweest', +li.dataset.regel < i);
        }));
        $('karaoke').querySelectorAll('.stilte').forEach(l => l.classList.toggle('nu', l === pauze));
        if (!$('podium').open) return;
        const el = $('karaoke').querySelector('.nu');
        if (el && Date.now() - zelfGescrold > 3000) {
            const k = $('karaoke');
            k.scrollTo({ top: el.offsetTop - k.clientHeight / 2 + el.offsetHeight / 2, behavior: rustig || altijd ? 'auto' : 'smooth' });
        }
        if (el && nieuw && speelt() && el.classList.contains('hard')) uitbarsting(el);
    }

    function uitbarsting(el) {
        if (rustig) return;
        const r = el.getBoundingClientRect();
        for (let i = 0; i < 18; i++) {
            const s = document.createElement('span');
            s.className = 'burst';
            s.textContent = kies(['📣', '🔥', '😭', '💀', '🫠', '🗣️']);
            s.style.left = r.left + Math.random() * Math.min(r.width, 500) + 'px';
            s.style.top = r.top + 'px';
            $('podium').appendChild(s);
            s.animate([
                { transform: 'translate(0,0) scale(0.4)', opacity: 1 },
                { transform: `translate(${(Math.random() - 0.5) * 320}px, ${-120 - Math.random() * 240}px) rotate(${(Math.random() - 0.5) * 220}deg) scale(1.2)`, opacity: 0 },
            ], { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.2,.7,.4,1)' }).onfinish = () => s.remove();
        }
    }

    // ── Vergrendelscherm en koptelefoonknoppen ───────────────────────────────
    function mediaSessie(n) {
        if (!('mediaSession' in navigator)) return;
        navigator.mediaSession.metadata = new MediaMetadata({
            title: n.titel, artist: n.artiest, album: 'Slopify',
            artwork: [{ src: new URL(maat(hoes(n), 512), location.href).href, sizes: '512x512' }],
        });
        const zet = (wat, fn) => { try { navigator.mediaSession.setActionHandler(wat, fn); } catch (e) {} };
        zet('play', start); zet('pause', () => audio.pause());
        zet('nexttrack', () => verder(1)); zet('previoustrack', () => verder(-1));
        zet('seekto', d => spoel(d.seekTime));
        zet('stop', () => audio.pause());
    }
    // Zo klopt het balkje op je vergrendelscherm ook na doorspoelen of met een effect
    ['loadedmetadata', 'seeked', 'ratechange', 'playing'].forEach(e => audio.addEventListener(e, () => {
        if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState || !isFinite(audio.duration)) return;
        try { navigator.mediaSession.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate, position: Math.min(audio.currentTime, audio.duration) }); } catch (x) {}
    }));

    // ── Slopknoppen (Web Audio) ──────────────────────────────────────────────
    const EFFECTEN = [
        { id: 'normaal',   emoji: '😐', naam: 'Normaal',            uitleg: 'Zoals de AI het bedoelde' },
        { id: 'nightcore', emoji: '🐿️', naam: 'Eekhoorn',           uitleg: 'Sneller, hoger, nerveuzer', tempo: 1.28 },
        { id: 'traag',     emoji: '🌧️', naam: 'Slowed + reverb',    uitleg: 'Voor uit een nat busraam staren', tempo: 0.82, galm: 0.55 },
        { id: 'buren',     emoji: '🧱', naam: 'Feest bij de buren', uitleg: 'Jij bent niet uitgenodigd', filter: ['lowpass', 260, 0.7], bas: 8 },
        { id: 'bas',       emoji: '🚗', naam: 'Kofferbak vol bas',  uitleg: 'Kenteken rammelt mee', bas: 15 },
        { id: 'telefoon',  emoji: '☎️', naam: 'In de wacht',        uitleg: 'Er zijn nog 14 wachtenden voor u', filter: ['bandpass', 1500, 1.8] },
        { id: 'zwerf',     emoji: '🪰', naam: 'Mug om je hoofd',    uitleg: 'Koptelefoon op, ogen dicht', pan: true },
        { id: 'kerk',      emoji: '⛪', naam: 'Kathedraal',         uitleg: 'Eindelijk de eer die het verdient', galm: 0.9 },
        { id: 'water',     emoji: '🤿', naam: 'Onder water',        uitleg: 'Blub. Blub blub. Refrein. Blub', filter: ['lowpass', 480, 4], galm: 0.25, golf: true },
        { id: 'bits',      emoji: '👾', naam: '8-bit',              uitleg: 'De AI had nog maar acht bitjes over', filter: ['highpass', 180, 0.7], trap: 5 },
        { id: 'dronken',   emoji: '📼', naam: 'Dronken bandje',     uitleg: 'Lag een zomer op het dashboard', filter: ['lowpass', 3800, 0.7], zwalk: 0.05 },
        { id: 'wc',        emoji: '🚽', naam: 'Achter de wc-deur',  uitleg: 'Bezet. Maar wel met akoestiek', filter: ['bandpass', 620, 0.8], galm: 0.6 },
        { id: 'bluetooth', emoji: '🪫', naam: 'Lege bluetoothbox',  uitleg: 'Batterij 1%. Valt steeds we', bas: -8, poort: t => Math.sin(t * 1.9) + Math.sin(t * 5.3) + Math.sin(t * 11.7) < 1.35 },
        { id: 'mute',      emoji: '🙊', naam: 'Je staat op mute',   uitleg: 'We horen je niet. Nee. Nog steeds niet', poort: t => t % 9 < 6 },
    ];
    let effect = 'normaal';
    let gx = null;                             // het geluidsnetwerk, pas gemaakt als het nodig is

    // Zonder effect speelt de browser het nummer zelf af, zonder dit netwerk. Dat is het
    // soepelst, en op iPhone en iPad speelt het door als het scherm op slot gaat.

    function maakGeluid() {
        if (gx) return gx;
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        try {
            const ctx = new Ctx({ latencyHint: 'playback' }), bron = ctx.createMediaElementSource(audio);
            const bas = ctx.createBiquadFilter(); bas.type = 'lowshelf'; bas.frequency.value = 110; bas.gain.value = 0;
            const filter = ctx.createBiquadFilter(); filter.type = 'allpass';
            const vorm = ctx.createWaveShaper();             // trappetjes in het geluid (8-bit)
            const poort = ctx.createGain();                  // kan dicht, voor als de box uitvalt
            const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
            const droog = ctx.createGain(), nat = ctx.createGain(); nat.gain.value = 0;
            const galm = ctx.createConvolver();
            const lengte = ctx.sampleRate * 3, buf = ctx.createBuffer(2, lengte, ctx.sampleRate);
            for (let k = 0; k < 2; k++) { const d = buf.getChannelData(k); for (let i = 0; i < lengte; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / lengte, 2.8); }
            galm.buffer = buf;
            const rem = ctx.createDynamicsCompressor();      // houdt de kofferbak heel
            const meter = ctx.createAnalyser(); meter.fftSize = 128; meter.smoothingTimeConstant = 0.8;
            const lfo = ctx.createOscillator(), lfoSterkte = ctx.createGain();
            lfo.frequency.value = 0.18; lfoSterkte.gain.value = 0;
            lfo.connect(lfoSterkte); if (pan.pan) lfoSterkte.connect(pan.pan); lfo.start();
            bas.connect(vorm); vorm.connect(filter); filter.connect(pan); pan.connect(droog); rem.connect(poort);
            galm.connect(nat); droog.connect(rem); nat.connect(rem); meter.connect(ctx.destination);
            gx = { ctx, bron, bas, vorm, filter, poort, pan, galm, droog, nat, rem, meter, lfoSterkte, data: new Uint8Array(meter.frequencyBinCount) };
        } catch (e) { console.warn('Slopify: geen effecten mogelijk', e); }
        return gx;
    }

    function startGeluid() {
        if (!gx && effect !== 'normaal') { maakGeluid(); pasEffectToe(); }
        if (gx && gx.ctx.state !== 'running') gx.ctx.resume();
    }

    function pasEffectToe() {
        const e = EFFECTEN.find(x => x.id === effect) || EFFECTEN[0];
        audio.preservesPitch = audio.webkitPreservesPitch = audio.mozPreservesPitch = false;
        audio.defaultPlaybackRate = audio.playbackRate = (e.tempo || 1) * extraTempo;
        zetBeweging(e);
        if (!gx) return;
        // Alleen aansluiten wat dit effect nodig heeft. Galm is veruit het zwaarst.
        gx.bron.disconnect(); gx.poort.disconnect();
        if (e.id === 'normaal') gx.bron.connect(gx.meter);
        else { gx.bron.connect(gx.bas); gx.poort.connect(gx.meter); }
        gx.pan.disconnect(); gx.pan.connect(gx.droog);
        if (e.galm) gx.pan.connect(gx.galm);
        const t = gx.ctx.currentTime, zet = (p, v) => p.setTargetAtTime(v, t, 0.05);
        zet(gx.bas.gain, e.bas || 0);
        gx.filter.type = e.filter ? e.filter[0] : 'allpass';
        if (e.filter) { zet(gx.filter.frequency, e.filter[1]); zet(gx.filter.Q, e.filter[2]); }
        zet(gx.nat.gain, (e.galm || 0) * 0.6);
        zet(gx.droog.gain, 1 - (e.galm || 0) * 0.4);
        zet(gx.lfoSterkte.gain, e.pan ? 0.95 : 0);
        zet(gx.poort.gain, 1);
        gx.vorm.curve = e.trap ? Float32Array.from({ length: 2048 }, (_, i) => Math.round((i / 1023.5 - 1) * e.trap) / e.trap) : null;
    }

    // Effecten die steeds veranderen: een zwalkend bandje, golven, een box die uitvalt
    let beweegt = null;
    function zetBeweging(e) {
        const nodig = e.zwalk || e.golf || e.poort;
        if (nodig && !beweegt) beweegt = setInterval(beweeg, 80);
        if (!nodig) { clearInterval(beweegt); beweegt = null; }
    }
    function beweeg() {
        const e = EFFECTEN.find(x => x.id === effect);
        if (!speelt()) return;
        const t = performance.now() / 1000;
        if (e.zwalk) audio.playbackRate = (e.tempo || 1) * extraTempo * (1 + e.zwalk * (Math.sin(t * 2.1) + 0.5 * Math.sin(t * 5.7)));
        if (!gx) return;
        if (e.golf) gx.filter.frequency.setTargetAtTime(480 + 220 * Math.sin(t * 1.4), gx.ctx.currentTime, 0.1);
        if (e.poort) gx.poort.gain.setTargetAtTime(e.poort(t) ? 1 : 0, gx.ctx.currentTime, 0.015);
    }

    function tekenEffecten() {
        $('fx-lijst').innerHTML = EFFECTEN.map(e => `<button class="effect" data-effect="${e.id}" aria-pressed="${e.id === effect}">
            <b aria-hidden="true">${e.emoji}</b><span><strong>${e.naam}</strong><small>${e.uitleg}</small></span></button>`).join('');
    }

    // ── Golfjes in het grote scherm ──────────────────────────────────────────
    let golfLoopt = false;
    function golfStart() {
        if (golfLoopt || rustig || !$('podium').open) return;
        golfLoopt = true;
        const c = $('pod-golf'), x = c.getContext('2d'), N = 32;
        c.width = 640; c.height = 220;
        const g = x.createLinearGradient(0, 0, c.width, 0);
        for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, `hsl(${i * 60}, 90%, 58%)`);
        (function tik() {
            x.clearRect(0, 0, c.width, c.height);
            if (!$('podium').open || !speelt()) { golfLoopt = false; return; }
            if (gx) gx.meter.getByteFrequencyData(gx.data);
            x.fillStyle = g;
            for (let i = 0; i < N; i++) {
                // Zonder effect is er geen netwerk en doen we alsof, dat past bij het thema
                const v = gx ? gx.data[i + 1] / 255
                    : 0.3 + 0.3 * Math.abs(Math.sin(audio.currentTime * 4 + i * 0.7)) * Math.abs(Math.cos(audio.currentTime * 1.7 + i));
                const h = Math.max(4, v * v * c.height), b = c.width / N;
                x.globalAlpha = 0.9;
                x.fillRect(i * b + 3, c.height - h, b - 6, h);
            }
            requestAnimationFrame(tik);
        })();
    }

    // ── DJ Slop praat over de intro heen, zoals het hoort ────────────────────
    const DJ_TEKSTEN = [
        n => `Je luistert naar Slopify. Hier is ${n.artiest}, met ${n.titel}. Mijn excuses alvast.`,
        n => `Dit was dat, en dit wordt ${n.titel}. Niemand heeft het aangevraagd, dus hier is hij.`,
        n => `Hallo, met DJ Slop. ${n.titel}. Slopgehalte ${n.slop} procent. Haal de kinderen even weg.`,
        n => `En dan nu iets waar een heel datacenter voor heeft staan zweten. ${n.artiest}, met ${n.titel}.`,
        n => `Zet hem op tien, doe de deur dicht en geef mij niet de schuld. ${n.titel}!`,
    ];
    function kondigAan(n) {
        if (!('speechSynthesis' in window)) return;
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(kies(DJ_TEKSTEN)(n));
        u.lang = 'nl-NL';
        u.voice = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-').startsWith('nl')) || null;
        u.pitch = 0.7;
        const vol = $('volume').value / 100;
        u.onstart = () => { audio.volume = vol * 0.25 * demping; };
        u.onend = u.onerror = () => zetVolume($('volume').value);
        speechSynthesis.speak(u);
    }

    // ── Volume ───────────────────────────────────────────────────────────────
    function zetVolume(v) {
        v = klem(Number(v), 0, 100);
        $('volume').value = v;
        $('volume').style.setProperty('--p', v + '%');
        audio.volume = v / 100 * demping;
        $('demp').textContent = audio.muted || v === 0 ? '🔇' : v < 50 ? '🔉' : '🔊';
        $('demp').setAttribute('aria-pressed', audio.muted);
        bewaar('volume', v);
    }
    $('volume').addEventListener('input', e => { audio.muted = false; zetVolume(e.target.value); });

    // ── Hartjes en luisterbeurten ────────────────────────────────────────────
    function telBij(id, wat, erbij) {
        if (!db || proef) return Promise.resolve();
        return db.ref(`muziek_stats/${id}/${wat}`).transaction(nu => Math.max(0, (nu || 0) + erbij))
            .catch(e => console.warn('Slopify: teller niet bijgewerkt', e.message));
    }

    function hart(id) {
        const n = vind(id);
        if (!n) return;
        const aan = !hartjes[id];
        if (aan) hartjes[id] = true; else delete hartjes[id];
        bewaar('hartjes', hartjes);
        if (!n.eigen) telBij(id, 'likes', aan ? 1 : -1);
        toonHartjes();
        if (aan) $$(`[data-hart="${CSS.escape(id)}"]`).forEach(b => b.classList.add('plop'));
        meld('hart', n, aan);
    }

    function toonHartjes() {
        if (route().id === 'geliked') teken(); else tekenZijbalk(route());
        $$('[data-hart]').forEach(b => {
            const n = vind(b.dataset.hart);
            if (!n) return;
            const focus = document.activeElement === b, nieuw = hartKnop(n);
            if (b.outerHTML === nieuw) return;
            const plek = b.parentNode;
            b.outerHTML = nieuw;
            if (focus) plek.querySelector('[data-hart]').focus();
        });
    }

    function volgStats() {
        if (!db) return;
        db.ref('muziek_stats').on('value', s => {
            const eerste = stats === null;
            stats = s.val() || {};
            meld('stats');
            // Alleen opnieuw tekenen als er echt iets anders komt te staan
            const r = route(), rijen = $$('#inhoud [data-rij]').map(x => x.dataset.rij).join();
            const anders = r.id === 'top' && vindLijst('top').haal().map(n => n.id).join() !== rijen;
            if (anders || (eerste && r.soort !== 'home')) teken(); else toonHartjes();
            if (r.soort === 'nummer' && $('plays')) $('plays').textContent = `${meervoud(stat(r.id, 'plays'), 'keer', 'keer')} beluisterd`;
            if (r.soort === 'home' && sortering === 'plays' && gefilterd().map(n => n.id).join() !== rijen) toonUitslag();
        }, e => console.warn('Slopify: tellers niet beschikbaar', e.message));
    }

    // ── Vensters ─────────────────────────────────────────────────────────────
    function open(id) { const d = $(id); if (!d.open) d.showModal(); }

    $$('dialog').forEach(d => {
        d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-sluit]')) d.close(); });
    });
    $('podium').addEventListener('close', toonSpeelstand);

    // Karaoke op een tv of beamer: het hele scherm, met grote letters
    const kanGroot = !!document.fullscreenEnabled && !window.matchMedia('(pointer: coarse)').matches;
    function zetGroot(aan) {
        if (!kanGroot || aan === !!document.fullscreenElement) return;
        if (aan) openPodium();
        (aan ? document.documentElement.requestFullscreen({ navigationUI: 'hide' }) : document.exitFullscreen()).catch(() => toast('Volledig scherm mocht niet van je browser.'));
    }
    $$('[data-actie="groot"]').forEach(b => { b.hidden = !kanGroot; });
    $('podium').addEventListener('close', () => zetGroot(false));
    document.addEventListener('fullscreenchange', () => { zelfGescrold = 0; volgTekst(true); });

    function openPodium() {
        if (!huidig) { wissel(); if (!huidig) return; }
        open('podium');
        zelfGescrold = 0;
        volgTekst(true);
        toonSpeelstand();
    }

    // ── Er komt iemand aan ───────────────────────────────────────────────────
    // Muziek uit en een spreadsheet in beeld. Nog een keer Esc en alles gaat verder.
    const WERK = [
        ['Momentum behouden', 'Window niet verliezen', 'Team', '71%', '84%', 'Op schema'],
        ['De loop sluiten', 'Loop is aantoonbaar dicht', 'Team', '40%', '40%', 'Loopt'],
        ['Live to convert', 'Meer live, meer convert', 'n.t.b.', '55%', '63%', 'Op schema'],
        ['Optimalisatie', '200% zeker dat het niks raakt', 'Team', '200%', '200%', 'Gereed'],
        ['Buy vs. build', 'Holistische overview per element', 'n.t.b.', '10%', '10%', 'In overleg'],
        ['Quickfixes', 'Tijdelijke oplossing, sinds 2019', 'IT', '99%', '99%', 'Bijna klaar'],
        ['Meetings', 'Aantal meetings over meetings', 'Iedereen', '118%', '164%', 'Boven target'],
        ['Reach', 'Repost for more reach', 'Marketing', '62%', '70%', 'Op schema'],
        ['Data driven', 'Gevoel onderbouwd met grafiek', 'Data', '80%', '85%', 'Op schema'],
        ['Verfrissingen', 'Bier halen om 16.00', 'Stagiair', '100%', '100%', 'Gereed'],
        ['Bobbel', 'Moet iets strakker', 'Design', '35%', '50%', 'In overleg'],
        ['Totaal', '', '', '79%', '86%', ''],
    ];
    let werkVooraf = null;
    function aanHetWerk() {
        if ($('werk').open) return;
        werkVooraf = { speelde: speelt(), titel: document.title, icoon: document.querySelector('link[rel="icon"]').href };
        audio.pause();
        meld('werk');
        if ('speechSynthesis' in window) { speechSynthesis.cancel(); zetVolume($('volume').value); }
        if ('mediaSession' in navigator) navigator.mediaSession.metadata = null;
        $$('.toast, .confetti-canvas').forEach(t => t.remove());
        const kop = ['Objective', 'Key result', 'Eigenaar', 'Q3', 'Q4', 'Status'];
        const rij = (cellen, i) => `<tr><th scope="row">${i}</th>${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `<td>${esc(cellen[k] || '')}</td>`).join('')}</tr>`;
        $('werk-blad').innerHTML = `<thead><tr><th></th>${[...'ABCDEFGH'].map(l => `<th scope="col">${l}</th>`).join('')}</tr></thead>
            <tbody>${[kop, ...WERK, ...Array(28).fill([])].map((r, i) => rij(r, i + 1)).join('')}</tbody>`;
        document.title = 'OKR Q4 forecast v3 DEF (2)';
        document.querySelector('link[rel="icon"]').href = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text y=".9em" font-size="90">📊</text></svg>');
        open('werk');
    }
    $('werk').addEventListener('close', () => {
        if (!werkVooraf) return;
        const { speelde, titel, icoon } = werkVooraf;
        werkVooraf = null;
        document.title = titel;
        document.querySelector('link[rel="icon"]').href = icoon;
        if (huidig) mediaSessie(huidig);
        if (speelde) start();
    });

    let toastTimer;
    function toast(tekst) {
        if ($('werk').open) return;            // we zijn aan het werk
        $$('.toast').forEach(t => t.remove());
        const t = document.createElement('div');
        t.className = 'toast rainbow-border';
        t.setAttribute('role', 'status');
        t.textContent = tekst;
        ($$('dialog[open]').pop() || document.body).appendChild(t);
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => t.remove(), 4000);
    }

    function confetti() {
        if (rustig) return;
        const c = document.createElement('canvas');
        c.className = 'confetti-canvas';
        ($$('dialog[open]').pop() || document.body).appendChild(c);
        const x = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight;
        const kleuren = ['#f42525', '#f3f316', '#17cf17', '#11d4d4', '#3d3df5', '#f425f4', '#ff9f1c'];
        const stukjes = Array.from({ length: 160 }, () => ({
            x: W / 2, y: H * 0.7, vx: (Math.random() - 0.5) * W / 45, vy: -8 - Math.random() * H / 50,
            h: Math.random() * 6, d: (Math.random() - 0.5) * 0.4, k: kies(kleuren), b: 6 + Math.random() * 6,
        }));
        const begin = performance.now();
        let vorige = begin;
        requestAnimationFrame(function tik(nu) {
            const s = Math.min(nu - vorige, 50) / 16.7; vorige = nu;
            x.clearRect(0, 0, W, H);
            x.globalAlpha = klem((3200 - (nu - begin)) / 800, 0, 1);
            stukjes.forEach(p => {
                p.vy += 0.32 * s; p.vx *= 1 - 0.015 * s; p.x += p.vx * s; p.y += p.vy * s; p.h += p.d * s;
                x.save(); x.translate(p.x, p.y); x.rotate(p.h); x.fillStyle = p.k; x.fillRect(-p.b / 2, -p.b / 2, p.b, p.b * 1.5); x.restore();
            });
            if (nu - begin < 3200) requestAnimationFrame(tik); else c.remove();
        });
    }

    // ── Promptmachine ────────────────────────────────────────────────────────
    const PROMPT = {
        Genre: ['een smartlap', 'een hardstyle-anthem', 'een carnavalskraker', 'een powerballad', 'een zeemanslied', 'een drilltrack', 'een après-skihit', 'een musicalnummer', 'een droevige countrysong', 'een kinderliedje', 'een technotrack van 150 bpm', 'een Eurovisie-inzending'],
        Over: ['een printer die alleen op maandag werkt', 'een collega die alles beantwoordt met een duimpje', 'de laatste kroket in de kantine', 'een trampoline die verliefd is op de tuin', 'iemand die DNSSEC probeert uit te leggen op een feestje', 'een vergadering die een mail had kunnen zijn', 'het koffieapparaat dat om ontkalking smeekt', 'een Tikkie van 47 cent', 'een wachtwoord dat elke 30 dagen moet veranderen', 'een zwembad in februari', 'de ene sok die altijd overblijft', 'een Teams-geluidje dat je hoort in je dromen'],
        Twist: ['met een sleutelwissel die nergens op slaat', 'waarin de zanger halverwege begint te huilen', 'met een saxofoonsolo van een volle minuut', 'gezongen door een koor van boze oma\'s', 'met een refrein dat maar uit één woord bestaat', 'en de brug is een voicemail van de huisarts', 'met een rapcouplet door een ambtenaar', 'en aan het eind blijkt alles een droom', 'met veel te veel koebel', 'waarin iedereen in het publiek de tekst al kent'],
    };
    let worp = {};
    function toonWorp() {
        $('pm-rollen').innerHTML = Object.keys(PROMPT).map(k => `<div class="rol"><span>${k}</span><strong>${esc(worp[k])}</strong></div>`).join('');
        $('prompt-uit').value = `Maak ${worp.Genre} in het Nederlands over ${worp.Over}, ${worp.Twist}. Zing het bloedserieus. Het refrein moet zo simpel zijn dat het hele kantoor het na één keer mee kan zingen.`;
    }
    function draaiPrompt() {
        const nieuw = () => { Object.keys(PROMPT).forEach(k => { worp[k] = kies(PROMPT[k]); }); toonWorp(); };
        nieuw();
        if (rustig) return;
        $('pm-draai').disabled = true;
        let n = 0;
        const t = setInterval(() => {
            nieuw();
            $$('.rol').forEach(r => r.classList.add('draait'));
            if (++n > 12) { clearInterval(t); toonWorp(); $('pm-draai').disabled = false; }
        }, 75);
    }
    $('pm-draai').addEventListener('click', draaiPrompt);
    $('pm-kopieer').addEventListener('click', () => kopieer($('prompt-uit').value, 'Gekopieerd. De AI kan zijn borst natmaken.'));

    async function kopieer(tekst, melding) {
        try { await navigator.clipboard.writeText(tekst); toast(melding); }
        catch (e) { prompt('Kopieer dit even zelf:', tekst); }
    }

    async function deel(id, vanaf) {
        meld('deel', id);
        const n = vind(id), url = `${location.origin}/muziek/#/nummer/${encodeURIComponent(id)}${vanaf ? '?t=' + Math.floor(vanaf) : ''}`;
        if (navigator.share && vinger) { try { await navigator.share({ title: `${n.titel} op Slopify`, url }); } catch (e) {} }
        else kopieer(url, vanaf ? `Link gekopieerd, vanaf ${tijd(vanaf)}. Dat is het stuk dat ze moeten horen.` : 'Link gekopieerd. Stuur hem naar iemand die het verdient.');
    }

    // ── Premium ──────────────────────────────────────────────────────────────
    function openPremium() {
        $('pr-knop').textContent = premium ? 'Opzeggen (ondankbaar)' : 'Word Premium, het is toch gratis';
        open('premium');
    }
    $('pr-knop').addEventListener('click', () => {
        premium = !premium;
        bewaar('premium', premium);
        $('premium').close();
        teken();
        if (premium) { confetti(); toast('Welkom bij Premium. Er verandert vrijwel niets.'); }
        else toast('Opgezegd. De nepreclame heeft je gemist.');
    });

    // ── Wrapped: jouw echte cijfers, van dit apparaat ────────────────────────
    let dias = [], dia = 0;
    function maakWrapped() {
        const minuten = Math.round(Object.values(gehoord.sec).reduce((a, b) => a + b, 0) / 60);
        const top = Object.entries(gehoord.sec).map(([id, sec]) => ({ n: vind(id), sec, keer: gehoord.keer[id] || 0 }))
            .filter(x => x.n).sort((a, b) => b.keer - a.keer || b.sec - a.sec);
        if (!top.length) return [{ emoji: '🦗', kop: 'Leeg', tekst: 'Je hebt nog niks geluisterd. Zet eerst iets op en kom dan terug met spijt.' }];
        const genres = {};
        top.forEach(x => { genres[x.n.genre] = (genres[x.n.genre] || 0) + x.sec; });
        const genre = Object.entries(genres).sort((a, b) => b[1] - a[1])[0][0];
        const totaalSec = top.reduce((s, x) => s + x.sec, 0) || 1;
        const slop = Math.round(top.reduce((s, x) => s + x.n.slop * x.sec, 0) / totaalSec);
        const uur = +((Object.entries(gehoord.uren).sort((a, b) => b[1] - a[1])[0] || [new Date().getHours()])[0]);
        const type = Object.keys(hartjes).length >= 5 ? ['De Allesvreter', 'Jij geeft alles een hartje. Ook je haarborstel.']
            : top[0].keer >= 10 ? ['De Plaat die Blijft Hangen', 'Eén nummer, eindeloos. Je collega\'s kennen het inmiddels ook.']
            : uur >= 22 || uur < 6 ? ['De Nachtluisteraar', 'Overdag een nette medewerker, \'s nachts dit.']
            : uur >= 9 && uur < 17 ? ['De Betaalde Luisteraar', 'Piekmoment: onder werktijd. Wij zeggen niks.']
            : slop >= 90 ? ['De Fijnproever', 'Alleen de zuiverste slop is goed genoeg.']
            : ['De Voorzichtige Verkenner', 'Je proeft, je twijfelt, je blijft.'];
        const sinds = new Date(gehoord.sinds).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
        return [
            { emoji: '🎁', kop: 'Slopify Wrapped', tekst: `Alles wat jij sinds ${sinds} op dit apparaat hebt aangericht.` },
            { kop: minuten < 1 ? '< 1 minuut' : meervoud(minuten, 'minuut', 'minuten'), tekst: 'heb je geluisterd. In die tijd had je ook gewoon een instrument kunnen leren.' },
            { hoes: top[0].n, kop: top[0].n.titel, tekst: `was jouw nummer 1, met ${meervoud(top[0].keer, 'luisterbeurt', 'luisterbeurten')}. Vrijwillig, voor zover wij weten.` },
            { emoji: '🎼', kop: genre, tekst: 'was je topgenre. Vertel dit niet tijdens een eerste date.' },
            { emoji: '🫠', kop: slop + '% slop', tekst: `is je gemiddelde. ${slopUitleg(slop)} Je luistert het liefst rond ${uur}:00.` },
            { emoji: '🏅', kop: type[0], tekst: type[1] },
        ];
    }
    function toonDia() {
        const d = dias[dia], tint = (dia * 55 + 265) % 360;
        $('wr-dia').style.background = `linear-gradient(160deg, hsl(${tint}, 70%, 34%), hsl(${(tint + 60) % 360}, 75%, 30%))`;
        $('wr-dia').innerHTML = `
            ${d.hoes ? `<img src="${esc(hoes(d.hoes))}" alt="" style="width:170px;height:170px;object-fit:cover;border-radius:16px;margin:0 auto">` : d.emoji ? `<div class="emoji" aria-hidden="true">${d.emoji}</div>` : ''}
            <div class="groot" ${d.kop.length > 14 ? 'style="font-size:2.3rem"' : ''}>${esc(d.kop)}</div><p>${esc(d.tekst)}</p>`;
        $('wr-streepjes').innerHTML = dias.map((_, i) => `<i class="${i <= dia ? 'vol' : ''}"></i>`).join('');
        $('wr-terug').disabled = dia === 0;
        $('wr-verder').textContent = dia === dias.length - 1 ? 'Genoeg' : 'Volgende';
    }
    function openWrapped() { meld('wrapped'); dias = maakWrapped(); dia = 0; toonDia(); open('wrapped'); }
    $('wr-terug').addEventListener('click', () => { if (dia > 0) { dia--; toonDia(); } });
    $('wr-verder').addEventListener('click', () => {
        if (dia >= dias.length - 1) return $('wrapped').close();
        dia++; toonDia();
        if (dia === dias.length - 1) confetti();
    });

    // ── Uploaden ─────────────────────────────────────────────────────────────
    const up = { bestand: null, duur: 0, hoesBestand: null, zaad: '', url: null, bezig: false };

    $('up-genre').innerHTML = GENRES.map(g => `<option>${esc(g)}</option>`).join('');

    function upMelding(tekst, soort) {
        $('up-melding').hidden = !tekst;
        $('up-melding').textContent = tekst || '';
        $('up-melding').className = 'melding ' + (soort || '');
        if (tekst) $('up-melding').scrollIntoView({ block: 'nearest' });
    }

    function nieuweHoes() {
        up.hoesBestand = null;
        up.zaad = 'hoes' + Math.random();
        $('up-hoes').src = maakHoes(up.zaad);
    }

    function openUpload() {
        if (!up.bezig && !up.bestand) leegUpload();
        open('upload');
    }

    function leegUpload() {
        $('up-form').reset();
        if (up.url) URL.revokeObjectURL(up.url);
        Object.assign(up, { bestand: null, duur: 0, url: null });
        $('up-voorbeeld').hidden = true;
        $('up-voorbeeld').removeAttribute('src');
        $('up-icoon').textContent = '🎶';
        $('up-label').textContent = vinger ? 'Tik om je mp3 te kiezen' : 'Sleep je mp3 hierheen of klik om te kiezen';
        $('up-artiest').value = lees('artiest', '');
        $('up-voortgang').hidden = true;
        nieuweHoes();
        toonSlop();
        upMelding('');
    }

    function toonSlop() {
        const v = $('up-slop').value;
        $('up-slop').style.setProperty('--p', v + '%');
        $('up-slop-uit').textContent = v + '%';
        $('up-slop-tip').textContent = slopUitleg(+v);
    }
    $('up-slop').addEventListener('input', toonSlop);

    // Alleen mp3. We kijken ook in het bestand zelf, want een video die .mp3 heet blijft een video.
    async function isMp3(f) {
        const b = new Uint8Array(await f.slice(0, 4096).arrayBuffer());
        const staat = (tekst, plek) => [...tekst].every((c, i) => b[plek + i] === c.charCodeAt(0));
        if (staat('ID3', 0)) return true;
        if (staat('ftyp', 4) || staat('RIFF', 0) || staat('OggS', 0) || staat('fLaC', 0)) return false;
        return b.some((x, i) => x === 0xFF && (b[i + 1] & 0xE6) === 0xE2);      // begin van een mp3-blokje
    }

    async function kiesBestand(f) {
        if (!f) return;
        if (!/\.mp3$/i.test(f.name) || !(await isMp3(f).catch(() => false))) {
            const video = f.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(f.name);
            return upMelding(video ? 'Dat is een video. Zet hem eerst om naar mp3, wij doen alleen geluidsoverlast.'
                : /\.mp3$/i.test(f.name) ? 'Dit bestand heet mp3, maar is het niet. Zet het echt om, alleen hernoemen werkt niet.'
                : 'Alleen mp3-bestanden. Bij ons ligt de lat laag, maar er is een lat.', 'fout');
        }
        if (f.size > 20 * 1024 * 1024) return upMelding('Bestand is te groot (max 20 MB).', 'fout');

        upMelding('');
        if (up.url) URL.revokeObjectURL(up.url);
        up.bestand = f; up.duur = 0; up.url = URL.createObjectURL(f);
        const v = $('up-voorbeeld');
        v.hidden = false;
        v.onloadedmetadata = () => { up.duur = isFinite(v.duration) ? Math.round(v.duration) : 0; };
        v.onerror = () => upMelding('Je browser kan deze mp3 niet afspelen. Misschien is het bestand kapot.', 'fout');
        v.src = up.url;
        audio.pause();
        $('up-icoon').textContent = '🎧';
        $('up-label').textContent = f.name;
        if (!$('up-titel').value) {
            const naam = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
            if (!/generated|video|audio|untitled|\d{4,}/i.test(naam)) $('up-titel').value = naam.slice(0, 100);
        }
    }

    $('up-bestand').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; kiesBestand(f); });
    ['dragenter', 'dragover'].forEach(t => $('dropzone').addEventListener(t, e => { e.preventDefault(); $('dropzone').classList.add('boven'); }));
    ['dragleave', 'drop'].forEach(t => $('dropzone').addEventListener(t, e => { e.preventDefault(); $('dropzone').classList.remove('boven'); }));
    $('dropzone').addEventListener('drop', e => kiesBestand(e.dataTransfer.files[0]));
    // Bestand ergens anders op de pagina laten vallen? Ook goed.
    window.addEventListener('dragover', e => e.preventDefault());
    window.addEventListener('drop', e => {
        if (e.defaultPrevented) return;
        e.preventDefault();
        const f = e.dataTransfer && e.dataTransfer.files[0];
        if (f) { openUpload(); kiesBestand(f); }
    });

    $('up-tekst-bestand').addEventListener('change', async e => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        try {
            const { tekst, metTijd } = await leesSongtekstBestand(f);
            $('up-tekst').value = tekst;
            $('up-tekst-tip').textContent = metTijd
                ? '✓ Songtekst met tijden geladen. De karaoke loopt mee.'
                : '✓ Songtekst geladen. Na goedkeuring komen de tijden er vanzelf bij, of tik hem zelf mee.';
            upMelding('');
        } catch (fout) { upMelding(fout.message, 'fout'); }
    });

    $('up-hoes-nieuw').addEventListener('click', nieuweHoes);
    $('up-hoes-bestand').addEventListener('change', e => {
        const f = e.target.files[0];
        e.target.value = '';
        if (!f) return;
        if (!f.type.startsWith('image/')) return upMelding('Dat is geen plaatje.', 'fout');
        if (f.size > 10 * 1024 * 1024) return upMelding('Plaatje is te groot (max 10 MB).', 'fout');
        const img = new Image();
        img.onload = () => {                   // vierkant en klein maken, scheelt data voor iedereen
            const c = document.createElement('canvas'), m = Math.min(img.width, img.height);
            c.width = c.height = 600;
            const x = c.getContext('2d');
            x.fillStyle = '#ffffff'; x.fillRect(0, 0, 600, 600);      // doorzichtig plaatje: wit in plaats van zwart
            x.drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, 600, 600);
            $('up-hoes').src = c.toDataURL('image/jpeg', 0.86);
            URL.revokeObjectURL(img.src);
        };
        img.onerror = () => upMelding('Dit plaatje kan je browser niet lezen.', 'fout');
        img.src = URL.createObjectURL(f);
    });

    function naarCloudinary(bestand, soort, voortgang) {
        return new Promise((ok, fout) => {
            if (typeof CONFIG === 'undefined' || !CONFIG.cloudinaryCloudName) return fout(new Error('Opslag niet ingesteld'));
            const data = new FormData();
            data.append('file', bestand);
            data.append('upload_preset', CONFIG.cloudinaryUploadPreset);
            const x = new XMLHttpRequest();
            // Cloudinary behandelt audio onder het 'video'-resource-type
            x.open('POST', `https://api.cloudinary.com/v1_1/${CONFIG.cloudinaryCloudName}/${soort}/upload`);
            x.upload.onprogress = e => { if (e.lengthComputable && voortgang) voortgang(e.loaded / e.total); };
            x.onload = () => { try { x.status === 200 ? ok(JSON.parse(x.responseText).secure_url) : fout(new Error('Opslag weigert het bestand')); } catch (e) { fout(e); } };
            x.onerror = () => fout(new Error('Geen verbinding met de opslag'));
            x.send(data);
        });
    }

    // Zet een eigen upload door naar de beheerder. Geeft een fout als het niet lukt.
    async function stuurIn(rij, voortgang) {
        if (!rij.audioUrl && !(await isMp3(rij.bestand))) throw new Error('alleen mp3-bestanden kunnen online');
        if (!db) throw new Error('Geen verbinding met de database');
        // Links bewaren, zodat een tweede poging het bestand niet nog eens hoeft te uploaden
        if (!rij.audioUrl) rij.audioUrl = await naarCloudinary(rij.bestand, 'video', p => voortgang(p * 0.9));
        if (!rij.coverUrl) rij.coverUrl = await naarCloudinary(rij.cover, 'image');
        voortgang(0.95);
        const data = {
            titel: rij.titel, artiest: rij.artiest, genre: rij.genre, slop: rij.slop, duur: rij.duur,
            audio: rij.audioUrl, cover: rij.coverUrl, submitted_at: Date.now(), status: 'pending',
        };
        if (rij.tekst) data.tekst = rij.tekst;
        const ref = db.ref('pending_songs').push();
        await Promise.race([
            ref.set(data),
            new Promise((_, fout) => setTimeout(() => fout(new Error('De database reageert niet')), 20000)),
        ]);
        rij.bron = ref.key;
        rij.status = 'wacht';
        voortgang(1);
    }

    async function verwerkUpload(insturen) {
        if (up.bezig) return;
        const titel = $('up-titel').value.trim(), artiest = $('up-artiest').value.trim();
        if (!up.bestand) return upMelding('Kies eerst een nummer. Stilte hebben we al.', 'fout');
        if (!titel)      return upMelding('Geef je nummer een titel. Het moet ergens op aangesproken kunnen worden.', 'fout');
        if (!artiest)    return upMelding('Wie is hier verantwoordelijk voor? Vul een artiest in.', 'fout');
        if (insturen && !$('up-eigen').checked) return upMelding('Vink nog even aan dat je dit mag delen.', 'fout');

        up.bezig = true;
        const knop = $('up-verstuur');
        knop.disabled = $('up-lokaal').disabled = true;
        const balk = $('up-voortgang');
        const voortgang = p => { balk.firstElementChild.style.width = Math.round(p * 100) + '%'; };
        upMelding('');
        bewaar('artiest', artiest);

        const rij = {
            id: 'eigen-' + Date.now().toString(36), titel, artiest,
            genre: $('up-genre').value, slop: +$('up-slop').value, duur: up.duur,
            tekst: $('up-tekst').value.trim(), cover: $('up-hoes').src,
            bestand: up.bestand, status: 'lokaal', toegevoegd: Date.now(),
        };

        let fout = null, bewaard = true;
        if (insturen) {
            balk.hidden = false; voortgang(0.02);
            knop.textContent = 'Slop wordt geüpload...';
            try { await stuurIn(rij, voortgang); } catch (e) { fout = e; console.error(e); }
        }
        try { await idb.zet(rij); } catch (e) { bewaard = false; console.error(e); }
        await laadLokaal();

        up.bezig = false;
        knop.disabled = $('up-lokaal').disabled = false;
        knop.textContent = 'Loslaten op de wereld';
        balk.hidden = true;

        if (fout) {
            if (/permission/i.test(fout.message + fout.code)) fout = new Error('De database laat inzendingen nog niet toe');
            upMelding(`Insturen is niet gelukt: ${fout.message}. ${bewaard ? 'Je nummer staat wel bij Mijn uploads, daar kun je het later alsnog insturen.' : 'Probeer het zo nog eens.'}`, bewaard ? 'let-op' : 'fout');
            teken();
            if (bewaard) { up.bestand = null; knop.disabled = $('up-lokaal').disabled = true; $('upload').addEventListener('close', () => { knop.disabled = $('up-lokaal').disabled = false; }, { once: true }); }
            return;
        }
        if (!insturen && !bewaard) return upMelding('Je browser wil dit bestand niet bewaren (privévenster of te weinig ruimte?).', 'fout');

        leegUpload();
        $('upload').close();
        meld('upload', insturen);
        location.hash = '#/lijst/uploads';
        teken();
        confetti();
        toast(insturen ? 'Ingestuurd! De beheerder luistert zo, sterkte aan de beheerder.' : 'Bewaard op dit apparaat. Je geheim is veilig.');
    }

    $('up-form').addEventListener('submit', e => { e.preventDefault(); verwerkUpload(true); });
    $('up-lokaal').addEventListener('click', () => verwerkUpload(false));
    $('upload').addEventListener('close', () => $('up-voorbeeld').pause());

    async function alsnogInsturen(id, knop) {
        const rij = rijen.find(r => r.id === id);
        if (!rij || !confirm('Dit nummer insturen ter goedkeuring? Het moet zelfgemaakt zijn en je moet het mogen delen.')) return;
        knop.disabled = true;
        knop.textContent = 'Bezig...';
        try { await stuurIn(rij, p => { knop.textContent = `Bezig... ${Math.round(p * 100)}%`; }); toast('Ingestuurd! De beheerder luistert zo.'); }
        catch (e) { toast(/permission/i.test(e.message + e.code) ? 'De database laat inzendingen nog niet toe.' : `Niet gelukt: ${e.message}.`); }
        await idb.zet(rij).catch(() => {});
        await laadLokaal();
        teken();
    }

    async function wis(id) {
        if (!confirm('Dit nummer van je apparaat verwijderen? Ingestuurd? Dan blijft het wel bij de beheerder liggen.')) return;
        if (huidig && huidig.id === id) { audio.pause(); }
        await idb.weg(id).catch(() => {});
        wachtrij = wachtrij.filter(x => x !== id);
        await laadLokaal();
        meld('rij');
        location.hash = '#/lijst/uploads';
        teken();
    }

    // ── Tekst meetikken ──────────────────────────────────────────────────────
    const tik = { regels: [], tijden: [], bezig: false };
    const tikAudio = $('tik-audio');

    $('up-tikken').addEventListener('click', () => {
        if (!up.bestand) return upMelding('Kies eerst een nummer, dan kun je meetikken.', 'fout');
        tik.regels = leesTekst($('up-tekst').value).regels.map(r => r.tekst).filter(Boolean);
        if (!tik.regels.length) return upMelding('Vul eerst de songtekst in, één regel per zin.', 'fout');
        tik.tijden = []; tik.bezig = false;
        audio.pause(); $('up-voorbeeld').pause();
        tikAudio.src = up.url;
        toonTik();
        open('tikker');
        $('tik-knop').focus();
    });

    function toonTik() {
        const i = tik.tijden.length;
        $('tik-regel').innerHTML = i >= tik.regels.length
            ? 'Alles getikt! 🎉<small>Druk op Klaar.</small>'
            : `${esc(tik.regels[i])}<small>${tik.regels[i + 1] ? 'Daarna: ' + esc(tik.regels[i + 1]) : 'Dit is de laatste'}</small>`;
        $('tik-knop').textContent = !tik.bezig ? 'Start' : i >= tik.regels.length ? 'Klaar' : `TIK (${i + 1}/${tik.regels.length})`;
        $('tik-terug').disabled = !i;
    }
    $('tik-knop').addEventListener('pointerdown', e => { e.preventDefault(); tikNu(); });
    $('tik-knop').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) tikNu(); } });
    function tikNu() {
        if (!tik.bezig) { tik.bezig = true; tikAudio.currentTime = 0; tikAudio.play(); return toonTik(); }
        if (tik.tijden.length >= tik.regels.length) return tikKlaar();
        tik.tijden.push(Math.max(0, tikAudio.currentTime - 0.1));       // reactietijd eraf
        toonTik();
    }
    $('tik-terug').addEventListener('click', () => {
        tik.tijden.pop();
        tikAudio.currentTime = Math.max(0, (tik.tijden[tik.tijden.length - 1] || 0) - 0.5);
        toonTik();
        $('tik-knop').focus();
    });
    const lrcTijd = t => `[${String(Math.floor(t / 60)).padStart(2, '0')}:${(t % 60).toFixed(2).padStart(5, '0')}]`;
    function tikKlaar() {
        if (tik.tijden.length && tik.tijden.length < tik.regels.length && !confirm('Nog niet alle regels zijn getikt. De rest valt weg uit de tekst. Toch klaar?')) return;
        if (tik.tijden.length) {
            $('up-tekst').value = tik.tijden.map((t, i) => `${lrcTijd(t)} ${tik.regels[i]}`).join('\n');
            $('up-tekst-tip').textContent = '✓ Meegetikt. De karaoke loopt nu mee.';
        }
        $('tikker').close();
    }
    $('tik-klaar').addEventListener('click', tikKlaar);
    $('tikker').addEventListener('close', () => tikAudio.pause());

    // ── Alle knoppen ─────────────────────────────────────────────────────────
    const ACTIES = {
        werk: aanHetWerk, wissel, podium: openPodium, premium: openPremium, wrapped: openWrapped, upload: openUpload,
        vorige: () => verder(-1), volgende: () => verder(1),
        groot: () => zetGroot(!document.fullscreenElement),
        shuffle() {
            shuffle = !shuffle; bewaar('shuffle', shuffle);
            if (huidig && shuffle) wachtrij = [huidig.id].concat(hussel(wachtrij.filter(x => x !== huidig.id)));
            else if (huidig) {
                // Terug naar de gewone volgorde. Wat je zelf hebt toegevoegd blijft vooraan staan.
                const extra = hierna().filter(x => !volgorde.includes(x));
                wachtrij = volgorde.includes(huidig.id) ? volgorde.slice() : [huidig.id].concat(volgorde);
                wachtrij = wachtrij.filter(vind);
                wachtrij.splice(wachtrij.indexOf(huidig.id) + 1, 0, ...extra);
            }
            klaargezet = null;
            toonStanden();
            meld('rij'); bewaarPlek();
        },
        herhaal() { herhaal = { uit: 'alles', alles: 'een', een: 'uit' }[herhaal]; bewaar('herhaal', herhaal); klaargezet = null; toonStanden(); meld('rij'); },
        effecten() { tekenEffecten(); open('effecten'); },
        demp() { audio.muted = !audio.muted; zetVolume($('volume').value); },
        prompt() { if (!worp.Genre) draaiPrompt(); open('promptmachine'); },
        dj() {
            if (!('speechSynthesis' in window)) return toast('Je browser heeft geen stem voor DJ Slop.');
            dj = !dj; bewaar('dj', dj); tekenZijbalk(route());
            if (!dj) { speechSynthesis.cancel(); zetVolume($('volume').value); }
            toast(dj ? 'DJ Slop praat vanaf het volgende nummer door elke intro.' : 'DJ Slop is naar huis gestuurd.');
        },
        'lijst-speel'(b)   { const ids = vindLijst(b.dataset.lijst).haal().map(n => n.id); speel(shuffle ? kies(ids) : ids[0], ids); },
        'lijst-shuffle'(b) { shuffle = true; bewaar('shuffle', true); toonStanden(); const ids = vindLijst(b.dataset.lijst).haal().map(n => n.id); speel(kies(ids), ids); },
        'artiest-speel'(b) { const ids = vanArtiest(b.dataset.naam).map(n => n.id); speel(shuffle ? kies(ids) : ids[0], ids); },
        karaoke(b) { if (!huidig || huidig.id !== b.dataset.id) speel(b.dataset.id, zichtbareIds(b.dataset.id)); else if (!speelt()) start(); openPodium(); },
        deel: b => deel(b.dataset.id),
        'toon-alles'() { toonAlles = true; toonUitslag(); },
        zoek() {
            if ($('podium').open) $('podium').close();
            const naar = () => { const z = $('zoek'); z.focus({ preventScroll: true }); z.select(); z.closest('section').scrollIntoView({ behavior: rustig ? 'auto' : 'smooth', block: 'start' }); };
            if (route().soort === 'home') return naar();
            location.hash = '#/';
            window.addEventListener('hashchange', naar, { once: true });
        },
        insturen: b => alsnogInsturen(b.dataset.id, b),
        wis: b => wis(b.dataset.id),
    };

    let logoKliks = 0, logoTimer;
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-actie], [data-speel], [data-hart], [data-naar], [data-effect], #logo');
        if (!b) return;
        const d = b.dataset;
        if (d.actie) { if (ACTIES[d.actie]) ACTIES[d.actie](b); }
        else if (d.hart) hart(d.hart);
        else if (d.speel) {
            if (!huidig || huidig.id !== d.speel) speel(d.speel, zichtbareIds(d.speel));
            else if (!d.vanaf) wissel();
            else if (!speelt()) start();
            if (d.vanaf) { spoel(+d.vanaf); delete d.vanaf; }
        }
        else if (d.effect) {
            zetEffect(d.effect); tekenEffecten();
            const gekozen = document.querySelector(`[data-effect="${effect}"]`);
            if (gekozen) gekozen.focus();
        }
        else if (d.naar) {
            const id = b.closest('[data-tekst]').dataset.tekst;
            if (!huidig || huidig.id !== id) speel(id, zichtbareIds(id));
            zelfGescrold = 0;
            spoel(+d.naar);
            if (!speelt()) start();
        }
        else if (b.id === 'logo') {
            // Vijf keer op het logo tikken is een vorm van aandacht
            clearTimeout(logoTimer); logoTimer = setTimeout(() => { logoKliks = 0; }, 1500);
            b.querySelector('.logo-icoon').classList.add('draait');
            if (++logoKliks >= 5) { logoKliks = 0; confetti(); toast('Gefeliciteerd, je hebt niks gewonnen.'); }
        }
    });

    const toonUitslag = () => { if ($('uitslag')) $('uitslag').innerHTML = zoekUitslag(); };
    document.addEventListener('input', e => {
        if (e.target.id === 'zoek') { zoekterm = e.target.value; toonUitslag(); }
        if (e.target.id === 'sorteer') { sortering = e.target.value; toonUitslag(); }
    });

    // Op een telefoon opent de titel in de speler het grote scherm
    $('sp-naam').addEventListener('click', () => { if (huidig) openPodium(); });

    document.addEventListener('keydown', e => {
        if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
        // Staat er iets in het zoekveld, dan maakt Esc eerst dat leeg
        if (e.key === 'Escape' && !e.repeat && !$$('dialog[open]').length && !(e.target.matches('input[type=search]') && e.target.value)) {
            e.preventDefault();                // anders sluit dezelfde druk op Esc het venster meteen weer
            return aanHetWerk();
        }
        if (e.target.closest('input, textarea, select, audio')) return;
        const venster = $$('dialog[open]').pop();
        if (venster && venster.id !== 'podium') return;
        const opKnop = e.target.closest('button, a');
        const toets = e.key.toLowerCase();
        if (toets === ' ' && !opKnop) { e.preventDefault(); wissel(); }
        else if (toets === 'arrowleft')  spoel(audio.currentTime - 5);
        else if (toets === 'arrowright') spoel(audio.currentTime + 5);
        else if (toets === 'n') verder(1);
        else if (toets === 'p') verder(-1);
        else if (toets === 'l' && huidig) hart(huidig.id);
        else if (toets === 'm') ACTIES.demp();
        else if (toets === 'b' && huidig && !e.repeat && !venster && ACTIES['moment-nieuw']) ACTIES['moment-nieuw']({ dataset: {} });
        else if (toets === 'q' && ACTIES.rij) ACTIES.rij();
        else if (toets === 'f') ACTIES.groot();
        else if (toets === '/') {
            e.preventDefault();
            if ($('moment-zoek')) $('moment-zoek').focus();
            else ACTIES.zoek();
        }
        else if (toets === 't') { if ($('podium').open) $('podium').close(); else openPodium(); }
    });

    // Terug in je browser? Dan sta je weer precies waar je was. Een nieuwe pagina begint bovenaan.
    const plekken = {};
    let bezoek = (history.state && history.state.slop) || 1, laatste = bezoek;
    try { history.scrollRestoration = 'manual'; } catch (e) {}
    history.replaceState({ slop: bezoek }, '');
    window.addEventListener('scroll', () => { plekken[bezoek] = window.scrollY; }, { passive: true });
    window.addEventListener('hashchange', () => {
        const terug = history.state && history.state.slop;
        bezoek = terug || ++laatste;
        if (!terug) history.replaceState({ slop: bezoek }, '');
        laatste = Math.max(laatste, bezoek);
        const naar = terug ? plekken[bezoek] || 0 : 0;
        $$('dialog[open]').forEach(d => { if (d.id !== 'werk') d.close(); });
        if (route().soort === 'home') nieuweGroet();
        teken();
        window.scrollTo(0, naar);
        const kop = document.querySelector('#inhoud h1');      // voor wie met toetsen of een schermlezer werkt
        if (kop) { kop.tabIndex = -1; kop.focus({ preventScroll: true }); }
    });
    function toonTitel() {
        if ($('werk').open || (huidig && speelt())) return;
        const kop = route().soort !== 'home' && document.querySelector('#inhoud h1');
        document.title = kop ? `${kop.textContent} - Slopify` : 'Slopify - DNSSEC';
    }

    // Nieuw nummer goedgekeurd terwijl het tabblad openstond? Dan verschijnt het vanzelf.
    document.addEventListener('visibilitychange', async () => {
        if (document.hidden) return;
        const stand = () => JSON.stringify([online, [...fotos]]), voor = stand();
        try { await laadOnline(); } catch (e) { return; }
        if (stand() === voor) return;
        await laadLokaal();
        const n = huidig && vind(huidig.id);
        if (n && JSON.stringify(n) !== JSON.stringify(huidig)) { huidig = n; toonNummer(); } else if (n) huidig = n;
        teken();
    });

    // ── Slopify.*: alles wat de modules in muziek/slop/ mogen gebruiken ──────
    let gestart = false;
    function zetEffect(id) {
        effect = id;
        if (effect !== 'normaal') maakGeluid();
        if (gx && speelt()) gx.ctx.resume();
        pasEffectToe(); toonStanden();
        meld('effect', id);
    }
    window.Slopify = {
        $, $$, esc, kies, klem, hash, hussel, trek, tijd, meervoud, lees, bewaar, rustig, proef, db, IC,
        hoes, maakHoes, verloop, leesTekst, slopUitleg, artiestUrl,
        ACTIES, PAGINAS, EFFECTEN, BIJNAMEN, PODIA, tourdata,
        alle, vind, stat, route, teken, toast, confetti, kopieer, open, wissel, spoel, start, speelt, duur, speel, zetEffect, meld,
        audio,
        get huidig()  { return huidig; },
        get gehoord() { return gehoord; },
        get hartjes() { return hartjes; },
        get stats()   { return stats; },
        get online()  { return online; },
        get lokaal()  { return lokaal; },
        get dias()    { return { alles: dias, nu: dia }; },
        get effect()  { return effect; },
        get herhaal() { return herhaal; },
        get stopNa()  { return stopNa; },
        zetStopNa(v)  { stopNa = v; meld('rij'); },
        vinger,
        klaar: new Promise(ok => { luisteraars.klaar = [ok]; }),
        get dj()      { return dj; },
        get aanHetWerk() { return $('werk').open; },
        zetTussenstuk(fn) { tussenstuk = fn; },
        zetEigenLinks(fn) { eigenLinks = fn; },
        deel, zichtbareIds, vanArtiest, openPodium, licht, geenTekst,
        bron, plaat, maat, bewaard, nummerLijst, nuOp, hierna, zetHierna, inRij,
        zetDemping(f)     { demping = klem(f, 0, 1); zetVolume($('volume').value); },
        zetTempo(f)       { extraTempo = f; pasEffectToe(); },
        op(wat, fn)       { (luisteraars[wat] = luisteraars[wat] || []).push(fn); },
        // Gaat er in één module iets mis, dan blijft de rest gewoon werken
        module(naam, fn) {
            try { fn(window.Slopify); } catch (e) { console.error(`Slopkelder: ${naam} doet het niet`, e); }
            if (gestart) teken();
        },
    };

    // ── Starten ──────────────────────────────────────────────────────────────
    (async function () {
        zetVolume(lees('volume', 80));
        toonStanden();
        toonSpeelstand();
        pasEffectToe();
        nieuweGroet();
        let fout = false;
        try { await laadOnline(); } catch (e) { fout = true; console.error(e); }
        await laadLokaal();
        gestart = true;
        teken();
        hervatPlek();
        meld('klaar');
        if (fout) toast('Kon de nummers niet laden. Ververs de pagina even.');
        volgStats();
        checkIngestuurd();
    })();
})();
