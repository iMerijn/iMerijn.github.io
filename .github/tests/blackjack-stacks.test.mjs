import test from 'node:test'
import assert from 'node:assert/strict'
import {newGame,move,RESERVE,canHold,snapshot,restore,dayDeck,restoreDaily,preview} from '../../gokken/stacks.js'
import {shuffle,score} from '../../gokken/table.js'
import {seeded} from '../../gokken/challenges.js'

function gameWith(...cards) {
    return newGame([...Array.from({length:52},(_,i)=>i).filter(i=>!cards.includes(i)),...cards.reverse()])
}

test('Stapel 21 bewaart en wisselt één keer per beurt, en telt een aas flexibel',()=>{
    const g=gameWith(0,6,9,13,3)
    assert.equal(move(g,RESERVE).type,'hold')
    assert.equal(move(g,RESERVE),null)
    assert.equal(move(g,1).total,7)
    assert.equal(move(g,RESERVE).type,'swap')
    assert.equal(move(g,1).total,18)
    assert.equal(move(g,1).total,19)
    assert.equal(move(g,1).total,13)
    assert.deepEqual(restore(snapshot(g)),g)
    assert.equal(g.held,9)
})

test('Twee keer 21 en dan een vijfkaart geven oplopende bonussen, bust kost één hart',()=>{
    const g=gameWith(9,13,10,1,14,27,40,0,12,2,11,8)
    move(g,0)
    move(g,1)
    move(g,2)
    for(let i=0;i<4;i++) move(g,3)
    assert.equal(move(g,0).points,200)
    assert.equal(move(g,1).points,250)
    const fifth=move(g,3)
    assert.ok(fifth.five)
    assert.equal(fifth.points,400)
    assert.equal(g.points,850)
    assert.equal(g.maxCombo,3)
    move(g,2)
    assert.equal(move(g,2).type,'bust')
    assert.equal(g.hp,2)
    assert.equal(g.combo,0)
    assert.deepEqual(g.piles,[[],[],[],[]])
})

test('Een vijfkaart met 21 combineert de twee scores',()=>{
    const g=gameWith(2,3,4,5,15)
    for(let i=0;i<4;i++) move(g,0)
    const result=move(g,0)
    assert.ok(result.five)
    assert.equal(result.total,21)
    assert.equal(result.points,500)
})

test('Kaarten verdwijnen niet uit de reserve. Een vol deck geeft per hart 250 bonus',()=>{
    const cards=Array.from({length:52},(_,i)=>i)
    const byRank=n=>cards.filter(c=>c%13===n)
    // 4 * (10 + 9 + 2, 10 + 8 + 3, 10 + 7 + 4, 10 + 6 + 5), four aces left over.
    const order=[]
    for(let i=0;i<4;i++) {
        for(const rank of [9,8,1,10,7,2,11,6,3,12,5,4]) order.push(byRank(rank)[i])
    }
    const g=gameWith(0,...order,13,26,39)
    move(g,RESERVE)
    for(let i=0;i<51;i++) move(g,0)
    assert.equal(g.held,null)
    assert.equal(g.draw[0],0)
    assert.ok(!canHold(g))
    const last=move(g,0)
    assert.equal(last.finish,750)
    assert.equal(g.hp,3)
    assert.equal(g.perfect,16)
    assert.equal(g.played,52)
    assert.equal(move(g,1),null)
    assert.equal(snapshot(g),null)
})

test('Drie fouten beëindigen het spel, corrupte saves worden geweigerd',()=>{
    const g=gameWith(9,10,11,12,22,23,24,25,35)
    for(let i=0;i<9;i++) move(g,0)
    assert.ok(g.done)
    assert.equal(g.hp,0)
    assert.equal(move(g,0),null)
    assert.equal(restore(JSON.stringify(g)),null)
    assert.equal(restore('fout'),null)
    assert.equal(restore(JSON.stringify({version:1,deck:g.deck,moves:[4,4]})),null)
    assert.throws(()=>newGame(Array(52).fill(0)))
})

test('Willekeurige reeksen zijn altijd eindig en exact te hervatten',()=>{
    const random=seeded('test-stapels')
    for(let i=0;i<500;i++) {
        const g=newGame(shuffle(random))
        while(!g.done) {
            assert.ok(g.moves.length<=104)
            if(canHold(g) && random()<.5) move(g,RESERVE)
            if(random()<.2) assert.deepEqual(restore(snapshot(g)),g)
            move(g,Math.floor(random()*4))
            assert.equal(g.draw.length+g.played+Number(g.held!==null),52)
            assert.ok(g.piles.every(p=>p.length<5 && score(p)<21))
        }
        assert.ok(!g.hp || g.played===52)
    }
})

test('Dagstapel is per dag reproduceerbaar en weigert een oud of willekeurig spel',()=>{
    const now='2026-12-29'
    const g=newGame(dayDeck(now))
    move(g,RESERVE)
    move(g,2)
    assert.deepEqual(restoreDaily(snapshot(g),now),g)
    assert.equal(restoreDaily(snapshot(g),'2026-12-30'),null)
    assert.equal(restoreDaily(snapshot(gameWith(4,3)),now),null)
    assert.equal(restoreDaily('stuk',now),null)
    assert.deepEqual(dayDeck(now),g.deck)
})
test('De vooruitblik klopt op alle vier stapels, met bonus, na ruil en bij de laatste kaart',()=>{
    const seen=new Set()
    const random=seeded('vooruitblik')
    for(let i=0;i<200;i++) {
        const g=newGame(dayDeck('day-'+i))
        while(!g.done) {
            if(canHold(g) && random()<.25) move(g,RESERVE)
            const saved=snapshot(g)
            const candidates=g.piles.map((_,index)=>preview(g,index))
            assert.equal(snapshot(g),saved)
            for(const [index,expected] of candidates.entries()) {
                const {card,finish,...actual}=move(structuredClone(g),index)
                assert.deepEqual(actual,expected)
                seen.add(actual.type)
                if(actual.five) seen.add('five')
                if(actual.bonus) seen.add('bonus')
                if(finish>0) seen.add('finish')
            }
            const weight=x=>x.points+(x.type==='bust'?-1000:x.total)
            const best=candidates.reduce((a,b)=>weight(a)>weight(b)?a:b)
            move(g,candidates.indexOf(best))
        }
        assert.equal(preview(g,0),null)
    }
    assert.deepEqual([...seen].sort(),['bonus','bust','clear','finish','five','place'])
})
