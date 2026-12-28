import {hands,score,rank,blackjack,totalBet,variants} from './table.js'
import {today,tour,places,bosses,seeded,modes} from './challenges.js'
import {leaders} from './competition.js'
import {lines} from './quips.js'
import {lessons,lessonStep,validTrail} from './training.js'

export const quotes=Object.values(lines).flat()
const ranks=['Rookie','Fichestapelaar','Kaartkenner','Pixelbaas','Aas in de mouw','Tafeltopper','Aura-expert','Sigma','Robotfluisteraar','Legende']
export function level(xp) {
    const number=Math.floor(xp/150)+1
    return {number,title:ranks[Math.min(ranks.length-1,Math.floor((number-1)/2))],progress:xp%150}
}

export const themes=places.map((p,i)=>({...p,level:[1,2,4,6,9,12][i]}))
export const backs=[
    {id:'star',name:'Ster',icon:'✦',level:1},
    {id:'heart',name:'Kers',icon:'♥',level:1},
    {id:'sea',name:'Oceaan',icon:'♣',level:2},
    {id:'amber',name:'Amber',icon:'♦',level:3},
    {id:'ink',name:'Middernacht',icon:'♠',level:5},
    {id:'toxic',name:'Glitch',icon:'⚡',level:8},
    {id:'royal',name:'Kroon',icon:'♛',level:10},
    {id:'nova',name:'Kosmos',icon:'★',level:15},
    {id:'jade',name:'Jade',goal:'Speel 52 kaarten in Stapel 21 uit',test:p=>p.stacks.wins>0},
    {id:'ember',name:'Vuur',goal:'Versla alle zes de eindbazen',test:p=>p.bestBoss===bosses.length},
    {id:'prism',name:'Prisma',goal:'Verzamel alle 54 sterren',test:p=>starCount(p)===54},
    {id:'ace',name:'Aas',goal:'Win een beker',test:p=>p.stats.cups>0}
]
export const tourCount=p=>p.stars.filter(Boolean).length
export const starCount=p=>p.stars.reduce((sum,n)=>sum+n,0)
export function unlocked(profile,item) {
    if(item.test) return item.test(profile)
    if(level(profile.xp).number>=item.level) return true
    const index=themes.indexOf(item)
    return index>0 && profile.stars[(index*3)-1]>0
}

// Actions, not the size of the bet, earn experience.
const quests=[
    ['rounds',5,'Speel vijf rondes'],['wins',2,'Win twee rondes'],
    ['twenty',1,'Sluit af met precies 20'],['long',1,'Hou vier kaarten zonder bust'],
    ['stand',1,'Win door meteen te passen'],['twentyOne',1,'Haal 21 met je kaarten'],
    ['sprint',5,'Geef vijf goede sprintantwoorden'],['tour',1,'Haal een tourlevel'],
    ['daily',1,'Rond de Dagdeal af'],['boss',1,'Versla een eindbaas'],
    ['stacks',5,'Speel vijf stapels weg in Stapel 21']
]

export function missions(date) {
    const random=seeded('missions-'+date)
    return [quests.slice(0,2),quests.slice(2,6),quests.slice(6)].map(group=>group[Math.floor(random()*group.length)])
}

