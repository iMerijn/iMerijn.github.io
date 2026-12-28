import test from 'node:test'
import assert from 'node:assert/strict'
import {freshProfile,recordRound,recordSprint,trackRewards,collect,favorite,missions,checkDate,earned,level,readProfile,unlocked,themes} from '../../gokken/profile.js'
import {Table,player} from '../../gokken/table.js'
import {startRun,settleRun,specialTable,today,openingDeck,seeded} from '../../gokken/challenges.js'
import {checkpoint,resume,freeTable,balance,save,backup,parseBackup} from '../../gokken/storage.js'

const store=new Map()
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}
test.beforeEach(()=>store.clear())

function won() {
    const t=freeTable()
    t.deckFor=()=>openingDeck('A 8 K 10',seeded('test'))
    t.act('solo','bet',50)
    t.dealerStep()
    return t.snapshot()
}

test('Persoonlijke statistieken tellen alleen gespeelde rondes, geen oefeningen. Laatste 30 blijven bewaard',()=>{
    const p=freshProfile()
    const result=won()
    recordRound(p,result,result.players[0],{kind:'practice'})
    assert.equal(p.xp,0)
    for(let i=0;i<35;i++) recordRound(p,result,result.players[0],{kind:'free'})
    assert.equal(p.stats.rounds,35)
    assert.equal(p.stats.bestStreak,35)
    assert.equal(p.stats.blackjacks,35)
    assert.equal(p.history.length,30)
    assert.equal(p.history[0].net,75)
    assert.ok(!JSON.stringify(p.history).includes('solo'))
    assert.ok(earned(p).length>=4)
    assert.ok(level(p.xp).number>1)
    assert.ok(collect(p,'Zet in, sigma!'))
    assert.ok(!collect(p,'Zet in, sigma!'))
    assert.ok(!collect(p,'vreemd'))
    assert.deepEqual(readProfile(JSON.parse(JSON.stringify(p))),p)
})

test('Sterren blijven staan, ook na een mindere poging. Beloningen hangen niet af van de inzet',()=>{
    const p=freshProfile()
    const r=won()
    assert.ok(!unlocked(p,themes[1]))
    recordRound(p,r,r.players[0],{kind:'tour',index:2,stars:3})
    assert.ok(unlocked(p,themes[1]))
    recordRound(p,r,r.players[0],{kind:'tour',index:2,stars:1})
    assert.equal(p.stars[2],3)
    const high=freshProfile(),low=freshProfile()
    recordRound(low,r,r.players[0],{kind:'free'})
    r.players[0].result[1]*=10
    recordRound(high,r,r.players[0],{kind:'free'})
    assert.equal(low.xp,high.xp)
})

test('Dagmissies keren hun bonus één keer uit en verversen bij een nieuwe datum',()=>{
    const p=freshProfile()
    let date
    for(let i=1;i<=28;i++) {
        const day='2026-03-'+String(i).padStart(2,'0')
        if(missions(day)[2][0]==='sprint') {date=day;break}
    }
    const a=recordSprint(p,{score:100,correct:8,combo:6},date)
    const b=recordSprint(p,{score:90,correct:6,combo:5},date)
    assert.ok(a.best && a.completed.length===1)
    assert.ok(!b.best && !b.completed.length)
    assert.equal(p.sprint.best,100)
    assert.equal(p.stats.missions,1)
    assert.ok(checkDate(p,'2026-04-04'))
    assert.deepEqual(p.day.counts,{})
})

test('Een actieve gesplitste solohand herstellen kost geen extra coins en gebruikt hetzelfde deck',()=>{
    save('money',1215)
    const t=freeTable()
    assert.equal(t.players[0].money,1215)
    t.deckFor=()=>openingDeck('8 9 8 8 10 3 10',seeded('split'))
    t.act('solo','bet',100)
    t.act('solo','split')
    t.act('solo','stand')
    save('money',t.players[0].money)
    checkpoint(t,{kind:'free'})
    const restored=resume('free').table
    assert.equal(restored.hand,1)
    assert.deepEqual(restored.deck,t.deck)
    assert.equal(restored.players[0].money,1015)
    restored.act('solo','hit')
    restored.dealerStep()
    checkpoint(restored,{kind:'free'})
    assert.equal(restored.players[0].money,1415)
    assert.equal(resume('free'),null)
})

test('Dagdeal bewaart de volgende ronde, inclusief de juiste balans. De oude dag verloopt',()=>{
    const run=startRun('daily')
    const t=specialTable(run)
    t.deckFor=()=>openingDeck('10 9 K 10',seeded('test'))
    t.act('solo','bet',50)
    t.act('solo','stand')
    t.dealerStep()
    const after=settleRun(run,t.players[0])
    checkpoint(t,after)
    assert.equal(resume('daily').table.round,2)
    assert.equal(resume('daily').run.key,today())
    assert.equal(resume('daily').table.players[0].money,1050)
    checkpoint(t,{...after,key:'2020-01-01'})
    assert.equal(resume('daily'),null)
})

