import {Table,player,shuffle,score,points,hands,value,rank} from './table.js'
import {practiceDeck} from './training.js'

export const places=[
    {name:'Palm Plaza',theme:'vegas'},
    {name:'Poolnacht',theme:'ice'},
    {name:'Kersenstad',theme:'sakura'},
    {name:'Pixelbaai',theme:'beach'},
    {name:'Maanbasis',theme:'moon'},
    {name:'Neonpiek',theme:'volcano'}
]

// Cards alternate between player and dealer, then come off the top in order.
// Keep every challenge replayable, including the cards after the scripted opening.
export const tour=[
    ['De eerste vlucht','8 7 6 10 5 9','win','19','Eén kaart brengt je boven de 17 van de robot.'],
    ['Recht op het doel','5 9 6 10 K 3','21','double','Je start met 11. Met Dubbel krijg je precies één kaart.'],
    ['Handen thuis','K 6 8 10 9','win','stand','Laat de robot zelf een kaart pakken. Hij zit op 16.'],
    ['De soepele aas','A 10 3 8 6','win','soft','Een aas mag 11 blijven als je een zes trekt.'],
    ['Tweeling','8 9 8 8 10 3 10','split','both','Verdeel de achten. Speel je tweede hand door tot 21.'],
    ['IJsbreker','2 10 3 9 2 4 3','five','low','Vijf kaarten zijn hier genoeg. Je hoeft geen 19 te halen.','five'],
    ['SIX SEVEN','6 10 7 8 3 5','win','four','Dertien, dan zestien, dan precies goed.'],
    ['Azen in de mouw','A 9 A 8 Q K','split','twin21','Twee azen, twee kansen. Elke aas krijgt één extra kaart.'],
    ['Kersenbloesem','10 A 8 6 3 2 5','win','21','Op zachte 17 trekt de robot door. Pak die drie eerst.','soft'],
    ['De golf','A 10 2 10 9 4 5','21','five','Laat de aas terugvallen naar 1 en trek door.'],
    ['Dubbele bodem','4 7 4 10 6 7 9 10','both','twoDoubles','Splits eerst. Je kunt beide nieuwe handen nog verdubbelen.'],
    ['Een puntje meer','9 10 8 7 2 10','win','19','De robot stopt hier pas op 18. Pak zelf de twee.','hard'],
    ['Zonder zwaartekracht','A 9 6 K 4','21','double','Je hebt een zachte 17. Er komt een vier.'],
    ['Lage baan','2 A 2 9 3 3 2','five','low','Kleine kaarten winnen het hier van de 20 van de robot.','five'],
    ['Maanlanding','7 8 7 K A 4 3 10','both','twin21','Splits, maak de eerste hand 21 met een drie en de tweede met een tien.'],
    ['Lava onder je voeten','6 A 5 6 10 2','win','double','De robot wil door op zachte 17. Zorg dat je als eerste de tien pakt.','soft'],
    ['Vier op een rij','3 9 4 10 7 7','21','four','Je hebt twee zevens nodig. Verdubbelen stopt na één kaart.'],
    ['De laatste vonk','9 10 9 7 2 2 K Q 6','both','twoDoubles','Splits de negens en verdubbel beide elven. Laat de zes voor de robot.','hard']
].map(([title,opening,goal,bonus,hint,variant='classic'],index)=>({
    index,title,opening,goal,bonus,hint,variant,place:places[Math.floor(index/3)]
}))

export const objectives={
    win:'Win de ronde', '19':'Win met 19', '21':'Win met 21',
    double:'Win met Dubbel',stand:'Win met je eerste twee kaarten',
    soft:'Win met een aas als 11', split:'Win na een split', both:'Win beide handen',
    five:'Win met vijf kaarten',low:'Win met hooguit 14', four:'Win met vier kaarten',
    twin21:'Win twee keer met 21',twoDoubles:'Win beide handen met Dubbel'
}