export const badges=[
    ['Eerste vlucht','Speel een ronde',p=>p.stats.rounds],
    ['De kop is eraf','Win een ronde',p=>p.stats.wins],
    ['Natuurtalent','Krijg blackjack',p=>p.stats.blackjacks],
    ['Vuurwerk','Win drie rondes op rij',p=>p.stats.bestStreak>=3],
    ['Dubbel plezier','Win met Dubbel',p=>p.stats.doubles],
    ['Twee van twee','Win beide helften van een split',p=>p.stats.twins],
    ['Handvol','Win met minstens vijf kaarten',p=>p.stats.fives],
    ['Zachte landing','Maak 21 met minstens drie kaarten',p=>p.stats.long21],
    ['SIX SEVEN','Heb een 6 en een 7 in één hand',p=>p.stats.sixSeven],
    ['Spiegelbeeld','Speel een ronde gelijk',p=>p.stats.ties],
    ['Doorzetter','Speel 25 rondes',p=>p.stats.rounds>=25],
    ['Vaste gast','Speel 100 rondes',p=>p.stats.rounds>=100],
    ['Wereldreiziger','Haal je eerste tourlevel',p=>tourCount(p)>0],
    ['Halverwege','Haal negen tourlevels',p=>tourCount(p)>=9],
    ['Tourkampioen','Haal de hele tour',p=>tourCount(p)===tour.length],
    ['Sterrenregen','Verzamel alle 54 sterren',p=>starCount(p)===54],
    ['Baas boven baas','Versla een eindbaas',p=>p.bestBoss>0],
    ['404 gevonden','Versla alle zes de eindbazen',p=>p.bestBoss===bosses.length],
    ['Dagdienst','Rond een Dagdeal af',p=>p.stats.dailies],
    ['Boven de lijn','Eindig een Dagdeal boven 1.000',p=>p.bestDaily>1000],
    ['Duelist','Speel een vriendenduel uit',p=>p.stats.duels],
    ['Bekerhouder','Win een bekertoernooi',p=>p.stats.cups],
    ['Onoverwinnelijk','Win drie bekers',p=>p.stats.cups>=3],
    ['Bliksemsnel','Scoor 100 punten in 21 Sprint',p=>p.sprint.best>=100],
    ['Snel én precies','Geef tien goede sprintantwoorden op rij',p=>p.sprint.combo>=10],
    ['Stapelaar','Speel in totaal 25 stapels weg',p=>p.stacks.cleared>=25],
    ['Kettingreactie','Speel drie stapels direct na elkaar weg',p=>p.stacks.combo>=3],
    ['Leeg deck','Speel alle 52 kaarten in Stapel 21',p=>p.stacks.wins],
    ['Perfect spel','Haal het einde met alle drie de harten',p=>p.stacks.flawless],
    ['Missie geslaagd','Voltooi drie dagmissies',p=>p.stats.missions>=3],
    ['Kantoortaal','Verzamel 25 uitspraken',p=>p.album.length>=25],
    ['Wandelend archief','Verzamel 100 uitspraken',p=>p.album.length>=100],
    ['Aura te over','Bereik level 10',p=>level(p.xp).number>=10],
    ['Legende','Bereik level 19',p=>level(p.xp).number>=19]
]
export const earned=p=>badges.filter(([, ,test])=>test(p))

// Keep unlock notifications ephemeral. The source of truth is the player's record.
export function trackRewards(profile,action) {
    const items=[...themes,...backs]
    const owned=items.filter(item=>unlocked(profile,item))
    const old=earned(profile)
    const prize=action()
    if(!prize) return null
    return {...prize,
        badges:earned(profile).filter(b=>!old.includes(b)).map(([label])=>label),
        items:items.filter(item=>!owned.includes(item) && unlocked(profile,item))
    }
}

export function freshProfile(date=today()) {
    return {
        version:1,xp:0,stars:tour.map(()=>0),lessons:[],album:[],favorites:[],history:[],
        stats:{rounds:0,wins:0,ties:0,losses:0,streak:0,bestStreak:0,blackjacks:0,
            busts:0,doubles:0,splits:0,twins:0,fives:0,long21:0,sixSeven:0,
            missions:0,dailies:0,cups:0,duels:0,bestProfit:0},
        day:{date,counts:{},best:null,results:[]},
        bestDaily:0,bestBoss:0,sprint:{best:0,combo:0,games:0},
        stacks:{games:0,best:0,wins:0,flawless:0,combo:0,cleared:0},
        settings:{theme:'vegas',back:'star',speed:'normal',color:false,keys:true,showQuotes:true}
    }
}
export function checkDate(p,date=today()) {
    if(p.day.date===date) return false
    p.day={date,counts:{},best:null,results:[]}
    return true
}

function reward(p,counters,xp,date) {
    checkDate(p,date)
    const completed=[]
    for(const [key,target,label] of missions(date)) {
        const before=p.day.counts[key]||0
        const after=Math.min(target,before+(counters[key]||0))
        p.day.counts[key]=after
        if(before<target && after===target) {
            xp+=40
            p.stats.missions++
            completed.push(label)
        }
    }
    const before=level(p.xp).number
    p.xp+=xp
    return {xp,completed,levelUp:level(p.xp).number>before}
}

