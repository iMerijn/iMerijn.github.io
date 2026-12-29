import {activeHand,hands,points,rank,value} from './table.js'
import {el,button,card,row} from './ui.js'

// Alleen zichtbare kaarten tellen mee. De gesloten kaart is ook onbekend.
// De coach leest geen stapel en geeft geen kansen voor voorgeschreven handen.
export function sandbox(state,p) {
    const original=activeHand(state,p).cards
    const seen=new Set([state.dealer[0],p.removed,...hands(p).flatMap(h=>h.cards)])
    const examples=[]
    for(let i=0;i<52;i++) if(!seen.has(i)) examples.push(i)
    const extra=[]
    function inspect() {
        const cards=[...original,...extra]
        const {total,soft}=points(cards)
        const five=state.rules.variant==='five' && cards.length>=5 && total<=21
        const options=Array.from({length:10},(_,i)=>{
            const example=examples.find(c=>value(c)===i+1 && !extra.includes(c))
            const label=i===9?'10+':rank(i)
            const after=example===undefined?null:points([...cards,example])
            return {example,label,after}
        })
        return {cards,total,soft,five,options,done:total>=21||five}
    }
    function take(index) {
        const {options,done}=inspect()
        const c=options[index]?.example
        if(done || c===undefined) return false
        extra.push(c)
        return true
    }
    return {inspect,take,undo:()=>extra.pop(),reset:()=>{extra.length=0}}
}

export function coach(body,state,p,close) {
    const trial=sandbox(state,p)
    const count=activeHand(state,p).cards.length
    const intro=p.split?'Hand '+(state.hand+1):'Jouw hand'
    const hand=el('div','','sampleHand')
    const summary=el('strong')
    const label=row(el('b',intro+' · Dealer '+rank(state.dealer[0])),summary)
    const help=el('p','','coachNote')
    help.setAttribute('role','status')
    const grid=el('div','','coachGrid')
    const undo=button('Stap terug','mini',()=>{trial.undo();render()})
    const clear=button('Wis proefkaarten','mini',()=>{trial.reset();render()})
    const reset=row(undo,clear)
    const buttons=Array.from({length:10},(_,i)=>{
        const b=button('','',()=>{
            if(trial.take(i)) {
                render()
                if(b.disabled) undo.focus({preventScroll:true})
            }
        })
        grid.append(b)
        return b
    })
    function render() {
        const {cards,total,soft,five,options,done}=trial.inspect()
        const added=cards.length-count
        hand.replaceChildren(...cards.map((v,i)=>{
            const c=card(v)
            if(i>=count) c.classList.add('sample')
            return c
        }))
        summary.textContent=total+' punten'+(soft?' · zachte hand':'')
        help.textContent=total>21?'Bust in dit voorbeeld. Neem een stap terug om een andere kaart te proberen.':
            five?'Vijf kaarten zonder bust. Daarmee win je van de robot, tenzij hij blackjack heeft.':
            total===21?'Precies 21! Je kunt geen kaart meer pakken.':
            (soft?'Eén aas telt als 11 en kan naar 1. ':cards.some(c=>value(c)===1)?'Elke aas telt nu als 1. ':'')+
            'Nog '+(21-total)+' tot 21. Kies een proefkaart.'
        for(const [i,{label,after}] of options.entries()) {
            const b=buttons[i]
            const result=after===null?'Op':after.total>21?'Bust':String(after.total)
            b.replaceChildren(el('b',label),el('span',done?'–':result))
            b.disabled=done || !after
            b.dataset.score=done || !after?'':after.total===21?'perfect':after.total>21?'bust':''
            b.setAttribute('aria-label',label+' · '+(done?'Ronde klaar':result))
        }
        undo.disabled=clear.disabled=!added
    }
    body.classList.add('coach')
    body.append(label,hand,help,grid,reset,button('Verder met mijn hand','gold',close),
        el('small','10+ staat voor 10, boer, vrouw en heer. Onder elke kaart staat je nieuwe totaal. De gekleurde rand markeert proefkaarten. Je hand en inzet blijven gelijk.'))
    render()
}
