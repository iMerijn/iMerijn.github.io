import test from 'node:test'
import assert from 'node:assert/strict'
import {Table,player,score,outcome,blackjack} from '../../gokken/table.js'
import {createPicker,lines,situation} from '../../gokken/quips.js'

test('De robot gebruikt alle uitspraken per situatie voor hij er een herhaalt',()=>{
    const pick=createPicker()
    for(const [key,quotes] of Object.entries(lines)) {
        const cycle=quotes.map(()=>pick(key))
        assert.deepEqual(new Set(cycle),new Set(quotes))
        assert.equal(new Set(cycle).size,quotes.length)
        assert.notEqual(pick(key),cycle.at(-1))
    }
})

test('De robot reageert op de actieve hand en na afloop op je eigen uitslag',()=>{
    const me={id:1,cards:[0,12]}, other={id:2,cards:[5,6]}
    const state={phase:'play',players:[me,other],turn:2}
    const key=()=>situation(state,'guest',me)
    assert.equal(key(),'sixSeven')
    other.cards=[9,5]
    assert.equal(key(),'sixteen')
    other.cards=[9,12]
    assert.equal(key(),'twenty')
    state.phase='done'
    me.result=outcome(me.cards,[8,10],50)
    assert.equal(key(),'blackjack')
    me.result=outcome(me.cards,[13,10],50)
    assert.equal(key(),'tie')
    me.cards=[8,9,10]
    me.result=outcome(me.cards,[13,10],50)
    assert.equal(key(),'bust')
    assert.equal(situation(state,'local',me),'results')
})

test('Azen wisselen van waarde en plaatjes tellen als tien',()=>{
    assert.equal(score([0,null]),11)
    assert.equal(score([0,13,26,39,6]),21)
    assert.equal(score([0,13,26,39,7]),12)
    assert.equal(score([10,24,38]),30)
    assert.ok(blackjack([0,12]))
    assert.ok(!blackjack([0,13,8]))
})

test('Blackjack betaalt 3:2 en verslaat een gewone 21',()=>{
    const natural=[13,12], normal=[4,5,9]
    assert.equal(outcome(natural,normal,50)[1],75)
    assert.equal(outcome(normal,natural,50)[1],-50)
    assert.equal(outcome(natural,[0,11],50)[1],0)
    assert.equal(outcome([10,8],[9,21],50)[1],0)
    assert.equal(outcome([10,8],[9,22,4],50)[1],50)
    assert.equal(outcome([10,8,7],[9,22,4],50)[1],-50)
})

function game(count=2) {
    return new Table(Array.from({length:count},(_,i)=>player(i+1,'Speler '+(i+1))),true)
}

test('De host accepteert alleen stapels die met de fiches en het saldo mogelijk zijn',()=>{
    const t=game()
    const [a,b]=t.players
    for(const amount of [0,-10,5,255,30.5,1010,NaN,Infinity,'500',[500],null]) {
        assert.equal(t.act(1,'bet',amount),false)
        assert.equal(a.bet,0)
    }
    assert.ok(t.act(1,'bet',250+250+100))
    assert.equal(a.money,1000)
    assert.ok(!t.act(1,'bet',10))
    assert.ok(t.act(1,'cancel'))
    assert.equal(a.money,1000)
    assert.ok(t.act(1,'bet',4*250))
    assert.ok(t.act(2,'bet',250+20+10))
    assert.deepEqual([a.money,b.money],[0,720])
    assert.deepEqual([a.bet,b.bet],[1000,280])
})

test('Een gestapelde solo-inzet telt één keer mee bij verdubbelen en uitbetalen',()=>{
    const p=player(1,'Jij')
    const t=new Table([p])
    assert.ok(t.act(1,'bet',500))
    assert.equal(p.money,500)
    t.phase='play'
    t.turn=1
    p.cards=[4,5]
    t.deck=[9]
    t.dealer=[9,7]
    assert.ok(t.act(1,'double'))
    assert.equal(p.money,0)
    assert.equal(p.bet,1000)
    t.dealerStep()
    assert.equal(p.money,2000)
    assert.ok(t.act(1,'next'))
    assert.equal(t.players[0].bet,0)
})

