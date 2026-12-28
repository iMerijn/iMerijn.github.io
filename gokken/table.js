export const stakes = [10,20,50,100,250]
export const suits = ['♠','♥','♣','♦']
export const rank = card => 'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')[card%13]
export const value = card => Math.min(10,card%13+1)
export const variants = {
    classic:{name:'Klassiek',description:'De robot past op 17, ook met een aas als 11.'},
    five:{name:'Vijfkaart',description:'Vijf kaarten zonder bust winnen direct, ook tegen 21. Blackjack gaat voor.'},
    soft:{name:'Zachte 17',description:'De robot trekt door op 17 als een aas voor 11 telt.'},
    hard:{name:'Dealer 18',description:'De robot trekt door tot minstens 18.'}
}

export function points(cards) {
    let count=0,ace=false
    for(const card of cards) {
        if(card===null) continue
        if(card%13===0) ace=true
        count+=value(card)
    }
    const soft=ace && count<=11
    return {total:count+(soft?10:0),soft}
}
export const score=cards=>points(cards).total
export const blackjack=cards=>cards.length===2 && score(cards)===21
export const hands=p=>p.split||[p]
export const totalBet=p=>hands(p).reduce((sum,h)=>sum+h.bet,0)
export const activeHand=(state,p)=>hands(p)[state.hand||0]
const fiveWins=(cards,rule)=>rule==='five' && cards.length>=5 && score(cards)<=21

export function outcome(hand,dealer,bet,split=false,rule='classic') {
    if(score(hand)>21) return ['Bust!',-bet]
    const natural=!split && blackjack(hand)
    if(natural && !blackjack(dealer)) return ['Blackjack!',Math.ceil(bet*1.5)]
    if(blackjack(dealer) && !natural) return ['Dealer heeft blackjack',-bet]
    if(fiveWins(hand,rule)) return ['Vijfkaart!',bet]
    if(score(dealer)>21 || score(hand)>score(dealer)) return ['Gewonnen!',bet]
    if(score(hand)===score(dealer)) return ['Gelijkspel',0]
    return ['Verloren',-bet]
}

export function shuffle(random=Math.random) {
    const deck=Array.from({length:52},(_,i)=>i)
    for(let i=51;i>0;i--) {
        const j=Math.floor(random()*(i+1))
        ;[deck[i],deck[j]]=[deck[j],deck[i]]
    }
    return deck
}

export function player(id,name,money=1000,bot='') {
    return {id,name,money,bot,bet:0,cards:[],result:null,wins:0,lastBet:0}
}

// Use the same legal moves in the controls, the bots and the authoritative table.
export function actions(state,p) {
    if(state.phase!=='play' || p.id!==state.turn) return []
    const h=activeHand(state,p)
    if(!h || h.stood || score(h.cards)>=21) return []
    const moves=['hit','stand']
    if(h.cards.length===2) {
        if(p.money>=h.bet) {
            moves.push('double')
            if(!p.split && value(h.cards[0])===value(h.cards[1])) moves.push('split')
        }
        if(!p.split && !state.rules?.powers && !state.rules?.noFold) moves.push('surrender')
    }
    if(state.rules?.powers) {
        if(p.swap) moves.push('swap')
        if(p.shield) moves.push('shield')
    }
    return moves
}

export function validStack(amount,money) {
    // All-in may include a remainder from a blackjack or surrender.
    return Number.isSafeInteger(amount) && amount>0 && amount<=money &&
        (amount%stakes[0]===0 || amount===money)
}

// Break large presets into chip counts without creating one object per chip.
export function chipCounts(stack) {
    const counts=stakes.map(()=>0)
    let remainder=0
    for(let n of stack) {
        for(let i=stakes.length-1;i>=0 && n>0;i--) {
            counts[i]+=Math.floor(n/stakes[i])
            n%=stakes[i]
        }
        remainder+=n
    }
    return {counts,remainder}
}

export function standings(players) {
    return [...players].sort((a,b)=>b.money-a.money || b.wins-a.wins)
}

export class Table {
    phase='bet'
    dealer=[]
    round=1
    match=1
    turn=null
    hand=0
    revision=0
    finished=false
    deckFor=()=>shuffle()
    constructor(players,online=false,rules={}) {
        this.players=players
        this.online=online
        this.rules={variant:'classic',rounds:0,fixed:0,...rules}
    }

    snapshot() {
        const {players,phase,dealer,turn,round,hand,rules,finished,match}=this
        // Never send the shoe, future puzzle cards or the dealer's hole card to peers.
        return structuredClone({players,phase,turn,hand,round,rules,finished,match,revision:++this.revision,
            dealer:phase==='play'?[dealer[0],null]:dealer})
    }

    join(id,name) {
        if(this.phase!=='bet' || this.players.length>=4 || this.players.some(p=>p.id===id)) return false
        if(this.rules.rounds && this.round>1) return false
        this.players.push(player(id,name))
        return true
    }

