export function celebrateFromCounter() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const counter = document.getElementById('quote-counter');
    const rect = counter.getBoundingClientRect();
    const ox = rect.left + rect.width / 2;
    const oy = rect.top + rect.height / 2;

    counter.classList.remove('mijlpaal');
    void counter.offsetWidth;            // animatie opnieuw laten starten
    counter.classList.add('mijlpaal');

    const canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) { canvas.remove(); return; }
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Regenboogkleuren van de site
    const kleuren = ['#f42525', '#f3f316', '#17cf17', '#11d4d4', '#3d3df5', '#f425f4', '#ff9f1c'];
    const kleur = () => kleuren[Math.floor(Math.random() * kleuren.length)];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const G = 0.15;                     // zwaartekracht (px per frame²)
    const cx = W / 2, cy = H / 2;
    const deeltjes = [];

    // 1. Fontein: confetti vliegt van de counter naar (rond) het midden
    for (let i = 0; i < 150; i++) {
        const T  = rnd(38, 60);          // frames tot aankomst bij het doel
        const tx = cx + rnd(-0.28, 0.28) * W;
        const ty = cy + rnd(-0.18, 0.12) * H;
        deeltjes.push({
            soort: 'confetti', x: ox + rnd(-10, 10), y: oy,
            vx: (tx - ox) / T, vy: (ty - oy) / T - 0.5 * G * T,
            aankomst: T, w: rnd(6, 10), h: rnd(10, 16),
            hoek: rnd(0, Math.PI), draai: rnd(-0.25, 0.25),
            zwaai: rnd(0, Math.PI * 2), kleur: kleur(), leeftijd: 0, alpha: 1,
            start: Math.floor(rnd(0, 18)) // niet alles tegelijk
        });
    }

    // 2. Vuurwerk: een paar knallen in het midden zodra de confetti aankomt
    function knal(x, y, wanneer) {
        const k = kleur(), n = 46;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2, v = rnd(2.5, 5.5);
            deeltjes.push({
                soort: 'vonk', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                r: rnd(1.8, 3), kleur: Math.random() < 0.8 ? k : '#ffffff',
                leeftijd: 0, alpha: 1, start: wanneer
            });
        }
    }
    knal(cx, cy - H * 0.08, 45);
    knal(cx - W * 0.2, cy - H * 0.16, 62);
    knal(cx + W * 0.2, cy - H * 0.12, 78);

    // Natuurkunde in vaste stappen van 1/60 s, zodat de animatie op een
    // 60 Hz- en een 120 Hz-scherm even lang duurt.
    const STAP = 1000 / 60;
    let frame = 0, vorige = null, opgespaard = 0;

    function stap() {
        frame++;
        for (const d of deeltjes) {
            if (frame < d.start || d.alpha <= 0) continue;
            d.leeftijd++;
            if (d.soort === 'confetti') {
                if (d.leeftijd < d.aankomst) {
                    d.vy += G;                       // vliegt in een boog naar het doel
                } else {
                    d.vx *= 0.96;                    // daarna rustig naar beneden dwarrelen
                    d.vy = Math.min(d.vy + 0.05, 2.2);
                    d.x += Math.sin(d.zwaai + d.leeftijd / 9) * 0.9;
                    if (d.leeftijd > d.aankomst + 130) d.alpha -= 0.012;
                }
                d.x += d.vx; d.y += d.vy; d.hoek += d.draai;
            } else {
                d.vx *= 0.955; d.vy = d.vy * 0.955 + 0.05;
                d.x += d.vx; d.y += d.vy;
                d.alpha -= 0.014;
            }
            if (d.y > H + 40) d.alpha = 0;
        }
    }

    function teken() {
        ctx.clearRect(0, 0, W, H);
        let levend = 0;
        for (const d of deeltjes) {
            if (d.alpha <= 0) continue;
            levend++;
            if (frame < d.start) continue;
            if (d.soort === 'confetti') {
                ctx.save();
                ctx.globalAlpha = Math.max(d.alpha, 0);
                ctx.translate(d.x, d.y); ctx.rotate(d.hoek);
                ctx.scale(1, Math.cos(d.hoek * 1.7)); // kanteleffect
                ctx.fillStyle = d.kleur;
                ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
                ctx.restore();
            } else {
                ctx.globalAlpha = Math.max(d.alpha, 0);
                ctx.fillStyle = d.kleur;
                ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
                ctx.globalAlpha = 1;
            }
        }
        return levend;
    }

    function tick(nu) {
        if (vorige === null) vorige = nu;
        opgespaard += Math.min(nu - vorige, 100);   // tabblad even weg? niet inhalen
        vorige = nu;
        while (opgespaard >= STAP) { stap(); opgespaard -= STAP; }
        const levend = teken();
        if (levend > 0 && frame < 720) requestAnimationFrame(tick);
        else canvas.remove();
    }
    requestAnimationFrame(tick);
}
