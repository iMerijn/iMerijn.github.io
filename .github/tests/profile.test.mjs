import assert from 'node:assert/strict';
import test from 'node:test';
import { Profile, dayKey, dailyLevels } from '../../game/storage.js';

function memory() {
  const map=new Map();
  return { getItem:k=>map.get(k), setItem:(k,v)=>map.set(k,v), removeItem:k=>map.delete(k) };
}
test('Verschillende pogingen kunnen verschillende sterren en persoonlijke records opleveren', () => {
  const store=memory();
  const p=new Profile(store);
  assert.ok(p.unlocked(0));
  assert.ok(!p.unlocked(1));
  p.finish({ level:{index:0}, time:22,t:22,score:400,gems:3,misses:1,wrong:0,ghost:[3,4,2] });
  assert.equal(p.stars,2);
  assert.ok(p.unlocked(1));
  p.finish({ level:{index:0}, time:24,t:24,score:600,gems:0,misses:0,wrong:0,ghost:[4,3,1] });
  const q = new Profile(store);
  assert.equal(q.stars,3);
  assert.deepEqual(q.ghost(0),[3,4,2]);
  assert.equal(q.records[0].score,600);
  assert.equal(q.records[0].time,22);
  assert.equal(q.next,1);
});

test('Dagrun is reproduceerbaar en wisselt tegen Nederlandse middernacht, ook in de zomertijd', () => {
  assert.equal(dayKey(new Date('2026-03-16T22:59:59Z')), '2026-03-16');
  assert.equal(dayKey(new Date('2026-03-16T23:00:00Z')), '2026-03-17');
  assert.equal(dayKey(new Date('2026-06-30T22:00:00Z')), '2026-07-01');
  for(let day=1;day<=30;day++) {
    const date=dayKey(new Date(2026,1,day,12));
    const a=dailyLevels(date);
    assert.deepEqual(a,dailyLevels(date));
    assert.equal(new Set(a.map(i=>Math.floor(i/4))).size,3);
    assert.ok(a[0]%4!==3 && a[1]%4!==3 && a[2]%4===3);
  }
  const p=new Profile(memory());
  p.finishDay('2026-09-11',3000,70);
  p.finishDay('2026-09-11',2000,69);
  assert.deepEqual(p.daily['2026-09-11'],{score:3000,time:69});
  assert.equal(p.completed,0);
});

test('Zonder opslag kan de speler deze sessie gewoon verder spelen', () => {
  const p=new Profile(null);
  assert.equal(p.save(),false);
  assert.equal(p.ghost(0),null);
  const result=p.finish({ level:{index:0},time:17,t:17,score:200,gems:3,misses:0,wrong:0,ghost:[] });
  assert.equal(result.saved,false);
  assert.equal(p.next,1);
});

test('De dagrun wisselt elke dag van startwereld en biedt binnen 18 dagen alle levels',()=>{
  const routes=Array.from({length:365},(_,day)=>dailyLevels(dayKey(new Date(Date.UTC(2026,0,1+day,12)))));
  for(let i=1;i<routes.length;i++) {
    assert.notEqual(Math.floor(routes[i-1][0]/4),Math.floor(routes[i][0]/4));
    assert.notEqual(routes[i-1][2],routes[i][2]);
    assert.equal(new Set(routes[i].map(index=>Math.floor(index/4))).size,3);
    if(i>=17) assert.equal(new Set(routes.slice(i-17,i+1).flat()).size,24);
  }
});

test('De beste Bazenstrijd is één echte serie en verandert het avontuur niet',()=>{
  const store=memory();
  const p=new Profile(store);
  const best={cleared:6,score:10300,time:65};
  assert.ok(p.finishFight({...best,time:90}).high);
  assert.ok(p.finishFight(best).high);
  assert.equal(p.finishFight({cleared:5,score:12400,time:31}).high,false);
  const q=new Profile(store);
  assert.deepEqual(q.rushBest,best);
  assert.equal(q.completed,0);
  assert.ok(q.badges().find(([name])=>name==='Overuren')[2]);
});

test('Training telt nooit mee en beide bazenseries hebben een eigen record',()=>{
  const store=memory();
  const p=new Profile(store);
  const classic={cleared:6,time:40,score:400};
  const heroes={cleared:9,time:52,score:900};
  p.finishFight(classic);
  p.finishFight({...heroes,kind:'heroes'});
  assert.equal(p.finishFight({...heroes,score:999,kind:'practice'}).high,false);
  const q=new Profile(store);
  assert.deepEqual(q.rushBest,classic);
  assert.deepEqual(q.heroesBest,heroes);
  assert.equal(q.tourCompleted,0);
  assert.ok(q.badges().find(([name])=>name==='Boss boven baas')[2]);
});

test('Een tussenstand hervat bij de volgende ronde van vandaag en blijft gescheiden van dagrecords',()=>{
  const s=memory(), p=new Profile(s), date=dayKey();
  assert.equal(p.dayCheckpoint(date),null);
  const day={date,position:0,time:14,score:870,gems:2};
  assert.ok(p.saveDay(day));
  assert.deepEqual(new Profile(s).dayCheckpoint(date),{...day,position:1,levels:dailyLevels(date)});
  assert.equal(p.dayCheckpoint('1990-01-01'),null);
  assert.deepEqual(p.daily,{});
  p.saveDay({...day,position:1,score:1880,gems:5});
  assert.equal(p.dayCheckpoint(date).position,2);
  assert.equal(p.dayCheckpoint(date).score,1880);
  p.saveDay({...day,position:2});
  assert.equal(p.dayCheckpoint(date),null);
  p.saveDay({...day,position:0,gems:4});
  assert.equal(p.dayCheckpoint(date),null);
  assert.equal(new Profile(null).saveDay(day),false);
});
