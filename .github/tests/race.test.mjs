import test from 'node:test';
import { circuits } from '../../game/cup.js';
import assert from 'node:assert/strict';
import { Race, tracks, readRace } from '../../game/race.js';
import { Profile } from '../../game/storage.js';
import { idle } from '../../game/motion.js';

// Sprongen en dashes van een speler die altijd vooruitloopt. De baaslevels
// zitten niet in Sprint omdat ze ook teruglopen vereisen.
const runs={
  0:[[150,195,540,645,1050],[0,90,210,300,390,480,570,660,750,870,975,1065]],
  1:[[120,465,990,1275,1440],[0,90,180,285,390,480,570,660,840,930,1020,1110,1200,1290,1380]],
  2:[[75,165,480,585,645,840,945,1095,1365,1590,1710],[0,90,180,270,360,450,600,690,810,900,1020,1110,1200,1290,1380,1470,1560,1650,1740]],
  4:[[210,315,435,510,765,915,1035,1095,1200,1515,1635,1755],[0,90,180,270,360,450,540,630,780,870,960,1050,1140,1230,1335,1485,1590,1680]],
  5:[[75,210,300,540,675,870,1155,1170,1590,1725,1905],[0,90,225,315,405,495,585,690,825,915,1005,1095,1185,1275,1365,1455,1545,1635,1740,1875]],
  6:[[75,180,285,360,570,750,915,1035,1140,1305,1410,1485,1845,2010],[0,90,195,315,405,495,585,675,765,870,975,1065,1155,1245,1335,1425,1515,1605,1695,1800,1890]],
  8:[[75,135,540,735,825,1095,1290,1380],[0,90,180,285,375,465,570,660,750,840,945,1035,1125,1215,1305,1395,1485,1680,1770]],
  9:[[75,165,255,435,525,645,765,1050,1125,1245,1335,1425,1920],[0,90,180,270,360,450,540,690,780,870,975,1065,1155,1260,1350,1440,1530,1620,1725,1845]],
  10:[[60,255,525,540,1230,1305,1440,1530,1695,1965],[0,90,180,270,360,450,555,645,750,840,960,1065,1155,1260,1350,1455,1545,1635,1725,1905]],
  12:[[75,165,345,390,525,810,840,1005,1155,1200,1275,1530,1740,1935],[0,90,180,270,360,465,555,645,735,855,945,1035,1125,1215,1305,1395,1485,1575,1665,1770,1860]],
  13:[[75,150,255,765,1065,1290,1485,1590,1695,1785,1890,2085],[0,90,180,270,360,450,585,675,795,885,990,1080,1170,1260,1350,1440,1530,1620,1710,1800,1920]],
  14:[[75,240,435,990,1215,1680,1935,2100],[0,90,180,270,360,450,540,630,720,810,915,1005,1095,1185,1275,1365,1455,1545,1635,1725,1875,1965,2055,2145]],
  16:[[100,140,290,320,400,570,710,910,960,1140,1580,1820,2010],[0,80,170,250,330,420,500,580,660,740,820,920,1000,1080,1160,1240,1320,1430,1520,1600,1690,1780,1940]],
  17:[[75,180,375,495,915,990,1170,1260,1395,1530,2115],[0,90,210,300,390,510,615,765,885,1005,1095,1185,1275,1365,1455,1545,1725,1815,1905,1995,2205]],
  18:[[60,240,330,420,990,1065,1155,1320,1425,1575,1785,2040],[0,165,255,345,435,525,615,735,825,915,1005,1095,1185,1275,1365,1455,1545,1665,1815,1905,1995,2085,2175,2280]],
  20:[[60,195,375,465,690,750,1470,1770,2100],[0,90,210,315,405,495,585,705,795,900,990,1080,1230,1335,1425,1515,1605,1725]],
  21:[[75,240,465,660,765,990,1800,2100,2280,2370],[0,90,210,330,420,510,600,690,780,870,960,1065,1185,1275,1365,1455,1560,1650,1755,1845,1935,2025,2115,2205]],
  22:[[75,165,315,495,825,900,1260,1545,1650,1845,1890,2430,2610,2730],[0,90,180,270,360,450,645,765,855,1005,1095,1185,1275,1380,1470,1575,1665,1755,1860,2040,2130,2220,2340,2445,2550,2640]],
  24:[[75,165,225,240,315,330,510,600,690,1110,1335,1350,1455,1545],[0,90,180,255,345,435,525,615,705,840,975,1065,1155,1185,1275,1365,1470,1560]],
  25:[[75,165,540,660,1035,1125,1335,1710,1815,2070],[0,90,180,270,405,495,585,675,765,855,960,1050,1140,1245,1350,1455,1560,1650,1740,1830,1860]],
  26:[[75,165,210,255,390,600,675,705,870,1230,1335,1440,1530,1620,1695,1890,1995],[0,90,180,225,345,435,525,615,720,825,915,1005,1095,1185,1275,1365,1455,1545,1635,1725,1815,1905,2055]],
  28:[[90,360,465,555,600,975,1050,1455,1545],[0,120,210,300,390,480,570,630,720,810,915,1020,1110,1200,1290,1380]],
  29:[[75,150,255,345,690,870,960,1035,1230,1365,1515,1605,1845,1935,2055],[0,90,180,270,360,450,555,645,735,840,975,1065,1155,1245,1335,1455,1575,1665,1770,1860,1965]],
  30:[[165,210,360,1185,1380,1470,1830,2055,2175,2190],[0,90,180,285,375,465,570,660,750,840,945,1035,1125,1215,1305,1395,1485,1575,1665,1755,1845,1935,2025,2115,2205]],
  32:[[120,225,630,675,840,945,1185,1425,1560],[0,90,180,300,405,510,600,690,780,870,990,1035,1125,1245,1350]],
  33:[[120,255,300,390,795,930,1155,1275,1290,1455,1560,1725,1935],[0,90,180,270,315,405,495,585,675,765,855,945,1035,1125,1215,1305,1395,1485,1575,1695,1785,1875,1965]],
  34:[[75,135,165,345,630,735,780,1020,1110,1245,1440,1545,1740,2010],[0,90,180,270,360,450,540,660,750,855,945,1035,1125,1215,1290,1380,1470,1560,1665,1755,1845]],
};
const team=['tung','tralalero'];
function command(track,frame) {
  const [jumps,dashes]=runs[track.index];
  return {hold:true,jump:jumps.includes(frame),dash:dashes.includes(frame)};
}
function play(race,who=0) {
  for(let i=0;i<12000&&!race.finished;i++) {
    const input=command(race.track,race.frame);
    race.step(who===1?idle:input,who===0?idle:input);
  }
  assert.equal(race.finished,true);
  return race;
}

