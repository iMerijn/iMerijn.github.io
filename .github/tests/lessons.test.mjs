import test from 'node:test';
import assert from 'node:assert/strict';
import { levels, tour } from '../../game/data.js';
import { idle } from '../../game/motion.js';
import { Profile } from '../../game/storage.js';
import { gemLesson, lessonDone, nextStar, remaining } from '../../game/lessons.js';
import { starPanel, wonPanel } from '../../game/panels.js';

test('Alle 108 oefensprongen starten op een platform en eindigen bij de juiste parel',()=>{
  for(const level of levels) for(let i=0;i<3;i++) {
    const {run,play}=gemLesson(level,i,'jekko');
    const message=level.number+' · parel '+(i+1);
    assert.ok(run.p.ground,message);
    assert.equal(run.lesson.target.taken,false,message);
    const before=run.time;
    for(let n=0;n<10;n++) run.step(idle);
    assert.equal(run.time,before,message);
    for(let n=0;n<540 && !lessonDone(run);n++) run.step(play());
    assert.equal(run.lesson.target.taken,true,message);
    assert.equal(run.misses,0,message);
    assert.ok(run.time-before<4,message);
  }
});

test('Een gemiste of voorbijgelopen parel stopt alleen de eigen poging',()=>{
  const level=levels[0];
  const a=gemLesson(level,1,'jekko'), b=gemLesson(level,1,'jekko');
  assert.equal(a.run.p.x,b.run.p.x);
  a.run.damage(true);
  assert.ok(lessonDone(a.run));
  assert.equal(lessonDone(b.run),false);
  b.run.p.x=b.run.lesson.target.x+120;
  assert.ok(lessonDone(b.run));
  assert.equal(gemLesson(level,3,'jekko'),null);
  assert.equal(gemLesson({...level,custom:true},0,'jekko'),null);
});

test('Sterrenjacht houdt beide hoofdstukken apart en springt over complete en gesloten levels',()=>{
  const p=new Profile(null);
  assert.equal(nextStar(p,levels[0]),levels[0]);
  assert.equal(nextStar(p,tour[0]),tour[0]);
  const attempt={level:levels[0],time:18,t:18,score:530,gems:3,wrong:0,misses:1,hero:'jekko',hunting:true};
  p.finish(attempt);
  assert.equal(nextStar(p,levels[0]),levels[0]);
  assert.match(remaining(p.records[0]),/schade/);
  const retry={...attempt,misses:0,gems:1,stars:2};
  const result=p.finish(retry);
  assert.equal(result.gained,1);
  assert.equal(nextStar(p,levels[0],true),levels[1]);
  assert.equal(p.stars,3);
  assert.doesNotMatch(wonPanel(retry,result,null,p),/voor een extra ster/);
  assert.match(starPanel(p,levels[0]),/Alle sterren binnen/);
  for(const level of tour) p.finish({...attempt,level,misses:0});
  assert.equal(nextStar(p,tour[0]),undefined);
  assert.equal(nextStar(p,levels[0]),levels[1]);
});