export function recordSprint(profile,result,date=today()) {
    const best=result.score>profile.sprint.best
    profile.sprint.games++
    profile.sprint.best=Math.max(result.score,profile.sprint.best)
    profile.sprint.combo=Math.max(result.combo,profile.sprint.combo)
    return {...reward(profile,{sprint:result.correct},Math.min(result.correct*2,60),date),best}
}

export function recordStacks(profile,g,date=today()) {
    if(!g.done) return null
    const stats=profile.stacks
    const best=g.points>stats.best
    stats.games++
    stats.wins+=Number(g.hp>0)
    stats.flawless+=Number(g.hp===3)
    stats.cleared+=g.cleared
    stats.best=Math.max(stats.best,g.points)
    stats.combo=Math.max(stats.combo,g.maxCombo)
    const xp=Math.min(80,4*g.cleared+(g.hp?20:0))
    return {...reward(profile,{stacks:g.cleared},xp,date),best}
}

export function collect(p,text) {
    if(p.album.includes(text) || !quotes.includes(text)) return false
    p.album.push(text)
    return true
}

export function favorite(p,text) {
    if(!p.album.includes(text)) return false
    const index=p.favorites.indexOf(text)
    if(index<0) p.favorites.push(text)
    else p.favorites.splice(index,1)
    return index<0
}

export function recordRound(profile,state,p,run,date=today()) {
    if(state.phase!=='done' || !p.result) return null
    if(run.kind==='practice') {
        if(lessons[run.lesson] && lessonStep(run.lesson,p)?.complete &&
            !profile.lessons.includes(run.lesson)) profile.lessons.push(run.lesson)
        return null
    }
    checkDate(profile,date)
    const st=profile.stats,net=p.result[1],parts=hands(p)
    const natural=!p.split && blackjack(p.cards)
    const won=net>0
    const active=parts.filter(h=>!h.surrendered && score(h.cards)<=21)
    const counters={
        rounds:1,wins:Number(won),twenty:Number(active.some(h=>score(h.cards)===20)),
        twentyOne:Number(active.some(h=>score(h.cards)===21)),
        stand:Number(won && !p.split && !natural && p.cards.length===2),
        long:Number(active.some(h=>h.cards.length>=4))
    }
    st.rounds++
    st[won?'wins':net<0?'losses':'ties']++
    st.streak=won?st.streak+1:0
    st.bestStreak=Math.max(st.streak,st.bestStreak)
    st.bestProfit=Math.max(st.bestProfit,net)
    if(natural) st.blackjacks++
    if(parts.some(h=>score(h.cards)>21)) st.busts++
    if(parts.some(h=>h.doubled && h.result[1]>0)) st.doubles++
    if(p.split) st.splits++
    if(p.split && parts.every(h=>h.result[1]>0)) st.twins++
    if(parts.some(h=>h.cards.length>=5 && h.result[1]>0)) st.fives++
    if(parts.some(h=>h.cards.length>=3 && score(h.cards)===21)) st.long21++
    if(parts.some(h=>h.cards.some(c=>rank(c)==='6') && h.cards.some(c=>rank(c)==='7'))) st.sixSeven++
    let xp=10+(won?5:0)+(natural?5:0)
    if(run.kind==='tour' && run.stars) {
        const old=profile.stars[run.index]
        counters.tour=1
        profile.stars[run.index]=Math.max(old,run.stars)
        xp+=20*(profile.stars[run.index]-old)
    }
    if(run.kind==='boss' && !run.enemy) {
        profile.bestBoss=Math.max(profile.bestBoss,run.index+1)
        counters.boss=1
        xp+=35
    }
    if(run.kind==='daily' && run.complete) {
        st.dailies++
        profile.bestDaily=Math.max(profile.bestDaily,run.balance)
        if(run.key===date) {
            counters.daily=1
            if(profile.day.best===null || run.balance>profile.day.best) {
                profile.day.best=run.balance
                profile.day.results=run.results.slice()
            }
        }
        xp+=25
    }
    if(run.kind==='duel' && run.complete) st.duels++
    if(run.kind==='cup' && state.finished && leaders(state.players).some(other=>other.id===p.id)) {
        st.cups++
        xp+=50
    }
    // Local personal history only. No peer IDs, guest names or unplayed cards.
    profile.history.unshift({
        date,kind:run.kind,variant:state.rules.variant,round:state.round,bet:totalBet(p),
        dealer:state.dealer.slice(),net,label:p.result[0],
        ...(validTrail(p.trail,state.dealer,parts)?{trail:structuredClone(p.trail)}:{}),
        hands:parts.map(h=>({cards:h.cards.slice(),net:h.result[1],bet:h.bet,double:!!h.doubled,fold:!!h.surrendered}))
    })
    profile.history.length=Math.min(30,profile.history.length)
    return reward(profile,counters,xp,date)
}