test('Beide spelers vertrekken tegelijk en verliezen geen tijd tijdens het aftellen',()=>{
  const race=new Race(tracks[0],team,{duo:true});
  assert.equal(race.countdown,3);
  for(let i=0;i<360;i++) race.step({power:true},{power:true});
  assert.equal(race.countdown,0);
  assert.equal(race.time,0);
  assert.equal(race.runners.every(r=>!r.started && r.power.ready),true);
  race.step({power:true},{power:true});
  assert.equal(race.runners.every(r=>r.power.active),true);
});

test('Alle 27 banen zijn op volle snelheid foutloos haalbaar en exact te delen',()=>{
  assert.equal(tracks.length,27);
  for(const track of tracks) {
    const race=play(new Race(track,team,{duo:true}),2);
    assert.equal(race.winner,null);
    assert.ok(race.runners.every(r=>r.finished && !r.misses),track.number);
    const rival=readRace(race.result.code);
    assert.equal(rival.frames,race.frame);
    assert.equal(rival.track.index,track.index);
    const again=play(new Race(track,team,{rival}));
    assert.equal(again.winner,null);
    assert.equal(again.time,race.time);
  }
});

test('Alle drie computertempo’s bereiken de finish op elke baan, zonder fictieve lokale records',()=>{
  for(const track of tracks) {
    let last=90;
    for(const pace of [0,1,2]) {
      const race=play(new Race(track,team,{pace}),1);
      assert.equal(race.winner,1,track.number);
      assert.ok(race.time<last);
      assert.equal(race.result,null);
      last=race.time;
    }
  }
});

test('De tweede speler kan winnen met een eigen kracht en een deelbare rit',()=>{
  const race=new Race(tracks[0],team,{duo:true});
  while(race.wait) race.step();
  race.step(idle,{...command(tracks[0],0),power:true});
  play(race,1);
  assert.equal(race.winner,1);
  const record=race.result;
  assert.equal(record.hero,'tralalero');
  const rival=readRace(record.code);
  assert.equal(rival.hero,'tralalero');
  assert.equal(rival.frames,race.frame);
  const again=play(new Race(tracks[1],team,{rival}),1);
  assert.equal(again.winner,1);
  assert.equal(again.time,race.time);
  assert.equal(again.track,tracks[0]);
});

test('Een onvoltooide, te lange of gemanipuleerde rit komt niet door de simulatie',()=>{
  const race=play(new Race(tracks[0],team,{duo:true}));
  const code=race.result.code;
  for(const bad of [null,'','1.3.tung.799.0005',code.replace('.tung.','.constructor.'),
    code.replace('.tung.','.bogus.'),code.replace('.0.','.3.'),code.slice(0,20),
    code.replace('.'+race.frame+'.','.'+(race.frame-1)+'.'),code+'0000',code+'000f'.repeat(500),
    '<svg>',code+'!',code+'zzzz',code.replace('.'+race.frame+'.','.11000.')]) {
    assert.equal(readRace(bad),null);
  }
});

test('Na 90 seconden zonder winnaar komt er geen tijd in de opslag',()=>{
  const race=new Race(tracks[0],team,{duo:true});
  for(let i=0;i<12000;i++) race.step();
  assert.ok(race.finished);
  assert.equal(race.time,90);
  assert.equal(race.result,null);
  assert.equal(race.winner,null);
});

test('Racebesten blijven lokaal per baan bewaard en ontgrendelen geen quotes',()=>{
  const data=new Map();
  const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const race=play(new Race(tracks[0],team));
  const p=new Profile(storage);
  assert.equal(p.finishRace(race).high,true);
  assert.equal(p.finishRace(race).high,false);
  const q=new Profile(storage);
  assert.deepEqual(q.raceBest[0],race.result);
  assert.equal(q.tourCompleted+q.completed,0);
  assert.equal(q.unlocked(1),false);
});

test('De computerrivaal is in alle drie de Arcadecups te verslaan',()=>{
  for(const [pace,c] of circuits.entries()) {
    const track=tracks.find(t=>t.index===c.track);
    const race=play(new Race(track,team,{pace}));
    assert.equal(race.winner,0,c.name);
  }
});
