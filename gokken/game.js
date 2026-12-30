import {Table,player,variants} from './table.js'
import {createPicker,situation} from './quips.js'
import {startRun,specialTable,advanceRun,settleRun,tour} from './challenges.js'
import {botBet,botMove,guestAction} from './competition.js'
import {loadProfile,save,get,freeTable,freeStamp,resume,checkpoint} from './storage.js'
import {collect,recordRound,checkDate,trackRewards} from './profile.js'
import {createBoard} from './board.js'
import {createMenus} from './menus.js'
import {createSocial} from './social.js'
import {checkOffline} from './offline.js'
import {tone} from './sound.js'
import {$,notify,clearDialogs} from './ui.js'

if(document.referrer.startsWith(location.origin+'/games/')) {
    $('overview').href='/games/'
    $('overview').title='Alle games'
    $('overview').setAttribute('aria-label','Terug naar alle games')
}

const pick=createPicker()
let table,link,timer,pausedStep,lastFree,storageWarning=false
const app={
    profile:loadProfile(),state:null,mode:'solo',me:'solo',run:{kind:'free'},
    currentQuip:'',roomCode:'',reward:null,
    online:()=>app.mode==='host'||app.mode==='guest',
    personal:()=>app.mode!=='local'||app.state.players.filter(p=>!p.bot).length===1,
    current,act,next,secondary,context,start,restore,free,local,quote,saveProgress,
    startHost,startGuest,receive,join,leave,invite:()=>social.invite(),
    confirmFold:()=>menus.fold(),friends:()=>social.open(),menus:()=>menus,
    send:msg=>link?.send(msg),setLink:connection=>link=connection,
    closeLink(){link?.close();link=null},
    motion(){
        const speed=app.profile.settings.speed
        return speed==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches?0:speed==='fast'?.48:1
    },
    settings(){
        saveProgress()
        board.appearance()
    },
    hint(){
        if(app.run.kind==='tour' && !app.run.complete) {
            app.run.hintUsed=true
            checkpoint(table,app.run)
        }
    },
    replaceProfile(profile,money) {
        app.profile=profile
        save('money',money)
        saveProgress()
        free()
    }
}
const board=createBoard(app)
const menus=createMenus(app)
const social=createSocial(app)

function current() {
    const {mode,state,me}=app
    if(mode==='local') {
        return state.players.find(p=>!p.bot && (state.phase==='bet'?!p.bet:p.id===state.turn)) || state.players[0]
    }
    return state.players.find(p=>p.id===me)
}
function warn() {
    if(storageWarning) return
    storageWarning=true
    notify('Opslaan lukt niet. Je speelt alleen in dit tabblad.')
}
function saveProgress() {
    if(!save('profile',JSON.stringify(app.profile))) warn()
}
function quote(type) {
    const text=pick(type)
    if(app.profile.settings.showQuotes && collect(app.profile,text)) saveProgress()
    return text
}

function show(snapshot) {
    const previous=app.state
    app.state=snapshot
    const p=current()
    if(!p) return 0
    const settled=snapshot.phase==='done' && previous?.phase!=='done'
    if(snapshot.phase!=='done') app.reward=null
    if(settled) {
        if(app.mode==='solo') app.run=settleRun(app.run,p)
        if(app.personal()) {
            app.reward=trackRewards(app.profile,()=>recordRound(app.profile,snapshot,p,app.run))
            saveProgress()
        }
    }
    if(app.run.kind==='free') {
        if(!save('money',p.money)) warn()
        if(p.lastBet) save('last',p.lastBet)
    }
    if(!app.online() && !checkpoint(table,app.run)) warn()
    if(app.run.kind==='free') lastFree=freeStamp()
    app.currentQuip=quote(situation(snapshot,app.mode,p,app.run,previous))
    const delay=board.render(previous)
    social.update()
    return delay
}

function sync() {
    clearTimeout(timer)
    pausedStep=null
    if(table.phase==='bet') {
        for(const p of table.players.filter(p=>p.bot && !p.bet)) {
            if(p.money<10 && !table.rules.rounds) table.act(p.id,'refill')
            table.act(p.id,'bet',botBet(table,p))
        }
    }
    const snapshot=table.snapshot()
    if(app.mode==='host') link?.send({state:snapshot})
    const delay=show(snapshot)
    const bot=snapshot.players.find(p=>p.bot && p.id===snapshot.turn)
    if(snapshot.phase!=='dealer' && !bot) return
    const wait=app.motion()===1?Math.max(800,delay+300):Math.max(300,delay+100)
    timer=setTimeout(function step(){
        if(snapshot!==app.state) return
        if(!app.online() && (document.hidden || document.querySelector('dialog[open]'))) {
            pausedStep=step
            return
        }
        if(staleFreeHand()) return
        if(bot) table.act(bot.id,botMove(snapshot,bot))
        else table.dealerStep()
        sync()
    },wait)
}

function unpause() {
    if(!pausedStep || document.hidden || document.querySelector('dialog[open]')) return
    timer=setTimeout(pausedStep,250)
    pausedStep=null
}
document.addEventListener('visibilitychange',unpause)
document.querySelectorAll('dialog').forEach(dialog=>dialog.addEventListener('close',unpause))

// Never play a second copy of a hand that is already further along elsewhere.
function staleFreeHand() {
    if(app.run.kind!=='free' || lastFree===freeStamp()) return false
    app.profile=loadProfile()
    free()
    notify('Bijgewerkt vanuit een ander tabblad. Controleer je hand en inzet.')
    return true
}
window.addEventListener('focus',()=>{
    if(!document.querySelector('dialog[open]')) staleFreeHand()
})
window.addEventListener('storage',event=>{
    if(event.key==='bj-profile' && app.state) {
        app.profile=loadProfile()
        board.appearance()
    }
})