const int=(n,max=1e12)=>Number.isSafeInteger(n) && n>=0 && n<=max
const validCards=cards=>Array.isArray(cards) && cards.length>=2 && cards.length<=16 && cards.every(n=>int(n,51))
function validRow(r) {
    return r && typeof r.kind==='string' && Object.hasOwn(modes,r.kind) && typeof r.variant==='string' &&
        Object.hasOwn(variants,r.variant) && typeof r.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
        int(r.round) && int(r.bet,Number.MAX_SAFE_INTEGER) && Number.isSafeInteger(r.net) &&
        typeof r.label==='string' && r.label.length<48 && validCards(r.dealer) &&
        Array.isArray(r.hands) && [1,2].includes(r.hands.length) && r.hands.every(h=>h && validCards(h.cards) &&
            int(h.bet,Number.MAX_SAFE_INTEGER) && Number.isSafeInteger(h.net))
}

// Only restore known fields. Backup files never contain live table or connection state.
export function readProfile(data) {
    const out=freshProfile()
    if(data?.version!==1 || !int(data.xp) || !Array.isArray(data.stars) || data.stars.length!==tour.length ||
        !data.stars.every(n=>int(n,3)) || !Array.isArray(data.album) || !Array.isArray(data.history) ||
        data.history.length>30 || !data.history.every(validRow)) throw Error('Onbekend profiel')
    for(const key of ['xp','bestDaily','bestBoss']) {
        if(!int(data[key])) throw Error('Ongeldige score')
        out[key]=data[key]
    }
    for(const key of ['stats','sprint','stacks']) for(const field of Object.keys(out[key])) {
        if(key==='stacks' && data.stacks===undefined) continue
        const n=data[key]?.[field]
        if(!int(n,Number.MAX_SAFE_INTEGER)) throw Error('Ongeldige teller')
        out[key][field]=n
    }
    out.stars=data.stars.slice()
    if(Array.isArray(data.lessons)) out.lessons=[...new Set(data.lessons.filter(n=>int(n,lessons.length-1)))]
    out.history=data.history.map(({date,kind,variant,round,bet,dealer,net,label,hands,trail})=>({
        date,kind,variant,round,bet,dealer:dealer.slice(),net,label,
        ...(validTrail(trail,dealer,hands)?{trail:{start:trail.start.slice(),moves:trail.moves.map(
            ({action,hand,drawn})=>({action,hand,drawn:drawn.slice()}))}}:{}),
        hands:hands.map(h=>({cards:h.cards.slice(),net:h.net,bet:h.bet,double:h.double===true,fold:h.fold===true}))
    }))
    out.album=[...new Set(data.album.filter(text=>quotes.includes(text)))]
    if(Array.isArray(data.favorites)) out.favorites=[...new Set(data.favorites.filter(text=>out.album.includes(text)))]
    const s=data.settings
    if(themes.some(item=>item.theme===s?.theme && unlocked(out,item))) out.settings.theme=s.theme
    if(backs.some(item=>item.id===s?.back && unlocked(out,item))) out.settings.back=s.back
    if(['normal','fast','off'].includes(s?.speed)) out.settings.speed=s.speed
    for(const key of ['color','keys','showQuotes']) if(typeof s?.[key]==='boolean') out.settings[key]=s[key]
    if(data.day?.date===out.day.date) {
        const {counts,best,results}=data.day
        for(const [key,target] of missions(out.day.date)) if(int(counts?.[key],target)) out.day.counts[key]=counts[key]
        if(int(best,2000) && Array.isArray(results) && results.length===5 && results.every(n=>Number.isSafeInteger(n) && Math.abs(n)<=200)) {
            out.day.best=best
            out.day.results=results.slice()
        }
    }
    return out
}
