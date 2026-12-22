import { launch } from './motion.js';

export function updateHazards(run, previousY) {
  const { hazards } = run.map;
  const { p, t } = run;
  for (const h of hazards) {
    if (h.dead) continue;
    const clock = t + h.phase;
    if (h.kind === 'mail') {
      h.x = h.ox + Math.sin(clock * 2.15) * 55;
      h.y = h.oy - 11;
    }
    if (h.kind === 'drone') {
      h.x = h.ox + Math.cos(clock * 1.8) * 50;
      h.y = h.oy - 53 + Math.sin(clock * 3.2) * 27;
    }
    if (h.kind === 'saw') {
      h.y = h.oy - 46 - Math.sin(clock * 3.4) * 30;
      h.x = h.ox + Math.cos(clock * 3.4) * 42;
    }
    if (h.kind === 'laser') {
      const cycle = clock % 3.1;
      h.active = cycle > 1.96;
      h.warning = !h.active && cycle > 1.31;
    }
    const dx = Math.abs(p.x - h.x);
    if (dx > 47) continue;
    const above = h.y - p.y;
    if (h.kind === 'spring' && dx < 23 && above >= -2 && above < 10 && p.vy >= 0) {
      launch(p, 508);
      h.pressed = t;
      run.emit('spring', h.x, h.y);
    }
    if (h.kind === 'wind' && dx < 34 && above < 89 && above >= -4 && p.vy > -387) {
      if (!h.pressed || t - h.pressed > .7) run.emit('wind', h.x, h.y);
      h.pressed = t;
      launch(p, 411);
    }
    if (h.kind === 'spikes' && dx < 26 && above < 13 && above > -25) run.damage();
    if (h.kind === 'laser' && h.active && dx < 10 && above < 108 && above > -20) run.damage();
    if (h.kind === 'saw' && Math.hypot(dx, above + 15) < 21) run.damage();
    if (h.kind !== 'mail' && h.kind !== 'drone') continue;
    if (dx < 21 && above > -41 && above < 12) {
      const stomp = previousY <= h.y - 5 && p.vy > 0;
      if (p.dash || stomp) {
        h.dead = true;
        run.add(150);
        run.kills++;
        run.emit('pop', h.x, h.y, '+150');
        if (stomp) launch(p, 295);
      } else run.damage();
    }
  }
}
