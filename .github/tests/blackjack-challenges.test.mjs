import test from 'node:test'
import assert from 'node:assert/strict'
import {score,value} from '../../gokken/table.js'
import {tour,stars,today,seeded,startRun,advanceRun,specialTable,settleRun,sprintQuestion,bosses,lives} from '../../gokken/challenges.js'

function finish(table,actions) {
    const p=table.players[0]
    assert.ok(!table.act(p.id,'bet',100))
    assert.ok(table.act(p.id,'bet',50))
    for(const action of actions) assert.ok(table.act(p.id,action),action)
    assert.equal(table.phase,'dealer')
    while(table.phase==='dealer') table.dealerStep()
    return p
}

test('Elk van de achttien puzzels heeft een speelbare driesterrenoplossing',()=>{
    const solutions=[
        'hit stand','double','stand',
        'hit stand','split stand hit','hit hit hit',
        'hit hit','split','hit',
        'hit hit hit','split double double','hit stand',
        'double','hit hit hit','split hit hit',
        'double','hit hit','split double double'
    ]
    assert.equal(solutions.length,tour.length)
    for(const stage of tour) {
        const run=startRun('tour',{index:stage.index})
        const t=specialTable(run)
        const shoe=t.deckFor()
        assert.deepEqual(t.deckFor(),shoe)
        assert.equal(new Set(shoe).size,52)
        const p=finish(t,solutions[stage.index].split(' '))
        assert.equal(settleRun(run,p).stars,3,stage.title)
        assert.equal(stars(stage,p,true),2)
        assert.equal(stars(stage,{...p,result:['Verloren',-50]},false),0)
    }
})

test('Dagdeal speelt vijf losse decks en gaat om middernacht Nederlandse tijd over',()=>{
    assert.equal(today(new Date('2026-07-12T21:59:59Z')),'2026-07-12')
    assert.equal(today(new Date('2026-07-12T22:00:00Z')),'2026-07-13')
    assert.equal(today(new Date('2026-12-12T23:00:00Z')),'2026-12-13')
    let run=startRun('daily')
    for(let i=1;i<=5;i++) {
        const t=specialTable(run)
        assert.deepEqual(t.deckFor(),specialTable({...run}).deckFor())
        assert.notDeepEqual(t.deckFor(),specialTable({...run,key:'anders'}).deckFor())
        t.deckFor=()=>[9,8,7,10].reverse()
        const p=finish(t,['stand'])
        run=settleRun(run,p)
        assert.equal(run.balance,1000-i*50)
        assert.equal(run.results.length,i)
        assert.equal(run.complete,i===5)
        if(!run.complete) run=advanceRun(run)
    }
})

test('Herkansing op de oefentafel behoudt de volledige kaartvolgorde',()=>{
    const run=startRun('practice',{variant:'classic',key:'test',opening:'8 K 8'})
    const t=specialTable(run)
    assert.deepEqual(t.deckFor(),specialTable(advanceRun(run)).deckFor())
    assert.ok(t.act('solo','bet',50))
    assert.equal(score(t.players[0].cards),16)
    assert.equal(value(t.dealer[0]),10)
})

test('Ruil en schild werken maar één keer per baas, en winst herstelt levens',()=>{
    const run=startRun('boss')
    const t=specialTable(run)
    t.deckFor=()=>[6,10,7,8,5].reverse()
    const p=finish(t,['shield','swap','stand'])
    assert.equal(p.removed,7)
    assert.equal(score(p.cards),13)
    assert.ok(p.result[1]<0)
    const result=settleRun(run,p)
    assert.equal(result.hp,lives)
    assert.ok(!result.swap && !result.shield)
    const next=specialTable(advanceRun(result))
    next.deckFor=()=>[4,6,5,11,9].reverse()
    next.act('solo','bet',50)
    assert.ok(!next.act('solo','swap') && !next.act('solo','shield'))
    next.act('solo','double')
    next.dealerStep()
    const win=settleRun({...result,hp:3},next.players[0])
    assert.equal(win.enemy,0)
    const boss2=advanceRun(win)
    assert.equal(boss2.index,1)
    assert.equal(boss2.hp,5)
    assert.ok(boss2.swap && boss2.shield)
    assert.equal(boss2.enemy,bosses[1].hp)
})

test('Elke eindbaas kan worden verslagen, bij nul levens eindigt de reeks',()=>{
    let run=startRun('boss')
    while(run.index<bosses.length) {
        const dead=settleRun({...run,hp:1},{result:['Bust!',-50],cards:[10,11,12]})
        assert.ok(dead.complete && !dead.hp)
        const won=settleRun({...run,enemy:1},{result:['Gewonnen',50],cards:[8,9]})
        if(won.complete) break
        run=advanceRun(won)
    }
    assert.equal(run.index,bosses.length-1)
})

test('Sprint heeft steeds één juist antwoord en drie verschillende waarden',()=>{
    const random=seeded('quiz')
    for(let i=0;i<50000;i++) {
        const {cards,options}=sprintQuestion(random)
        assert.ok(score(cards)<21)
        assert.equal(new Set(options.map(value)).size,3)
        assert.equal(new Set([...cards,...options]).size,cards.length+3)
        assert.equal(options.filter(c=>score([...cards,c])===21).length,1)
    }
})
