import {logo,piles,scenery,chip,bossArt} from './art.js'
import {hands,actions,score,stakes,validStack,chipCounts,variants} from './table.js'
import {modes,tour,bosses,lives,objectives,seriesRules} from './challenges.js'
import {leaders} from './competition.js'
import {level,starCount,favorite,collect} from './profile.js'
import {lessons,lessonStep} from './training.js'
import {tone,slide} from './sound.js'
import {$,el,button,fmt,delta,icon,card,starRow} from './ui.js'

const main=document.querySelector('main')
const labels={hit:'Kaart',stand:'Pas',double:'Dubbel',split:'Splits',surrender:'Opgeven',swap:'Ruil',shield:'Schild'}
const keys={hit:'K',stand:'P',double:'D',split:'S',surrender:'O',swap:'R',shield:'B'}
const fit=(amount)=>amount>=1e7?new Intl.NumberFormat('nl-NL',{notation:'compact',maximumFractionDigits:1}).format(amount):fmt(amount)
const fixed=kind=>['tour','boss','practice','daily','duel'].includes(kind)

export function createBoard(app) {
    logo($('logo'))
    piles($('left'))
    piles($('right'))
    const sky=$('sky')
    const redraw=()=>scenery(sky,main.dataset.theme)
    new ResizeObserver(redraw).observe(sky)
    for(let i=0;i<16;i++) {
        const particle=el('i')
        particle.style.left=(i*41+5)%100+'%'
        particle.style.top=(i*71+7)%96+'%'
        particle.style.animationDelay=-(i*2.7)+'s'
        particle.style.animationDuration=(4+(i*3)%7)+'s'
        $('weather').append(particle)
    }
    document.querySelectorAll('.fan').forEach((fan,i)=>fan.append(...(i?[38,13]:[51,0]).map(card)))
    document.querySelectorAll('[data-icon]').forEach(node=>node.prepend(icon(node.dataset.icon)))
    $('pause').append(icon('pause'))
    $('back').append(icon('exit'))
    const shoe=card(null)
    shoe.id='shoe'
    shoe.setAttribute('aria-hidden','true')
    $('play').prepend(shoe)
    const chatter=['deal','play','group','bet']
    let chatterIndex=0
    function showQuote(text) {
        const speech=$('quip')
        const liked=app.profile.favorites.includes(text)
        speech.textContent=text
        speech.setAttribute('aria-pressed',liked)
        speech.title=liked?'Verwijder uit favoriete quotes':'Bewaar als favoriete quote'
    }
    $('quip').onclick=()=>{
        const text=$('quip').textContent
        collect(app.profile,text)
        favorite(app.profile,text)
        showQuote(text)
        app.saveProgress()
    }
    $('robot').onclick=()=>{
        if(!app.profile.settings.showQuotes || (!$('play').hidden && $('controls').inert)) return
        app.currentQuip=app.quote(chatter[chatterIndex++%chatter.length])
        showQuote(app.currentQuip)
        tone(410,.11,740)
        if(app.motion()) $('robot').animate([
            {transform:'none'},{transform:'translateY(-3%) rotate(-5deg)'},{transform:'none'}
        ],{duration:280})
    }

    function appearance() {
        const {settings}=app.profile
        const theme=app.run.kind==='tour'?tour[app.run.index].place.theme:
            app.run.kind==='boss'?['vegas','ice','sakura','beach','moon','volcano'][app.run.index]:settings.theme
        if(main.dataset.theme!==theme) {
            main.dataset.theme=theme
            redraw()
        }
        document.documentElement.dataset.back=settings.back
        document.documentElement.classList.toggle('fourColor',settings.color)
        document.documentElement.classList.toggle('still',settings.speed==='off')
        $('quip').hidden=!settings.showQuotes
        $('robot').disabled=!settings.showQuotes
        if(settings.showQuotes) showQuote($('quip').textContent)
        const lv=level(app.profile.xp)
        $('level').textContent='LV '+lv.number
        $('xp').style.width=100*lv.progress/150+'%'
    }

    // Draft chips belong to one seat and do not leave the browser until confirmed.
    const stack=[]
    let owner
    const chips=stakes.map((stake,i)=>{
        const btn=el('button','','chip')
        const canvas=el('canvas')
        chip(canvas,i)
        btn.append(canvas,el('span',stake),el('b'))
        btn.setAttribute('aria-label',stake+' coins toevoegen')
        btn.onclick=()=>{
            stack.push(stake)
            tone(480+70*i)
            betting(app.current())
        }
        $('chips').append(btn)
        return btn
    })
    $('undo').onclick=()=>{stack.pop();betting(app.current())}
    $('clear').onclick=()=>{stack.length=0;betting(app.current())}
    function setAmount(amount) {
        stack.length=0
        if(amount) stack.push(amount)
        betting(app.current())
        tone(610)
    }
    $('repeat').onclick=()=>setAmount(app.current().lastBet)
    $('max').onclick=()=>setAmount(app.current().money)
    function resetStack() {stack.length=0;owner=null}

    function wallet(p) {
        const {kind,hp}=app.run
        const symbol=kind==='tour'?'star':kind==='boss'?'heart':kind==='practice'?'practice':''
        const value=symbol==='star'?starCount(app.profile)+'/54':symbol==='heart'?hp+'/'+lives:
            symbol==='practice'?'Oefenen':fit(p.money)
        const label=symbol==='star'?value+' sterren':symbol==='heart'?value+' levens':
            symbol==='practice'?'Oefentafel':fmt(p.money)+' nepcoins'
        const wallet=$('wallet')
        wallet.querySelector('img').hidden=!!symbol
        $('emblem').hidden=!symbol
        if(symbol) $('emblem').replaceChildren(icon(symbol))
        $('money').textContent=value
        wallet.setAttribute('aria-label',value+' LV '+level(app.profile.xp).number+' · Mijn club')
        wallet.setAttribute('aria-description',label)
        wallet.classList.toggle('long',!symbol && p.money>=100000)
    }

    function challenge() {
        const r=app.run
        const box=$('challenge')
        box.replaceChildren()
        const title=el('h2',modes[r.kind])
        const goal=el('p')
        const bonus=el('div','','bonus')
        if(r.kind==='tour') {
            const stage=tour[r.index]
            title.textContent=(r.index+1)+'. '+stage.title
            goal.textContent=objectives[stage.goal]
            bonus.append(starRow(app.profile.stars[r.index]),el('span','Bonus · '+objectives[stage.bonus]))
        } else if(r.kind==='boss') {
            const b=bosses[r.index]
            const art=el('canvas')
            bossArt(art,r.index)
            title.textContent=b.name
            title.prepend(art)
            goal.textContent='Jij '+r.hp+' ♥   ·   '+b.name+' '+r.enemy+' ♥'
            bonus.textContent=b.perk
        } else if(r.lesson!==undefined) {
            const lesson=lessons[r.lesson]
            title.textContent=lesson.title
            goal.textContent=lesson.goal
            bonus.textContent='Probeer de gemarkeerde zet of kies zelf.'
        } else if(r.kind==='practice') {
            goal.textContent='Je speelt zonder inzet. Probeer dezelfde hand zo vaak als je wilt.'
            bonus.textContent=r.order?'Uit je rondegeschiedenis':variants[r.variant].name
        } else {
            goal.textContent='Ronde '+r.round+' van '+seriesRules.length+' · '+variants[app.state.rules.variant].name
            bonus.textContent='50 per ronde · '+fit(r.balance)+' coins'
        }
        box.append(title,goal,bonus,button(r.kind==='tour'?'Doel en hint':'Spelregels','mini',app.context))
    }

    function betting(p) {
        const {state,run,mode}=app
        const multi=mode!=='solo'
        const waiting=app.online() && state.players.length<2
        const special=fixed(run.kind)
        document.querySelector('h1').hidden=multi || special
        $('lobby').hidden=!multi
        $('challenge').hidden=!special
        $('stack').hidden=$('chips').hidden=$('repeat').hidden=$('max').hidden=special
        const deal=$('deal')
        if(special) {
            challenge()
            deal.disabled=false
            deal.textContent='DEAL!'
            deal.onclick=()=>app.act('bet',state.rules.fixed)
            return
        }
        if(multi) {
            $('roomTitle').textContent=app.online()?'Tafel '+app.roomCode:run.kind==='cup'?'Bekertoernooi':'Op één scherm'
            $('seats').replaceChildren(...state.players.map(other=>{
                const seat=el('div','',other.bet?'ready':'')
                const name=other.name+(other.bot?' • Bot':app.online()&&other===p?' (jij)':'')
                seat.append(el('strong',name),other.bet?'Inzet '+fit(other.bet):fit(other.money)+' coins')
                seat.title=name+' · '+fmt(other.money)+' coins'
                return seat
            }))
        }
        const empty=p.money<stakes[0] && !state.rules.rounds
        const selected=stack.reduce((sum,stake)=>sum+stake,0)
        const locked=empty || waiting || !!p.bet
        $('choice').disabled=locked
        $('choice').onclick=()=>app.menus().stake(selected,p,amount=>{
            const current=app.current()
            if(current.id===p.id && !current.bet && app.state.phase==='bet' && (!amount || validStack(amount,current.money))) setAmount(amount)
        })
        $('chips').hidden=empty
        $('undo').disabled=$('clear').disabled=locked || !selected
        $('repeat').disabled=locked || !validStack(p.lastBet,p.money) || selected===p.lastBet
        $('repeat').title=p.lastBet?'Vorige inzet · '+fmt(p.lastBet):'Nog geen vorige inzet'
        $('max').disabled=locked || selected===p.money
        const {counts}=chipCounts(stack)
        chips.forEach((btn,i)=>{
            const count=counts[i]
            btn.disabled=locked || stakes[i]>p.money-selected
            btn.querySelector('b').textContent=count?'×'+(count>999?'999+':count):''
            btn.setAttribute('aria-label',stakes[i]+' coins toevoegen'+(count?' · '+count+' gekozen':''))
            btn.style.setProperty('--stack',Math.min(4,Math.max(0,count-1)))
        })
        const prompt=empty?'Coins op!':waiting?'Nodig iemand uit':p.bet?'Wachten op de rest…':
            selected?'Inzet '+fit(selected):p.money<10?'Kies Max':'Stapel fiches'
        if(mode==='local') {
            const name=el('span',p.name)
            name.title=p.name
            $('choice').replaceChildren(name,el('span',' · '+prompt))
        } else $('choice').textContent=prompt
        $('choice').setAttribute('aria-label',$('choice').textContent+(locked?'':' · Zelf je inzet invullen'))
        deal.disabled=!locked && !selected
        deal.textContent=empty?'+1.000 coins':waiting?'Deel link':p.bet?'Annuleer':multi?'Zet in':'DEAL!'
        if(!multi&&!empty) deal.append(icon('play'))
        deal.onclick=()=>{
            if(empty) app.act('refill')
            else if(waiting) app.invite()
            else app.act(p.bet?'cancel':'bet',selected)
        }
    }

    function context() {
        const {state,run}=app
        const kind=run.kind
        const b=$('context')
        b.hidden=false
        const v=variants[state.rules.variant]
        let label=modes[kind],note='Ronde '+state.round
        if(kind==='tour') {
            label='Tour '+(run.index+1)+'/18'
            note=objectives[tour[run.index].goal]
        } else if(kind==='boss' && state.phase==='bet') {
            label='Baas '+(run.index+1)+'/'+bosses.length
            note=v.name
        } else if(kind==='boss') {
            label=bosses[run.index].name
            note=run.enemy+' / '+bosses[run.index].hp+' ♥'
        } else if(kind==='daily' || kind==='duel') {
            label=(kind==='duel'?'Duel':label)+' '+state.round+'/5'
            note=v.name
        } else if(kind==='practice') {
            label=run.lesson!==undefined?'Les '+(run.lesson+1)+'/8':'Oefenen'
            note=v.name
        } else {
            if(kind==='free') label=v.name
            if(kind==='cup') label='Beker'
            if(state.rules.rounds) note+='/'+state.rules.rounds
            if(kind==='party') label=v.name
        }
        if(kind==='boss' && state.phase!=='bet') {
            const art=el('canvas')
            bossArt(art,run.index)
            const hp=el('div','','hp')
            hp.setAttribute('aria-hidden','true')
            for(let i=0;i<bosses[run.index].hp;i++) hp.append(el('i','',i<run.enemy?'full':''))
            b.replaceChildren(art,el('b',label),el('span',note),hp)
            if(run.damage && state.phase==='done' && app.motion()) art.animate([
                {transform:'translateX(-6px)'},{transform:'translateX(6px)'},{transform:'none'}
            ],{duration:130,iterations:3})
        } else b.replaceChildren(icon(kind),el('b',label),el('span',note))
        b.title=label+' · '+note+' · Bekijk uitleg'
        b.onclick=app.context
    }

    function hand(moves,name,cards,active,previous=[],extra='',seats=1) {
        const title=el('div','','caption')
        const points=el('b',score(cards))
        title.append(el('span',name),points)
        const line=el('div','','cards')
        const width=$('surface').clientWidth
        const height=main.clientHeight
        const compact=height<625 && width<main.clientWidth*.8
        const house=cards===app.state.dealer
        const available=house?Math.min(width*.53,height*.5,460)
            :Math.min(width*.92/seats,seats===1?460:270)
        const size=Math.min(width*(seats>2?.42/seats:.16),height*(compact?.107:.097),118)
        const step=Math.min(.91,(available/size-1)/Math.max(cards.length-1,1))
        line.style.setProperty('--overlap',(Math.max(.32,step)-1)+'em')
        line.style.fontSize=Math.min(size,available/(1+.32*(cards.length-1)))+'px'
        cards.forEach((value,i)=>{
            const node=card(value)
            if(previous[i]!==value) moves.push({
                node,i,points,flip:previous[i]===null,
                before:score(previous),total:score(cards.slice(0,i+1))
            })
            line.append(node)
        })
        const group=el('div','','hand'+(active?' current':''))
        group.append(title,line)
        if(extra) group.append(el('small',extra))
        return group
    }

    function animateCards(moves,opening) {
        if(!moves.length || !app.motion()) return 0
        // Two passes around the table, with the dealer last on each pass.
        if(opening) moves.sort((a,b)=>a.i-b.i)
        const duration=360*app.motion()
        const gap=(opening?Math.min(170,1080/Math.max(1,moves.length-1)):230)*app.motion()
        const start=shoe.getBoundingClientRect()
        const size=shoe.offsetWidth
        const targets=moves.map(({node})=>node.getBoundingClientRect())
        const controls=$('controls'),status=$('status')
        const message=status.textContent
        controls.inert=true
        status.textContent=opening?'Kaarten delen…':''
        if(opening) showQuote(app.quote('deal'))
        moves.forEach(({node,flip,points,before,total},index)=>{
            const end=targets[index]
            const x=start.left+start.width/2-end.left-end.width/2
            const y=start.top+start.height/2-end.top-end.height/2
            const timing={delay:index*gap,duration,fill:'backwards'}
            const closed=node.classList.contains('back')
            const from=flip?'':`translate(${x}px,${y}px) rotate(-12deg) scale(${size/end.width})`
            const arc=flip?'scale(1.08)':`translate(${x*.25}px,${y*.25-18}px) rotate(5deg) scale(1.04)`
            if(!closed) {
                const cover=card(null)
                cover.setAttribute('aria-hidden','true')
                node.prepend(cover)
                cover.animate([{opacity:1},{opacity:1,offset:.49},{opacity:0,offset:.5},{opacity:0}],{...timing,fill:'both'})
            }
            points.textContent=before || '–'
            const flight=node.animate([
                {transform:from+(closed?'':' rotateY(180deg)'),zIndex:2,easing:'cubic-bezier(.25,.4,.65,.8)'},
                {transform:arc+(closed?'':' rotateY(90deg)'),zIndex:2,easing:'ease-out'},
                {transform:'none',zIndex:2}
            ],timing)
            flight.onfinish=()=>{
                if(!node.isConnected || $('play').hidden) return
                node.querySelector('.back')?.remove()
                slide()
                points.textContent=total
                if(index===moves.length-1) {
                    controls.inert=false
                    status.textContent=message
                    if(opening) showQuote(app.currentQuip)
                }
            }
        })
        return duration+gap*(moves.length-1)
    }
    function celebrate() {
        if(!app.motion()) return
        for(let i=0;i<32;i++) {
            const part=el('div','','confetti')
            main.append(part)
            part.style.background=['#ffe65c','#ff538e','#5fffd7','#d996ff'][i%4]
            const x=(i%2?1:-1)*(12+Math.random()*45)
            const y=20+Math.random()*40
            const animation=part.animate([
                {transform:'translate(0,0)',opacity:0},
                {transform:'translate('+x*.6+'vw,-'+y*.45+'vh) rotate(250deg)',opacity:1,offset:.3},
                {transform:'translate('+x+'vw,'+y+'vh) rotate(720deg)',opacity:0}
            ],{duration:900+Math.random()*580,easing:'ease-out'})
            animation.onfinish=()=>part.remove()
        }
    }

    function playersView(moves,previous,p) {
        const {players,turn,hand:idx,phase}=app.state
        const done=phase==='done'
        const all=players.reduce((n,pl)=>n+hands(pl).length,0)
        // Keep four readable seats on phones. A secondary score opens the complete table.
        const compact=$('surface').clientWidth<640 && all>4
        const seats=compact?players.length:all
        $('hands').classList.toggle('many',seats>4)
        $('hands').replaceChildren(...players.flatMap(other=>{
            const before=previous?.players.find(old=>old.id===other.id)
            const cards=hands(other)
            const name=other===p && app.mode!=='local'?'Jij':other.name
            return cards.flatMap((h,n)=>{
                if(compact && other.split && n!==(turn===other.id?idx:0)) return []
                const current=other.id===turn && n===idx
                const old=before?.split?.[n]?.cards??(other.split && before?[before.cards[n]]:before?.cards)
                let extra=done && (players.length>1 || other.split)?
                    h.result[0]+' '+delta(h.result[1]):'Inzet '+fit(h.bet)+(h.doubled?' ×2':h.surrendered?' · Stop':h.stood?' · Pas':'')
                if(fixed(app.run.kind) && !['duel','daily'].includes(app.run.kind)) {
                    extra=done?h.result[0]:h.doubled?'Dubbel':h.stood?'Pas':other.protected?'Schild actief':''
                }
                if(seats>=3 && done) extra=delta(h.result[1])
                const label=name+(other.split?' · '+(n+1):'')
                const group=hand(moves,label,h.cards,current,old,extra,seats)
                if(compact && other.split) {
                    const alt=cards[1-n]
                    const info=button('H'+(2-n)+' · '+score(alt.cards),'otherHand',app.context)
                    info.setAttribute('aria-label',name+', bekijk beide handen')
                    group.append(info)
                }
                return [group]
            })
        }))
    }

    function doneControls(p,controls) {
        const {run,state,mode}=app
        const [result,win]=p.result
        const local=mode==='local' && !app.personal()
        const text=$('status')
        const reward=$('reward')
        text.textContent=local?'Uitslag ronde '+state.round:result+'  '+delta(win)+' coins'
        let next='Volgende ronde',secondary=''
        if(state.finished) {
            const winners=leaders(state.players)
            text.textContent=winners.length===1?winners[0].name+' wint de beker!':'Gedeelde beker · '+winners.length+' winnaars'
            next='Revanche'
            secondary='Eindstand'
        } else if(run.kind==='tour') {
            text.textContent=run.stars?'Level gehaald!':'Doel gemist'
            text.append(starRow(run.stars))
            next=run.stars?(run.index===tour.length-1?'Eindresultaat':'Volgend level'):'Opnieuw'
            secondary=run.stars?'Herkansing':'Hint'
        } else if(run.kind==='daily' || run.kind==='duel') {
            if(run.complete) {
                text.textContent='Eindscore · '+fmt(run.balance)
                next='Resultaat'
                secondary='Vrij spel'
            }
        } else if(run.kind==='boss') {
            text.textContent=run.complete?(run.hp?'Alle bazen verslagen!':'Game over'):
                !run.enemy?bosses[run.index].name+' verslagen!':p.protected && win<0?'Schild blokkeert schade!':
                run.lost?'Jij −'+run.lost+' ♥':run.damage?bosses[run.index].name+' '+delta(run.damage)+' ♥':result
            next=run.complete?'Resultaat':!run.enemy?'Volgende baas':'Volgende ronde'
            secondary=run.complete?'Vrij spel':''
        } else if(run.lesson!==undefined) {
            text.textContent=lessonStep(run.lesson,p)?.complete?'Les afgerond!':result
            next='Uitleg'
            secondary='Alle lessen'
        } else if(run.kind==='practice') {
            text.textContent=result
            next='Zelfde hand'
            secondary='Andere hand'
        }
        if(mode==='guest') controls.append(el('span','Wachten op de host…'))
        else controls.append(button(next,'gold',app.next))
        if(secondary) controls.append(button(secondary,'',app.secondary))
        const prize=app.reward
        reward.hidden=!prize
        if(prize) {
            const suffix=prize.levelUp?'Level '+level(app.profile.xp).number+' bereikt!':prize.items.length?'Nieuw speelveld!':
                prize.badges.length?'Badge · '+prize.badges[0]:prize.completed.length?'Dagmissie gehaald!':
                app.profile.stats.streak>1?app.profile.stats.streak+' op rij':run.kind==='tour'?result:'Mijn club'
            reward.textContent='+'+prize.xp+' XP  ·  '+suffix
            reward.append(icon('play'))
            reward.title='Bekijk je beloningen en herhaling'
        }
    }

    function play(p,previous) {
        const {state,mode}=app
        const {turn,phase,players,dealer}=state
        const controls=$('controls')
        const done=phase==='done'
        const moves=[]
        if(previous===state && controls.inert) showQuote(app.currentQuip)
        playersView(moves,previous,p)
        $('house').replaceChildren(...hand(moves,'Dealer',dealer,false,previous?.dealer).children)
        controls.inert=false
        controls.replaceChildren()
        $('reward').hidden=true
        const info=$('info')
        info.hidden=false
        info.onclick=app.context
        const what=app.online()?'chat':app.run.kind==='tour'?'tour':mode==='local'?'cup':'practice'
        info.replaceChildren(icon(what))
        info.title=app.online()?'Tafel en reacties':app.run.kind==='tour'?'Doel en hint':'Rondedetails'
        const coach=mode==='solo' && phase==='play' && ['practice','free'].includes(app.run.kind)
        info.classList.toggle('hasCoach',coach)
        if(coach) {
            info.title='Kaartcoach (C)'
            info.append(el('span','Coach'))
            info.setAttribute('aria-keyshortcuts','C')
        } else info.removeAttribute('aria-keyshortcuts')
        info.setAttribute('aria-label',info.title)
        if(done) {
            doneControls(p,controls)
            if(previous?.phase!=='done') {
                const won=app.personal()?p.result[1]>0:players.some(o=>o.result[1]>0)
                tone(won?550:280,.38,won?1350:85)
                if(won) celebrate()
            }
        } else if(phase==='dealer') {
            $('status').textContent='Dealer aan zet'
            if(previous!==state) tone(395,.1,240)
        } else {
            const who=players.find(o=>o.id===turn)
            const mine=turn===p.id && !p.bot
            $('status').textContent=(mine && mode!=='local'?'Jij bent aan zet':who.name+' is aan zet')+(who.split?' · '+(state.hand+1)+'/2':'')
            if(mine) {
                const allowed=actions(state,p)
                const guide=app.run.lesson===undefined?null:lessonStep(app.run.lesson,p)
                if(guide?.message) $('status').textContent=guide.message
                for(const action of ['hit','stand','double','split','surrender','swap','shield']) {
                    if(!allowed.includes(action) && action!=='double') continue
                    const style=guide?(guide.action===action?'gold guide':''):action==='hit'?'gold':action==='stand'?'violet':''
                    const node=button(labels[action],style,()=>{
                        if(action==='surrender') app.confirmFold()
                        else app.act(action)
                    })
                    node.dataset.action=action
                    node.disabled=!allowed.includes(action)
                    node.title=labels[action]+' ('+keys[action]+')'
                    node.setAttribute('aria-keyshortcuts',keys[action])
                    controls.append(node)
                }
            } else controls.append(el('span',who.bot?'Bot denkt na…':'Even wachten…'))
        }
        controls.classList.toggle('wide',controls.children.length>=4)
        return animateCards(moves,previous?.phase==='bet')
    }

    function render(previous) {
        const {state,mode,run}=app
        const p=app.current()
        const bet=state.phase==='bet'
        const free=run.kind==='free'
        if(!bet || owner!==p.id) resetStack()
        owner=p.id
        main.dataset.mode=run.kind
        wallet(p)
        $('bets').hidden=!bet
        $('play').hidden=bet
        $('overview').hidden=!free || !bet
        $('pause').hidden=free && bet
        $('friends').querySelector('span').textContent=mode==='solo'?'Samen spelen':app.online()?app.roomCode:'Tafel'
        $('friends').setAttribute('aria-label',mode==='solo'?'Samen spelen':app.online()?app.roomCode+' · Tafel beheren':'Tafel beheren')
        $('friends').title=app.online()?'Tafel '+app.roomCode:'Samen spelen'
        $('dock').hidden=!bet
        const multi=mode!=='solo'
        $('quickTour').hidden=$('quickDaily').hidden=multi
        $('modes').lastChild.textContent=multi?'Tafel':'Spelstanden'
        main.classList.toggle('playing',!bet)
        main.classList.toggle('multi',multi)
        main.classList.toggle('special',fixed(run.kind))
        main.classList.toggle('settled',state.phase==='done')
        const shocked=state.phase==='done' && (app.personal()?p.result[1]>0:state.players.some(o=>o.result[1]>0))
        $('dealer').classList.toggle('shocked',shocked)
        showQuote(app.currentQuip)
        appearance()
        context()
        if(bet) betting(p)
        else return play(p,previous)
        return 0
    }

    window.addEventListener('resize',()=>{
        if(app.state && app.state.phase!=='bet') play(app.current(),app.state)
    })
    document.addEventListener('keydown',event=>{
        if(!app.profile.settings.keys || event.repeat || event.isComposing || event.altKey || event.ctrlKey ||
            event.metaKey || document.querySelector('dialog[open]') || !app.state || event.defaultPrevented) return
        if(event.target.matches('input,textarea,select,[contenteditable]')) return
        const key=event.key.toUpperCase()
        let node
        if(key==='?' || key==='H') node=$('help')
        else if(key==='M') node=$('sound')
        else if(key==='ESCAPE' && !$('pause').hidden) node=$('pause')
        else if(app.state.phase==='bet') {
            if(!app.state.rules.fixed) node=chips[Number(key)-1] || ({BACKSPACE:$('undo'),DELETE:$('clear'),V:$('repeat'),A:$('max'),I:$('choice')})[key]
            if(key==='ENTER' && !event.target.matches('button,a')) node=$('deal')
        } else if(!$('controls').inert) {
            const action=Object.keys(keys).find(action=>keys[action]===key)
            if(action) node=$('controls').querySelector('[data-action="'+action+'"]')
            if(key==='C' && $('info').classList.contains('hasCoach')) node=$('info')
            if(key==='N' && app.state.phase==='done') node=$('controls').querySelector('.gold')
        }
        if(node && !node.disabled && node.getClientRects().length) {
            event.preventDefault()
            node.click()
        }
    })
    return {render,resetStack,appearance}
}
