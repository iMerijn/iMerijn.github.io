import {backs,themes,badges,earned,level,missions,quotes,tourCount,starCount,unlocked,checkDate,favorite} from './profile.js'
import {balance,backup,parseBackup,resume} from './storage.js'
import {scenery} from './art.js'
import {modes} from './challenges.js'
import {variants,score,rank} from './table.js'
import {practiceOrder,replayFrames} from './training.js'
import {offlineControls} from './offline.js'
import {$,el,button,card,icon,meter,row,fmt,delta,options,labeled} from './ui.js'

function statGrid(entries) {
    const grid=el('div','','numbers')
    for(const [name,n] of entries) {
        const cell=el('div')
        cell.append(el('strong',n),el('span',name))
        grid.append(cell)
    }
    return grid
}
function tabs(names,active,show) {
    const node=el('div','','tabs')
    for(const name of names) {
        const tab=button(name,'',()=>show(name))
        tab.setAttribute('aria-pressed',active===name)
        node.append(tab)
    }
    return node
}

export function rewards(app,page) {
    const prize=app.reward
    if(!prize) return club(app,page)
    const p=app.profile
    const lv=level(p.xp)
    const body=page('Jouw ronde',null,'prizes')
    body.append(el('div','+'+prize.xp+' XP','bigScore'),
        row(el('b','Level '+lv.number+' · '+lv.title),el('strong',fmt(p.xp)+' XP')),
        meter(lv.progress,150,'Voortgang naar het volgende level'),
        el('small',150-lv.progress+' XP tot level '+(lv.number+1)))
    if(prize.completed.length) {
        body.append(el('h3','Dagmissies gehaald'))
        for(const label of prize.completed) body.append(row(el('span',label),el('strong','+40 XP')))
    }
    if(prize.badges.length) {
        body.append(el('h3','Nieuwe badges'))
        for(const name of prize.badges) {
            const [,why]=badges.find(b=>b[0]===name)
            body.append(row(icon('cup'),el('b',name),el('small',why)))
        }
    }
    if(prize.items.length) {
        body.append(el('h3','Vrijgespeeld'))
        for(const item of prize.items) {
            const theme=!!item.theme
            body.append(labeled((theme?'Tafel':'Kaart')+' · '+item.name,'settings','',()=>settings(app,page,theme?'Tafel':'Kaarten')))
        }
    }
    const r=p.history[0]
    if(r) body.append(labeled('Kijk je hand terug','again','violet',()=>recap(app,page,r,()=>rewards(app,page))))
    body.append(button('Mijn club','',()=>club(app,page)),button('Terug naar de tafel','gold',()=>$('panel').close()))
}

function recap(app,page,r,back) {
    const body=page('Ronde '+r.round,back,'recap')
    body.append(el('p',modes[r.kind]+' · '+variants[r.variant].name+' · '+r.date,'muted'))
    const frames=replayFrames(r)
    const blocks=el('div','','review')
    let index=0
    const label=el('b')
    const prev=button('Vorige','mini',()=>{index--;paint()})
    const next=button('Verder','mini gold',()=>{index++;paint()})
    function paint() {
        const frame=frames[index]
        label.textContent=(index+1)+'/'+frames.length+' · '+frame.name
        prev.disabled=index===0
        next.disabled=index===frames.length-1
        blocks.replaceChildren()
        ;[frame.dealer,...frame.hands].forEach((cards,i)=>{
            const title=i?(r.hands.length>1?'Hand '+i:'Jij'):'Dealer'
            const suffix=i && next.disabled?' · '+delta(r.hands[i-1].net):''
            const strip=el('div','','miniCards')
            strip.append(...cards.map(card))
            blocks.append(el('strong',title+' · '+score(cards)+suffix),strip)
        })
    }
    paint()
    body.append(blocks,row(prev,label,next),el('h3',r.label+' '+delta(r.net)),el('p','Totale inzet '+fmt(r.bet)+
        (r.kind==='boss' || r.kind==='tour'?' · Oefencoins':' coins')))
    if(r.kind==='boss') body.append(el('small','Je ziet de handwaarde vóór een eventueel schild.'))
    if(app.mode==='solo' && r.trail) {
        const order=practiceOrder(r)
        body.append(button('Probeer een andere zet','violet',()=>app.start('practice',{
            variant:r.variant,opening:order.slice(0,3).map(rank).join(' '),order,key:'archief-'+order.join('-'),powers:r.kind==='boss'
        })),el('small','Herhaal deze hand aan de oefentafel. De gespeelde kaarten komen in dezelfde volgorde. De overige kaarten worden opnieuw geschud.'))
    }
}

