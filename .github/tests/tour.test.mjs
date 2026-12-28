import test from 'node:test';
import assert from 'node:assert/strict';
import { adventure, tour, levels, isFinale, worldPages } from '../../game/data.js';
import { playback } from '../../game/guides.js';
import { Profile } from '../../game/storage.js';
import { Run } from '../../game/run.js';
import { idle } from '../../game/motion.js';
import { crew, heroes, styles, styleOf } from '../../game/crew.js';

function memory(data={}) {
  const values=new Map([['quote-rush.v1',JSON.stringify(data)]]);
  return {getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
}
function start(hero,level=24) {
  return new Run(levels[level],()=>{},null,hero);
}
const power={...idle,power:true};
function wait(run,n) {
  for(let i=0;i<n;i++) run.step(idle);
}

test('Beide campagnes beginnen zelfstandig en hebben een eigen finale',()=>{
  assert.equal(adventure.length,24);
  assert.equal(tour.length,12);
  assert.deepEqual(levels.filter(isFinale).map(l=>l.index),[23,35]);
  assert.deepEqual(worldPages(5),[0,1,2,3,4,5]);
  assert.deepEqual(worldPages(6),[6,7,8]);
  const p=new Profile(memory());
  assert.deepEqual(levels.filter(l=>p.unlocked(l.index)).map(l=>l.index),[0,24]);
  assert.equal(p.nextTour,24);
  p.finish({...start('tung'),score:500,time:12});
  assert.equal(p.nextTour,25);
  assert.equal(p.next,0);
  assert.equal(p.completed,0);
  assert.equal(p.stars,0);
  assert.equal(p.tourStars,2);
  assert.equal(p.totalFor(tour[0],'score'),500);
  assert.equal(p.totalFor(adventure[0],'score'),0);
});

test('Oude spelstand, outfits, tijden en arena blijven bewaard bij een Tourrecord',()=>{
  const storage=memory({
    records:adventure.map(()=>({wins:1,clean:true,gems:true,score:3400,time:20})),
    options:{skin:7,music:false},soloBest:391,
  });
  const p=new Profile(storage);
  assert.equal(p.completed,24);
  assert.equal(p.tourCompleted,0);
  assert.equal(p.options.hero,'jekko');
  assert.equal(p.options.skin,7);
  assert.equal(p.next,0);
  p.options.hero='tung';
  p.options.partner='tralalero';
  p.finish({...start('tung'),score:399,time:15});
  const q=new Profile(storage);
  assert.equal(q.options.hero,'tung');
  assert.equal(q.options.partner,'tralalero');
  assert.equal(q.options.music,false);
  assert.equal(q.totalFor(adventure[0],'score'),24*3400);
  assert.equal(q.totalFor(tour[0],'score'),399);
  assert.equal(q.stars,72);
  assert.equal(q.soloBest,391);
  assert.equal(q.heroWins('tung'),1);
  assert.equal(q.records[23].time,20);
});

test('Alleen bekende personages in de spelstand en één kroon per drie unieke overwinningen',()=>{
  const storage=memory({options:{hero:'constructor',partner:['kiwi']},records:[{score:0,time:0,heroes:'tung'}]});
  const p=new Profile(storage);
  assert.equal(p.options.hero,'jekko');
  assert.equal(p.options.partner,'tung');
  assert.deepEqual(p.records[0].heroes,[]);
  for(const i of [24,24,25]) p.finish({...start('tung',i),score:50,time:7});
  assert.equal(p.crowned('tung'),false);
  p.finish({...start('tung',26),score:50,time:7});
  p.finish({...start('kiwi',25),score:100,time:6});
  const q=new Profile(storage);
  assert.equal(q.heroWins('tung'),3);
  assert.equal(q.crowned('tung'),true);
  assert.equal(q.heroWins('kiwi'),1);
  assert.equal(q.crowned('kiwi'),false);
});

test('Acht krachten laden op, zijn afwezig in het avontuur en veranderen de voorbeelden niet',()=>{
  assert.equal(heroes.length,8);
  assert.equal(new Set(heroes.map(id=>crew[id].power)).size,8);
  for(const hero of heroes) {
    const regular=start(hero,0);
    regular.step(power);
    assert.equal(regular.power,null);
    assert.equal(regular.started,false);
    const run=start(hero);
    assert.ok(run.power.ready);
    run.step(power);
    assert.ok(run.power.active);
    wait(run,610);
    assert.ok(!run.power.ready && !run.power.active);
    const before=run.power.charge;
    run.collect({kind:'spark'});
    assert.ok(run.power.charge>before);
    wait(run,1450);
    assert.ok(run.power.ready);
    const demo=start(hero);
    const input=playback(24);
    for(let i=0;i<4000 && !demo.finished;i++) demo.step(input());
    assert.ok(demo.finished);
    assert.equal(demo.stars,3);
  }
});

test('Drieslag raakt drie keer, verwijdert kogels en respecteert de herstelperiode van de baas',()=>{
  const events=[];
  const r=new Run(levels[27],e=>events.push(e),null,'tung');
  r.p.x=r.map.arena+235;
  r.p.y=210;
  r.p.ground=null;
  r.boss.active=true;
  r.boss.shots=[{x:r.p.x,y:200},{x:0,y:0}];
  r.power.beforeMove(r,power);
  assert.equal(r.boss.hp,2);
  assert.equal(r.boss.shots.length,0);
  r.boss.cooldown=.7;
  r.boss.shots.push({x:r.p.x,y:200});
  for(let i=0;i<150;i++) r.power.beforeMove(r,idle);
  assert.equal(r.boss.hp,2);
  assert.equal(r.boss.shots.length,0);
  assert.equal(events.filter(e=>e==='slam').length,3);
});

test('Tralalero surft over een kloof, kan springen en valt na afloop weer',()=>{
  const r=start('tralalero');
  r.p.x=472;
  r.p.ground=null;
  r.step(power);
  wait(r,60);
  assert.equal(r.p.ground.kind,'wave');
  assert.equal(r.p.y,284);
  r.step({...idle,jump:true});
  assert.ok(r.p.vy<0);
  wait(r,510);
  assert.equal(r.misses,1);
});

test('Negen levens, Fladderfriet en Discobol werken onafhankelijk',()=>{
  const cat=start('jekko');
  cat.hearts=2;
  cat.step(power);
  assert.equal(cat.hearts,3);
  cat.damage();
  assert.equal(cat.misses,0);
  assert.equal(cat.p.shield,false);
  const bird=start('fritto');
  bird.step(power);
  for(let i=0;i<4;i++) {
    wait(bird,42);
    bird.step({...idle,jump:true,hold:true});
    assert.ok(bird.p.vy<0);
  }
  const snail=start('disco');
  const g=snail.map.items.find(i=>i.kind==='gem');
  snail.p.x=g.x-81;
  snail.p.y=g.y+17;
  snail.p.ground=null;
  snail.step(power);
  assert.equal(snail.gems,1);
});

test('Mist, dubbele dash en pitten raken de juiste doelen',()=>{
  const melon=start('melon');
  melon.step(power);
  melon.damage();
  assert.equal(melon.hearts,3);
  melon.damage(true);
  assert.equal(melon.hearts,2);
  const robo=start('robo');
  robo.step({...power,dash:true});
  wait(robo,39);
  robo.step({...idle,dash:true});
  assert.ok(robo.p.dash>0);
  const kiwi=start('kiwi');
  const target=kiwi.map.hazards.find(h=>h.kind==='mail');
  target.ox=target.x=202;
  target.oy=target.y=278;
  kiwi.step(power);
  wait(kiwi,110);
  assert.equal(target.dead,true);
  assert.equal(kiwi.kills,1);
  assert.equal(kiwi.power.seeds.length,0);
});

test('Beide spelers kiezen onafhankelijk uit 36 stijlen, sterren worden niet uitgegeven',()=>{
  const storage=memory(), p=new Profile(storage);
  assert.equal(heroes.reduce((n,id)=>n+styles[id].length,0),36);
  p.options.hero='tung';
  assert.ok(p.chooseStyle('hero',1));
  assert.equal(p.chooseStyle('partner',2),false);
  assert.equal(styleOf(p.options,'tung'),1);
  assert.equal(styleOf(p.options,'tung',true),0);
  for(let i=24;i<30;i++) {
    p.finish({level:levels[i],time:9,score:400,gems:3,wrong:0,misses:0,hero:'tung'});
    assert.equal(p.canWear('tung',2),i>=25);
    for(const id of heroes.slice(1)) assert.equal(p.canWear(id,3),i===29);
  }
  assert.equal(p.chooseStyle('partner',3),true);
  assert.equal(p.tourStars,18);
  assert.equal(p.canWear('jekko',1),false);
  assert.equal(p.chooseStyle('hero',4),false);
  p.save();
  const next=new Profile(storage);
  assert.equal(styleOf(next.options,'tung'),1);
  assert.equal(styleOf(next.options,'tung',true),3);
  assert.equal(next.tourStars,18);
});

test('Geblokkeerde stijlen en ongeldige waarden uit oude opslag worden genegeerd',()=>{
  const p=new Profile(memory({options:{styles:{tung:3,kiwi:-1,disco:1.5,melon:1},
    partnerStyles:{jekko:7,tralalero:'1',fritto:1,constructor:0}}}));
  assert.deepEqual(p.options.styles,{melon:1});
  assert.deepEqual(p.options.partnerStyles,{fritto:1});
  assert.equal(styleOf(p.options,'tung'),0);
  assert.equal(p.canWear('constructor',0),false);
});

test('Het heldenoverzicht zoekt per held de eerste nog niet gehaalde Tourrit',()=>{
  const storage=memory();
  let player=new Profile(storage);
  const win=(hero,i)=>player.finish({...start(hero,i),score:400,time:10});
  assert.equal(player.nextForHero('tung'),tour[0]);
  for(let i=24;i<=28;i++) win(i===26?'tralalero':'tung',i);
  player=new Profile(storage);
  assert.equal(player.nextTour,29);
  assert.equal(player.nextForHero('tung'),tour[2]);
  assert.equal(player.nextForHero('tralalero'),tour[0]);
  win('tung',26);
  assert.equal(player.nextForHero('tung'),tour[5]);
  assert.equal(player.heroWins('tralalero'),1);
  assert.equal(player.heroWins('tung'),5);
});

test('Herhalen geeft geen tweede stempel en diamant blijft bewaard voor de held die alle twaalf levels haalde',()=>{
  const storage=memory();
  const p=new Profile(storage);
  const win=i=>p.finish({...start('tralalero',i),score:420,time:12});
  win(24);
  win(24);
  win(25);
  assert.equal(p.crown('tralalero'),null);
  win(26);
  assert.equal(p.crown('tralalero'),'gold');
  for(let i=27;i<36;i++) win(i);
  const q=new Profile(storage);
  assert.equal(q.crown('tralalero'),'diamond');
  assert.equal(q.crown('tung'),null);
  assert.equal(q.nextForHero('tralalero'),tour[0]);
  assert.ok(q.crowned('tralalero'));
  assert.ok(q.badges().find(([name])=>name==='Gekroond')[2]);
  assert.equal(q.heroWins('tralalero'),12);
  assert.equal(q.completed,0);
});
