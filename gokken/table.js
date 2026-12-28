export const stakes = [10,20,50,100,250]
// Every chip is a multiple of the smallest, which can also be stacked on its own.
function validStack(amount,money) {
    return Number.isSafeInteger(amount) && amount>0 && amount<=money && amount%stakes[0]===0
}
export const suits = ['♠','♥','♣','♦']
export const rank = card => 'A 2 3 4 5 6 7 8 9 10 J Q K'.split(' ')[card%13]

export function score(cards) {
    let points=0, ace=false
    for(const card of cards) {
        if(card===null) continue
        if(card%13===0) ace=true
        points+=Math.min(10,card%13+1)
    }
    return points+(ace && points<=11 ? 10 : 0)
}
export const blackjack = cards => cards.length===2 && score(cards)===21
export function outcome(hand,dealer,bet) {
    if(score(hand)>21) return ['Bust!',-bet]
    if(blackjack(hand) && !blackjack(dealer)) return ['Blackjack!',bet*1.5]
    if(blackjack(dealer) && !blackjack(hand)) return ['Dealer heeft blackjack',-bet]
    if(score(dealer)>21 || score(hand)>score(dealer)) return ['Gewonnen!',bet]
    if(score(hand)===score(dealer)) return ['Gelijkspel',0]
    return ['Verloren',-bet]
}

function shuffle() {
    const deck=Array.from({length:52},(_,i)=>i)
    for(let i=51;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1))
        ;[deck[i],deck[j]]=[deck[j],deck[i]]
    }
    return deck
}

export function player(id,name,money=1000) {
    return {id,name,money,bet:0,cards:[],result:null}
}

export class Table {
    phase='bet'
    dealer=[]
    round=1
    turn=null
    revision=0
    constructor(players,online=false) {
        this.players=players
        this.online=online
    }

    snapshot() {
        const {players,phase,dealer,turn,round}=this
        return {players,phase,turn,round,revision:++this.revision,
            dealer:phase==='play'?[dealer[0],null]:dealer}
    }

    join(id,name) {
        if(this.phase!=='bet' || this.players.length>=4 || this.players.some(p=>p.id===id)) return false
        this.players.push(player(id,name))
        return true
    }

    leave(id) {
        this.players=this.players.filter(p=>p.id!==id)
        if(this.phase==='bet') {
            if(this.players.length===1) this.players[0].bet=0
            this.tryDeal()
        } else if(this.turn===id) this.advance()
    }

    tryDeal() {
        if((this.online && this.players.length<2) || this.players.some(p=>!p.bet)) return
        this.deck=shuffle()
        for(const p of this.players) p.money-=p.bet
        for(let i=0;i<2;i++) {
            for(const p of this.players) p.cards.push(this.deck.pop())
            this.dealer.push(this.deck.pop())
        }
        this.phase='play'
        this.advance()
    }

    advance() {
        const next=this.players.find(p=>!p.stood && score(p.cards)<21)
        if(next && !blackjack(this.dealer)) this.turn=next.id
        else {
            this.turn=null
            this.phase='dealer'
        }
    }

    act(id,action,amount) {
        const p=this.players.find(p=>p.id===id)
        if(!p) return false
        if(this.phase==='done' && action==='next' && p===this.players[0]) {
            this.phase='bet'
            this.round++
            this.dealer=[]
            this.players=this.players.map(p=>player(p.id,p.name,p.money))
        } else if(this.phase==='bet') {
            if(action==='refill' && p.money<stakes[0]) p.money=1000
            else if(action==='cancel' && p.bet) p.bet=0
            else if(action==='bet' && !p.bet && validStack(amount,p.money)) {
                p.bet=amount
                this.tryDeal()
            } else return false
        } else if(this.phase==='play' && id===this.turn) {
            if(action==='double' && p.cards.length===2 && p.money>=p.bet) {
                p.money-=p.bet
                p.bet*=2
                p.cards.push(this.deck.pop())
                p.stood=true
            } else if(action==='hit') p.cards.push(this.deck.pop())
            else if(action==='stand') p.stood=true
            else return false
            this.advance()
        } else return false
        return true
    }

    dealerStep() {
        if(this.phase!=='dealer') return
        if(score(this.dealer)<17 && this.players.some(p=>!blackjack(p.cards) && score(p.cards)<=21)) {
            this.dealer.push(this.deck.pop())
            return
        }
        this.phase='done'
        for(const p of this.players) {
            p.result=outcome(p.cards,this.dealer,p.bet)
            p.money+=p.bet+p.result[1]
        }
    }
}