export function club(app,page,tab='Profiel') {
    const body=page('Mijn club',null,'club')
    const p=app.profile,s=p.stats
    if(checkDate(p)) app.saveProgress()
    body.append(tabs(['Profiel','Badges','Quotes','Rondes'],tab,next=>club(app,page,next)))
    if(tab==='Profiel') {
        const lv=level(p.xp)
        const rank=el('div','','rank')
        rank.append(row(el('b','Level '+lv.number+' · '+lv.title),el('span',fmt(p.xp)+' XP')),meter(lv.progress,150,'Levelvoortgang'),
            el('small',150-lv.progress+' XP tot level '+(lv.number+1)))
        body.append(rank,el('h3','Dagmissies'))
        for(const [key,target,label] of missions(p.day.date)) {
            const n=p.day.counts[key]||0
            const item=row(el('span',label),el('b',n===target?'✓ 40 XP':n+' / '+target))
            item.classList.add('mission')
            if(n===target) item.classList.add('achieved')
            else if(app.mode==='solo' && ['tour','daily','boss','stacks','sprint'].includes(key)) {
                const shortcut=labeled(label,'play','mini',()=>app.menus()[key]())
                item.firstChild.replaceWith(shortcut)
            }
            body.append(item)
        }
        body.append(el('small','Iedere dag drie nieuwe missies om 00.00 uur in Nederland. Per missie verdien je 40 XP.'),
            el('h3','Aan de tafel'),statGrid([
                ['Rondes',fmt(s.rounds)],['Gewonnen',fmt(s.wins)],['Gelijk',fmt(s.ties)],['Verloren',fmt(s.losses)],
                ['Blackjacks',fmt(s.blackjacks)],['Busts',fmt(s.busts)],['Beste reeks',s.bestStreak],['Splits',s.splits],
                ['Dubbel winst',s.doubles],['Grootste winst',delta(s.bestProfit)]
            ]),el('h3','Records'),statGrid([
                ['Tourlevels',tourCount(p)+'/18'],['Sterren',starCount(p)+'/54'],['Eindbazen',p.bestBoss+'/6'],
                ['Bekers',s.cups],['Dagdeal',s.dailies?fmt(p.bestDaily):'–'],['Duels',s.duels],
                ['21 Sprint',fmt(p.sprint.best)],['Sprintreeks',p.sprint.combo],
                ['Stapel 21',fmt(p.stacks.best)],['Decks uitgespeeld',fmt(p.stacks.wins)]
            ]),
            el('small','Alleen je eigen rondes tellen mee. Oefenen en samen met meerdere mensen op één scherm tellen niet mee. De grootte van je inzet geeft geen extra XP.'),
            button('Gegevens en back-up','',()=>backupPage(app,page,()=>club(app,page))))
    } else if(tab==='Badges') {
        body.append(el('h3',earned(p).length+' van '+badges.length+' verdiend'))
        const grid=el('div','','badgeGrid')
        badges.forEach(([name,description,test],i)=>{
            const ok=test(p)
            const item=el('div','',ok?'achieved':'')
            item.append(icon(ok?['cup','star','free','sprint','boss'][i%5]:'lock'),el('b',name),el('small',description))
            grid.append(item)
        })
        body.append(grid)
    } else if(tab==='Quotes') {
        body.append(el('h3',p.album.length+' van '+quotes.length+' gehoord'),meter(p.album.length,quotes.length,'Quotealbum'))
        const search=el('input')
        search.type='search'
        search.placeholder='Zoek een quote'
        search.setAttribute('aria-label',search.placeholder)
        const list=el('div','','album')
        let favorites=false
        const filter=labeled('','star','mini',()=>{
            favorites=!favorites
            show()
        })
        function show() {
            filter.setAttribute('aria-pressed',favorites)
            filter.replaceChildren(icon('star'),String(p.favorites.length))
            filter.setAttribute('aria-label','Alleen favorieten · '+p.favorites.length)
            const found=(favorites?p.favorites:p.album).filter(q=>q.toLowerCase().includes(search.value.trim().toLowerCase())).reverse()
            list.replaceChildren(...found.map(text=>{
                const liked=p.favorites.includes(text)
                const b=button(text,'quote',()=>{
                    favorite(p,text)
                    app.settings()
                    show()
                    if(!favorites) Array.from(list.children).find(other=>other.textContent===text)?.focus({preventScroll:true})
                })
                b.setAttribute('aria-pressed',liked)
                b.prepend(icon('star'))
                return b
            }))
            if(!found.length) list.append(el('p',favorites?'Geen favorieten gevonden.':'Geen quotes gevonden.'))
        }
        search.oninput=show
        show()
        body.append(el('small','Tik op de robot voor een quote. Tik op zijn tekstballon of op een quote hieronder om een favoriet te bewaren.'),row(search,filter),list)
    } else {
        body.append(el('h3','Laatste 30 rondes'))
        if(!p.history.length) body.append(el('p','Na je eerste ronde kun je hier per kaart terugkijken.'))
        for(const r of p.history) {
            const btn=button('','history',()=>recap(app,page,r,()=>club(app,page,tab)))
            const item=el('div')
            item.append(el('b',modes[r.kind]+' · '+r.label),el('small',r.date+' · Inzet '+fmt(r.bet)))
            btn.append(item,el('strong',delta(r.net),'net '+(r.net>0?'plus':r.net<0?'minus':'')),icon('play'))
            body.append(btn)
        }
    }
}

