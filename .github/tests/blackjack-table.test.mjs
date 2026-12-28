import test from 'node:test'
import assert from 'node:assert/strict'
import {Table,player,actions,score,points,hands,outcome,shuffle,totalBet,chipCounts} from '../../gokken/table.js'
import {bots,botBet,botMove,leaders,guestAction} from '../../gokken/competition.js'

function game(cards,variant='classic',money=1000) {
    const t=new Table([player('me','Jij',money)],false,{variant})
    t.deckFor=()=>[...cards].reverse()
    const play=(action,amount)=>t.act('me',action,amount)
    assert.ok(play('bet',100))
    return {t,p:t.players[0],play}
}
function end(t) {
    assert.equal(t.phase,'dealer')
    for(let i=0;t.phase==='dealer' && i<10;i++) t.dealerStep()
    assert.equal(t.phase,'done')
}
test('Split speelt beide handen in volgorde, met eigen inzet en één afrekening',()=>{
    const {t,p,play}=game([7,9,20,6,2,8,22])
    assert.ok(play('split'))
    assert.equal(p.money,800)
    assert.equal(t.hand,0)
    assert.ok(!play('split') && !play('surrender'))
    assert.ok(play('double'))
    assert.equal(t.hand,1)
    assert.equal(totalBet(p),300)
    assert.equal(p.money,700)
    assert.ok(play('stand'))
    end(t)
    assert.deepEqual(p.split.map(h=>h.result[1]),[200,0])
    assert.equal(p.result[1],200)
    assert.equal(p.money,1200)
    t.dealerStep()
    assert.equal(p.money,1200)
    assert.ok(play('next'))
    assert.equal(t.players[0].lastBet,100)
    assert.equal(t.players[0].split,undefined)
    assert.equal(t.players[0].wins,1)
})

test('Gesplitste azen krijgen één kaart, 21 betaalt daarna gewoon 1:1',()=>{
    const {t,p,play}=game([0,8,13,9,10,7])
    assert.ok(play('split'))
    assert.equal(t.phase,'dealer')
    end(t)
    assert.deepEqual(p.split.map(h=>h.result[1]),[100,0])
    assert.equal(p.money,1100)
    assert.equal(outcome([0,9],[13,10],50,true)[1],-50)
})

test('Splitsen op waarde, onvoldoende coins en opgeven na een kaart',()=>{
    assert.ok(game([9,8,11,7,1,2]).play('split'))
    assert.ok(!game([9,8,11,7], 'classic',150).play('split'))
    const {play}=game([2,8,3,7,4])
    assert.ok(!play('split'))
    assert.ok(play('hit'))
    assert.ok(!play('surrender'))
    assert.ok(!play('double'))
})

test('Opgeven geeft de helft terug, behalve als de dealer al blackjack heeft',()=>{
    const {t,p,play}=game([7,0,20,1])
    assert.ok(play('surrender'))
    end(t)
    assert.equal(p.money,950)
    assert.equal(p.result[1],-50)
    assert.ok(!game([7,0,20,9]).play('surrender'))
})

test('Regels voor zachte 17, harde 17 en vijfkaart verschillen echt',()=>{
    assert.deepEqual(points([0,13,4]),{total:17,soft:true})
    for(const [variant,hole,count] of [['classic',0,2],['soft',0,3],['soft',9,2],['hard',9,3]]) {
        const {t,play}=game([9,6-(hole===0?1:0),8,hole,2],variant)
        play('stand')
        end(t)
        assert.equal(t.dealer.length,count)
    }
    const {t,play,p}=game([1,9,2,10,14,15,3],'five')
    for(let i=0;i<3;i++) assert.ok(play('hit'))
    end(t)
    assert.equal(p.result[0],'Vijfkaart!')
    assert.equal(p.money,1100)
})

