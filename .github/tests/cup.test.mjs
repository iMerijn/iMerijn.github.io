import test from 'node:test';
import assert from 'node:assert/strict';
import { Cup, circuits } from '../../game/cup.js';
import { Match } from '../../game/match.js';
import { Profile } from '../../game/storage.js';
import { previewProgress, exportProgress } from '../../game/progress.js';
import { idle } from '../../game/motion.js';

test('Elke solocup eindigt na drie verschillende spellen, met één ster per doel',()=>{
  for(const [i,c] of circuits.entries()) {
    const cup=new Cup(i);
    const m=new Match(false,undefined,Math.random,6);
    while(!m.finished) {
      if(!m.wait) m.resolve([m.correct]);
      m.step(idle);
    }
    assert.equal(m.round,6);
    cup.finish(m);
    cup.finish(m);
    assert.equal(cup.heat,1);
    cup.finish({finished:true,duo:false,hunt:'solo',total:c.loot});
    cup.finish({finished:true,duo:false,track:cup.track,winner:0,runners:[],time:15});
    assert.ok(cup.done);
    assert.deepEqual(cup.scores,[3,0]);
  }
});

test('In een duel levert gelijkspel beide spelers één punt op. Een afgebroken ronde telt niet.',()=>{
  const cup=new Cup(1,true);
  const m={duo:true,question:{},scores:[1,5],finished:false};
  cup.finish(m);
  assert.equal(cup.heat,0);
  m.finished=true;
  cup.finish(m);
  cup.finish({duo:true,hunt:'versus',scores:[3200,3200],finished:true});
  cup.finish({duo:true,track:cup.track,winner:0,runners:[],finished:true});
  assert.deepEqual(cup.scores,[3,3]);
  assert.ok(cup.done);
});

test('Een back-up bewaart de beste prestatie per circuit en weigert onmogelijke aantallen',()=>{
  const first=new Profile(null,false,{cupBest:[3,2,80]});
  const second=new Profile(null,false,{cupBest:[1,2,1]});
  assert.deepEqual(first.cupBest,[3,2,0]);
  assert.deepEqual(previewProgress(first,exportProgress(second)).next.cupBest,[3,2,1]);
});
