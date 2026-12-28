import {cleanName,room} from './online.js'
import {player,variants,hands,score,standings} from './table.js'
import {bots,leaders} from './competition.js'
import {get,save} from './storage.js'
import {$,el,button,fmt,delta,row,options,notify,clearDialogs} from './ui.js'

export const variantOptions=Object.entries(variants).map(([id,v])=>[id,v.name])
export const lengths=[[3,'3 rondes'],[5,'5 rondes'],[10,'10 rondes'],[15,'15 rondes']]
export const reactions=['GG!','SIX SEVEN!','Wat een hand!','RIP aura','Plot twist!','Jekko!']

export function ranking(state) {
    const list=el('div','','ranking')
    const top=leaders(state.players)
    for(const seat of standings(state.players)) {
        const name=seat.name+(seat.bot?' · Bot':'')
        const line=el('div','','standing')
        const lead=state.finished && top.includes(seat)
        if(lead) line.classList.add('leader')
        line.append(row(el('b',(lead?'★ ':'')+name),el('strong',fmt(seat.money)+' coins')))
        let caption=seat.wins+'× winst'
        if(seat.cards.length) {
            caption+=' · '+hands(seat).map(h=>score(h.cards)+' pnt'+(h.result?' ('+delta(h.result[1])+')':'')).join(' / ')
        } else if(seat.bet) caption+=' · Inzet '+fmt(seat.bet)
        line.append(el('small',caption))
        list.append(line)
    }
    return list
}

export function createSocial(app) {
    const modal=$('together')
    const rules={rounds:0,variant:'classic'}
    const variant=options(variantOptions,'classic',v=>{rules.variant=v;describe()},'Tafelregels')
    const rounds=options([[0,'Vrij spel'],...lengths],0,n=>{rules.rounds=Number(n);describe()},'Aantal rondes')
    const description=el('small')
    function describe() {
        description.textContent=variants[rules.variant].description+' '+(rules.rounds?
            'Beker tot de laatste ronde of tot iemand op nul staat. De meeste coins winnen.':'Vrij spel met gratis aanvullen onder 10 coins.')
    }
    $('tableOptions').append(row(rounds,variant),description)
    describe()
    $('name').value=get('name','')
    const names=[]
    for(let i=0;i<4;i++) {
        const input=el('input')
        input.maxLength=14
        input.placeholder='Speler '+(i+1)
        input.setAttribute('aria-label','Naam van speler '+(i+1))
        const type=options([['','Speler'],...bots.map(b=>[b.id,b.name+' · Bot'])],'',val=>input.disabled=!!val,'Stoel '+(i+1))
        type.disabled=i===0
        names.push({input,type})
        $('localNames').append(row(input,type))
    }
    for(const count of [2,3,4]) {
        $('local').append(button(count+'P','',()=>{
            const seats=names.slice(0,count).map(({input,type},i)=>{
                const bot=bots.find(b=>b.id===type.value)
                const name=bot?.name || cleanName(input.value.trim() || (!i && $('name').value.trim()) || input.placeholder)
                return player(i+1,name,1000,bot?.id)
            })
            if(rules.rounds && seats.slice(1).every(p=>p.bot)) {
                app.menus().startCup(seats,rules)
            } else app.local(seats,rules)
        }))
    }

    function update() {
        if(!modal.open || app.mode==='solo') return
        const {state}=app
        $('ranking').replaceChildren(ranking(state))
        $('details').textContent=(app.online()?'Tafel '+app.roomCode:'Op één scherm')+' · '+variants[state.rules.variant].name+
            ' · Ronde '+state.round+(state.rules.rounds?'/'+state.rules.rounds:'')
        $('copy').hidden=!app.online() || (state.rules.rounds>0 && state.round>1)
        $('emotes').hidden=!app.online()
        $('leave').textContent=app.mode==='host'?'Sluit de tafel voor iedereen':'Terug naar solo'
        $('multiTitle').textContent=state.finished?'Eindstand':'Jouw tafel'
    }
    function open(message='') {
        if($('panel').open) $('panel').close()
        $('notice').textContent=message
        $('multiTitle').textContent='Samen spelen'
        $('connected').hidden=app.mode==='solo'
        $('setup').hidden=app.mode!=='solo'
        $('url').hidden=true
        if(!modal.open) modal.showModal()
        update()
    }
    function busy(value) {
        $('setup').querySelectorAll('button,input,select').forEach(node=>node.disabled=value)
        names[0].type.disabled=true
        if(!value) for(const {input,type} of names) input.disabled=!!type.value
    }
    let joining=false
    modal.onclose=()=>{
        if(joining && !modal.open) {
            joining=false
            app.closeLink()
            busy(false)
        }
    }
    async function copyInvite() {
        const url=location.origin+location.pathname+'#'+app.roomCode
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
    $('leave').onclick=()=>app.free()
    function invite() {open();copyInvite()}

    const last=new Map()
    function reaction(id,n) {
        const seat=app.state?.players.find(p=>p.id===id)
        if(!seat || !Number.isInteger(n) || !reactions[n] || (last.get(id)||0)>Date.now()-1300) return
        last.set(id,Date.now())
        if(app.mode==='host') app.send({from:id,reaction:n})
        notify(seat.name+' · '+reactions[n])
    }
    reactions.forEach((text,n)=>{
        $('emotes').append(button(text,'mini',()=>{
            if(app.mode==='host') reaction(app.me,n)
            else app.send({reaction:n})
            modal.close()
        }))
    })

    function connect(code) {
        if(joining) return
        const name=cleanName($('name').value.trim() || (code?'Sigma'+Math.floor(10+Math.random()*90):'Sigma'))
        save('name',name)
        busy(true)
        joining=true
        last.clear()
        $('notice').textContent='Verbinden…'
        app.setLink(room(code,name,{
            start(id,key) {
                joining=false
                busy(false)
                if(code) app.startGuest(id,key)
                else app.startHost(id,key,name,rules)
            },
            error(message) {
                joining=false
                busy(false)
                if(app.online()) app.free()
                else app.closeLink()
                open(message)
            },
            join:app.join,leave:app.leave,action:app.incoming,
            reaction,state:app.receive,sync:()=>app.sync()
        }))
    }
    $('host').onclick=()=>connect('')
    $('join').onsubmit=e=>{
        e.preventDefault()
        const code=$('code').value.trim().toUpperCase()
        if(/^[A-Z2-9]{6}$/.test(code)) connect(code)
        else $('notice').textContent='Vul de zes tekens van de kamercode in.'
    }
    function invitation(code) {
        $('code').value=code
        open('Je bent uitgenodigd! Kies een bijnaam en druk op Meedoen.')
        $('name').focus()
    }
    return {invitation,invite,open,update}
}
