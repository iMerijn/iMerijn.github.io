// ── Winterlaagje ❄️ ───────────────────────────────────────────────────────────
// Subtiele sneeuw op de achtergrond, sneeuwkapjes op de knoppen (vallen eraf als
// je klikt en groeien langzaam weer aan).
// Staat vanzelf aan van 1 december t/m eind februari. Bij "minder beweging"
// (prefers-reduced-motion) alleen de sneeuwkapjes, zonder animaties.
(function () {
    var nu = new Date();
    var maand = nu.getMonth() + 1;                       // 1 = januari
    var winterseizoen = maand === 12 || maand <= 2;
    if (!winterseizoen && !/[?&]winter\b/.test(location.search)) return;  // ?winter = testen

    var rustig = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var KNOPPEN = '.site-btn, .btn-rainbow-border, a.card';
    var AANGROEI_MS = 8000;                              // zo lang duurt het voor de sneeuw terug is

    document.documentElement.classList.add('winter');

    function isDonker() {
        return document.documentElement.getAttribute('data-theme') === 'dark';
    }

    function start() {
        var laag = document.createElement('div');
        laag.className = 'winter-laag';
        document.body.appendChild(laag);

        sneeuwkappen(laag);
        if (!rustig) {
            sneeuw();
        }
    }

    // ── Sneeuw op de achtergrond ────────────────────────────────────────────
    function sneeuw() {
        var canvas = document.createElement('canvas');
        canvas.className = 'winter-sneeuw';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.insertBefore(canvas, document.body.firstChild);
        var ctx = canvas.getContext('2d');
        var W, H, vlokken = [];

        function maat() {
            var dpr = window.devicePixelRatio || 1;
            W = window.innerWidth; H = window.innerHeight;
            canvas.width = W * dpr; canvas.height = H * dpr;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            var aantal = Math.round(Math.min(90, Math.max(30, W * H / 16000)));
            while (vlokken.length < aantal) vlokken.push(nieuweVlok(true));
            vlokken.length = aantal;
        }

        function nieuweVlok(overal) {
            var r = 0.8 + Math.random() * 2.2;
            return {
                x: Math.random() * (W || window.innerWidth),
                y: overal ? Math.random() * (H || window.innerHeight) : -5,
                r: r,
                v: 0.012 + r * 0.008,                    // valsnelheid (px per ms), kleine vlokjes langzamer
                zwaai: Math.random() * Math.PI * 2,
                zwaaiSnel: 0.0006 + Math.random() * 0.0008,
                alpha: 0.35 + Math.random() * 0.45
            };
        }

        maat();
        window.addEventListener('resize', maat);

        var vorige = null;
        function tick(t) {
            if (vorige === null) vorige = t;
            var dt = Math.min(t - vorige, 50);           // tabblad even weg? niet inhalen
            vorige = t;
            ctx.clearRect(0, 0, W, H);
            // Wit op donker, lichtblauw-grijs op licht (wit zie je niet op wit)
            ctx.fillStyle = isDonker() ? '#ffffff' : '#8fa8c0';
            for (var i = 0; i < vlokken.length; i++) {
                var f = vlokken[i];
                f.zwaai += f.zwaaiSnel * dt;
                f.y += f.v * dt;
                f.x += Math.sin(f.zwaai) * 0.012 * dt;
                if (f.y > H + 5) { vlokken[i] = nieuweVlok(false); continue; }
                ctx.globalAlpha = f.alpha * (isDonker() ? 0.8 : 0.55);
                ctx.beginPath();
                ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
                ctx.fill();
            }
            ctx.globalAlpha = 1;
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    }

    // ── Sneeuwkapjes op de knoppen ──────────────────────────────────────────
    function sneeuwkappen(laag) {
        function geefKap(knop) {
            if (knop.__sneeuwkap) return;
            var kap = document.createElement('span');
            kap.className = 'sneeuwkap';
            kap.setAttribute('aria-hidden', 'true');
            knop.__sneeuwkap = kap;
            knop.appendChild(kap);
            maakHoop(kap);

            // Zet een script de tekst van de knop om (bijv. "Bezig..."), dan
            // verdwijnt het kapje; plaats het dan gewoon terug.
            new MutationObserver(function () {
                if (!kap.isConnected) knop.appendChild(kap);
            }).observe(knop, { childList: true });

            if (!rustig) knop.addEventListener('pointerdown', function () { schudAf(knop, kap); });
        }

        // Maakt een willekeurig, hobbelig sneeuwhoopje als SVG: hoger in het
        // midden, aflopend naar de randen, en elke knop net een beetje anders.
        // De doelvorm wordt bewaard, zodat de sneeuw na een klik per bultje
        // kan terugkomen in plaats van als één plaatje te worden opgeschaald.
        var H = 20;                                           // viewBox-hoogte; CSS bepaalt de echte hoogte
        var DUN = H * 0.86;                                   // flinterdun laagje dat na een klik blijft liggen

        function maakHoop(kap) {
            var w = Math.max(Math.round(kap.getBoundingClientRect().width), 24);
            var stap = 9 + Math.random() * 5;
            var doel = [[0, H * 0.85]];
            for (var x = stap * 0.6; x < w - stap * 0.4; x += stap * (0.7 + Math.random() * 0.6)) {
                var t = x / w;                                // 0 = links, 1 = rechts
                var bol = Math.sin(t * Math.PI);              // in het midden het dikst
                var y = H * (0.62 - bol * 0.42) + (Math.random() - 0.5) * H * 0.28;
                doel.push([x, Math.max(1, Math.min(H * 0.8, y))]);
            }
            doel.push([w, H * 0.85]);
            kap.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + H + '" preserveAspectRatio="none"><path/></svg>';
            kap.__pad = kap.querySelector('path');
            kap.__w = w;
            kap.__doel = doel;
            kap.__nu = doel.map(function (p) { return p[1]; });  // huidige hoogte per punt
            tekenHoop(kap);
        }

        function tekenHoop(kap) {
            var doel = kap.__doel, nu = kap.__nu, w = kap.__w;
            var d = 'M0,' + H + ' L0,' + nu[0].toFixed(1);
            for (var i = 1; i < doel.length; i++) {           // zachte bochten tussen de punten
                var mx = (doel[i - 1][0] + doel[i][0]) / 2;
                var my = (nu[i - 1] + nu[i]) / 2;
                d += ' Q' + doel[i - 1][0].toFixed(1) + ',' + nu[i - 1].toFixed(1) + ' ' + mx.toFixed(1) + ',' + my.toFixed(1);
            }
            d += ' L' + w + ',' + nu[nu.length - 1].toFixed(1) + ' L' + w + ',' + H + ' Z';
            kap.__pad.setAttribute('d', d);
        }

        // Vlokje dat van boven op de knop neerdwarrelt
        function landendVlokje(kap) {
            var r = kap.getBoundingClientRect();
            if (!r.width) return;
            var b = document.createElement('span');
            b.className = 'sneeuwbrokje';
            var maatje = 2 + Math.random() * 3;
            b.style.width = b.style.height = maatje + 'px';
            b.style.left = (r.left + 4 + Math.random() * (r.width - 8)) + 'px';
            b.style.top = (r.top + r.height * 0.4) + 'px';
            laag.appendChild(b);
            var drift = (Math.random() - 0.5) * 14, hoog = 22 + Math.random() * 18;
            var a = b.animate([
                { transform: 'translate(' + drift + 'px,' + (-hoog) + 'px)', opacity: 0 },
                { transform: 'translate(' + (drift * 0.4) + 'px,' + (-hoog * 0.6) + 'px)', opacity: 1, offset: 0.25 },
                { transform: 'translate(0,0)', opacity: 1, offset: 0.9 },
                { transform: 'translate(0,0)', opacity: 0 }
            ], { duration: 1400 + Math.random() * 600, easing: 'linear' });
            a.onfinish = function () { b.remove(); };
        }

        function schudAf(knop, kap) {
            if (kap.__weg) return;                       // ligt er (bijna) geen sneeuw: niets af te schudden
            kap.__weg = true;
            var r = kap.getBoundingClientRect();

            // Brokjes sneeuw vallen naar beneden
            for (var i = 0; i < 14; i++) {
                var b = document.createElement('span');
                b.className = 'sneeuwbrokje';
                var maatje = 3 + Math.random() * 4;
                b.style.width = b.style.height = maatje + 'px';
                b.style.left = (r.left + Math.random() * r.width) + 'px';
                b.style.top = (r.top + Math.random() * r.height) + 'px';
                laag.appendChild(b);
                var dx = (Math.random() - 0.5) * 40, dy = 40 + Math.random() * 60;
                var anim = b.animate([
                    { transform: 'translate(0, 0)', opacity: 1 },
                    { transform: 'translate(' + dx + 'px,' + dy + 'px)', opacity: 0 }
                ], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.3,.1,.7,1)' });
                anim.onfinish = (function (el) { return function () { el.remove(); }; })(b);
            }

            // Er blijft een flinterdun laagje liggen; daarna hoopt de sneeuw zich
            // weer op: elk bultje op een eigen moment en in een eigen tempo, en
            // ondertussen dwarrelen er vlokjes op de knop.
            var doel = kap.__doel;
            kap.__nu = doel.map(function () { return DUN; });
            tekenHoop(kap);
            var planning = doel.map(function () {
                var start = Math.random() * 0.45;             // wanneer dit bultje begint te groeien (0–1)
                return { start: start, duur: 0.35 + Math.random() * (1 - start - 0.35) };
            });
            var begin = performance.now();
            var vlokTimer = setInterval(function () { landendVlokje(kap); }, 260 + Math.random() * 120);
            if (kap.__groei) cancelAnimationFrame(kap.__groei);

            function groei(t) {
                var p = Math.min((t - begin) / AANGROEI_MS, 1);
                for (var i = 0; i < doel.length; i++) {
                    var q = Math.min(Math.max((p - planning[i].start) / planning[i].duur, 0), 1);
                    q = 1 - Math.pow(1 - q, 2);               // eerst sneller, daarna rustig aangroeien
                    kap.__nu[i] = DUN + (doel[i][1] - DUN) * q;
                }
                tekenHoop(kap);
                if (p > 0.5) kap.__weg = false;               // halverwege valt er weer iets af te schudden
                if (p < 1) kap.__groei = requestAnimationFrame(groei);
                else { kap.__groei = null; clearInterval(vlokTimer); }
            }
            kap.__groei = requestAnimationFrame(groei);
            setTimeout(function () { clearInterval(vlokTimer); }, AANGROEI_MS * 0.85);
        }

        document.querySelectorAll(KNOPPEN).forEach(geefKap);

        // Knoppen die later op de pagina verschijnen ook een kapje geven
        new MutationObserver(function (wijzigingen) {
            wijzigingen.forEach(function (w) {
                w.addedNodes.forEach(function (n) {
                    if (n.nodeType !== 1 || n.classList.contains('sneeuwkap')) return;
                    if (n.matches(KNOPPEN)) geefKap(n);
                    n.querySelectorAll && n.querySelectorAll(KNOPPEN).forEach(geefKap);
                });
            });
        }).observe(document.body, { childList: true, subtree: true });
    }


    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
