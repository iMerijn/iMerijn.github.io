// ── Winterlaagje ❄️ ───────────────────────────────────────────────────────────
// Subtiele sneeuw op de achtergrond, sneeuwkapjes op de knoppen (vallen eraf als
// je klikt en groeien langzaam weer aan) en af en toe een dier op een slee.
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
            sleetjes(laag);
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
            kap.innerHTML = sneeuwhoop(kap);

            // Zet een script de tekst van de knop om (bijv. "Bezig..."), dan
            // verdwijnt het kapje; plaats het dan gewoon terug.
            new MutationObserver(function () {
                if (!kap.isConnected) knop.appendChild(kap);
            }).observe(knop, { childList: true });

            if (!rustig) knop.addEventListener('pointerdown', function () { schudAf(knop, kap); });
        }

        // Tekent een willekeurig, hobbelig sneeuwhoopje als SVG: hoger in het
        // midden, aflopend naar de randen, en elke knop net een beetje anders.
        function sneeuwhoop(kap) {
            var w = Math.max(Math.round(kap.getBoundingClientRect().width), 24);
            var h = 20;                                       // viewBox-hoogte; CSS bepaalt de echte hoogte
            var stap = 9 + Math.random() * 5;
            var punten = [[0, h * 0.85]];
            for (var x = stap * 0.6; x < w - stap * 0.4; x += stap * (0.7 + Math.random() * 0.6)) {
                var t = x / w;                                // 0 = links, 1 = rechts
                var bol = Math.sin(t * Math.PI);              // in het midden het dikst
                var y = h * (0.62 - bol * 0.42) + (Math.random() - 0.5) * h * 0.28;
                punten.push([x, Math.max(1, Math.min(h * 0.8, y))]);
            }
            punten.push([w, h * 0.85]);
            var d = 'M0,' + h + ' L' + punten[0][0] + ',' + punten[0][1];
            for (var i = 1; i < punten.length; i++) {         // zachte bochten tussen de punten
                var mx = (punten[i - 1][0] + punten[i][0]) / 2;
                var my = (punten[i - 1][1] + punten[i][1]) / 2;
                d += ' Q' + punten[i - 1][0].toFixed(1) + ',' + punten[i - 1][1].toFixed(1) + ' ' + mx.toFixed(1) + ',' + my.toFixed(1);
            }
            d += ' L' + w + ',' + punten[punten.length - 1][1] + ' L' + w + ',' + h + ' Z';
            return '<svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><path d="' + d + '"/></svg>';
        }

        function schudAf(knop, kap) {
            if (kap.__weg) return;                       // ligt er nog geen sneeuw: niets af te schudden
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

            // Kapje weg, en daarna langzaam weer aangroeien
            kap.style.transition = 'none';
            kap.style.transform = 'scale(0.6, 0)';
            void kap.offsetWidth;
            kap.style.transition = 'transform ' + AANGROEI_MS + 'ms cubic-bezier(.4,0,.6,1)';
            kap.style.transform = 'scale(1, 1)';
            setTimeout(function () { kap.__weg = false; }, AANGROEI_MS * 0.5);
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

    // ── Af en toe een dier op een slee ──────────────────────────────────────
    function sleetjes(laag) {
        var dieren = ['🐧', '🐧', '🐻‍❄️', '🦭', '🦊', '🐿️', '🐰', '🦉'];

        function rit() {
            if (document.hidden) { volgende(); return; }
            var dier = dieren[Math.floor(Math.random() * dieren.length)];
            var naarRechts = Math.random() < 0.5;
            var el = document.createElement('div');
            el.className = 'slee-rit';
            el.setAttribute('aria-hidden', 'true');
            el.innerHTML = '<span class="slee-dier"></span><span class="slee">🛷</span>';
            el.querySelector('.slee-dier').textContent = dier;
            laag.appendChild(el);

            // Niet dwars door knoppen onderin rijden: dan glijdt hij er net overheen
            var H = window.innerHeight, hoogsteTop = H;
            document.querySelectorAll('.bottom-btns, .quote-counter, #troll-btn').forEach(function (b) {
                var r = b.getBoundingClientRect();
                if (r.height && r.bottom > H - 160) hoogsteTop = Math.min(hoogsteTop, r.top);
            });
            el.style.bottom = (hoogsteTop < H ? H - hoogsteTop + 4 : 4) + 'px';

            var W = window.innerWidth, breed = 80;
            var van = naarRechts ? -breed : W + breed, tot = naarRechts ? W + breed : -breed;
            var spiegel = naarRechts ? 'scaleX(-1)' : 'scaleX(1)';
            var duur = 7000 + Math.random() * 3000;
            var stappen = [];
            for (var i = 0; i <= 10; i++) {
                var x = van + (tot - van) * (i / 10);
                var hobbel = (i % 2 ? -4 : 0);            // kleine hobbels in de sneeuw
                stappen.push({ transform: 'translate(' + x + 'px,' + hobbel + 'px) ' + spiegel });
            }
            var anim = el.animate(stappen, { duration: duur, easing: 'linear' });

            // Sneeuwwolkje achter de slee
            var stuif = setInterval(function () {
                var r = el.getBoundingClientRect();
                var b = document.createElement('span');
                b.className = 'sneeuwbrokje';
                b.style.left = (naarRechts ? r.left + 6 : r.right - 6) + 'px';
                b.style.top = (r.bottom - 6) + 'px';
                laag.appendChild(b);
                var a = b.animate([
                    { transform: 'translate(0,0)', opacity: 0.9 },
                    { transform: 'translate(' + (naarRechts ? -12 : 12) + 'px,-10px)', opacity: 0 }
                ], { duration: 600 });
                a.onfinish = function () { b.remove(); };
            }, 120);

            anim.onfinish = function () { clearInterval(stuif); el.remove(); volgende(); };
        }

        function volgende() {
            setTimeout(rit, 45000 + Math.random() * 45000);   // elke 45–90 seconden
        }

        window.winterSlee = rit;                             // handig om te testen in de console
        setTimeout(rit, 6000 + Math.random() * 6000);        // eerste rit na 6–12 seconden
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})();
