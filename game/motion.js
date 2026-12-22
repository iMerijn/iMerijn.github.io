// Vaste tijdstap voor dezelfde sprong op 60, 90, 120 en 144 Hz.
export const STEP = 1 / 120;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const approach = (x, target, amount) => x + clamp(target - x, -amount, amount);
export const idle = Object.freeze({ axis: 0, jump: false, hold: false, dash: false });

export function runner(tile, x = 81) {
  return {
    x, y: tile.y, vx: 0, vy: 0, dir: 1, ground: tile, gait: 0, land: 0,
    grace: 0.1, jumps: 1, buffer: 0, canCut: false,
    dash: 0, cooldown: 0, airDash: true, immunity: 0, stun: 0, shield: false,
  };
}

export function updateTiles(tiles, t, dt) {
  for (const tile of tiles) {
    const { x, y, kind } = tile;
    if (kind === 'lift') tile.y = tile.oy + 25 * Math.sin(t * 2.45 + tile.x);
    if (kind === 'shuttle') tile.x = tile.ox + 26 * Math.sin(t * 2 + tile.y);
    tile.dx = tile.x - x;
    tile.dy = tile.y - y;
    if (tile.gone > 0) tile.gone = Math.max(0, tile.gone - dt);
    if (tile.collapse > 0 && (tile.collapse -= dt) <= 0) {
      tile.collapse = 0;
      tile.gone = 2.2;
    }
  }
}

export function launch(p, speed) {
  p.vy = -speed;
  p.ground = null;
  p.grace = 0;
  p.buffer = 0;
  p.dash = 0;
  p.jumps = 1;
  p.canCut = false;
  p.airDash = true;
}

export function move(p, tiles, input, dt, space, emit) {
  for (const key of ['dash', 'cooldown', 'immunity', 'grace', 'buffer', 'land', 'stun']) {
    p[key] = Math.max(0, p[key] - dt);
  }
  if (p.ground?.gone) p.ground = null;
  if (p.ground) {
    p.x += p.ground.dx;
    p.y += p.ground.dy;
    p.grace = .104;
    p.jumps = 1;
    p.airDash = true;
  }
  if (p.stun <= 0) {
    if (input.axis && !p.dash) p.dir = input.axis;
    if (input.jump) p.buffer = .14;
    if (input.dash && p.cooldown <= 0 && p.airDash) {
      p.dash = .151;
      p.cooldown = .62;
      p.airDash = false;
      p.vy = 0;
      p.canCut = false;
      emit('dash', p.x, p.y - 14);
    }
    if (p.buffer > 0 && !p.dash && (p.grace || p.jumps > 0)) {
      const first = !!p.grace;
      if (!first) p.jumps--;
      p.vy = first ? -358 : -330;
      p.ground = null;
      p.buffer = p.grace = 0;
      p.canCut = true;
      emit(first ? 'jump' : 'double', p.x, p.y);
    }
    // Ook een tik korter dan één frame moet de eerste trede van 28 px halen.
    if (p.canCut && !input.hold && p.vy < -269) {
      p.vy = -269;
      p.canCut = false;
    }
  }

  let belt = 0;
  if (p.dash) {
    p.vx = 498 * p.dir;
    p.vy = 0;
  } else {
    if (!p.stun) {
      const accel = input.axis ? (p.ground ? 1360 : 960) : (p.ground ? 1770 : 1090);
      p.vx = approach(clamp(p.vx, -200, 200), input.axis * 181, dt * accel);
    }
    if (p.ground?.kind === 'forward') belt = 84;
    if (p.ground?.kind === 'reverse') belt = -64;
    p.vy = Math.min(544, p.vy + (space ? 709 : 941) * dt);
  }
  const py = p.y;
  p.x += (p.vx + belt) * dt;
  p.y += p.vy * dt;
  const previous = p.ground;
  p.ground = null;
  // De voeten zijn smaller dan de oren. De buitenste pixels van een dak
  // tellen nog mee en dunne bordessen zijn van onderen doorspringbaar.
  for (const tile of tiles) {
    if (tile.gone || p.x < tile.x - 7 || p.x > tile.x + tile.w + 7) continue;
    const dy = previous === tile ? 0 : tile.dy;
    if (p.vy * dt >= dy && py <= tile.y - dy + .1 && p.y >= tile.y) {
      if (!previous && p.vy > 140) {
        p.land = .09;
        emit('land', p.x, tile.y);
      }
      p.y = tile.y;
      p.vy = 0;
      p.ground = tile;
      p.canCut = false;
      if (tile.kind === 'crumble' && !tile.collapse) tile.collapse = .72;
      break;
    }
  }
  if (p.ground) p.gait += Math.abs(p.vx) * dt * .117;
  if (p.y < 39) {
    p.y = 39;
    p.vy = Math.max(0, p.vy);
  }
}
