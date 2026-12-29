import test from 'node:test';
import { circuits } from '../../game/cup.js';
import assert from 'node:assert/strict';
import { Hunt, huntModes, huntWorlds } from '../../game/hunt.js';
import { idle } from '../../game/motion.js';
import { Profile } from '../../game/storage.js';

function chase(m,i) {
  const p=m.fighters[i];
  if(!p) return idle;
  let target=null, best=Infinity;
  for(const g of m.items) {
    const other=m.duo && i!==Number(g.x>216);
    const d=Math.abs(g.x-p.x)+Math.abs(g.spot.tile.y-p.y)*.65+(other?120:0);
    if(d<best) { target=g; best=d; }
  }
  if(!target) return idle;
  const dx=target.x-p.x;
  return {axis:Math.abs(dx)<13?0:Math.sign(dx),hold:true,
    jump:!!((p.ground || p.jumps && p.vy>-35) && p.y>target.spot.tile.y+16)};
}

for(const mode of Object.keys(huntModes)) {
  for(const stage of huntWorlds.keys()) {
    test('Pareljacht · '+huntModes[mode]+' op veld '+(stage+1)+' duurt 60 seconden na de aftelling',()=>{
      const m=new Hunt(mode,stage);
      m.step();
      assert.equal(m.t,0);
      assert.equal(m.fighters.length,mode==='solo'?1:2);
      for(let f=0;f<7600 && !m.finished;f++) m.step(chase(m,0),chase(m,1));
      assert.ok(m.finished);
      assert.equal(m.t,60);
      assert.equal(m.bestCombo,5);
      assert.ok(m.scores[0]>3000);
      if(m.duo) assert.ok(m.scores[1]>3000);
      const points=m.total;
      m.step();
      assert.equal(m.total,points);
    });
  }
}

test('Duel begint gespiegeld en bij gelijktijdige vangst wordt de buit gedeeld',()=>{
  const m=new Hunt('versus',0);
  m.drop();
  assert.equal(m.items.length,2);
  assert.equal(m.items[0].x+m.items[1].x,432);
  m.collect({kind:'gold'},[0,1]);
  assert.deepEqual(m.scores,[150,150]);
});

test('In teamverband gaat de combo over naar de ander en wapent koffie tegen één bom',()=>{
  const m=new Hunt('team',0);
  m.collect({kind:'gem'},[1]);
  m.collect({kind:'gem'},[0]);
  assert.deepEqual(m.scores,[120,100]);
  m.collect({kind:'coffee'},[1]);
  const bomb={x:m.fighters[1].x,y:m.fighters[1].y-15};
  assert.ok(m.collide(bomb));
  assert.equal(m.total,220);
  assert.equal(m.fighters[1].shield,false);
  assert.equal(m.collide(bomb),false);
  m.fighters[1].immunity=0;
  m.collide(bomb);
  assert.equal(m.total,120);
  assert.equal(m.combos[0],0);
});

test('Alleen afgemaakte solo- en teamrondes leveren een record per speelveld op',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const p=new Profile(storage);
  const m=new Hunt('solo',1);
  m.collect({kind:'gold'},[0]);
  assert.equal(p.finishHunt(m).high,false);
  m.finished=true;
  assert.ok(p.finishHunt(m).high);
  assert.equal(p.finishHunt(m).high,false);
  const q=new Profile(storage);
  assert.deepEqual(q.huntBest.solo,[0,300,0]);
  assert.deepEqual(q.huntBest.team,[0,0,0]);
  assert.equal(q.finishHunt({hunt:'versus',total:1000,stage:0,finished:true}).high,false);
  assert.equal(q.soloBest,0);
});

test('De bekers vragen om actief jagen en zijn met de normale besturing te halen',()=>{
  for(const [stage,c] of circuits.entries()) {
    const play=new Hunt('solo',stage), stand=new Hunt('solo',stage);
    while(!play.finished) {
      play.step(chase(play,0));
      stand.step(idle);
    }
    assert.ok(stand.total<c.loot);
    assert.ok(play.total>=c.loot);
  }
});
