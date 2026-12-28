import {Table,player,variants,validStack,actions,totalBet} from './table.js'
import {freshProfile,readProfile} from './profile.js'
import {advanceRun,specialTable,tour,bosses,lives,today} from './challenges.js'
import {bots} from './competition.js'

// A browser can deny storage or run out of space mid-hand. Keep such changes
// in this tab so switching modes still preserves a hand until the page closes.
const temporary=new Map()
export function get(key,fallback) {
    if(temporary.has(key)) return temporary.get(key)??fallback
    try {return localStorage.getItem('bj-'+key)??fallback} catch {return fallback}
}

export function save(key,value) {
    try {
        if(value===null) localStorage.removeItem('bj-'+key)
        else localStorage.setItem('bj-'+key,value)
        temporary.delete(key)
        return true
    } catch {
        temporary.set(key,value===null?null:String(value))
        return false
    }
}

export function loadProfile() {
    try {return readProfile(JSON.parse(get('profile','null')))} catch {return freshProfile()}
}

const amount=n=>Number.isSafeInteger(n) && n>=0
export function balance() {
    const n=Number(get('money',1000))
    return amount(n)?n:1000
}

export function freeTable(variant='classic') {
    const p=player('solo','Jij',balance())
    const last=Number(get('last',0))
    if(amount(last)) p.lastBet=last
    return new Table([p],false,{variant})
}

export const slotKinds=['free','tour','daily','duel','boss','cup']
const slotKey=kind=>'resume-'+kind
export const clearSlot=kind=>save(slotKey(kind),null)
export const freeStamp=()=>get('money','1000')+'|'+get(slotKey('free'),'')

// Never persist peer state. Only the local solo/cup player can resume a table.
export function checkpoint(table,run) {
    const kind=run.kind
    if(table.online || !slotKinds.includes(kind)) return true
    if(kind==='cup' && table.players.filter(p=>!p.bot).length!==1) return true
    let record
    if(table.phase==='done') {
        if(run.complete || table.finished || kind==='free') return clearSlot(kind)
        if(kind==='cup') {
            const next=Object.assign(new Table([],false),table)
            next.next(false)
            record={run,table:next}
        } else record={run:advanceRun(run)}
    } else if(kind==='free' && table.phase==='bet') return clearSlot(kind)
    else record={run,table}
    // Transport revisions are irrelevant for local play, and differ on every
    // read of an otherwise identical table from a second tab.
    return save(slotKey(kind),JSON.stringify({version:1,...record},(key,value)=>key==='revision'?undefined:value))
}

function validRun(r,kind) {
    if(r?.kind!==kind || !slotKinds.includes(kind)) return false
    if(kind==='free' || kind==='cup') return true
    if(!Number.isSafeInteger(r.round) || r.round<1) return false
    if(r.complete) return false
    if(kind==='tour') return amount(r.index) && r.index<tour.length && typeof r.hintUsed==='boolean'
    if(kind==='boss') return amount(r.index) && r.index<bosses.length &&
        amount(r.hp) && r.hp>0 && r.hp<=lives && amount(r.enemy) && r.enemy>0 &&
        r.enemy<=bosses[r.index].hp && typeof r.swap==='boolean' && typeof r.shield==='boolean'
    return (kind==='daily'?r.key===today():/^[A-Z2-9]{6}$/.test(r.key)) && amount(r.balance) &&
        r.round<=5 && Array.isArray(r.results) && r.results.length===r.round-1 && r.results.every(Number.isSafeInteger)
}
function validTable(t,kind) {
    if(t.online || !['bet','play','dealer'].includes(t.phase) ||
        !Object.hasOwn(variants,t.rules.variant) || !Number.isSafeInteger(t.round) || t.round<1) return false
    if(!Array.isArray(t.players) || t.players.length<1 || t.players.length>4 || t.players[0].bot ||
        !t.players.every(p=>amount(p.money) && amount(p.bet) && typeof p.name==='string' && Array.isArray(p.cards))) return false
    if(kind==='cup') {
        if(t.players.length<2 || !t.players.slice(1).every(p=>bots.some(b=>b.id===p.bot)) ||
            ![3,5,10,15].includes(t.rules.rounds) || t.round>t.rules.rounds ||
            new Set(t.players.map(p=>p.id)).size!==t.players.length) return false
    } else if(t.players.length!==1 || t.players[0].id!=='solo') return false
    if(kind==='free' && (t.players[0].money!==balance() || t.rules.fixed || t.rules.rounds)) return false
    if(t.phase==='bet') return !t.dealer.length && t.players.every(p=>
        (!p.bet || (p.bot && validStack(p.bet,p.money))) && !p.cards.length && !p.split)
    const dealt=[...t.dealer,...t.deck]
    if(t.dealer.length<2) return false
    for(const p of t.players) {
        if(p.split && p.split.length!==2) return false
        for(const h of p.split||[p]) {
            if(!amount(h.bet) || !h.bet || !Array.isArray(h.cards) || h.cards.length<2) return false
            dealt.push(...h.cards)
        }
        if(p.removed!==undefined) dealt.push(p.removed)
    }
    if(t.phase==='play' && !t.players.some(p=>p.id===t.turn && actions(t,p).length)) return false
    return dealt.length===52 && new Set(dealt).size===52 && dealt.every(c=>amount(c) && c<52)
}

export function resume(kind) {
    const raw=get(slotKey(kind),'')
    if(!raw) return null
    try {
        const {version,run,table}=JSON.parse(raw)
        if(version!==1 || !validRun(run,kind)) return null
        if(!table && ['free','cup'].includes(kind)) return null
        if(table && !validTable(table,kind)) return null
        const base=['free','cup'].includes(kind)?new Table([]):specialTable(run)
        if(table && !['free','cup'].includes(kind) && (base.round!==table.round ||
            base.rules.fixed!==table.rules.fixed || base.rules.variant!==table.rules.variant)) return null
        return {run,table:Object.assign(base,table)}
    } catch {return null}
}

export function backup(profile) {
    const pending=resume('free')
    const money=balance()+(pending?totalBet(pending.table.players[0]):0)
    return JSON.stringify({game:'brainrot-blackjack',version:1,profile,money},null,2)
}
export function parseBackup(text) {
    const data=JSON.parse(text)
    if(data?.game!=='brainrot-blackjack' || data.version!==1 || !amount(data.money)) throw Error('Onbekend bestand')
    return {profile:readProfile(data.profile),money:data.money}
}
