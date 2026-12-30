import {score,shuffle} from './table.js'
import {seeded,today} from './challenges.js'

export const sizes=[3,4,5]

// Deal complete groups from one deck first, then hide the original grouping.
// 2+9+10, 3+8+J, 4+7+Q and 5+6+K per suit give 16 disjoint
// groups. The first four draws remove 12 cards at most.
function deal(deck) {
    for(let i=0;i<deck.length-2;i++) for(let j=i+1;j<deck.length-1;j++) {
        for(let k=j+1;k<deck.length;k++) {
            if(score([deck[i],deck[j],deck[k]])===21)
                return [deck.splice(k,1)[0],deck.splice(j,1)[0],deck.splice(i,1)[0]]
        }
    }
    throw Error('Geen trio meer in het spel')
}

export function startTrio(size,date=today(),best=0) {
    if(!sizes.includes(size)) throw Error('Onbekend bord')
    const random=seeded('trio-21/'+date+'/'+size), deck=shuffle(random)
    const chosen=new Set(Array.from({length:size},()=>deal(deck)).flat())
    const cards=shuffle(random).filter(c=>chosen.has(c))
    return {size,date,cards,groups:[],chosen:[],errors:0,hints:0,undos:0,best}
}

export const total=(g,indices=g.chosen)=>score(indices.map(i=>g.cards[i]))
export const free=g=>g.cards.map((_,i)=>i).filter(i=>!g.groups.some(t=>t.includes(i)))
export const finished=g=>g.groups.length===g.size
export const rating=g=>finished(g)?1+Number(!g.hints)+Number(!g.errors && !g.undos):0

// A locally correct 21 can leave an impossible remainder. Check complete
// partitions of the remaining (at most 15) positions before giving advice.
export function solution(g) {
    const dead=new Set()
    function solve(left) {
        if(!left.length) return []
        const key=left.join(',')
        if(dead.has(key)) return null
        for(let j=1;j<left.length-1;j++) for(let k=j+1;k<left.length;k++) {
            const group=[left[0],left[j],left[k]]
            if(total(g,group)!==21) continue
            const rest=solve(left.filter(i=>!group.includes(i)))
            if(rest) return [group,...rest]
        }
        dead.add(key)
        return null
    }
    return solve(free(g))
}

export function choose(g,i) {
    if(!free(g).includes(i)) return
    if(g.chosen.includes(i)) g.chosen=g.chosen.filter(x=>x!==i)
    else {
        if(g.chosen.length===3) g.chosen=[]
        g.chosen.push(i)
    }
    if(g.chosen.length<3) return
    if(total(g)!==21) {
        g.errors++
        return 'miss'
    }
    g.groups.push(g.chosen)
    g.chosen=[]
    g.best=Math.max(g.best,rating(g))
    return finished(g)?'done':'group'
}

export function undo(g) {
    if(!g.groups.length || finished(g)) return
    g.groups.pop()
    g.chosen=[]
    g.undos++
}

export function hint(g) {
    const groups=solution(g)
    if(!groups?.length) return []
    g.hints++
    return groups.find(t=>g.chosen.some(i=>t.includes(i)))||groups[0]
}

export function snapshot(g) {
    const {size,date,groups,chosen,errors,hints,undos,best}=g
    return JSON.stringify({size,date,groups,chosen,errors,hints,undos,best})
}

export function restoreTrio(raw,size,date=today()) {
    try {
        const s=JSON.parse(raw)
        if(s?.date!==date || s.size!==size || !sizes.includes(size)) return null
        if(![s.errors,s.hints,s.undos,s.best].every(x=>Number.isSafeInteger(x)&&x>=0) || s.best>3) return null
        if(!Array.isArray(s.groups) || s.groups.length>size || s.groups.some(t=>!Array.isArray(t)||t.length!==3) ||
            !Array.isArray(s.chosen) || s.chosen.length>3) return null
        const positions=[...s.groups.flat(),...s.chosen]
        if(new Set(positions).size!==positions.length || positions.some(i=>!Number.isInteger(i)||i<0||i>=3*size)) return null
        const g=startTrio(size,date)
        Object.assign(g,{groups:s.groups,chosen:s.chosen,errors:s.errors,hints:s.hints,undos:s.undos,best:s.best})
        if(g.groups.some(t=>total(g,t)!==21) || (g.chosen.length===3 && (total(g)===21 || !g.errors)) || rating(g)>g.best) return null
        return g
    } catch {return null}
}
