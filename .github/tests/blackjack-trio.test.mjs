import test from 'node:test'
import assert from 'node:assert/strict'
import {startTrio,restoreTrio,snapshot,solution,hint,choose,free,total,undo,rating,sizes} from '../../gokken/trio.js'

test('Trio 21 · elke dag drie reproduceerbare en volledig speelbare borden uit één deck',()=>{
    for(let d=0;d<365;d++) for(const size of sizes) {
        const date=new Date(Date.UTC(2026,0,d+1)).toISOString().slice(0,10)
        const g=startTrio(size,date)
        assert.deepEqual(g,startTrio(size,date))
        assert.equal(new Set(g.cards).size,size*3)
        assert.ok(g.cards.every(c=>Number.isInteger(c)&&c>=0&&c<52))
        const solved=solution(g)
        assert.equal(solved.length,size)
        for(const t of solved) {
            assert.equal(total(g,t),21)
            for(const i of t) choose(g,i)
            assert.deepEqual(restoreTrio(snapshot(g),size,date),g)
        }
        assert.equal(free(g).length,0)
        assert.equal(rating(g),3)
        assert.equal(g.best,3)
    }
})

test('Trio 21 · azen, gemiste selectie, dubbeltik, lege plekken en sterren',()=>{
    const g=startTrio(3,'2026-03-16',3)
    g.cards=[0,3,5,13,9,10,7,6,18]
    assert.equal(total(g,[0,1,2]),21)
    assert.equal(total(g,[3,4,5]),21)
    choose(g,0);choose(g,0)
    assert.deepEqual(g.chosen,[])
    choose(g,0);choose(g,1)
    assert.equal(choose(g,5),'miss')
    assert.equal(g.errors,1)
    choose(g,5);choose(g,2)
    assert.equal(g.groups.length,1)
    choose(g,0);choose(g,-1);choose(g,99)
    assert.deepEqual(g.chosen,[])
    for(const i of hint(g)) choose(g,i)
    assert.equal(g.hints,1)
    for(const i of free(g)) choose(g,i)
    assert.equal(rating(g),1)
    assert.equal(g.best,3)
    undo(g)
    assert.equal(free(g).length,0)
})

test('Trio 21 · een geldig trio met onmogelijke rest kan altijd terug',()=>{
    const g=startTrio(5,'2026-01-01')
    for(const i of [0,2,5]) choose(g,i)
    assert.equal(solution(g),null)
    assert.deepEqual(hint(g),[])
    assert.equal(g.hints,0)
    undo(g)
    assert.equal(g.undos,1)
    while(free(g).length) {
        const t=hint(g)
        assert.equal(t.length,3)
        for(const i of t) choose(g,i)
    }
    assert.equal(g.best,1)
})

test('Trio 21 · ongeldige, dubbele en oude bewaarstanden worden genegeerd',()=>{
    const date='2026-01-01'
    const g=startTrio(5,date)
    for(const i of solution(g)[0]) choose(g,i)
    const raw=snapshot(g)
    assert.equal(restoreTrio(raw,3,date),null)
    assert.equal(restoreTrio(raw,5,'2026-01-02'),null)
    assert.equal(restoreTrio('{',5,date),null)
    for(const patch of [{hints:-1},{errors:1.5},{best:4},{groups:[1]},{groups:[[1,1,2]]},{chosen:null},
        {chosen:[0,1,2,3]},{chosen:[-1]},{chosen:['2']},{chosen:[15]},{chosen:[g.groups[0][1]]}]) {
        assert.equal(restoreTrio(JSON.stringify({...JSON.parse(raw),...patch}),5,date),null)
    }
})
