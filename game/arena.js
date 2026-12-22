import { clamp, launch } from './motion.js';

export function bossFor(level, left) {
  const max = level.world < 3 ? 3 : 4;
  return {
    id: level.world, max, hp: max, active: false, age: 0,
    x: left + 255, y: 216, next: 2, volley: 0, cooldown: 0, shots: [],
  };
}

function attack(b, p, left) {
  const angle = Math.atan2(p.y - 14 - b.y, p.x - b.x);
  const direction = p.x < b.x ? -1 : 1;
  const shot = (x, y, vx, vy, gravity = 0) => {
    b.shots.push({ x, y, vx, vy, gravity, age: 0 });
  };
  const radial = (a, v) => shot(b.x, b.y, Math.cos(a) * v, Math.sin(a) * v);
  // Elke baas heeft een eigen aanval. De eerste salvo's zijn altijd te ontwijken.
  switch (b.id) {
    case 0: // één gerichte mail
      radial(angle, 123);
      break;
    case 1: // dozen vallen op de vooraf getoonde plaatsen
      for (const x of b.targets) shot(x, 86, 0, 12, 234);
      break;
    case 2: // bugs kruipen over de grond
      for (const sign of [-1, 1]) shot(b.x, 274, sign * 138, 0);
      break;
    case 3: // ronddraaiende sterrenkrans
      for (let i=0; i<8; i++) radial(i * Math.PI / 4 + b.volley * .29, 100);
      break;
    case 4: // beltonen op verschillende hoogtes
      for (const y of b.volley % 2 ? [265, 172] : [220, 125]) shot(b.x, y, direction * 159, 0);
      break;
    case 5: // raketsalvo in een waaier of een ring
      if (b.volley % 2) {
        for (let i=0; i<9; i++) radial(i * Math.PI * 2 / 9, 114);
      } else {
        for (const d of [-.38, 0, .38]) radial(angle + d, 152);
      }
  }
  b.volley++;
  b.next = 2.45 - b.id * .12 - (b.max - b.hp) * .13;
  b.targets = null;
}

export function updateArena(run, dt, previousY) {
  const { boss: b, p, map: { arena: left } } = run;
  if (!b || !b.hp) return;
  if (!b.active) {
    if (p.x < left || run.parts !== 2) return;
    b.active = true;
    run.emit('arena', b.x, b.y);
  }
  p.x = clamp(p.x, left - 12, left + 370);
  b.age += dt;
  const wave = b.age * (1.12 + b.id * .12);
  b.x = left + 181 + Math.cos(wave) * (b.id === 4 ? 72 : 113);
  b.y = (b.id === 2 ? 240 : 214) + Math.sin(wave * 1.6) * (b.id === 2 ? 11 : 29);
  b.cooldown = Math.max(0, b.cooldown - dt);
  b.next -= dt;
  if (b.next < .66 && !b.targets) {
    b.targets = [clamp(p.x, left + 10, left + 350), clamp(p.x + (p.x < left + 180 ? 86 : -86), left, left + 360)];
    run.emit('warning', b.x, b.y);
  }
  if (b.next <= 0) attack(b, p, left);
  for (const s of b.shots) {
    s.age += dt;
    s.vy += s.gravity * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (Math.abs(s.x - p.x) < 14 && Math.abs(s.y - p.y + 16) < 19) {
      s.age = 10;
      if (p.dash) run.emit('block', s.x, s.y);
      else run.damage();
      if (run.finished || run.p !== p) return;
    }
  }
  b.shots = b.shots.filter(s => s.age < 4 && s.x > left - 18 && s.x < left + 380 && s.y < 296 && s.y > 44);
  if (b.cooldown > 0) return;
  if (Math.abs(b.x - p.x) > 31 || p.y < b.y - 23 || p.y > b.y + 49) return;
  if (p.dash || (p.vy >= 0 && previousY <= b.y - 9)) {
    b.hp--;
    b.cooldown = 1.05;
    b.shots.length = 0;
    b.next = Math.max(b.next, 1.2);
    b.targets = null;
    run.add(b.hp ? 250 : 1000);
    run.emit(b.hp ? 'strike' : 'defeat', b.x, b.y, b.hp ? '+250' : '+1000');
    launch(p, 337);
    p.vx = p.x < b.x ? -143 : 143;
    p.stun = .11;
    p.immunity = .63;
    p.cooldown = 0;
  } else run.damage();
}