test('Toernooi eindigt pas na uitbetaling. Rematch ververst alleen de wedstrijd',()=>{
    const t=new Table([player(1,'A'),player(2,'B')],true,{rounds:3})
    t.deckFor=()=>[9,8,10,5,11,7].reverse()
    t.act(1,'bet',1000)
    t.act(2,'bet',1000)
    assert.ok(!t.finished)
    assert.ok(!t.act(2,'refill'))
    t.act(1,'stand')
    t.act(2,'stand')
    end(t)
    assert.equal(t.finished,true)
    assert.equal(t.players[0].money,0)
    assert.equal(leaders(t.players)[0].id,2)
    assert.ok(!t.act(2,'rematch'))
    assert.ok(!t.act(1,'next'))
    assert.ok(t.act(1,'rematch'))
    assert.equal(t.match,2)
    assert.equal(t.round,1)
    assert.deepEqual(t.players.map(p=>p.money),[1000,1000])
    assert.ok(!guestAction(t,2,{action:'bet',amount:250,round:1,match:1}))
})

test('Een gast kan niet voor de host spelen of een oude actie herhalen',()=>{
    const t=new Table([player('h','Host'),player('g','Gast')],true,{rounds:3})
    t.deckFor=()=>[8,1,10,7,2,9,14].reverse()
    const msg={...t.snapshot(),action:'bet',amount:10}
    assert.ok(!guestAction(t,'h',msg))
    t.act('h','bet',100)
    t.snapshot()
    assert.ok(guestAction(t,'g',msg))
    const old=t.snapshot()
    t.act('h','stand')
    const hit={...t.snapshot(),action:'hit'}
    assert.ok(!guestAction(t,'g',{...old,action:'hit'}))
    assert.ok(guestAction(t,'g',hit))
    t.snapshot()
    assert.ok(!guestAction(t,'g',hit))
    t.leave('g')
    assert.ok(!guestAction(t,'g',{...t.snapshot(),action:'stand'}))
    assert.equal(t.players[1].bot,'pixel')
    assert.ok(t.act('g','stand'))
    end(t)
})

test('Honderden rondes met bots blijven binnen saldo, spelregels en één kaartspel',()=>{
    let seed=547
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647)
    for(const variant of ['classic','soft','five','hard']) {
        const t=new Table([player(1,'Jij',1000,'pixel'),...bots.map(b=>player(b.id,b.name,1000,b.id))],false,{variant,rounds:10})
        t.deckFor=()=>shuffle(rnd)
        for(let i=0;i<200;i++) {
            const start=t.players.map(p=>p.money)
            for(const p of t.players) assert.ok(t.act(p.id,'bet',botBet(t,p,rnd)))
            let steps=0
            while(t.phase==='play') {
                const state=t.snapshot()
                assert.ok(++steps<52)
                const p=state.players.find(p=>p.id===state.turn)
                const action=botMove(state,p,rnd)
                assert.ok(actions(state,p).includes(action))
                assert.ok(t.act(p.id,action))
            }
            end(t)
            const cards=[...t.deck,...t.dealer,...t.players.flatMap(p=>hands(p).flatMap(h=>h.cards))]
            assert.equal(cards.length,52)
            assert.equal(new Set(cards).size,52)
            t.players.forEach((p,j)=>{
                assert.ok(Number.isSafeInteger(p.money) && p.money>=0)
                assert.equal(p.money,start[j]+p.result[1])
                assert.ok(hands(p).every(h=>score(h.cards)>0))
            })
            assert.ok(t.act(1,t.finished?'rematch':'next'))
        }
    }
})

test('Losse fiches blijven herkenbaar en grote voorkeuzes worden compact verdeeld',()=>{
    assert.deepEqual(chipCounts([250,250,100,10,10]),{counts:[2,0,0,1,2],remainder:0})
    assert.deepEqual(chipCounts([600]),{counts:[0,0,0,1,2],remainder:0})
    assert.deepEqual(chipCounts([1015]),{counts:[1,0,0,0,4],remainder:5})
    assert.deepEqual(chipCounts([25_000_000_000]),{counts:[0,0,0,0,100_000_000],remainder:0})
})