export function meets(goal,p) {
    if(p.result[1]<=0) return false
    const both=p.split && p.split.every(h=>h.result[1]>0)
    const single=!p.split
    switch(goal) {
        case 'win':return true
        case '19':case '21':return single && score(p.cards)===Number(goal)
        case 'stand':return single && p.cards.length===2
        case 'double':return single && !!p.doubled
        case 'soft':return single && points(p.cards).soft
        case 'split':return !!p.split
        case 'both':return !!both
        case 'five':return single && p.cards.length===5
        case 'four':return single && p.cards.length===4
        case 'low':return single && score(p.cards)<=14
        case 'twin21':return !!both && p.split.every(h=>score(h.cards)===21)
        case 'twoDoubles':return !!both && p.split.every(h=>h.doubled)
        default:return false
    }
}

export function stars(stage,p,hintUsed) {
    if(!meets(stage.goal,p)) return 0
    return 1+Number(!hintUsed)+Number(meets(stage.bonus,p))
}

export const bosses=[
    {name:'Bugje',hp:2,variant:'classic',perk:'Een gewone ronde doet één schade. Een blackjack doet er twee.'},
    {name:'IJsbyte',hp:3,variant:'soft',perk:'De robot trekt door op zachte 17.'},
    {name:'Frituurpan',hp:4,variant:'five',perk:'Win met vijf kaarten en doe drie schade.'},
    {name:'Kraken',hp:4,variant:'hard',perk:'De robot past pas op 18. De Kraken doet één extra schade als je bust gaat.'},
    {name:'Maanmot',hp:5,variant:'soft',perk:'Dubbel telt voor drie schade, ook als je verliest.'},
    {name:'Eindbaas 404',hp:6,variant:'hard',perk:'De robot trekt tot 18. De eindbaas herstelt één punt bij gelijkspel.'}
]
export const lives=6
export const seriesRules=['classic','soft','five','hard','classic']
export const modes={
    free:'Vrij spel',tour:'De tour',daily:'Dagdeal',duel:'Vriendenduel',
    boss:'Boss Rush',practice:'Oefentafel',cup:'Bekertoernooi',party:'Samen spelen',sprint:'21 Sprint',stacks:'Stapel 21',trio:'Trio 21'
}

export function today(date=new Date()) {
    return new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam'}).format(date)
}

// A repeatable shuffle per round, independent of how many cards were drawn before.
export function seeded(seed) {
    let n=1
    for(const ch of seed) n=(n*31+ch.charCodeAt(0))%2147483647
    n=n||1
    return ()=>((n=n*16807%2147483647)/2147483647)
}

const ranks='A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')
export function openingDeck(opening,random) {
    const deck=shuffle(random)
    const cards=opening.split(' ').map(symbol=>{
        const i=deck.findIndex(c=>ranks[c%13]===symbol)
        if(i===-1) throw Error('Onmogelijke kaart voor de oefentafel')
        return deck.splice(i,1)[0]
    })
    return [...deck,...cards.reverse()]
}

export function startRun(kind,options={}) {
    const run={kind,round:1,...options}
    if(kind==='daily') run.key=today()
    if(kind==='boss') Object.assign(run,{index:0,hp:lives,enemy:bosses[0].hp,swap:true,shield:true})
    if(kind==='tour') run.hintUsed=false
    if(kind==='daily' || kind==='duel') Object.assign(run,{balance:1000,results:[]})
    return run
}

export function specialTable(run) {
    const p=player('solo','Jij',run.balance??1000)
    const t=new Table([p],false,{fixed:50,noFold:true})
    t.round=run.round
    switch(run.kind) {
        case 'tour': {
            const stage=tour[run.index]
            t.rules.variant=stage.variant
            t.deckFor=()=>openingDeck(stage.opening,seeded('level-'+stage.index))
            break
        }
        case 'daily':case 'duel':
            t.rules.variant=seriesRules[run.round-1]
            t.rules.noFold=false
            t.deckFor=()=>shuffle(seeded(run.kind+'-'+run.key+'-'+run.round))
            break
        case 'boss':
            t.rules.variant=bosses[run.index].variant
            t.rules.powers=true
            p.swap=run.swap
            p.shield=run.shield
            break
        case 'practice':
            t.rules.noFold=false
            t.rules.variant=run.variant
            if(run.powers) {
                t.rules.powers=true
                p.shield=p.swap=true
            }
            t.deckFor=()=>run.order?practiceDeck(run.order,seeded(run.key)):openingDeck(run.opening,seeded(run.key))
            break
        default:throw Error('Onbekende spelstand')
    }
    return t
}

