import {shuffle,score} from './table.js'
import {seeded} from './challenges.js'

export const RESERVE=4
export const hearts=3

// Keep only the original shuffle and the sequence of moves in a save. The game
// can replay a short log to recover the score, piles and reserve consistently.
export function newGame(deck=shuffle()) {
    if(!Array.isArray(deck) || deck.length!==52 || new Set(deck).size!==52 ||
        !deck.every(n=>Number.isInteger(n) && n>=0 && n<52)) throw Error('Ongeldig kaartspel')
    return {
        version:1,deck:deck.slice(),moves:[],draw:deck.slice(),piles:[[],[],[],[]],
        held:null,swapped:false,hp:hearts,points:0,combo:0,maxCombo:0,cleared:0,
        perfect:0,played:0,done:false
    }
}

export function canHold(g) {
    return !g.done && !g.swapped && (g.held!==null || g.draw.length>1)
}

export const dayDeck=date=>shuffle(seeded('dagstapel-'+date))

export function restoreDaily(raw,date) {
    const game=restore(raw)
    if(!game || !dayDeck(date).every((card,i)=>game.deck[i]===card)) return null
    return game
}

// Use the same scoring rules for the optional hint and the actual move.
// The end bonus is separate, as it applies to the whole deck.
export function preview(g,index) {
    if(g.done || !Number.isInteger(index) || index<0 || index>=RESERVE) return null
    const cards=[...g.piles[index],g.draw.at(-1)]
    const total=score(cards)
    const five=cards.length===5 && total<=21
    const clear=five || total===21
    const bonus=clear?Math.min(5,g.combo)*50:0
    const points=(five?300:0)+(total===21?200:0)+bonus
    return {type:total>21?'bust':clear?'clear':'place',total,points,bonus,five}
}

// The player can set the current card aside, or exchange it for the reserve,
// once between placements. The last reserved card always returns to play.
export function move(g,index) {
    if(g.done || !Number.isInteger(index) || index<0 || index>RESERVE) return null
    if(index===RESERVE) {
        if(!canHold(g)) return null
        const held=g.held
        g.held=g.draw.pop()
        if(held!==null) g.draw.push(held)
        g.swapped=true
        g.moves.push(index)
        return {type:held===null?'hold':'swap',card:g.held}
    }
    const result=preview(g,index)
    const {total,type,points}=result
    const clear=type==='clear',bust=type==='bust'
    const card=g.draw.pop()
    g.piles[index].push(card)
    g.moves.push(index)
    g.played++
    g.swapped=false
    g.combo=clear?g.combo+1:0
    g.maxCombo=Math.max(g.combo,g.maxCombo)
    if(clear) g.cleared++
    if(total===21) g.perfect++
    if(bust) g.hp--
    if(bust || clear) g.piles[index]=[]
    if(!g.draw.length && g.held!==null) {
        g.draw.push(g.held)
        g.held=null
    }
    g.done=!g.hp || !g.draw.length
    const finish=g.done?g.hp*250:0
    g.points+=points+finish
    return {...result,card,finish}
}

export function snapshot(g) {
    if(g.done) return null
    return JSON.stringify({version:g.version,deck:g.deck,moves:g.moves})
}

export function restore(raw) {
    try {
        const {version,deck,moves}=JSON.parse(raw)
        if(version!==1 || !Array.isArray(deck) || !Array.isArray(moves) || moves.length>104) return null
        const g=newGame(deck)
        for(const i of moves) if(!move(g,i)) return null
        return g.done?null:g
    } catch {return null}
}
