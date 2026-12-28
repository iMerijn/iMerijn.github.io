import {score} from './table.js'
import {RESERVE,newGame,canHold,hearts,move,snapshot,restore} from './stacks.js'
import {trackRewards,recordStacks} from './profile.js'
import {get,save} from './storage.js'
import {tone,slide} from './sound.js'
import {$,el,button,card,icon,meter,row,fmt,copy,labeled} from './ui.js'

const slot='resume-stacks'
export const savedStacks=()=>restore(get(slot,null))

export function openStacks(app,page,back) {
    const body=page('Stapel 21',back,'stacks')
    const panel=$('panel')
    const best=()=>app.profile.stacks.best
    function intro() {
        const saved=savedStacks()
        const example=row(card(5),card(6),card(7))
        example.className='example'
        body.replaceChildren(example,el('h3','Vier stapels, één kaartspel'),
            el('p','Tik op een stapel om je kaart te leggen. Bij 21 of vijf kaarten onder de 21 speel je een stapel weg. Boven de 21 ben je de stapel én een hart kwijt.'),
            el('p','Speel alle 52 kaarten voordat je drie harten op zijn. Met Reserve kun je een kaart apart leggen of ruilen.'),
            el('div','Record · '+fmt(best())+' punten','callout'))
        if(saved) body.append(labeled('Verder · '+saved.played+'/52 kaarten','play','gold',()=>play(saved)))
        body.append(button(saved?'Nieuw spel':'Begin met 52 kaarten',saved?'':'gold',()=>{
            if(!saved) return play(newGame())
            body.replaceChildren(el('h3','Nieuw spel starten?'),el('p','Je vervangt de onderbroken partij van Stapel 21.'),
                button('Start opnieuw','gold',()=>play(newGame())),button('Annuleren','',intro))
        }),el('small','Gebruik 1 t/m 4 voor je stapels en R voor de reserve. Je speelt zonder klok of inzet.'))
    }
    function play(g) {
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
        body.replaceChildren(hud,progress,hand,status,lanes,tips)
        body.scrollTop=0
        let live=true
        function cleanup() {
            live=false
            document.removeEventListener('keydown',keys)
            panel.removeEventListener('close',cleanup)
        }
        function keys(event) {
            if(!panel.open || event.metaKey || event.ctrlKey || event.altKey || event.repeat || !app.profile.settings.keys) return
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
            for(const [i,pile] of g.piles.entries()) {
                const b=buttons[i]
                const cards=el('div','','stackPile')
                if(pile.length) cards.append(...pile.map(card))
                else cards.append(el('span','+','emptyPile'))
                b.replaceChildren(el('b',pile.length?score(pile):'–'),cards,el('span',i+1,'laneNumber'))
                b.setAttribute('aria-label','Stapel '+(i+1)+' · '+score(pile)+' punten · '+pile.length+' kaarten')
            }
        }
        function choose(index) {
            if(!live) return
            const from=current.firstChild.getBoundingClientRect()
            const event=move(g,index)
            if(!event) return
            const stored=save(slot,snapshot(g))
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
            const prize=trackRewards(app.profile,()=>recordStacks(app.profile,game))
            app.settings()
            const share=button('Kopieer score en link','',()=>copy('Stapel 21 · '+game.points+' punten · '+game.played+
                '/52 kaarten · '+game.maxCombo+' op rij! '+location.origin+location.pathname+'#stapel21',share))
            const badge=icon(game.hp?'cup':'stacks')
            badge.classList.add('finishIcon')
            body.replaceChildren(badge,el('h3',game.hp?'Deck uitgespeeld!':'Geen harten meer'),
                el('div',fmt(game.points)+' punten','bigScore'),
                el('p',game.played+' kaarten · '+game.cleared+' stapels weg · '+game.maxCombo+' op rij'),
                el('p',game.hp?'Inclusief '+last.finish+' bonuspunten voor je overgebleven harten.':'Je laatste stapel had '+last.total+' punten.'),
                el('div',(prize.best?'Nieuw record!':'Record · '+fmt(best()))+'   ·   +'+prize.xp+' XP','callout'))
            if(prize.badges.length) body.append(el('p','Badges · '+prize.badges.join(', ')))
            if(prize.items.length) body.append(el('p','Vrijgespeeld · '+prize.items.map(i=>i.name).join(', ')))
            if(prize.completed.length) body.append(el('p','Dagmissie · '+prize.completed.join(', ')))
            body.append(button('Speel opnieuw','gold',()=>play(newGame())),share,button('Spelstanden','',back))
            body.scrollTop=0
        }
        document.addEventListener('keydown',keys)
        panel.addEventListener('close',cleanup)
        $('back').onclick=()=>{cleanup();back()}
        render()
        status.textContent=save(slot,snapshot(g))?'Kies een stapel of gebruik de reserve.':'Opslaan lukt niet. Houd dit spel open.'
    }
    intro()
}
