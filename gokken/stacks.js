import {shuffle,score} from './table.js'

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
    const card=g.draw.pop()
    const pile=g.piles[index]
    pile.push(card)
    g.moves.push(index)
    g.played++
    g.swapped=false
    const total=score(pile)
    const five=pile.length===5 && total<=21
    const bust=total>21
    const clear=five || total===21
    g.combo=clear?g.combo+1:0
    g.maxCombo=Math.max(g.combo,g.maxCombo)
    const bonus=clear?Math.min(5,g.combo-1)*50:0
    const points=(five?300:0)+(total===21?200:0)+bonus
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
    return {type:bust?'bust':clear?'clear':'place',card,total,points,bonus,five,finish}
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