// Return a new run after one settled hand. Retry starts from the same puzzle, not a new deck.
export function settleRun(run,p) {
    const next={...run}
    if(run.kind==='tour') {
        next.stars=stars(tour[run.index],p,run.hintUsed)
        next.complete=true
    } else if(run.kind==='daily' || run.kind==='duel') {
        next.balance=p.money
        next.results=[...run.results,p.result[1]]
        next.complete=run.round===seriesRules.length
    } else if(run.kind==='boss') {
        const boss=bosses[run.index]
        let damage=Math.ceil(Math.abs(p.result[1])/50)
        if(p.result[1]>0 && run.index===2 && hands(p).some(h=>h.cards.length===5)) damage=3
        if(p.result[1]<0 && run.index===3 && hands(p).some(h=>score(h.cards)>21)) damage++
        if(run.index===4 && hands(p).some(h=>h.doubled) && damage) damage++
        if(p.result[1]<0 && !p.protected) next.hp=Math.max(0,next.hp-damage)
        if(p.result[1]>0) next.enemy=Math.max(0,next.enemy-damage)
        if(!p.result[1] && run.index===5) next.enemy=Math.min(boss.hp,next.enemy+1)
        next.shield=p.shield
        next.swap=p.swap
        next.damage=next.enemy-run.enemy
        next.lost=run.hp-next.hp
        next.complete=!next.hp || (!next.enemy && run.index===bosses.length-1)
    }
    return next
}

export function advanceRun(run) {
    const next={...run,round:run.round+1}
    delete next.damage
    delete next.lost
    if(run.kind==='boss' && !run.enemy && !run.complete) {
        next.index++
        next.enemy=bosses[next.index].hp
        next.hp=Math.min(lives,next.hp+2)
        next.swap=next.shield=true
    }
    return next
}

// A quick arithmetic arcade game. Every question has one solution and three distinct options.
export function sprintQuestion(random=Math.random) {
    const deck=shuffle(random)
    const cards=[]
    while(score(cards)<11) cards.push(deck.pop())
    if(score(cards)===11 && cards.length===1) cards.push(deck.pop())
    // Ensure the starting total is below 21, and make an ace switch value on some turns.
    if(score(cards)===21) cards.pop()
    let correct=deck.find(c=>score([...cards,c])===21)
    // A rare hand can already contain all four copies of the needed rank.
    if(correct===undefined) {
        deck.push(...cards.splice(0))
        cards.push(deck.splice(deck.findIndex(c=>value(c)===10),1)[0])
        correct=deck.find(c=>value(c)===1)
    }
    const options=[correct]
    for(const c of deck) {
        if(score([...cards,c])!==21 && !options.some(o=>value(o)===value(c))) options.push(c)
        if(options.length===3) break
    }
    const index=Math.floor(random()*3)
    ;[options[0],options[index]]=[options[index],options[0]]
    return {cards,options}
}

// A retry uses the very same visible cards, but the answer moves around.
export function retryQuestion({cards,options},random=Math.random) {
    const shift=1+Math.floor(random()*2)
    return {cards:cards.slice(),options:[...options.slice(shift),...options.slice(0,shift)]}
}

export function explainSprint({cards,options},picked) {
    const totals=options.map(c=>score([...cards,c]))
    const correct=totals.indexOf(21)
    const chosen=totals[picked]
    const before=points(cards)
    const after=points([...cards,options[correct]])
    const note=before.soft && !after.soft?' Je aas telt nu als 1.':!before.soft && after.soft?' De aas telt als 11.':''
    return {correct,chosen,tip:(picked===correct?'Goed! ':'Je kwam op '+chosen+'. ')+
        'Met '+rank(options[correct])+' maak je 21.'+note}
}
