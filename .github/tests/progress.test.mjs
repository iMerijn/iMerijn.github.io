import test from 'node:test';
import assert from 'node:assert/strict';
import { Profile, cleanGhost } from '../../game/storage.js';
import { applyProgress, exportProgress, previewProgress, maxBackupBytes } from '../../game/progress.js';

function fresh() {
  const values=new Map();
  return new Profile({
    getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k),
  });
}

function win(p,hero,time,gems=0,misses=0) {
  p.finish({level:{index:24},time,t:time,gems,misses,wrong:0,hero,score:time*100,ghost:[time,216,2]});
}

test('Bekijken verandert niets. Samenvoegen bewaart instellingen, kiest beste tijden en telt sterren per doel',()=>{
  const a=fresh(),b=fresh();
  win(a,'tung',22,3,1);
  win(b,'tralalero',20);
  a.options.hero='tung';
  a.studio='eigen-ontwerp';
  b.options.hero='kiwi';
  b.studio='ander-ontwerp';
  const file=exportProgress(b);
  assert.ok(!file.includes('ander-ontwerp'));
  assert.ok(!file.includes('kiwi'));
  const preview=previewProgress(a,file);
  assert.equal(preview.next.tourStars,3);
  assert.equal(a.tourStars,2);
  assert.deepEqual(a.ghost(24),[22,216,2]);
  assert.deepEqual(applyProgress(a,preview),{saved:true,complete:true});
  assert.equal(a.tourStars,3);
  const loaded=new Profile(a.storage);
  assert.equal(loaded.options.hero,'tung');
  assert.equal(loaded.studio,'eigen-ontwerp');
  assert.deepEqual(loaded.ghost(24),[20,216,2]);
  assert.equal(loaded.records[24].score,2200);
  assert.deepEqual(loaded.records[24].heroes,['tung','tralalero']);
  const before=exportProgress(loaded);
  applyProgress(loaded,previewProgress(loaded,file));
  assert.equal(exportProgress(loaded),before);
});

test('De beste serie, het snelste spook, sprintrecords en scores blijven bij hun eigen spelstand',()=>{
  const a=fresh(),b=fresh();
  win(a,'robo',16,3);win(b,'tung',35);
  a.finishDay('2026-03-15',4500,88);b.finishDay('2026-03-15',3000,66);
  a.raceBest[0]={time:16,hero:'robo',code:null};
  b.raceBest[0]={time:18,hero:'disco',code:null};
  b.raceBest[1]={time:18,hero:'disco',code:null};
  a.soloBest=1445;b.soloBest=1570;
  a.huntBest.team[1]=7500;b.huntBest.solo[1]=4100;
  a.marathon={seed:187,cleared:6,score:200};
  b.marathon={seed:980,cleared:5,score:1000};
  a.heroesBest={cleared:8,time:40,score:1000};
  b.heroesBest={cleared:9,time:70,score:1000};
  a.rushBest={cleared:6,time:60,score:1000};
  b.rushBest={cleared:6,time:55,score:1000};
  applyProgress(a,previewProgress(a,exportProgress(b)));
  assert.equal(a.raceBest[0].hero,'robo');
  assert.equal(a.raceBest[1].hero,'disco');
  assert.equal(a.soloBest,1570);
  assert.equal(a.huntBest.team[1],7500);
  assert.equal(a.huntBest.solo[1],4100);
  assert.equal(a.marathon.seed,187);
  assert.equal(a.heroesBest.cleared,9);
  assert.equal(a.rushBest.time,55);
  assert.deepEqual(a.daily['2026-03-15'],{time:66,score:4500});
  assert.deepEqual(a.ghost(24),[16,216,2]);
});

test('Verkeerd bestand, ongeldige waarden en onbruikbare spoken worden geweigerd',()=>{
  const a=fresh();
  const bad=JSON.parse(exportProgress(a));
  bad.results.records[20]={time:2,score:'geen score'};
  for(const file of [null,'','null','not JSON','{"format":"ander"}',JSON.stringify(bad),'0'.repeat(maxBackupBytes+1)]) {
    assert.equal(previewProgress(a,file),null);
  }
  for(const data of [[2,2,7],[1,1,0],[4,2],[-1000,4,3],[2,999,1],Array(8101).fill(1)])
    assert.equal(cleanGhost(data),null);
  assert.equal(a.tourStars+a.stars,0);
});

test('Zonder opslag kan een speler voortgang inladen en weer als bestand bewaren',()=>{
  const p=new Profile(null),other=fresh();
  win(other,'kiwi',25);
  const preview=previewProgress(p,exportProgress(other));
  assert.equal(applyProgress(p,preview).saved,false);
  assert.equal(previewProgress(fresh(),exportProgress(p)).next.tourCompleted,1);
});