    leave(id) {
        const seat=this.players.find(p=>p.id===id)
        if(!seat) return
        // Keep a cup playable if a guest leaves after the first deal.
        if(this.online && this.rules.rounds && (this.round>1 || this.phase!=='bet')) {
            seat.bot='pixel'
            return
        }
        this.players=this.players.filter(p=>p.id!==id)
        if(this.phase==='bet') {
            if(this.players.length===1) this.players[0].bet=0
            this.tryDeal()
        } else if(this.turn===id) this.advance()
    }

    tryDeal() {
        if((this.online && this.players.length<2) || this.players.some(p=>!p.bet)) return
        this.deck=this.deckFor(this.round)
        for(const p of this.players) {
            p.lastBet=p.bet
            p.money-=p.bet
        }
        for(let i=0;i<2;i++) {
            for(const p of this.players) p.cards.push(this.deck.pop())
            this.dealer.push(this.deck.pop())
        }
        for(const p of this.players) p.trail={start:p.cards.slice(),moves:[]}
        this.phase='play'
        this.advance()
    }

    advance() {
        this.hand=0
        this.turn=null
        if(!blackjack(this.dealer)) {
            for(const p of this.players) {
                const index=hands(p).findIndex(h=>!h.stood && score(h.cards)<21 && !fiveWins(h.cards,this.rules.variant))
                if(index<0) continue
                this.turn=p.id
                this.hand=index
                return
            }
        }
        this.phase='dealer'
    }

    next(rematch) {
        this.phase='bet'
        this.dealer=[]
        this.finished=false
        this.round=rematch?1:this.round+1
        if(rematch) this.match++
        this.players=this.players.map(p=>{
            const fresh=player(p.id,p.name,rematch?1000:p.money,p.bot)
            if(!rematch) Object.assign(fresh,{wins:p.wins,lastBet:p.lastBet,swap:p.swap,shield:p.shield})
            return fresh
        })
    }

    act(id,action,amount) {
        const p=this.players.find(p=>p.id===id)
        if(!p) return false
        if(this.phase==='done' && p===this.players[0]) {
            if(action!==(this.finished?'rematch':'next')) return false
            this.next(this.finished)
        } else if(this.phase==='bet') {
            if(action==='refill' && !this.rules.rounds && !this.rules.fixed && !p.bet && p.money<stakes[0]) p.money=1000
            else if(action==='cancel' && p.bet) p.bet=0
            else if(action==='bet' && !p.bet && validStack(amount,p.money) &&
                (!this.rules.fixed || this.rules.fixed===amount)) {
                p.bet=amount
                this.tryDeal()
            } else return false
        } else {
            if(!actions(this,p).includes(action)) return false
            const h=activeHand(this,p)
            if(action==='split') {
                p.money-=p.bet
                // One split per seat. Split aces receive exactly one additional card each.
                p.split=p.cards.map(c=>({cards:[c,this.deck.pop()],bet:p.bet,stood:value(c)===1}))
            } else if(action==='double') {
                p.money-=h.bet
                h.bet*=2
                h.cards.push(this.deck.pop())
                h.doubled=h.stood=true
            } else if(action==='hit') h.cards.push(this.deck.pop())
            else if(action==='stand') h.stood=true
            else if(action==='surrender') h.surrendered=h.stood=true
            else if(action==='swap') {
                p.swap=false
                p.removed=h.cards.pop()
                h.cards.push(this.deck.pop())
            } else if(action==='shield') {
                p.shield=false
                p.protected=true
            }
            // Only record this seat's visible cards. A replay never needs the shoe.
            const drawn=action==='split'?p.split.map(hand=>hand.cards[1]):
                ['hit','double','swap'].includes(action)?[h.cards.at(-1)]:[]
            p.trail?.moves.push({action,hand:this.hand,drawn})
            this.advance()
        }
        return true
    }

    dealerStep() {
        if(this.phase!=='dealer') return
        const rule=this.rules.variant
        const {total,soft}=points(this.dealer)
        const draw=total<(rule==='hard'?18:17) || (rule==='soft' && total===17 && soft)
        if(draw && this.players.some(p=>hands(p).some(h=>!h.surrendered &&
            (p.split || !blackjack(h.cards)) && !fiveWins(h.cards,rule) && score(h.cards)<=21))) {
            this.dealer.push(this.deck.pop())
            return
        }
        this.phase='done'
        for(const p of this.players) {
            let net=0
            for(const h of hands(p)) {
                h.result=h.surrendered?['Opgegeven',-Math.ceil(h.bet/2)]:
                    outcome(h.cards,this.dealer,h.bet,!!p.split,rule)
                p.money+=h.bet+h.result[1]
                net+=h.result[1]
            }
            if(p.split) p.result=[net>0?'Split gewonnen':net<0?'Split verloren':'Split gelijk',net]
            if(net>0) p.wins++
        }
        // Tournament elimination is assessed after payout, never while a bet is on the table.
        this.finished=!!this.rules.rounds && (this.round>=this.rules.rounds || this.players.some(p=>p.money===0))
    }
}
