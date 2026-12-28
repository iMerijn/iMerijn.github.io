import test from 'node:test'
import assert from 'node:assert/strict'
import {startRun,specialTable,seeded,openingDeck} from '../../gokken/challenges.js'
import {freshProfile,recordRound,readProfile} from '../../gokken/profile.js'
import {lessons,lessonOptions,lessonStep,validTrail,practiceOrder,replayFrames} from '../../gokken/training.js'

function finish(t) {
    assert.equal(t.phase,'dealer')
    while(t.phase==='dealer') t.dealerStep()
    return t.snapshot()
}

test('Acht interactieve lessen werken in de gewone engine en veranderen geen XP of rondes',()=>{
    const p=freshProfile()
    for(const [index,lesson] of lessons.entries()) {
        const run=startRun('practice',lessonOptions(index))
        const t=specialTable(run)
        t.act('solo','bet',50)
        for(const [action] of lesson.steps) {
            assert.equal(lessonStep(index,t.players[0]).action,action)
            assert.ok(t.act('solo',action))
        }
        const state=finish(t)
        const player=state.players[0]
        assert.ok(lessonStep(index,player).complete)
        assert.ok(player.surrendered || player.result[1]>0)
        recordRound(p,state,player,run)
    }
    assert.equal(p.xp,0)
    assert.equal(p.lessons.length,8)
    assert.equal(p.stats.rounds,0)
    assert.equal(p.history.length,0)
    assert.deepEqual(readProfile(p),p)
})

test('Afwijken van de les mag en laat de speler later opnieuw proberen',()=>{
    const run=startRun('practice',lessonOptions(0))
    const t=specialTable(run),p=freshProfile()
    t.act('solo','bet',50)
    t.act('solo','stand')
    const state=finish(t)
    assert.equal(lessonStep(0,t.players[0]),null)
    recordRound(p,state,t.players[0],run)
    assert.deepEqual(p.lessons,[])
})

test('Herhaling toont de ruil en beide gesplitste handen. De oefentafel herhaalt dezelfde openbare kaarten',()=>{
    const r=startRun('boss')
    const t=specialTable(r)
    t.deckFor=()=>openingDeck('8 7 3 10 8 2 3 K 10',seeded('herhaling'))
    const moves=['shield','swap','split','double','double']
    t.act('solo','bet',50)
    for(const action of moves) assert.ok(t.act('solo',action))
    const state=finish(t)
    const p=freshProfile()
    recordRound(p,state,state.players[0],r)
    const row=readProfile(p).history[0]
    const frames=replayFrames(row)
    assert.deepEqual(frames.map(f=>f.name),['Uitgedeeld','Schild','Geruild','Gesplitst','Dubbel · Hand 1','Dubbel · Hand 2','Kaart omgedraaid'])
    assert.equal(frames[0].dealer[1],null)
    assert.notEqual(frames[2].hands[0][1],frames[0].hands[0][1])
    assert.deepEqual(frames.at(-1).hands,row.hands.map(h=>h.cards))
    assert.ok(validTrail(row.trail,row.dealer,row.hands))
    const order=practiceOrder(row)
    assert.equal(order.length,9)
    const retry=specialTable(startRun('practice',{order,key:'test',powers:true,variant:r.variant||'classic'}))
    assert.equal(new Set(retry.deckFor()).size,52)
    retry.act('solo','bet',50)
    for(const action of moves) assert.ok(retry.act('solo',action))
    const replay=finish(retry)
    assert.deepEqual(replay.dealer,state.dealer)
    assert.deepEqual(replay.players[0].split,state.players[0].split)
    p.history[0].trail.moves[0].action='onbekend'
    const legacy=readProfile(p).history[0]
    assert.equal(legacy.trail,undefined)
    assert.deepEqual(replayFrames(legacy).at(-1).hands,frames.at(-1).hands)
})
