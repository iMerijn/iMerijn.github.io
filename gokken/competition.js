import {actions,activeHand,points,value,standings} from './table.js'

export const bots=[
    {id:'chill',name:'Chill Bill',info:'Speelt voorzichtig en past vroeg.'},
    {id:'chaos',name:'Glitch',info:'Trekt graag door en neemt risico.'},
    {id:'pixel',name:'Pixel',info:'Kijkt naar de open kaart en splitst vaker.'}
]

export function leaders(players) {
    const [top]=standings(players)
    return players.filter(p=>p.money===top.money && p.wins===top.wins)
}

export function botBet(state,p,random=Math.random) {
    if(p.money<10) return p.money
    const base=p.bot==='chaos'?[50,100,150,250]:p.bot==='chill'?[10,20,50]:[50,80,100]
    const normal=base[Math.floor(random()*base.length)]
    const gap=Math.max(...state.players.map(other=>other.money))-p.money
    const chase=state.round===state.rules.rounds && gap>0 ? Math.ceil((gap+1)/10)*10:0
    return Math.min(p.money,Math.max(normal,chase))
}

// Bots receive the public view and cannot inspect the next card or the hole card.
export function botMove(state,p,random=Math.random) {
    const options=actions(state,p)
    const hand=activeHand(state,p)
    const {total,soft}=points(hand.cards)
    const dealer=value(state.dealer[0])
    const weak=dealer>=2 && dealer<=6
    const first=value(hand.cards[0])
    if(options.includes('split') && (first===1 || first===8 ||
        (p.bot==='pixel' && weak && [2,3,6,7,9].includes(first)))) return 'split'
    if(options.includes('double') && !soft && (total===11 || (total>=9 && total<=10 && (weak || p.bot==='chaos')))) return 'double'
    if(p.bot==='chaos') return total<16 || (total<19 && random()<.45)?'hit':'stand'
    if(p.bot==='chill') return total<(soft?17:15)?'hit':'stand'
    if(soft) return total<18?'hit':'stand'
    if(weak && total>=13) return 'stand'
    return total<17?'hit':'stand'
}

// Parallel bets may have different revisions. Plays are tied to the exact hand and match.
export function guestAction(table,id,msg) {
    if(msg.match!==table.match || msg.round!==table.round) return false
    const bet=table.phase==='bet' && ['bet','cancel','refill'].includes(msg.action)
    if(!bet && msg.revision!==table.revision) return false
    const p=table.players.find(p=>p.id===id)
    return !!p && !p.bot && p!==table.players[0] && table.act(id,msg.action,msg.amount)
}