test('Alleen een lokale botbeker wordt bewaard, nooit een gedeelde of online tafel',()=>{
    const ps=[player(1,'Jij'),player(2,'Gast')]
    const t=new Table(ps,false,{rounds:3})
    checkpoint(t,{kind:'cup'})
    assert.equal(resume('cup'),null)
    ps[1].bot='pixel'
    t.online=true
    checkpoint(t,{kind:'cup'})
    assert.equal(resume('cup'),null)
    t.online=false
    checkpoint(t,{kind:'cup'})
    const cup=resume('cup').table
    assert.equal(cup.rules.rounds,3)
    assert.equal(cup.players[1].bot,'pixel')
})

test('Beschadigde en ongeldige saves worden geweigerd',()=>{
    save('money','nan')
    assert.equal(balance(),1000)
    save('resume-free','not JSON')
    assert.equal(resume('free'),null)
    const p=freshProfile()
    assert.deepEqual(parseBackup(backup(p)),{profile:p,money:1000})
    p.stars[3]=-1
    assert.throws(()=>parseBackup(backup(p)))
    assert.throws(()=>parseBackup('{"game":"andere game"}'))
    assert.throws(()=>parseBackup('{}'))
})

test('Een bot die al heeft ingezet blokkeert het hervatten van de beker niet',()=>{
    const t=new Table([player(1,'Jij'),player(2,'Bot',1000,'chill')],false,{rounds:3})
    assert.ok(t.act(2,'bet',20))
    checkpoint(t,{kind:'cup'})
    const restored=resume('cup').table
    assert.equal(restored.players[1].bet,20)
    assert.ok(restored.act(1,'bet',50))
    assert.equal(restored.players[1].money,980)
    t.players[1].bet=1100
    checkpoint(t,{kind:'cup'})
    assert.equal(resume('cup'),null)
})

test('Beloningen tonen alleen net vrijgespeelde badges, velden en kaarten',()=>{
    const p=freshProfile()
    p.xp=140
    const state=won()
    const play=()=>trackRewards(p,()=>recordRound(p,state,state.players[0],{kind:'free'}))
    const first=play()
    assert.ok(first.levelUp)
    assert.deepEqual(first.items.map(item=>item.name),['Poolnacht','Oceaan'])
    assert.ok(first.badges.includes('Natuurtalent'))
    const second=play()
    assert.deepEqual(second.items,[])
    assert.ok(!second.badges.includes('Natuurtalent'))
    p.history[0].variant='onbekend'
    assert.throws(()=>parseBackup(backup(p)))
})

test('De back-up neemt het volledige saldo voor een lopende inzet mee, zonder kaarten uit het deck',()=>{
    const t=freeTable()
    t.deckFor=()=>openingDeck('8 9 8 8 10 3 10',seeded('split'))
    t.act('solo','bet',250)
    t.act('solo','split')
    t.act('solo','double')
    save('money',t.players[0].money)
    checkpoint(t,{kind:'free'})
    const file=backup(freshProfile())
    assert.equal(parseBackup(file).money,1000)
    assert.equal(balance(),250)
    assert.ok(!file.includes('"deck"'))
})

test('Als de browser opslag weigert blijven spel en saldo beschikbaar in hetzelfde tabblad',()=>{
    const storage=globalThis.localStorage
    try {
        globalThis.localStorage=undefined
        save('money',740)
        const t=freeTable()
        t.deckFor=()=>openingDeck('7 9 4 8',seeded('test'))
        t.act('solo','bet',40)
        assert.equal(save('money',t.players[0].money),false)
        assert.equal(checkpoint(t,{kind:'free'}),false)
        assert.equal(resume('free').table.players[0].money,700)
    } finally {
        globalThis.localStorage=storage
        save('money',null)
        save('resume-free',null)
    }
})

test('Alleen gehoorde uitspraken zijn favorieten. Oudere profielen en dubbele favorieten worden ondersteund',()=>{
    const p=freshProfile()
    assert.ok(!favorite(p,'Onbekende quote'))
    assert.ok(collect(p,'Zet in, sigma!'))
    assert.ok(favorite(p,'Zet in, sigma!'))
    assert.deepEqual(readProfile(p).favorites,['Zet in, sigma!'])
    p.favorites.push('Onbekende quote','Zet in, sigma!')
    assert.deepEqual(readProfile(p).favorites,['Zet in, sigma!'])
    delete p.favorites
    assert.deepEqual(readProfile(p).favorites,[])
})
