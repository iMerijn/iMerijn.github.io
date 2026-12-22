import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../../game/data.js';
import { Run } from '../../game/run.js';
import { playback } from '../../game/guides.js';
import { idle } from '../../game/motion.js';

for (const level of levels) {
  test(level.number + ' • alle parels en quotedelen zonder schade tot de finish', () => {
    const run = new Run(level);
    const input = playback(level.index);
    for (let frame=0; frame<5400 && !run.finished; frame++) run.step(input());
    assert.equal(run.finished, true);
    assert.equal(run.parts, 2);
    assert.equal(run.gems, 3);
    assert.equal(run.misses, 0);
    if (level.boss) assert.equal(run.boss.hp, 0);
    assert.equal(run.stars, 3);
    const time = run.time;
    run.step(input());
    assert.equal(run.time, time);
  });
}

test('De klok start bij de eerste actie. Een val kost een hart en bewaart de buit.', () => {
  const run = new Run(levels[0]);
  for (let i=0; i<120; i++) run.step(idle);
  assert.equal(run.time, 0);
  for (let i=0; i<400 && !run.misses; i++) run.step({...idle, axis: 1});
  assert.equal(run.parts, 1);
  assert.equal(run.misses, 1);
  assert.equal(run.hearts, 2);
  assert.equal(run.p.x, 81);
});

test('Een schild blokkeert schade. Drie harten op herstelt op het checkpoint met tijdstraf.', () => {
  const run = new Run(levels[5]);
  const input = playback(5);
  for (let i=0; i<3000 && !run.flag; i++) run.step(input());
  assert.ok(run.flag);
  run.p.shield = true;
  run.damage();
  assert.equal(run.p.shield, false);
  assert.equal(run.misses, 0);
  for (let i=0; i<3; i++) run.damage(true);
  assert.equal(run.hearts, 3);
  assert.equal(run.penalty, 5);
  assert.equal(run.p.x, run.flag.x);
});

test('Een korte tik bij de eerste rand is al genoeg voor het volgende dak', () => {
  const run = new Run(levels[0]);
  for (let frame=0; frame<300 && run.p.x < 370; frame++) run.step({...idle, axis: 1});
  run.step({...idle, axis: 1, jump:true});
  for (let frame=0; frame<108 && !run.p.ground; frame++) run.step({...idle, axis: 1});
  assert.equal(run.p.ground, run.map.path[2]);
});

test('De vonkenbonus loopt op tot 30 punten, vervalt bij wachten en herstelt een hart bij 15 vonken',()=>{
  const run=new Run(levels[0]);
  run.hearts=2;
  for(let i=0;i<14;i++) run.collect({kind:'spark'});
  assert.equal(run.points,10+15+20+25+10*30);
  assert.equal(run.hearts,2);
  run.step({...idle,jump:true});
  for(let i=0;i<300;i++) run.step(idle);
  const before=run.points;
  run.collect({kind:'spark'});
  assert.equal(run.points-before,10);
  assert.equal(run.hearts,3);
});
