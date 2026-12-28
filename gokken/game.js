import {logo,piles,scenery,chip} from './art.js'
import {Table,player,rank,suits,score,stakes} from './table.js'
import {room,cleanName} from './online.js'

const $=id=>document.getElementById(id)
const main=document.querySelector('main')
const fmt=value=>Number(value).toLocaleString('nl-NL')
const delta=value=>(value>0?'+':'')+fmt(value)
function el(tag,text,cls) {
    const node=document.createElement(tag)
    node.textContent=text
    if(cls) node.className=cls
    return node
}
function button(text,style,fn) {
    const node=el('button',text,'btn '+style)
    node.onclick=fn
    return node
}
function get(key,fallback) {
    try {return localStorage.getItem('bj-'+key)??fallback} catch {return fallback}
}
function save(key,value) {
    try {localStorage.setItem('bj-'+key,value)} catch {}
}

let audio, sound=get('sound','on')==='on'
function tone(frequency,seconds=.09,end=frequency) {
    if(!sound || !window.AudioContext) return
    try {
        audio??=new AudioContext()
        if(audio.state==='suspended') audio.resume().catch(()=>{})
        const oscillator=audio.createOscillator(), gain=audio.createGain()
        const t=audio.currentTime
        oscillator.type='square'
        oscillator.frequency.setValueAtTime(frequency,t)
        oscillator.frequency.exponentialRampToValueAtTime(end,t+seconds)
        gain.gain.setValueAtTime(.035,t)
        gain.gain.exponentialRampToValueAtTime(.0001,t+seconds)
        oscillator.connect(gain).connect(audio.destination)
        oscillator.start(t)
        oscillator.stop(t+seconds)
    } catch {}
}
$('sound').setAttribute('aria-pressed',sound)
$('sound').onclick=()=>{
    sound=!sound
    save('sound',sound?'on':'off')
    $('sound').setAttribute('aria-pressed',sound)
    tone(650)
}

function card(value) {
    const node=el('span','','card')
    if(value===null) {
        node.classList.add('back')
        node.append(el('i','✦'))
        node.setAttribute('aria-label','Gesloten kaart')
    } else {
        const suit=Math.floor(value/13)
        if(suit%2) node.classList.add('red')
        node.append(el('b',rank(value)),el('i',suits[suit]),el('b',rank(value)))
        node.setAttribute('aria-label',['Schoppen','Harten','Klaveren','Ruiten'][suit]+' '+rank(value))
    }
    node.setAttribute('role','img')
    return node
}
logo($('logo'))
piles($('left'))
piles($('right'))
new ResizeObserver(()=>scenery($('sky'))).observe($('sky'))
document.querySelectorAll('.fan').forEach((fan,i)=>fan.append(...(i?[38,13]:[51,0]).map(card)))
const shoe=card(null)
shoe.id='shoe'
shoe.setAttribute('aria-hidden','true')
$('play').prepend(shoe)

let mode='solo', me='solo', table, state, link, roomCode, timer
const online=()=>mode==='host'||mode==='guest'
function solo() {
    clearTimeout(timer)
    link?.close()
    link=null
    mode=me='solo'
    const balance=Number(get('money',1000))
    table=new Table([player(me,'Jij',Number.isSafeInteger(balance)&&balance>=0?balance:1000)])
    sync()
}

function sync() {
    clearTimeout(timer)
    // Keep the previous hands intact when the local table draws another card.
    const snapshot=structuredClone(table.snapshot())
    link?.send({state:snapshot})
    const dealTime=render(snapshot)
    if(snapshot.phase==='dealer') timer=setTimeout(()=>{
        table.dealerStep()
        sync()
    },Math.max(800,dealTime+300))
}

function act(action,amount) {
    tone(action==='bet'?445:300,.1,150)
    if(mode==='guest') link.send({action,amount,round:state.round,revision:state.revision})
    else if(table.act(current().id,action,amount)) sync()
}

function current() {
    if(mode==='local') {
        return state.players.find(p=>state.phase==='bet'?!p.bet:p.id===state.turn) || state.players[0]
    }
    return state.players.find(p=>p.id===me)
}

