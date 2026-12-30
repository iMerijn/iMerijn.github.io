import {today} from './challenges.js'
import {rank} from './table.js'
import {get,save} from './storage.js'
import {el,button,card,starRow,row,icon,copy,meter} from './ui.js'
import {sizes,startTrio,restoreTrio,snapshot,solution,choose,hint,undo,finished,free,total,rating} from './trio.js'

const slot=size=>'trio-'+size
const read=(size,date)=>restoreTrio(get(slot(size),null),size,date)
const ongoing=g=>g && !finished(g)
export const savedTrio=()=>sizes.some(size=>ongoing(read(size,today())))

export function openTrio(page,back,message='') {
    const date=today()
    const menu=()=>openTrio(page,back)
    const scores=sizes.map(size=>read(size,date))
    const body=page('Trio 21',back,'trio')
    const sample=row(card(5),card(19),card(33))
    sample.className='example'
    body.append(sample,el('h3','Drie kaarten, precies 21'),
        el('p','Maak de tafel leeg met groepjes van drie. Een aas telt als 1 of 11. Boer, vrouw en heer zijn 10 waard. Je speelt zonder klok of inzet.'),
        row(el('strong','Vandaag'),el('b',scores.reduce((v,g)=>v+(g?.best||0),0)+' / 9 sterren')))
    if(message) body.append(el('div',message,'callout'))
    sizes.forEach((size,i)=>{
        const g=scores[i]
        const b=button('','tile stage',()=>play(size))
        b.dataset.trio=size
        const title=el('span',size*3+' kaarten')
        title.append(el('small',ongoing(g)?'Verder · '+g.groups.length+' van '+size+' trio’s':g?'Speel opnieuw':'Vind '+size+' trio’s'))
        b.append(title,starRow(g?.best||0),icon('play'))
        body.append(b)
    })
    body.append(el('p','Eén ster voor uitspelen, één zonder hint en één zonder fout of terugleggen. Je beste poging telt.'),
        el('small','Elke dag om middernacht in Nederland drie nieuwe puzzels. Iedereen krijgt dezelfde kaarten.'))
    function play(size,replay=false) {
        if(date!==today()) return menu()
        const key=slot(size)
        let previous=get(key,null)
        const found=restoreTrio(previous,size,date)
        const g=!replay && ongoing(found)?found:startTrio(size,date,found?.best)
        const body=page('Trio 21',menu,'trio playing')
        const area=el('section')
        const count=el('b'), sum=el('strong'), progress=meter(0,size,'Gevonden trio’s')
        const board=el('div','','trioBoard')
        board.style.setProperty('--cols',size)
        const status=el('p','','trioStatus')
        status.setAttribute('role','status')
        const warning=el('small','Opslaan lukt niet. Je partij blijft in dit tabblad.','trioWarning')
        warning.hidden=true
        const cards=g.cards.map((v,i)=>{
            const b=el('button')
            b.type='button'
            b.dataset.index=i
            const face=card(v)
            b.append(face)
            b.onclick=()=>move(i)
            return b
        })
        const reset=button('Wissen','',()=>{g.chosen=[];render()})
        reset.setAttribute('aria-description','Wis je kaartkeuze')
        const cancel=button('Terug','',()=>{undo(g);render('Je laatste trio ligt weer op tafel.')})
        cancel.setAttribute('aria-description','Leg het laatste trio terug')
        const help=button('Hint','violet',()=>{
            const tip=hint(g)
            g.chosen=[]
            const names=tip.map(i=>cards[i].firstChild.getAttribute('aria-label').toLowerCase())
            render('Kies '+names.slice(0,2).join(', ')+' en '+names[2]+'.',tip)
        })
        const details=el('details')
        details.append(el('summary','Spelregels en toetsen'),
            el('p','Kies drie kaarten met samen 21 punten. Tik nogmaals om een kaart los te laten. Aas is 1 of 11, plaatjes tellen als 10. Soms moet je een trio terugleggen om verder te kunnen.'),
            el('p','Pijltjes verplaatsen de focus. Spatie of Enter kiest een kaart. H geeft een hint, Z legt een trio terug.'),
            el('p','Eén ster voor uitspelen, één zonder hint en één zonder fout of terugleggen.'))
        board.append(...cards)
        area.append(row(count,sum),progress,board,status,row(reset,cancel,help),warning,details)
        body.append(area)
        area.onkeydown=e=>{
            if(e.ctrlKey||e.altKey||e.metaKey||e.repeat) return
            const key=e.key.toLowerCase()
            if(key==='h'||key==='z') {
                e.preventDefault()
                return (key==='h'?help:cancel).click()
            }
            const i=cards.indexOf(e.target)
            if(i<0 || !key.startsWith('arrow')) return
            e.preventDefault()
            const step={arrowup:-size,arrowdown:size,arrowleft:-1,arrowright:1}[key]
            if(!step) return
            for(let j=i+step;j>=0 && j<cards.length;j+=step) {
                if(!cards[j].disabled) return cards[j].focus()
            }
        }
        function move(i) {
            const result=choose(g,i)
            const message=result==='group'?'Trio gevonden! Kies de volgende drie.':''
            render(message)
        }
        function render(message='',tip=[],initial=false) {
            if(date!==today()) return openTrio(page,back,'Een nieuwe dag! Kies een nieuw bord.')
            if(previous!==get(key,null)) return openTrio(page,back,'Je partij is in een ander tabblad veranderd. Kies je bord om verder te spelen.')
            if(!initial) {
                previous=snapshot(g)
                warning.hidden=save(key,previous)
            }
            if(finished(g)) return finish()
            const remaining=free(g)
            const blocked=!solution(g)
            const miss=g.chosen.length===3
            count.textContent=g.groups.length+' / '+size+' trio’s'
            sum.textContent=total(g)+' / 21'
            progress.value=g.groups.length
            const active=document.activeElement
            cards.forEach((b,i)=>{
                b.disabled=!remaining.includes(i)
                b.setAttribute('aria-pressed',String(g.chosen.includes(i)))
                b.classList.toggle('miss',miss && g.chosen.includes(i))
                b.classList.toggle('suggested',tip.includes(i))
                if(tip.includes(i)) b.setAttribute('aria-description','Hint')
                else b.removeAttribute('aria-description')
            })
            cancel.disabled=!g.groups.length
            reset.disabled=!g.chosen.length
            help.disabled=blocked
            board.inert=blocked
            if(blocked) message='Je kunt de tafel zo niet leegmaken. Leg je laatste trio terug.'
            else if(miss) message=total(g)+' punten. Tik een kaart weg of wis je keuze.'
            else if(g.chosen.length) message=g.chosen.map(i=>rank(g.cards[i])).join(' + ')+' = '+total(g)+' · Kies nog '+(3-g.chosen.length)+'.'
            status.textContent=message||'Kies drie kaarten die samen 21 zijn.'
            status.classList.toggle('problem',blocked||miss)
            if(blocked) cancel.focus({preventScroll:true})
            else if(active?.disabled || initial) cards[remaining[0]].focus({preventScroll:true})
        }
        function finish() {
            const stars=rating(g)
            const body=page('Trio 21',menu,'trio complete')
            const share=button('Deel score','',()=>copy('Trio 21 · '+date+' · '+size*3+' kaarten · '+stars+'/3 sterren\n'+location.origin+location.pathname+'#trio21',share))
            body.append(starRow(stars),el('h3','Alle '+size+' trio’s gevonden!'),
                el('p',g.errors+(g.errors===1?' fout · ':' fouten · ')+g.hints+(g.hints===1?' hint · ':' hints · ')+g.undos+' keer teruggelegd'),
                el('div','Dagrecord op dit bord · '+g.best+' / 3 sterren','callout'))
            if(!warning.hidden) body.append(warning)
            if(size<5) body.append(button('Verder met '+(size+1)*3+' kaarten','gold',()=>play(size+1)))
            body.append(button('Speel opnieuw',size===5?'gold':'',()=>play(size,true)),share,button('Alle puzzels','',menu))
        }
        render('',[],true)
    }
}
