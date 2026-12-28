import { launch } from './motion.js';

export const isEnemy=h=>h.kind==='mail'||h.kind==='drone'||h.kind==='crab';
export function pop(run,h) {
  h.dead=true;
  run.add(150);
  run.kills++;
  run.emit('pop',h.x,h.y,'+150');
}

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
    if(h.kind==='crab') {
      h.x=h.ox+Math.sin(clock*2.7)*63;
      h.y=h.oy-10;
    }
    if(h.kind==='fire') h.y=h.oy-11-Math.abs(Math.sin(clock*2.1))*78;
    if(h.kind==='crystals') {
      const cycle=clock%2.9;
      h.active=cycle>1.82;
      h.warning=cycle>1.12 && !h.active;
    }
    const dx = Math.abs(p.x - h.x);
    if (dx > 47) continue;
    const above = h.y - p.y;
    if(h.kind==='hoop' && dx<18 && Math.abs(above+18)<23) {
      h.dead=true;
      p.jumps=1;
      p.airDash=true;
      p.cooldown=0;
      run.add(125);
      run.emit('hoop',h.x,h.y,'+125');
    }
    if(h.kind==='portal' && dx<16 && Math.abs(above+18)<24) {
      run.emit('portal',h.x,h.y);
      p.x=h.exit.x;
      p.y=h.exit.y;
      p.vy=0;
      p.ground=null;
      p.airDash=true;
      p.jumps=1;
      p.immunity=.6;
      h.dead=true;
      run.add(175);
      run.emit('warp',p.x,p.y,'+175');
      return;
    }
    if(h.kind==='bubble' && dx<24 && above>-32 && above<14 && p.vy>=0) {
      launch(p,484);
      h.pressed=t;
      run.emit('bubble',h.x,h.y);
    }
    if(h.kind==='crystals' && h.active && dx<36 && above<42 && above>-24) run.damage();
    if(h.kind==='fire' && Math.hypot(dx,above+15)<19) run.damage();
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
    if (!isEnemy(h)) continue;
    if (dx < 21 && above > -41 && above < 12) {
      const stomp = previousY <= h.y - 5 && p.vy > 0;
      if (p.dash || stomp || run.power?.contact) {
        pop(run,h);
        if (stomp) launch(p, 295);
      } else run.damage();
    }
  }
}