// Keep unconfirmed chips local, even when other players update the room.
const stack=[]
let stackOwner
$('undo').onclick=()=>{
    stack.pop()
    betting(current())
}
$('clear').onclick=()=>{
    stack.length=0
    betting(current())
}
const chips=stakes.map((stake,i)=>{
    const btn=el('button','','chip')
    const canvas=el('canvas','')
    chip(canvas,i)
    btn.append(canvas,el('span',stake),el('b',''))
    btn.setAttribute('aria-label',stake+' coins toevoegen')
    btn.onclick=()=>{
        stack.push(stake)
        tone(480+70*i)
        betting(current())
    }
    $('chips').append(btn)
    return btn
})
function betting(p) {
    const multi=mode!=='solo'
    const waiting=online() && state.players.length<2
    document.querySelector('h1').hidden=multi
    $('lobby').hidden=!multi
    if(multi) {
        $('roomTitle').textContent=online()?'Tafel '+roomCode:'Op één scherm'
        $('seats').replaceChildren(...state.players.map(other=>{
            const seat=el('div','',other.bet?'ready':'')
            seat.append(el('strong',other.name+(online()&&other===p?' (jij)':'')),other.bet?'Inzet '+other.bet:fmt(other.money)+' coins')
            return seat
        }))
    }
    const empty=p.money<stakes[0]
    const selected=stack.reduce((sum,stake)=>sum+stake,0)
    const locked=empty || waiting || !!p.bet
    $('chips').hidden=empty
    $('undo').disabled=$('clear').disabled=locked || !selected
    chips.forEach((btn,i)=>{
        const count=stack.filter(stake=>stake===stakes[i]).length
        btn.disabled=locked || stakes[i]>p.money-selected
        btn.querySelector('b').textContent=count?'×'+count:''
    })
    $('choice').textContent=empty?'Coins op!':waiting?'Nodig iemand uit':p.bet?'Wachten op de rest…':
        (mode==='local'?p.name+' · ':'')+(selected?'Inzet '+fmt(selected):'Stapel fiches')
    const deal=$('deal')
    deal.disabled=!locked && !selected
    deal.textContent=empty?'+1.000 coins':waiting?'Deel link':p.bet?'Annuleer':multi?'Zet in':'DEAL!'
    if(!multi&&!empty) deal.insertAdjacentHTML('beforeend','<svg viewBox="0 0 12 14" aria-hidden="true"><path d="M0 0h3v2h3v2h3v2h3v2H9v2H6v2H3v2H0z"/></svg>')
    deal.onclick=()=>{
        if(empty) act('refill')
        else if(waiting) {openMenu();copyInvite()}
        else act(p.bet?'cancel':'bet',selected)
    }
}

function hand(moves,name,cards,active,previous=[],extra='') {
    const title=el('div','','caption')
    const points=el('b',score(cards))
    title.append(el('span',name),points)
    const row=el('div','','cards')
    const count=cards.length
    const width=main.clientWidth
    const house=cards===state.dealer
    const seats=house?1:state.players.length
    // Leave room for the deck next to the dealer, including on narrow screens.
    const available=house?Math.min(width*.53,Math.max(640,main.clientHeight)*.5,460)
        :Math.min(width*.92/seats,seats===1?460:270)
    const size=Math.min(width*(seats>2 && width<=760 ? .105 : .16),Math.max(640,main.clientHeight)*.1,130)
    const step=Math.min(.91,(available/size-1)/Math.max(count-1,1))
    row.style.setProperty('--overlap',(Math.max(.32,step)-1)+'em')
    if(1+(count-1)*.32>available/size) row.style.fontSize=available/(1+.32*(count-1))+'px'
    cards.forEach((value,i)=>{
        const node=card(value)
        if(previous[i]!==value) moves.push({
            node,i,points,flip:previous[i]===null,
            before:score(previous),total:score(cards.slice(0,i+1))
        })
        row.append(node)
    })
    const group=el('div','','hand'+(active?' current':''))
    group.append(title,row)
    if(extra) group.append(el('small',extra))
    return group
}

