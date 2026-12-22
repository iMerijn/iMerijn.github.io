import test from 'node:test';
import assert from 'node:assert/strict';
import { STEP, idle, runner, move, updateTiles } from '../../game/motion.js';
import { course } from '../../game/courses.js';
import { levels } from '../../game/data.js';

function setup(width = 500) {
  const tile = course(levels[0]).tiles[0];
  tile.w = width;
  const p = runner(tile);
  const events = [];
  function tick(input = {}, count = 1) {
    for (let i=0; i<count; i++) move(p, [tile], { ...idle, ...input }, STEP, false, e => events.push(e));
  }
  return { tile, p, tick, events };
}

test('Loslaten verkort de sprong, een derde sprong kan niet', () => {
  const a = setup(), b = setup();
  a.tick({ jump: true, hold: true });
  b.tick({ jump: true, hold: true });
  a.tick({}, 40);
  b.tick({ hold: true }, 40);
  assert.ok(a.p.y - b.p.y > 44);
  b.tick({ jump: true, hold:true });
  b.tick({ hold: true }, 40);
  b.tick({ jump: true, hold:true });
  assert.deepEqual(b.events, ['jump', 'double']);
  assert.ok(b.p.y < 164);
});

test('Sprong vlak na de rand en ingedrukte sprong vlak voor de landing werken', () => {
  const a = setup(100);
  a.tick({ axis: 1 }, 28);
  assert.equal(a.p.ground, null);
  a.tick({ jump:true, hold:true });
  assert.equal(a.events[0], 'jump');
  assert.equal(a.p.jumps, 1);
  const b = setup();
  Object.assign(b.p, { y: 272, ground: null, jumps: 0, grace: 0, vy: 173 });
  b.tick({ jump: true, hold: true });
  b.tick({ hold: true }, 12);
  assert.deepEqual(b.events, ['land', 'jump']);
});

test('Dash verplaatst de loper en heeft afkoeltijd', () => {
  const { p, tick, events } = setup();
  tick({ dash: true }, 25);
  assert.ok(p.x > 150);
  assert.deepEqual(events, ['dash']);
});

test('Liften nemen de loper mee. Broze tegels herstellen zich na een val.', () => {
  const { tile, p, tick } = setup();
  tile.kind = 'lift';
  for (let i=0; i<120; i++) {
    updateTiles([tile], i * STEP, STEP);
    tick();
    assert.equal(p.ground, tile);
  }
  tile.kind = 'crumble';
  updateTiles([tile], 1, STEP);
  tick();
  for (let i=0; i<120; i++) updateTiles([tile], i * STEP, STEP);
  assert.ok(tile.gone);
  for (let i=0; i<300; i++) updateTiles([tile], i * STEP, STEP);
  assert.equal(tile.gone, 0);
});
