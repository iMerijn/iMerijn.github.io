// Lees van links naar rechts. Eén groep is één platform. Het cijfer is de
// hoogte in treden van 28 px. Voorvoegsels =, +, > en ~ bepalen de afstand.
// q quote, g parel, G parel op zijpad, c checkpoint, p koffie, s springveer,
// e envelop, d drone, x punten, l laser, k zaag, t wind, n smalle richel,
// o vuurring, f vuurbol, u bubbel, m krab, z portaal, i kristallen.
// a/b lopende banden, r broos, v/h lift. De doorgang naar de arena of
// brievenbus wordt aan het einde van de route toegevoegd.
export const routes = [
  // Daken. De eerste quote zweeft al op het startdak.
  '=0q 1g 2 1e 0c 1G 2q 1s >3g 2 1e',
  '1g 1s >4q 3d 2n 1c 0s +3G 2e 2q 1x 1g 0s >2',
  '1p 2x 1e 0q +1g 2d 2c 1s >4n 3g +3e 2q 1x 1G +2d 0',
  '0e 1g 1s >3q 2d 1G 0c 2x 2q +2n 1g 0p',

  // Sorteercentrum. Versnellen met de band mee of juist ertegenin.
  '0b >1g 2q 2a 1e 0b >1G 1c 2a 3d 2q 1b >2g 1x 0',
  '1b >2n 2g 1q 0a 1e 1b >2x 1c 0G 1s >4p 3q 2a 1d 0b ~1g',
  '1h 2g 2a 1v 1q 1d 0c 1b ~2n 2p 1x 0G 1h 1q 2e 3v 2b ~1g 0',
  '1v 1b >2q 1d 0G 1h 2c 1x 0g 0b ~2q 2a 1g 0p',

  // Api-rots. Verticale routes, wind en instortende rotsblokken.
  '0t +3g 3v 2q 1x 0G 1v 1c 0t >4d 3p 2q 2s >5g 3n 2e 1',
  '1r 2r 2q 1G 0e 0t +3r 3g 2c 1v 1d 0p 1r 2r 3q 2s >4g 2x 0',
  '2g 2r +2n 1q 1h 0t >4r 3d 2c 1s >4g 3v 2x 1p 2r 3q 2G 1e 0r +1',
  '0t +4g 3r 2q 1v 1d 0G 1c 1s >4r 3g 2x 2q 1r 0p',

  // Kermis. Draaiende zagen en bewegende podia.
  '1k 1g 0s +3q 3h 2k 1p 1G 1c 0b >2v 2d 1q 0t +4g 3h 2k 0',
  '1v 2h 2q 1k 0s >4g 3n 3d 2r 1c 2k 1G 0p 1b ~2q 1h 1v 2g 2x 0',
  '1g 1v 2d 1h 2q 1k 0t >4r 3r 2c 1G 1e 0s >4k 3q 2p 2b >2h 1k 0g',
  '1k 0g 0b ~1q 2v 2d 1G 1c 2h 1k 0t >3q 2r 1g 0p',

  // Kantoor. Slapende lasers geven een waarschuwing voor ze aanspringen.
  '0l 1g 1a 2q 1d 1l 0G 1v 1c 2p 2r 1l 0s >4q 3e 2h 2g 1l 0',
  '1h 1a 0G 1l 2q 1k 1b >2r 2g 1c 2v 2l 1d 0p 0s >4r 3q 2h 1l 0g',
  '1l 2r 2g 1k 0t >4q 3n 2l 1p 1v 2c 2d 1G 1a 0x 0b >2q 1k 1l 0s >3g 1',
  '1a 2g 1l 0q 1v 1r 2d 1c 0s >4g 3k 2q 2h 1G 0l 0p',

  // Ruimte. Minder zwaartekracht, lange sprongen en hoge routes.
  '+2g >2r >2q 1d 0l 1h +3n 2G 1c 0t ~4k 3v +3q 2p 1r >2g 1l 0',
  '1b ~3g 2v 1x +2q >2r 1k 0p 1h >2G 1c 0s ~4d 3r 2l +3q 2a 1r >2g 1k 0',
  '1d 1l +2g 2h >2q 1k 0s ~4r 3v 2p 1c 1G 0b ~2r +3d 2h 1l 0t >4q 3k 2r >2g 1x 0',
  '1v +2g >2r 1k 0q 1l 2h +3d 2p 2c 1r +2g 1b ~3q 2k 1l 0G 1e 0p',

  // Nachtmarkt. De ringen belonen een hoge route over de vuurpotten.
  '=0q 1o +2g 1e 0f 0c 1s >4G 2q 2o +3g 2f 1p 0',
  '1g 2f 1q 1b ~2o +3n 2G 1r 0c 1v 1f 0p 0s >4q 3g 2d 2o +2f 0',
  '1h 2o +3g 2f 1q 0s >3r 2r 1G 1c 0f 1b ~2g 1e 1v 2q 1f 0o +2n 1',
  '1o +2g 1e 0f 1s >4q 3G 2d 1c 2r 2f 1v 2q 1g 0o +1p',

  // Ruisrif. Bubbels stuwen je omhoog, krabben bewaken de steigers.
  '0u >4g 3q 2m 1o +2G 1c 0u ~4n 3v 2q 1m 1g 0s +2h 1',
  '1m 1g 0u ~4q 3r 2x 2o >3h 2c 1G 0m 0u >4r 3d 2q 1g 1m 0',
  '0b ~2g 1u >5r 4m 3q 2v 1p 1k 0G 1c 1m 0u ~4h 3g 2r 2q 1o +2m 0',
  '1m 0u >4g 3r 2q 1G 1h 2c 1k 0u ~4q 3m 2g 1d 0p',

  // Glitchpaleis. Via een hoog portaal sla je één gevaar over.
  '1g 1z 1i 2q 1r 0s >3g 2i 1c 1h 2o +2G 1z 0k 1q 0i 1v 1p',
  '0i 1o >3q 2r 1u >4g 3z 3f 2m 1c 0G 1i 2h 1q 1d 1b ~2g 1l 0',
  '1z 0l 1g 1f 0u >4q 3i 2h 1G 1c 2v 2m 1o +2r 1z 1k 2q 1i 0s >4g 2n 0',
  '1i 1g 1b ~2q 1z 1f 2h 1G 0c 1m 0u ~4g 3i 2o +3q 2r 1l 0p',
];

