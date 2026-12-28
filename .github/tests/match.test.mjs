import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Match, arenaQuestions as questions, answerX } from '../../game/match.js';
import { idle } from '../../game/motion.js';

const source=readFileSync(new URL('../../quotes/quotes.md',import.meta.url),'utf8').split(/^---\s*$/m).map(s=>s.trim());

test('De arena heeft 48 verschillende echte quotes en drie unieke keuzes per beurt',()=>{
  assert.equal(questions.length,48);
  assert.equal(new Set(questions.map(q=>q.quote)).size,48);
  for(const q of questions) {
    assert.ok(source.includes(q.quote),q.quote);
    assert.equal(new Set([q.answer,...q.decoys]).size,3);
  }
});

function choose(match,player,index) {
  const p=match.fighters[player];
  for(let i=0;i<1500&&!match.verdict;i++) {
    const dx=answerX(index)-p.x;
    const input={axis:Math.abs(dx)<20 ? 0 : Math.sign(dx),jump:Math.abs(dx)<20 && !!p.ground,hold:true};
    match.step(player===0?input:idle,player===1?input:idle);
  }
  assert.equal(match.verdict.hits[player],index);
  for(let i=0;i<240&&!match.finished && match.verdict;i++) match.step(idle);
}

test('Doorloop solo een heel kaartspel met alleen bewegingsinvoer, daarna drie fouten',()=>{
  const m=new Match(false);
  const seen=new Set();
  for(let i=0;i<48;i++) {
    seen.add(m.question.quote);
    choose(m,0,m.correct);
  }
  assert.equal(seen.size,48);
  assert.equal(m.right,48);
  assert.equal(m.lives,3);
  for(let i=0;i<3;i++) choose(m,0,(m.correct+1)%3);
  assert.ok(m.finished);
  assert.equal(m.lives,0);
});

test('Een fout in een duel geeft het punt aan de ander. Bij vijf stopt het duel.',()=>{
  const m=new Match(true);
  choose(m,0,(m.correct+1)%3);
  for(let i=0;i<4;i++) choose(m,1,m.correct);
  assert.deepEqual(m.scores,[0,5]);
  assert.ok(m.finished);
});

test('Bij gelijktijdig goed en een time-out krijgt niemand een punt',()=>{
  const m=new Match(true);
  m.resolve([m.correct,m.correct]);
  for(let i=0;i<2400;i++) m.step(idle,idle);
  assert.deepEqual(m.scores,[0,0]);
  assert.ok(m.round>1);
});

test('Als twee spelers tegelijk springen, telt alleen een uniek goed antwoord',()=>{
  for (const [a,b,scores] of [[1,1,[0,0]],[1,2,[0,0]],[0,2,[1,0]],[2,0,[0,1]]]) {
    const m=new Match(true);
    m.resolve([(m.correct+a)%3,(m.correct+b)%3]);
    assert.deepEqual(m.scores,scores);
  }
});

test('Een duel stopt na twaalf rondes, ook als niemand vijf punten heeft',()=>{
  const m=new Match(true);
  for(let i=0;i<15000 && !m.finished;i++) m.step(idle);
  assert.ok(m.finished);
  assert.equal(m.round,12);
  assert.deepEqual(m.scores,[0,0]);
});

test('Zelfs één korte tik kan het antwoordblok raken',()=>{
  const m=new Match(false);
  while(m.wait) m.step(idle);
  m.step({...idle,jump:true});
  for(let i=0;i<48 && !m.verdict;i++) m.step(idle);
  assert.deepEqual(m.verdict.hits,[1]);
});
