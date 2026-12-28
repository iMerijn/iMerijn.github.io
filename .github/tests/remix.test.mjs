import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../../game/courses.js';
import { Profile } from '../../game/storage.js';
import { Run } from '../../game/run.js';
import { Editor } from '../../game/studio.js';
import { Marathon, challenge, encode, decode, generate, remixLevel, choices } from '../../game/remix.js';

test('Reeksen zijn reproduceerbaar en wisselen alle werelden, bazen en quotes af',()=>{
  const questions=new Set(),bosses=new Set();
  for(let n=1;n<=48;n++) {
    const plan=generate(9378,n);
    assert.deepEqual(plan,generate(9378,n));
    assert.deepEqual(decode(encode(plan)),plan);
    assert.equal(plan.boss,n%3===0);
    if(plan.boss) bosses.add(plan.world);
    questions.add(plan.question);
    if(n===27) assert.equal(bosses.size,9);
  }
  assert.equal(questions.size,48);
});

test('Deelcodes accepteren alleen bestaande types en houden de verplichte voorwerpen intact',()=>{
  const code='140170l5f03562x135c035u1309035600135f0313';
  assert.equal(encode(generate(246811)),code);
  assert.deepEqual(challenge('#baan='+code),{plan:generate(246811)});
  for(const s of [null,3,'',code+'1',code+'\n','1<script>',code.slice(1),'2'+code.slice(1),
    code.slice(0,7)+'00'+code.slice(9),'140zz'+code.slice(5),'14017zz'+code.slice(7)]) {
    assert.equal(decode(s),null);
    assert.equal(challenge('#baan='+s),null);
  }
  for(const hash of ['#reeks=','?reeks=12','#reeks=0','#reeks=-14','#reeks=1234567','#reeks=1e2']) {
    assert.equal(challenge(hash),null);
  }
  assert.deepEqual(challenge('#reeks=12'),{seed:12});
});

test('De Levelstudio kan elk bouwstuk, elke hoogte en afstand opslaan, laden en terugdraaien',()=>{
  const p=new Profile(null);
  const editor=new Editor(p,generate(2026));
  const saved=encode(editor.plan);
  for(let i=0;i<18;i++) {
    editor.change('slot',i);
    for(let n=0;n<choices(i).length;n++) {
      editor.change('piece',1);
      editor.change('gap');
      editor.change('elevation');
      const plan=decode(encode(editor.plan));
      assert.deepEqual(plan,editor.plan);
      const level=remixLevel(plan);
      const map=course(level);
      assert.equal(map.items.filter(it=>it.kind==='gem').length,3);
      assert.equal(map.items.filter(it=>it.kind==='quote').length,2);
      assert.equal(map.flags.length,plan.boss?2:1);
      assert.equal(map.path.length,20);
    }
  }
  editor.change('boss');
  editor.change('theme',-1);
  editor.change('question',1);
  const before=encode(editor.plan);
  editor.load(saved);
  assert.equal(encode(editor.plan),saved);
  editor.change('undo');
  assert.equal(encode(editor.plan),before);
  assert.ok(editor.history.length<=40);
});

test('Drie rondes uit dezelfde deellink zijn zonder schade en zonder hulp uit te spelen',()=>{
  const series=new Marathon(246811);
  const inputs=[
    [[75,150,360,435,450,540,645,750,765,855,990,1305,1500,1635,1755,1770],[0,90,195,285,375,465,555,660,690,780,870,960,1050,1080,1170,1275,1365,1455,1545,1575,1665,1785,1845,1935],[1425,0,1455,1]],
    [[75,165,180,270,285,375,495,585,960,1005,1290,1590,1920,1965,2070],[0,105,195,300,405,510,600,690,795,885,975,1065,1155,1260,1350,1455,1560,1650,1740,1830,1935,1995,2085,2115],[]],
    [[75,240,255,360,450,525,540,720,810,885,1020,1140,1230,1320,1410,1500,1650,1830,1860,1965,2070,2250,2295,2610],[0,90,180,285,375,465,555,645,735,825,975,1065,1155,1245,1335,1425,1515,1605,1695,1785,1875,1980,2085,2175,2265,2400,2475,2550,2685],[2280,0,2310,-1,2340,1,2355,-1,2385,0,2400,-1,2415,0,2475,1,2490,0,2520,1,2535,0,2550,1,2565,0,2580,1,2595,0,2610,1,2625,-1,2640,1]],
  ];
  for(const [jumps,dashes,turns] of inputs) {
    const run=new Run(series.level);
    let axis=1, cursor=0;
    for(let frame=0;frame<4200 && !run.finished;frame++) {
      if(frame===turns[cursor]) { axis=turns[cursor+1]; cursor+=2; }
      run.step({axis,hold:true,jump:jumps.includes(frame),dash:dashes.includes(frame)});
    }
    assert.ok(run.finished);
    assert.equal(run.stars,3);
    assert.equal(run.ghost.length,0);
    series.complete(run);
    series.complete(run);
  }
  assert.equal(series.cleared,3);
  assert.ok(series.score>10000);
});

test('Eindeloos herstelt alleen bij een direct goed antwoord en stopt bij het laatste hart',()=>{
  const s=new Marathon(246811);
  const run=new Run(s.level);
  run.hearts=1;
  for(let i=0;i<15;i++) run.collect({kind:'spark'});
  assert.equal(run.hearts,1);
  run.damage(true);
  assert.equal(run.finished,true);
  s.complete(run);
  assert.equal(s.cleared,0);
  s.complete({level:s.level,hearts:1,wrong:1,time:40,score:400,finished:true});
  assert.equal(s.hearts,1);
  s.complete({level:s.level,hearts:1,wrong:0,time:30,score:500,finished:true});
  assert.equal(s.hearts,2);
  const cache=new Map();
  const storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
  const p=new Profile(storage);
  p.studio=encode(generate(3812));
  assert.equal(p.finishMarathon(s).high,true);
  assert.equal(p.finishMarathon({...s,cleared:1,score:45000}).high,false);
  const q=new Profile(storage);
  assert.deepEqual(q.marathon,{seed:246811,cleared:2,score:900});
  assert.equal(q.studio,p.studio);
  assert.equal(q.stars+q.tourStars,0);
});
