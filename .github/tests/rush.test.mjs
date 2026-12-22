import test from 'node:test';
import assert from 'node:assert/strict';
import { Rush } from '../../game/rush.js';
import { Run } from '../../game/run.js';
import { playback } from '../../game/guides.js';
import { idle } from '../../game/motion.js';
import { questions } from '../../game/match.js';

function win(rush) {
  const run=new Run(rush.level,()=>{},rush);
  const input=playback(run.level.index,true);
  for(let i=0;i<1600 && !run.finished;i++) run.step(input());
  assert.equal(run.finished,true);
  assert.equal(run.boss.hp,0);
  assert.equal(run.misses,0);
  assert.equal(run.ghost.length,0);
  return run;
}

test('Bazenstrijd is tot en met Error 500 zonder schade uit te spelen',()=>{
  const rush=new Rush();
  let total=0;
  for(let i=0;i<6;i++) {
    assert.equal(rush.level.world,i);
    const run=win(rush);
    total+=run.score;
    rush.complete(run);
    rush.complete(run);
    assert.equal(rush.cleared,i+1);
    assert.equal(rush.hearts,3);
  }
  assert.equal(rush.correct,6);
  assert.equal(rush.done,true);
  assert.equal(rush.score,total);
});

test('Geen gratis herstel tussen bazen. Eén hart terug bij direct goed antwoorden.',()=>{
  const rush=new Rush();
  rush.hearts=1;
  const run=win(rush);
  run.wrong++;
  rush.complete(run);
  assert.equal(rush.hearts,1);
  rush.complete(win(rush));
  assert.equal(rush.hearts,2);
  assert.equal(rush.correct,1);
});

test('Laatste hart verloren stopt de serie, zonder tussenpunt of score voor een halve ronde',()=>{
  const rush=new Rush();
  const run=new Run(rush.level,()=>{},rush);
  run.step({...idle,axis:1});
  for(let i=0;i<4500 && !run.finished;i++) run.step(idle);
  assert.equal(run.finished,true);
  assert.equal(run.hearts,0);
  assert.equal(run.penalty,0);
  assert.ok(run.boss.hp>0);
  rush.complete(run);
  assert.equal(rush.cleared,0);
  assert.equal(rush.score,0);
});

test('Alle 36 vragen kunnen terugkomen, zonder herhaling binnen dezelfde serie',()=>{
  const all=new Set();
  for(let i=0;i<6;i++) {
    const rush=new Rush(()=>i/6);
    const quotes=rush.rounds.map(l=>l.a+l.b+l.answer+l.tail);
    assert.equal(new Set(quotes).size,6);
    for(const quote of quotes) all.add(quote);
  }
  assert.deepEqual(all,new Set(questions.map(q=>q.quote)));
});