function act(action,amount) {
    const {state,mode}=app
    if(!state || (state.phase==='play' && $('controls').inert) || staleFreeHand()) return
    tone(action==='bet'?445:300,.1,150)
    if(mode==='guest') link.send({action,amount,match:state.match,round:state.round,revision:state.revision})
    else if(table.act(current().id,action,amount)) sync()
}

function install(nextTable,run,mode='solo',id='solo',code='') {
    clearTimeout(timer)
    pausedStep=null
    if(mode!=='guest' && mode!=='host') app.closeLink()
    table=nextTable
    Object.assign(app,{state:null,run,mode,me:id,roomCode:code,reward:null})
    board.resetStack()
    clearDialogs()
    if(table) sync()
}

function free(variant=get('variant','classic')) {
    if(!Object.hasOwn(variants,variant)) variant='classic'
    const pending=resume('free')
    if(pending) return install(pending.table,pending.run)
    save('variant',variant)
    install(freeTable(variant),{kind:'free'})
}
function start(kind,options={}) {
    const run=startRun(kind,options)
    install(specialTable(run),run)
}
function restore(kind) {
    const saved=resume(kind)
    if(!saved) {
        free()
        notify('Deze partij kan niet meer worden hervat.')
    } else install(saved.table,saved.run,kind==='cup'?'local':'solo',saved.table.players[0].id)
}
function local(players,rules) {
    install(new Table(players,false,rules),{kind:rules.rounds?'cup':'party'},'local',players[0].id)
}

function startHost(id,code,name,rules) {
    install(new Table([player(id,name)],true,rules),{kind:rules.rounds?'cup':'party'},'host',id,code)
}
function startGuest(id,code) {
    install(null,{kind:'party'},'guest',id,code)
}
function receive(snapshot) {
    if(app.mode!=='guest' || snapshot.revision<=app.state?.revision) return
    app.run.kind=snapshot.rules.rounds?'cup':'party'
    show(snapshot)
}
function join(id,nick) {return table.join(id,nick)}
function leave(id) {table.leave(id);sync()}
app.sync=sync
app.incoming=(id,msg)=>{
    if(guestAction(table,id,msg)) sync()
    else link?.send({state:app.state})
}

function next() {
    const r=app.run
    if(r.lesson!==undefined) return menus.lessonResult()
    if(r.kind==='tour') {
        if(!r.stars) return start('tour',{index:r.index})
        if(r.index===tour.length-1) return menus.tourResult()
        return start('tour',{index:r.index+1})
    }
    if(['daily','duel','boss','practice'].includes(r.kind)) {
        if(r.complete) return menus.result()
        const run=advanceRun(r)
        return install(specialTable(run),run)
    }
    act(app.state.finished?'rematch':'next')
}

function secondary() {
    if(app.run.lesson!==undefined) return menus.school()
    if(app.run.kind==='tour') {
        if(app.run.stars) return start('tour',{index:app.run.index})
        return menus.tourHint()
    }
    if(app.run.kind==='cup') return social.open()
    if(app.run.kind==='practice') return menus.practice(app.run)
    free()
}

function context() {
    if(app.mode!=='solo') return social.open()
    if(app.run.lesson!==undefined && app.state.phase==='done') return menus.lessonResult()
    if(app.run.kind==='tour') return menus.tourHint()
    if(app.run.complete) return menus.result()
    menus.details()
}

$('modes').onclick=()=>app.mode==='solo'?menus.modes():social.open()
$('pause').onclick=()=>menus.pause()
$('quickTour').onclick=()=>menus.tour()
$('quickDaily').onclick=()=>menus.daily()
$('club').onclick=$('wallet').onclick=()=>{checkDate(app.profile);menus.club()}
$('style').onclick=()=>menus.settings()
$('help').onclick=()=>menus.rules()
$('reward').onclick=()=>menus.rewards()
$('friends').onclick=()=>social.open()
document.querySelectorAll('.close').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close())
window.addEventListener('pagehide',()=>{if(link) free()})
window.addEventListener('pageshow',e=>{
    if(e.persisted && !app.online()) {
        app.profile=loadProfile()
        board.appearance()
    }
})
free()
checkOffline()
const shared={
    DAGDEAL:menus.daily,SPRINT21:menus.sprint,STAPEL21:menus.stacks,TRIO21:menus.trio,DAGSTAPEL:menus.dayStack,BOSSRUSH:menus.boss,TOUR:menus.tour,
    SAMENSPELEN:app.friends,SPELSTANDEN:menus.modes,KAARTLES:menus.school,OEFENEN:menus.practice,BEKER:menus.cup
}
function openInvite() {
    const invite=location.hash.slice(1).toUpperCase()
    const duel=/^DUEL-([A-Z2-9]{6})(?:-([0-9]{1,4}))?$/.exec(invite)
    if(!duel && !Object.hasOwn(shared,invite) && !/^[A-Z2-9]{6}$/.test(invite)) return
    if(app.mode!=='solo') return notify('Ga eerst terug naar solo om deze link te openen.')
    history.replaceState(null,'',location.pathname+location.search)
    clearDialogs()
    if(duel) menus.duel(duel[1],duel[2]===undefined?null:Number(duel[2]))
    else if(Object.hasOwn(shared,invite)) shared[invite]()
    else social.invitation(invite)
}
openInvite()
window.addEventListener('hashchange',openInvite)