function backupPage(app,page,back) {
    const body=page('Mijn gegevens',back)
    body.append(el('p','Je saldo en voortgang staan in deze browser. Je back-up bevat je solocoins, instellingen, cijfers, badges, toursterren en quotes. Onderbroken partijen blijven op dit apparaat. Een lopende solo-inzet telt in de back-up mee bij je saldo.'))
    body.append(button('Back-up downloaden','gold',()=>{
        const url=URL.createObjectURL(new Blob([backup(app.profile)],{type:'application/json'}))
        const a=el('a')
        a.href=url
        a.download='blackjack-'+app.profile.day.date+'.json'
        a.click()
        setTimeout(()=>URL.revokeObjectURL(url),2000)
    }))
    if(app.mode!=='solo' || app.run.kind!=='free' || app.state.phase!=='bet' || resume('free')) {
        body.append(el('small','Terugzetten kan aan het begin van een ronde in Vrij spel.'))
        return
    }
    const input=el('input')
    input.type='file'
    input.accept='application/json,.json'
    input.setAttribute('aria-label','Kies een back-upbestand')
    const feedback=el('div')
    feedback.setAttribute('role','status')
    input.onchange=async()=>{
        feedback.replaceChildren()
        const file=input.files[0]
        if(!file) return
        try {
            if(file.size>300000) throw Error()
            const data=parseBackup(await file.text())
            feedback.append(el('p','Dit vervangt jouw lokale profiel en '+fmt(balance())+' coins door een profiel met '+fmt(data.profile.xp)+' XP en '+fmt(data.money)+' coins.'),
                button('Profiel en saldo vervangen','violet',()=>app.replaceProfile(data.profile,data.money)))
        } catch {feedback.textContent='Geen geldige back-up van Brainrot Blackjack.'}
    }
    body.append(el('h3','Back-up terugzetten'),input,feedback)
}

export function settings(app,page,tab='Tafel') {
    const body=page('Opties',null,'settings')
    const profile=app.profile,s=profile.settings
    body.append(tabs(['Tafel','Kaarten','Spel'],tab,name=>settings(app,page,name)))
    if(tab==='Spel') {
        const speed=options([['normal','Normaal'],['fast','Snel'],['off','Uit']],s.speed,v=>{
            s.speed=v;app.settings()
        },'Animaties')
        body.append(row(el('b','Animaties'),speed),el('small','Minder beweging op je apparaat gaat altijd voor.'))
        for(const [key,label] of [['color','Vier kaartkleuren'],['showQuotes','Tekstballon van de robot'],['keys','Sneltoetsen']]) {
            const check=el('input')
            check.type='checkbox'
            check.checked=s[key]
            check.onchange=()=>{s[key]=check.checked;app.settings()}
            const field=el('label','','toggle')
            field.append(label,check)
            body.append(field)
        }
        body.append(button('Besturing en spelregels','',app.menus().rules),button('Gegevens en back-up','',()=>backupPage(app,page,()=>settings(app,page,'Spel'))),offlineControls())
        return
    }
    const table=tab==='Tafel'
    body.append(el('p',table?'Kies je speelveld. De tour en Boss Rush hebben hun eigen landschappen.':'Kies de achterkant van de kaarten.'))
    const grid=el('div','','shop')
    body.append(grid)
    for(const item of table?themes:backs) {
        const key=table?'theme':'back'
        const id=table?item.theme:item.id
        const ok=unlocked(profile,item)
        const b=button('','skin',()=>{
            s[key]=id
            app.settings()
            for(const other of grid.children) other.setAttribute('aria-pressed',other===b)
        })
        b.disabled=!ok
        b.setAttribute('aria-pressed',s[key]===id)
        if(table) {
            const sky=el('canvas')
            b.append(sky)
            requestAnimationFrame(()=>scenery(sky,id))
        } else {
            const preview=card(null)
            preview.dataset.back=id
            b.append(preview)
        }
        b.append(el('b',item.name))
        if(!ok) {
            const how=item.goal || 'Level '+item.level+(table?' of tour '+(themes.indexOf(item)*3):'')
            b.append(el('small',how))
        }
        grid.append(b)
    }
}