function animateCards(moves,opening) {
    if(!moves.length || matchMedia('(prefers-reduced-motion: reduce)').matches) return 0
    // Two passes around the table, with the dealer last on each pass.
    if(opening) moves.sort((a,b)=>a.i-b.i)
    const duration=360
    const gap=opening?Math.min(170,1080/Math.max(1,moves.length-1)):230
    const start=shoe.getBoundingClientRect()
    const size=shoe.offsetWidth
    const targets=moves.map(({node})=>node.getBoundingClientRect())
    const controls=$('controls'),status=$('status')
    const message=status.textContent,quip=$('quip').textContent
    controls.inert=true
    status.textContent=opening?'Kaarten delen…':''
    if(opening) $('quip').textContent='Daar gaan we!'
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
            points.textContent=total
            if(index===moves.length-1) {
                controls.inert=false
                status.textContent=message
                if(opening) $('quip').textContent=quip
            }
        }
    })
    return duration+gap*(moves.length-1)
}

function play(p,previous) {
    const {turn,phase,players,dealer}=state
    const local=mode==='local'
    const done=phase==='done'
    const mine=turn===p.id
    const controls=$('controls')
    if(previous===state && controls.inert) $('quip').textContent=phrase(p)
    const moves=[]
    $('hands').replaceChildren(...players.map(other=>{
        const extra=done && players.length>1 ?other.result[0]+' '+delta(other.result[1]):'Inzet '+other.bet+(other.stood?' · Pas':'')
        return hand(moves,other===p&&!local?'Jij':other.name,other.cards,other.id===turn,
            previous?.players.find(old=>old.id===other.id)?.cards,extra)
    }))
    $('house').replaceChildren(...hand(moves,'Dealer',dealer,false,previous?.dealer).children)
    controls.inert=false
    controls.replaceChildren()
    if(done) {
        const [result,win]=p.result
        $('status').textContent=local?'Uitslag ronde '+state.round:result+'  '+delta(win)+' coins'
        controls.append(mode==='guest'?el('span','Wachten op de host…'):button('Volgende ronde','gold',()=>act('next')))
        if(previous?.phase!=='done') {
            const won=local?players.some(o=>o.result[1]>0):win>0
            tone(won?550:280,.38,won?1350:85)
            if(won) celebrate()
        }
    } else if(phase==='dealer') {
        $('status').textContent='Dealer aan zet'
        tone(395,.1,240)
    } else {
        const who=players.find(o=>o.id===turn)
        $('status').textContent=mine&&!local?'Jij bent aan zet':who.name+' is aan zet'
        if(mine) {
            const double=button('Dubbel','',()=>act('double'))
            double.disabled=p.money<p.bet||p.cards.length!==2
            controls.append(button('Kaart','gold',()=>act('hit')),button('Pas','violet',()=>act('stand')),double)
        } else controls.append(el('span','Even wachten…'))
    }
    return animateCards(moves,previous?.phase==='bet')
}
function celebrate() {
    if(matchMedia('(prefers-reduced-motion: reduce)').matches) return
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
function phrase(p) {
    const pick=list=>list[Math.floor(Math.random()*list.length)]
    switch(state.phase) {
        case 'bet':return mode==='solo'?(state.round===1?'Zet in, sigma!':pick(['We zijn zo terug.','Nieuwe lore!','Aura check!'])):'Squad goals!'
        case 'dealer':return pick(['Laat me koken.','Trust the process.','Ik kan tellen. Denk ik.'])
        case 'play':
            if(p.cards.some(c=>rank(c)==='6') && p.cards.some(c=>rank(c)==='7')) return 'SIX SEVEN!'
            return score(p.cards)>=17?pick(['Nog eentje dan?','Durf je, bro?','Plot armor nodig?']):pick(['Lock in, bro.','Big brain time!','Wat is de move?'])
        case 'done':
            if(mode==='local') return 'Wie is de GOAT?'
            if(p.result[1]>0) return pick(['+999 aura!','Bro is de GOAT.','Ik ben cooked.','Gigabrain!'])
            if(!p.result[1]) return 'Copy paste, bro.'
            return pick(['RIP je aura.','Bro is cooked.','Skill issue?','F in de chat.'])
    }
}
function render(snapshot) {
    const previous=state
    state=snapshot
    const p=current()
    if(!p) return
    if(mode==='solo') save('money',p.money)
    $('money').textContent=fmt(p.money)
    const bettingNow=state.phase==='bet'
    if(!bettingNow || stackOwner!==p.id) stack.length=0
    stackOwner=p.id
    $('bets').hidden=!bettingNow
    $('play').hidden=bettingNow
    $('friends').disabled=mode==='solo'&&!bettingNow&&state.phase!=='done'
    $('friends').querySelector('span').textContent=mode==='solo'?'Samen spelen':online()?roomCode:'Tafel'
    $('friends').setAttribute('aria-label',mode==='solo'?'Samen spelen':'Tafel beheren')
    main.classList.toggle('playing',!bettingNow)
    main.classList.toggle('multi',mode!=='solo')
    const shocked=state.phase==='done' && (mode==='local'?state.players.some(o=>o.result[1]>0):p.result[1]>0)
    $('dealer').classList.toggle('shocked',shocked)
    $('quip').textContent=phrase(p)
    if(bettingNow) betting(p)
    else return play(p,previous)
}
window.addEventListener('resize',()=>{if(state?.phase!=='bet') play(current(),state)})

const modal=$('together')
function openMenu(message='') {
    $('notice').textContent=message
    $('connected').hidden=mode==='solo'
    $('setup').hidden=mode!=='solo'
    $('copy').hidden=!online()
    $('url').hidden=true
    $('details').textContent=online()?'Kamercode '+roomCode+'. '+(mode==='host'?'Als je vertrekt, sluit de tafel voor iedereen.':'De host start de volgende ronde.'):'Geef het scherm door als de beurt wisselt.'
    modal.showModal()
}
$('friends').onclick=()=>openMenu()
$('help').onclick=()=>$('rules').showModal()
document.querySelectorAll('.close,.closeRules').forEach(btn=>btn.onclick=()=>btn.closest('dialog').close())
$('leave').onclick=()=>{solo();modal.close()}
async function copyInvite() {
    const url=location.origin+location.pathname+'#'+roomCode
    $('url').value=url
    $('url').hidden=false
    try {
        await navigator.clipboard.writeText(url)
        $('notice').textContent='Link gekopieerd!'
    } catch {
        $('url').select()
        $('notice').textContent='Kopieer deze link en deel hem met je vrienden.'
    }
}
$('copy').onclick=copyInvite
for(const count of [2,3,4]) {
    $('local').append(button(count+'P','',()=>{
        mode='local'
        table=new Table(Array.from({length:count},(_,i)=>player(i+1,'Speler '+(i+1))))
        sync()
        modal.close()
    }))
}
function busy(value) {
    $('setup').querySelectorAll('button,input').forEach(node=>node.disabled=value)
}
modal.onclose=()=>{
    if(mode==='solo' && link) {link.close();link=null;busy(false)}
}
$('name').value=get('name','')
function connect(code) {
    const name=cleanName($('name').value.trim() || (code?'Sigma'+Math.floor(10+Math.random()*90):'Sigma'))
    save('name',name)
    busy(true)
    $('notice').textContent='Verbinden…'
    link=room(code,name,{
        start(id,key) {
            me=id
            roomCode=key
            mode=code?'guest':'host'
            if(!code) {
                table=new Table([player(me,name)],true)
                sync()
            }
            busy(false)
            modal.close()
        },
        error(message) {
            solo()
            busy(false)
            openMenu(message)
        },
        join:(id,nick)=>table.join(id,nick),
        leave(id) {table.leave(id);sync()},
        action(id,msg) {
            // Other players can place their bets simultaneously. Hits must match the exact hand.
            const betting=table.phase==='bet' && msg.round===table.round
            if((betting || msg.revision===table.revision) && table.act(id,msg.action,msg.amount)) sync()
            else link.send({state})
        },
        state:render,sync
    })
}
$('host').onclick=()=>connect('')
$('join').onsubmit=e=>{
    e.preventDefault()
    const code=$('code').value.trim().toUpperCase()
    if(/^[A-Z2-9]{6}$/.test(code)) connect(code)
    else $('notice').textContent='Vul de zes tekens van de kamercode in.'
}
solo()
if(/^#[a-z2-9]{6}$/i.test(location.hash)) {
    $('code').value=location.hash.slice(1).toUpperCase()
    history.replaceState(null,'',location.pathname)
    openMenu('Je bent uitgenodigd! Kies een bijnaam en druk op Meedoen.')
    $('name').focus()
}

window.addEventListener('pagehide',()=>{if(link) solo()})