const distances = { '=': 0, '+': 100, '>': 135, '~': 159 };
const platformTypes = {
  n: 'ledge', r: 'crumble', b: 'forward', a: 'reverse', v: 'lift', h: 'shuttle',
};
const hazardTypes = { o:'hoop', f:'fire', u:'bubble', m:'crab', z:'portal', i:'crystals', x: 'spikes', e: 'mail', d: 'drone', k: 'saw', l: 'laser', t: 'wind', s: 'spring' };
const widths = { o:152, f:163, u:148, m:193, z:178, i:178, n: 69, r: 86, h: 92, v: 92, b: 189, a: 158, c: 179, e: 180, d: 153,
  k: 172, x: 176, s: 141, l: 187, G: 195, t: 149, q: 159 };

export function course(level, battleOnly = false) {
  const tiles = [], hazards = [], items = [], flags = [], path = [];
  let end = 0, quote = 0;
  function platform(x, y, w, kind = 'ground') {
    const tile = { x, y, w, kind, ox: x, oy: y, dx: 0, dy: 0, collapse: 0, gone: 0 };
    tiles.push(tile);
    return tile;
  }
  function pickup(kind, x, y, part = 0) {
    items.push({ kind, x, y, part, taken: false });
  }
  function fightingPlatforms(left) {
    platform(left + 43, 216, 75, 'ledge');
    platform(left + 241, 216, 75, 'ledge');
  }
  if (battleOnly) {
    const arena = 512;
    const finish = arena + 428;
    const width = arena * 2 + 360;
    path.push(platform(0, 284, width));
    fightingPlatforms(arena);
    return { tiles, path, hazards, items, flags, arena, finish, width };
  }
  function sparks(from, to, gap) {
    if (gap < 30) return;
    const count = gap > 90 ? 5 : 3;
    for (let i = 1; i <= count; i++) {
      const t = i / (count + 1);
      const x = from.x + from.w - 24 + t * (gap + 48);
      const rise = Math.max(0, from.y - to.y);
      const arc = 41 + gap * 0.18 + rise * 0.32;
      pickup('spark', x, from.y - 20 + t * (to.y - from.y) - Math.sin(Math.PI * t) * arc);
    }
  }

  path.push(platform(0, 284, level.index === 0 ? 240 : 283));
  end = path[0].w;
  for (const token of (level.route ?? routes[level.index]).split(' ')) {
    const [, prefix, height, code] = token.match(/^([=+>~]?)([0-5])([a-zG]?)$/);
    const gap = distances[prefix] ?? (level.world === 0 ? 49 : 61);
    const y = 284 - Number(height) * 28;
    const w = widths[code] || 126;
    const x = end + gap, cx = x + w / 2;
    const tile = platform(x, y, w, platformTypes[code]);
    tile.code = code;
    sparks(path.at(-1), tile, gap);
    path.push(tile);
    if (code === 'g') pickup('gem', cx, y - 59);
    if (code === 'G') {
      platform(cx - 36, y - 85, 78, 'ledge');
      pickup('gem', cx + 3, y - 109);
      pickup('spark', x + 17, y - 54);
      pickup('spark', x + 37, y - 80);
    }
    if (code === 'p') pickup('coffee', cx, y - 27);
    if (code === 'q') pickup('quote', cx, y - 35, quote++);
    if (code === 'c') flags.push({ x: cx, y, active: false, tile });
    if (hazardTypes[code]) hazards.push({
      kind: hazardTypes[code], x: ['s','t','u'].includes(code) ? x + w - 42 : cx,
      y, ox: cx, oy: y, phase: (x % 197) * 0.03, dead: false,
    });
    end = x + w;
  }

  // Het blauwe portaal komt boven de veilige voorrand twee platforms verder uit.
  for(const h of hazards) {
    if(h.kind==='hoop') h.y-=74;
    if(h.kind==='bubble') h.y-=23;
    if(h.kind==='portal') {
      const exit=path[path.findIndex(p=>p.x+p.w/2===h.x)+2];
      h.y-=84;
      h.exit={x:exit.x+14,y:exit.y-46};
    }
  }

  const arena = level.boss ? end + 116 : null;
  const finish = end + (level.boss ? 544 : 202);
  const last = platform(end + 42, 284, finish - end + 88, 'ground');
  sparks(path.at(-1), last, 42);
  path.push(last);
  if (level.boss) {
    flags.push({ x: arena - 28, y: 284, active: false, tile: last });
    fightingPlatforms(arena);
  }
  return { tiles, path, hazards, items, flags, arena, finish, width: finish + 130 };
}
