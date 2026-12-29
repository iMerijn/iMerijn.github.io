import {score} from './table.js'
import {RESERVE,newGame,canHold,hearts,move,snapshot,restore,dayDeck,restoreDaily,preview} from './stacks.js'
import {today} from './challenges.js'
import {trackRewards,recordStacks} from './profile.js'
import {get,save} from './storage.js'
import {tone,slide} from './sound.js'
import {$,el,button,card,icon,meter,row,fmt,copy,labeled} from './ui.js'

const normalSlot='resume-stacks',daySlot='resume-dagstapel'
export const savedStacks=()=>restore(get(normalSlot,null))
const savedDay=date=>restoreDaily(get(daySlot,null),date)

function dayRecord(date) {
    try {
        const r=JSON.parse(get('dagstapel',null))
        if(r?.date===date && Number.isSafeInteger(r.points) && r.points>=0) return r.points
    } catch {}
    return null
}

export function openStacks(app,page,back,daily=false) {
    const date=today()
    const slot=daily?daySlot:normalSlot
    const name=daily?'Dagstapel':'Stapel 21'
    const start=()=>newGame(daily?dayDeck(date):undefined)
    const switchMode=()=>openStacks(app,page,back,!daily)
    const refresh=()=>openStacks(app,page,back,daily)
    const body=page(name,daily?switchMode:back,'stacks')
    const panel=$('panel')
    const best=()=>daily?dayRecord(date):app.profile.stacks.best
    let previous=get(slot,null)
    function intro() {
        previous=get(slot,null)
        const saved=daily?savedDay(date):savedStacks()
        const day=savedDay(date)
        const record=best()
        const example=row(card(5),card(6),card(7))
        example.className='example'
        body.replaceChildren(example,el('h3',daily?'Dezelfde 52 kaarten voor iedereen':'Vier stapels, één kaartspel'),
            ...(daily?[el('small',date+' · Verbeter je eigen dagrecord. Je gewone partij, XP en missies blijven staan.')]:[]),
            el('p','Tik op een stapel om je kaart te leggen. Bij 21 of vijf kaarten onder de 21 speel je een stapel weg. Boven de 21 ben je de stapel én een hart kwijt.'),
            el('p','Speel alle 52 kaarten voordat je drie harten op zijn. Met Reserve kun je een kaart apart leggen of ruilen.'),
            el('div',record===null?'Nog geen dagscore':(daily?'Dagrecord':'Record')+' · '+fmt(record)+' punten','callout'))
        if(saved) body.append(labeled('Verder · '+saved.played+'/52 kaarten','play','gold',()=>play(saved)))
        body.append(button(saved?'Nieuw spel':'Begin met 52 kaarten',saved?'':'gold',()=>{
            if(!saved) return play(start())
            body.replaceChildren(el('h3','Nieuw spel starten?'),el('p','Je vervangt de onderbroken partij van '+name+'.'),
                button('Start opnieuw','gold',()=>play(start())),button('Annuleren','',intro))
        }),labeled(daily?'Gewone Stapel 21':day?'Dagstapel · hervat '+day.played+'/52':'Speel de Dagstapel',daily?'stacks':'daily','violet',switchMode),
            el('small',daily?'Elke dag om middernacht in Nederland komt er een nieuwe stapel.':'De Dagstapel heeft elke dag een vaste volgorde en een apart record.'),
            el('small','Gebruik 1 t/m 4 voor je stapels en R voor de reserve. Je speelt zonder klok of inzet.'))
        body.scrollTop=0
    }
    function play(g) {
        if(daily && date!==today()) return refresh()
        if(previous!==get(slot,null)) return refresh()
        let hints=get('stack-hints','off')==='on'
        const help=button('','mini showTotals',()=>{
            hints=!hints
            save('stack-hints',hints?'on':'off')
            render()
        })
        const counter=el('strong')
        const amount=el('b')
        const hp=el('div','','stackHearts')
        hp.setAttribute('role','img')
        const progress=meter(g.played,52,'Gespeelde kaarten')
        const current=el('div','','activeCard')
        const upcoming=el('div','','upcoming')
        const hold=button('','reserve',()=>choose(RESERVE))
        const lanes=el('div','','lanes')
        const status=el('div','','stackMessage')
        status.setAttribute('role','status')
        const tips=el('details')
        tips.append(el('summary','Hoe werkt de score?'),
            el('p','Zet Kaartvooruitblik aan om per stapel het nieuwe totaal, de punten voor een weggespeelde stapel of een bust te zien. Een aas telt automatisch als 1 of 11.'),
            el('p','Precies 21 geeft 200 punten. Vijf kaarten van samen 21 of lager geven 300 punten. Haal je allebei, dan krijg je 500 punten.'),
            el('p','Speel je direct na elkaar stapels weg? Dan verdien je per extra stapel 50 bonuspunten, tot 250 extra per beurt. Aan het einde telt elk overgebleven hart voor 250 punten.'),
            el('p','Je kunt per beurt één keer een kaart bewaren of wisselen. Aan het einde komt je reservekaart vanzelf weer aan de beurt.'))
        const hud=row(counter,hp,amount)
        const hand=row(upcoming,current,hold)
        hand.classList.add('waitingCards')
        const buttons=Array.from({length:4},(_,i)=>{
            const b=button('','lane',()=>choose(i))
            b.setAttribute('aria-keyshortcuts',i+1)
            lanes.append(b)
            return b
        })
        hold.setAttribute('aria-keyshortcuts','R')
        body.replaceChildren(hud,progress,hand,status,lanes,help,tips)
        body.scrollTop=0
        let live=true
        function cleanup() {
            live=false
            document.removeEventListener('keydown',keys)
            panel.removeEventListener('close',cleanup)
        }
        function keys(event) {
            if(!panel.open || !body.contains(lanes)) return cleanup()
            if(event.metaKey || event.ctrlKey || event.altKey || event.repeat || !app.profile.settings.keys) return
            const key=event.key.toLowerCase()
            if(!['1','2','3','4','r'].includes(key)) return
            event.preventDefault()
            choose(key==='r'?RESERVE:Number(key)-1)
        }
        function render() {
            counter.textContent=fmt(g.points)+' p'
            amount.textContent=g.played+' / 52'
            hp.setAttribute('aria-label',g.hp+' levens')
            hp.replaceChildren(...Array.from({length:hearts},(_,i)=>{
                const heart=icon('heart')
                if(i>=g.hp) heart.classList.add('empty')
                return heart
            }))
            progress.value=g.played
            current.replaceChildren(card(g.draw.at(-1)),el('b','Jouw kaart'))
            const next=g.draw.at(-2)??g.held
            upcoming.replaceChildren(next===null?el('span','–','reserveSlot'):card(next),el('small','Volgende'))
            hold.replaceChildren(g.held===null?el('span','+','reserveSlot'):card(g.held),
                el('span',g.held===null?'Reserve':'Ruil'))
            hold.disabled=!canHold(g)
            help.textContent='Kaartvooruitblik '+(hints?'aan':'uit')
            help.setAttribute('aria-pressed',String(hints))
            for(const [i,pile] of g.piles.entries()) {
                const b=buttons[i]
                const cards=el('div','','stackPile')
                if(pile.length) cards.append(...pile.map(card))
                else cards.append(el('span','+','emptyPile'))
                b.replaceChildren(el('b',pile.length?score(pile):'–'),cards,el('span',i+1,'laneNumber'))
                let label='Stapel '+(i+1)+' · '+score(pile)+' punten · '+pile.length+' kaarten'
                if(hints) {
                    const {type,total,points}=preview(g,i)
                    const message=type==='bust'?'Bust':type==='clear'?'+'+points:'→ '+total
                    b.append(el('span',message,'after after-'+type))
                    label+=' · Nieuw totaal '+total+(type==='clear'?' · '+points+' punten erbij':type==='bust'?' · Bust':'')
                }
                b.setAttribute('aria-label',label)
            }
        }
        function choose(index) {
            if(!live || !panel.open || !body.contains(lanes)) return
            if(previous!==get(slot,null)) {
                cleanup()
                body.replaceChildren(el('h3','Spel gewijzigd'),el('p','Je hebt deze stapel in een ander tabblad gespeeld. Open de laatste stand om daar verder te gaan.'),button('Laatst bewaarde stand','gold',refresh))
                return
            }
            const from=current.firstChild.getBoundingClientRect()
            const event=move(g,index)
            if(!event) return
            previous=snapshot(g)
            const stored=save(slot,previous)
            if(g.done) {
                cleanup()
                tone(g.hp?570:270,.33,g.hp?1230:90)
                return finish(g,event)
            }
            render()
            const target=index===RESERVE?hold:buttons[index]
            const text={
                hold:'Bewaard! Je kunt straks ruilen.',
                swap:'Geruild! Kies een stapel.',
                place:'Stapel '+(index+1)+' · '+event.total+' punten',
                bust:'Bust! Eén hart kwijt.',
                clear:(event.five?'Vijfkaart':'21')+' · +'+event.points+(g.combo>1?' · '+g.combo+' op rij!':'')
            }
            status.textContent=stored?text[event.type]:'Opslaan lukt niet. Houd dit spel open.'
            status.dataset.event=event.type
            if(event.type==='bust') tone(210,.25,85)
            else if(event.type==='clear') tone(550,.2,900+g.combo*50)
            else {tone(320,.05,490);slide()}
            const speed=app.motion()
            if(!speed) return
            const landing=target.querySelector('.card:last-child,.emptyPile') || target.querySelector('.card')
            const dest=landing.getBoundingClientRect()
            const flyer=card(event.card)
            flyer.classList.add('flyingCard')
            const rect=panel.getBoundingClientRect()
            Object.assign(flyer.style,{left:from.left-rect.left-panel.clientLeft+'px',
                top:from.top-rect.top-panel.clientTop+'px',fontSize:from.width+'px'})
            panel.append(flyer)
            const x=dest.left+dest.width/2-from.left-from.width/2
            const y=dest.top+dest.height/2-from.top-from.height/2
            const flight=flyer.animate([
                {transform:'none'},
                {transform:'translate('+x+'px,'+y+'px) scale('+dest.width/from.width+')'}
            ],{duration:170*speed,easing:'ease-out'})
            if(!landing.classList.contains('emptyPile')) landing.animate([{opacity:0},{opacity:0}],{duration:170*speed})
            flight.onfinish=flight.oncancel=()=>flyer.remove()
            if(event.type==='clear' || event.type==='bust') {
                target.animate([{background:event.type==='clear'?'#19a994':'#bb3156'},{background:'#172842'}],
                    {delay:90*speed,duration:400*speed})
            }
        }
        function finish(game,last) {
            const previousBest=best()
            const currentDay=date===today()
            const prize=daily?null:trackRewards(app.profile,()=>recordStacks(app.profile,game))
            let record
            if(prize) {
                app.settings()
                record=(prize.best?'Nieuw record!':'Record · '+fmt(best()))+'   ·   +'+prize.xp+' XP'
            } else if(!currentDay) record='Dagstapel van '+date+' afgerond. Er ligt een nieuwe klaar.'
            else if(previousBest===null || game.points>previousBest) {
                const stored=save('dagstapel',JSON.stringify({date,points:game.points}))
                record=stored?'Nieuw dagrecord!':'Dagrecord alleen in dit tabblad'
            } else record='Dagrecord · '+fmt(previousBest)
            const share=button('Kopieer score en link','',()=>copy(name+(daily?' '+date:'')+' · '+game.points+' punten · '+game.played+
                '/52 kaarten · '+game.maxCombo+' op rij! '+location.origin+location.pathname+(daily?'#dagstapel':'#stapel21'),share))
            const badge=icon(game.hp?'cup':'stacks')
            badge.classList.add('finishIcon')
            body.replaceChildren(badge,el('h3',game.hp?'Deck uitgespeeld!':'Geen harten meer'),
                el('div',fmt(game.points)+' punten','bigScore'),
                el('p',game.played+' kaarten · '+game.cleared+' stapels weg · '+game.maxCombo+' op rij'),
                el('p',game.hp?'Inclusief '+last.finish+' bonuspunten voor je overgebleven harten.':'Je laatste stapel had '+last.total+' punten.'),
                el('div',record,'callout'))
            if(prize?.badges.length) body.append(el('p','Badges · '+prize.badges.join(', ')))
            if(prize?.items.length) body.append(el('p','Vrijgespeeld · '+prize.items.map(i=>i.name).join(', ')))
            if(prize?.completed.length) body.append(el('p','Dagmissie · '+prize.completed.join(', ')))
            body.append(button(daily && !currentDay?'Nieuwe Dagstapel':'Speel opnieuw','gold',()=>play(start())),share,
                button(daily?'Gewone Stapel 21':'Speel de Dagstapel','',switchMode),button('Spelstanden','',back))
            body.scrollTop=0
        }
        document.addEventListener('keydown',keys)
        panel.addEventListener('close',cleanup)
        $('back').onclick=()=>{cleanup();back()}
        render()
        previous=snapshot(g)
        status.textContent=save(slot,previous)?'Kies een stapel of gebruik de reserve.':'Opslaan lukt niet. Houd dit spel open.'
    }
    intro()
}