test('Online inzet is per speler. Geen losse start, dubbele inzetten, vijfde stoel of zicht op de gesloten kaart',()=>{
    const t=game(1)
    assert.ok(t.act(1,'bet',100))
    assert.equal(t.phase,'bet')
    assert.ok(t.act(1,'cancel'))
    for(let i=2;i<=4;i++) assert.ok(t.join(i,'Test'))
    assert.ok(!t.join(4,'Dubbel'))
    assert.ok(!t.join(5,'Vol'))
    assert.ok(!t.act(2,'bet',-1))
    assert.ok(!t.act(2,'bet',10000))
    assert.ok(!t.act(5,'bet',50))
    assert.ok(t.act(1,'bet',100))
    assert.ok(!t.act(1,'bet',100))
    for(let i=2;i<=4;i++) t.act(i,'bet',50)
    assert.equal(new Set([...t.deck,...t.dealer,...t.players.flatMap(p=>p.cards)]).size,52)
    assert.ok(!t.join(6,'Te laat'))
    t.phase='play'
    const view=t.snapshot()
    assert.deepEqual(view.dealer,[t.dealer[0],null])
    assert.ok(!('deck' in view))
    assert.equal(view.players[0].money,900)
})

test('Alleen wie aan zet is kan verdubbelen, één kaart trekken en automatisch passen',()=>{
    const t=game()
    t.phase='play'
    t.turn=1
    t.deck=[9,2,7]
    t.dealer=[0,5] // zachte 17
    t.players.forEach(p=>Object.assign(p,{money:950,bet:50,cards:[3,6]}))
    assert.ok(!t.act(2,'hit'))
    assert.ok(t.act(1,'double'))
    assert.equal(t.turn,2)
    assert.equal(t.players[0].money,900)
    assert.ok(!t.act(1,'hit'))
    assert.ok(t.act(2,'hit'))
    assert.ok(!t.act(2,'double'))
    assert.ok(t.act(2,'stand'))
    assert.equal(t.phase,'dealer')
    t.dealerStep()
    assert.equal(t.dealer.length,2)
    assert.equal(t.phase,'done')
    assert.deepEqual(t.players.map(p=>p.money),[1100,950])
    t.dealerStep()
    assert.equal(t.players[0].money,1100)
    assert.ok(!t.act(2,'next'))
    assert.ok(t.act(1,'next'))
    assert.equal(t.round,2)
    assert.equal(t.players[0].bet,0)
    assert.deepEqual(t.players[0].cards,[])
})

test('Bij vertrek geen vastgelopen tafel of ongewenste solo-inzet',()=>{
    const t=game()
    t.act(1,'bet',50)
    t.leave(2)
    assert.equal(t.players[0].bet,0)
    assert.ok(t.join(3,'Nieuw'))
    t.phase='play'
    t.turn=3
    t.players[0].stood=true
    t.leave(3)
    assert.equal(t.phase,'dealer')
})

test('Gratis aanvullen onder het minimum en nooit meer inzetten dan je hebt',()=>{
    const t=game()
    t.players[0].money=5
    assert.ok(!t.act(1,'bet',10))
    assert.ok(t.act(1,'refill'))
    assert.equal(t.players[0].money,1000)
    assert.ok(!t.act(1,'refill'))
    t.phase='play'
    t.turn=1
    Object.assign(t.players[0],{cards:[4,5],bet:100,money:50})
    assert.ok(!t.act(1,'double'))
})

test('Honderd rondes met vier spelers eindigen met de juiste saldi',()=>{
    const t=game(4)
    for(let round=1;round<=100;round++) {
        const start=t.players.map(p=>p.money)
        for(const p of t.players) assert.ok(t.act(p.id,'bet',10))
        let actions=0
        while(t.phase==='play') {
            assert.ok(++actions<52)
            const p=t.players.find(o=>o.id===t.turn)
            assert.ok(t.act(p.id,score(p.cards)<16?'hit':'stand'))
        }
        while(t.phase==='dealer') {
            assert.ok(++actions<52)
            t.dealerStep()
        }
        assert.equal(t.phase,'done')
        t.players.forEach((p,i)=>assert.equal(p.money,start[i]+p.result[1]))
        assert.ok(t.act(1,'next'))
    }
})

test('De robot herkent de spelstand, krachten en een perfecte tourronde',()=>{
    const p={id:'solo',shield:false,swap:false,cards:[7,8]}
    const state={phase:'bet',players:[p],turn:'solo'}
    const say=(run,previous)=>situation(state,'solo',p,run,previous)
    assert.equal(say({kind:'tour'}),'tour')
    assert.equal(say({kind:'boss'}),'arena')
    assert.equal(say({kind:'daily'}),'series')
    state.phase='play'
    assert.equal(say({kind:'boss'},{players:[{shield:true}]}),'shield')
    assert.equal(say({kind:'boss'},{players:[{swap:true}]}),'swap')
    state.phase='done'
    assert.equal(say({kind:'tour',stars:3}),'perfect')
    assert.equal(say({kind:'boss',enemy:0}),'victory')
    assert.equal(new Set(Object.values(lines).flat()).size,Object.values(lines).flat().length)
})
