import {shuffle} from './table.js'

export const lessons=[
    {
        title:'Kaart en Pas',opening:'8 7 6 10 5 9',
        goal:'Leer een kaart pakken en zelf stoppen.',
        steps:[['hit','Pak een kaart bij 14'],['stand','Pas nu met 19']],
        why:'De vijf maakt van 14 een 19. Door te passen hou je die 19 en is de robot aan de beurt. Hij stopt op 17.'
    },
    {
        title:'Een flexibele aas',opening:'A 9 6 8 9 5',
        goal:'Zie een aas wisselen van 11 naar 1.',
        steps:[['hit','Trek op zachte 17'],['hit','Nu is de aas 1. Pak er nog één.']],
        why:'Aas en zes tellen eerst als 17. De negen zou daar 26 van maken. De aas zakt naar 1, dus je staat op 16. Met de vijf wordt dat 21.'
    },
    {
        title:'De robot is aan zet',opening:'K 6 8 10 9',
        goal:'Ontdek wanneer de dealer door moet trekken.',
        steps:[['stand','Pas nu met 18']],
        why:'De robot draait zijn tien om. Hij heeft dan 16 en moet nog een kaart trekken. Met de negen komt hij boven 21. Dat heet bust.'
    },
    {
        title:'Dubbel',opening:'6 9 5 10 10',
        goal:'Speel met precies één extra kaart.',
        steps:[['double','Kies Dubbel bij 11']],
        why:'Dubbel verdubbelt je inzet en geeft je nog één kaart. Je kunt daarna geen kaart meer vragen. Hier trekt de robot een tien voor je, dus je eindigt op 21.'
    },
    {
        title:'Twee handen',opening:'8 9 8 8 2 3 K 10',
        goal:'Speel twee achten los van elkaar.',
        steps:[['split','Splits de achten'],['hit','Pak een kaart voor hand 1'],['stand','Pas met 20'],['double','Verdubbel hand 2']],
        why:'Je speelt elke helft apart tegen dezelfde dealer. De eerste hand eindigt op 20, de tweede op 21. Alleen de inzet van hand 2 is verdubbeld.'
    },
    {
        title:'Twee azen',opening:'A 8 A K 9 10',
        goal:'Leer de uitzondering voor gesplitste azen.',
        steps:[['split','Splits de azen']],
        why:'Een gesplitste aas krijgt precies één kaart. Je handen worden 20 en 21. Na een split telt 21 als normale winst, dus je krijgt geen blackjackbonus.'
    },
    {
        title:'Opgeven',opening:'9 K 7 Q 10',
        goal:'Probeer te stoppen vóór je eerste zet.',
        steps:[['surrender','Geef deze oefenhand op']],
        why:'Bij opgeven krijg je de helft van de eerste inzet terug. Dit mag alleen bij de eerste twee kaarten, vóór je iets anders doet. In deze oefening gaat er niets van je saldo af.'
    },
    {
        title:'Vijfkaart',opening:'3 9 3 10 2 4 2',variant:'five',
        goal:'Win met een lagere score dan de robot.',
        steps:[['hit','Pak je derde kaart'],['hit','Pak je vierde kaart'],['hit','Pak je vijfde kaart']],
        why:'Je hebt vijf kaarten en maar 14 punten. Aan een Vijfkaart-tafel is dat genoeg om de 19 van de robot te verslaan. Alleen een echte blackjack gaat voor.'
    }
]

export function lessonOptions(index) {
    const {opening,variant='classic'}=lessons[index]
    return {lesson:index,opening,variant,key:'les-'+index}
}

export function lessonStep(index,p) {
    const steps=lessons[index].steps
    const moves=p.trail?.moves||[]
    if(!moves.every(({action},i)=>steps[i]?.[0]===action)) return null
    if(moves.length===steps.length) return {complete:true}
    const [action,message]=steps[moves.length]
    return {action,message}
}

const actions={hit:'Kaart',stand:'Pas',split:'Gesplitst',double:'Dubbel',surrender:'Opgegeven',swap:'Geruild',shield:'Schild'}
const count={hit:1,stand:0,split:2,double:1,surrender:0,swap:1,shield:0}

export function validTrail(trail,dealer,hands) {
    if(!Array.isArray(trail?.start) || trail.start.length!==2 ||
        !Array.isArray(trail.moves) || trail.moves.length>32) return false
    const cards=[...dealer,...trail.start]
    const piles=[trail.start.slice()]
    for(const move of trail.moves) {
        if(!move || typeof move.action!=='string' || !Object.hasOwn(actions,move.action) ||
            ![0,1].includes(move.hand) || !piles[move.hand] || !Array.isArray(move.drawn) ||
            move.drawn.length!==count[move.action]) return false
        const current=piles[move.hand]
        cards.push(...move.drawn)
        if(move.action==='split') {
            if(piles.length!==1 || current.length!==2) return false
            piles.push([current.pop(),move.drawn[1]])
            current.push(move.drawn[0])
        } else {
            if(move.action==='swap') current.pop()
            current.push(...move.drawn)
        }
    }
    return cards.length===new Set(cards).size && cards.every(c=>Number.isInteger(c) && c>=0 && c<52) &&
        piles.length===hands.length && piles.every((pile,i)=>pile.length===hands[i].cards.length &&
            pile.every((c,j)=>hands[i].cards[j]===c))
}

// Reconstruct the visible order for an alternative play. The cards no one saw
// are shuffled once for practice and are never taken from a previous live shoe.
export function practiceOrder(r) {
    const {start,moves}=r.trail
    return [start[0],r.dealer[0],start[1],r.dealer[1],...moves.flatMap(m=>m.drawn),...r.dealer.slice(2)]
}
export function practiceDeck(known,random) {
    return [...shuffle(random).filter(c=>!known.includes(c)),...known.slice().reverse()]
}

export function replayFrames(r) {
    const dealer=[r.dealer[0],null]
    const frames=[]
    if(r.trail) {
        frames.push({name:'Uitgedeeld',dealer,hands:[r.trail.start.slice()]})
        for(const m of r.trail.moves) {
            const frame=structuredClone(frames.at(-1))
            frame.name=actions[m.action]+(frame.hands.length>1?' · Hand '+(m.hand+1):'')
            const h=frame.hands[m.hand]
            if(m.action==='split') frame.hands=h.map((c,i)=>[c,m.drawn[i]])
            else {
                if(m.action==='swap') h.pop()
                h.push(...m.drawn)
            }
            frames.push(frame)
        }
    } else {
        // Old backups only carry the final cards.
        const first=r.hands.length===1?r.hands[0].cards.slice(0,2):r.hands.map(h=>h.cards[0])
        frames.push({name:'Uitgedeeld',dealer,hands:[first]})
        if(r.hands.length>1) frames.push({name:'Gesplitst',dealer,hands:r.hands.map(h=>h.cards.slice(0,2))})
        r.hands.forEach((h,i)=>{
            for(const card of h.cards.slice(2)) {
                const frame=structuredClone(frames.at(-1))
                frame.name=h.double?'Dubbel':'Kaart'
                frame.hands[i].push(card)
                frames.push(frame)
            }
        })
    }
    for(let i=2;i<=r.dealer.length;i++) frames.push({...frames.at(-1),
        name:i===2?'Kaart omgedraaid':'Dealer trekt',dealer:r.dealer.slice(0,i)})
    return frames
}
