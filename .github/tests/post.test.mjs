import test from 'node:test';
import assert from 'node:assert/strict';
import { levels } from '../../game/data.js';
import {
  sizes, startPost, dailyMail, fragment, available, complete, correct, turns,
  movePost, score, postSnapshot, readPost,
} from '../../game/post.js';

const date='2026-03-29';
function pairs(g) {
  for(let i=0;i<g.letters.length;i+=2) {
    const j=g.letters.findIndex((id,j)=>j%2 && id===g.letters[i]);
    assert.ok(movePost(g,j));
    assert.ok(movePost(g,i));
    assert.ok(correct(g));
    assert.ok(movePost(g,-1));
  }
}
test('Postkamer · herkenbare helften, dertien verschillende quotes per dag en alle levels komen langs',()=>{
  const counts=new Set();
  for(let d=0;d<365;d++) {
    const day=new Date(Date.UTC(2026,0,d+1)).toISOString().slice(0,10);
    const all=sizes.flatMap(n=>dailyMail(day,n));
    assert.equal(new Set(all).size,13);
    for(const size of sizes) {
      const g=startPost(day,size);
      assert.deepEqual(g.letters,startPost(day,size,true).letters);
      for(let i=0;i<g.letters.length;i+=2) {
        const id=g.letters[i];
        counts.add(id);
        const j=g.letters.findIndex((v,j)=>j%2 && v===id);
        assert.equal(fragment(g,i)+' '+fragment(g,j),levels[id].quote);
      }
      pairs(g);
      assert.ok(complete(g));
      assert.equal(turns(g),size);
      assert.equal(g.best,size);
      assert.deepEqual(readPost(postSnapshot(g),day,size,false),g);
    }
  }
  assert.equal(counts.size,levels.length);
  assert.equal(new Set(levels.map(l=>l.a)).size,levels.length);
  assert.equal(new Set(levels.map(l=>l.b+l.answer+l.tail)).size,levels.length);
});

test('Postkamer · om de beurt, correcte set behoudt de beurt en fouten kunnen los geoefend worden',()=>{
  const g=startPost(date,4,true);
  assert.ok(movePost(g,0));
  assert.equal(available(g,2),false);
  assert.equal(movePost(g,0),false);
  assert.equal(movePost(g,-1),false);
  assert.ok(movePost(g,g.letters[0]===g.letters[1]?3:1));
  assert.equal(correct(g),false);
  assert.deepEqual(readPost(postSnapshot(g),date,4,true),g);
  assert.equal(movePost(g,5),false);
  assert.ok(movePost(g,-1));
  assert.equal(g.turn,1);
  assert.equal(g.missed.length,2);
  pairs(g);
  assert.equal(g.best,0);
  assert.equal(score(g,1),4);
  assert.equal(score(g,0),0);
  assert.equal(turns(g),5);
  assert.equal(movePost(g,1),false);
  const review=startPost(date,g.missed.length,false,g.missed);
  assert.deepEqual(new Set(review.letters),new Set(g.missed));
  pairs(review);
  assert.equal(postSnapshot(review),null);
  assert.equal(g.moves.length,15);
});

test('Postkamer · besmette, te lange, onmogelijke en verlopen reeksen worden geweigerd',()=>{
  const g=startPost(date,6);
  const raw=postSnapshot(g);
  for(const patch of [{date:'2026-03-28'},{size:3},{duo:true},{best:1},{moves:'a'},{moves:[0,0]},
    {moves:[1,3]},{moves:[0,-1]},{moves:[12]},{moves:['1']},{moves:new Array(4097).fill(0)}]) {
    assert.equal(readPost(JSON.stringify({...JSON.parse(raw),...patch}),date,6,false),null);
  }
  assert.equal(readPost('{',date,6,false),null);
});
