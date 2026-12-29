import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sandbox} from '../../gokken/coach.js'

import {seeded,sprintQuestion,retryQuestion,explainSprint} from '../../gokken/challenges.js'

const state={dealer:[9,null],hand:0,rules:{variant:'classic'}}
test('Coach telt een zachte aas om en laat de echte hand onaangeraakt',()=>{
    const p={cards:[0,5],bet:50,money:950}
    const copy=structuredClone(p)
    const game=sandbox(state,p)
    assert.equal(game.inspect().total,17)
    assert.equal(game.inspect().soft,true)
    assert.deepEqual(game.inspect().options[9].after,{total:17,soft:false})
    assert.equal(game.take(9),true)
    assert.equal(game.take(3),true)
    assert.equal(game.inspect().total,21)
    assert.equal(game.take(0),false)
    game.undo()
    assert.equal(game.inspect().soft,false)
    game.reset()
    assert.equal(game.inspect().soft,true)
    assert.deepEqual(p,copy)
})
test('Coach rekent met de actieve split, beide zichtbare handen en de open dealerkaart',()=>{
    const p={split:[{cards:[0,13]},{cards:[26,4]}]}
    const trial=sandbox({...state,hand:1,dealer:[39,null]},p)
    assert.equal(trial.inspect().total,16)
    assert.equal(trial.inspect().options[0].after,null)
    assert.equal(trial.take(0),false)
    const a=sandbox({...state,hand:1,dealer:[9,39]},p)
    const b=sandbox({...state,hand:1,dealer:[9,2]},p)
    assert.deepEqual(a.inspect(),b.inspect())
    assert.equal(a.take(0),true)
    assert.equal(a.take(0),false)
})
test('Vijfkaart is een eindpunt, een bust kan teruggedraaid worden',()=>{
    const p={cards:[1,14,2,15]}
    const game=sandbox({...state,rules:{variant:'five'}},p)
    game.take(1)
    assert.equal(game.inspect().five,true)
    assert.equal(game.take(0),false)
    const normal=sandbox(state,p)
    normal.take(1)
    assert.equal(normal.inspect().done,false)
    normal.take(9)
    assert.equal(normal.inspect().total,22)
    assert.equal(normal.inspect().done,true)
    normal.undo()
    assert.equal(normal.inspect().done,false)
})

test('Herkansingen bewaren alle kaarten en hebben een andere antwoordvolgorde',()=>{
    const random=seeded('herkansing')
    for(let i=0;i<1000;i++) {
        const puzzle=sprintQuestion(random)
        const copy=structuredClone(puzzle)
        const retry=retryQuestion(puzzle,random)
        assert.deepEqual(retry.cards,puzzle.cards)
        assert.notEqual(explainSprint(retry,0).correct,explainSprint(puzzle,0).correct)
        assert.equal(retry.options.filter((_,i)=>explainSprint(retry,i).chosen===21).length,1)
        assert.deepEqual([...retry.options].sort(),[...puzzle.options].sort())
        assert.deepEqual(puzzle,copy)
    }
})
