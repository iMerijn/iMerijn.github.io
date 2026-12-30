import {variants,player,points,rank,activeHand,actions,score,stakes,validStack,chipCounts} from './table.js'
import {modes,places,tour,bosses,seriesRules,objectives,today} from './challenges.js'
import {bots} from './competition.js'
import {checkDate,tourCount,starCount} from './profile.js'
import {get,resume} from './storage.js'
import {variantOptions,lengths} from './social.js'
import {scenery,bossArt} from './art.js'
import {club,settings,rewards} from './club.js'
import {openSprint} from './sprint.js'
import {coach} from './coach.js'
import {openTrio,savedTrio} from './trio-game.js'
import {openStacks,savedStacks} from './stack-game.js'
import {lessons,lessonOptions,lessonStep} from './training.js'
import {$,el,button,icon,meter,row,fmt,delta,options,starRow,labeled,copy} from './ui.js'

const code=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n%32]).join('')
const link=hash=>location.origin+location.pathname+'#'+hash

function text(value) {return el('p',value)}
function heading(value) {return el('h3',value)}
function hint(value) {return el('small',value)}
function note(value) {return el('div',value,'callout')}
function tile(kind,title,sub,fn) {
    const b=button('','tile',fn)
    b.dataset.kind=kind
    const name=el('span')
    name.append(el('b',title),hint(sub))
    b.append(icon(kind),name,icon('play'))
    return b
}
function art(index) {
    const canvas=el('canvas')
    bossArt(canvas,index)
    return canvas
}
function shareButton(label,value) {
    const b=button(label,'',()=>copy(value,b))
    return b
}

export function createMenus(app) {
    const panel=$('panel')
    const close=()=>panel.close()
    function page(title,back=null,cls='') {
        if($('together').open) $('together').close()
        $('panelTitle').textContent=title
        $('back').hidden=!back
        $('back').onclick=back
        const body=$('body')
        body.replaceChildren()
        body.className=cls
        if(!panel.open) panel.showModal()
        body.scrollTop=0
        $('panelTitle').focus({preventScroll:true})
        return body
    }

    function confirm(title,description,ok,fn,back) {
        const body=page(title,back)
        body.append(text(description),button(ok,'gold',fn),button('Annuleren','',back||close))
    }

    function startOrResume(body,kind,label,start,back) {
        const saved=resume(kind)
        const display=saved?'Opnieuw beginnen':label
        if(saved) body.append(labeled('Hervat ronde '+saved.table.round,'play','gold',()=>app.restore(kind)))
        body.append(button(display,saved?'':'gold',()=>saved?
            confirm('Opnieuw beginnen?','Je vervangt de bewaarde partij van '+modes[kind]+'. Je records blijven staan.',display,start,back):start()))
    }

    function showModes() {
        checkDate(app.profile)
        const p=app.profile
        const body=page('Spelstanden',null,'modeList')
        const grid=el('div','','modeGrid')
        const entries=[
            ['free','Stapel fiches en kies uit vier tafelregels.',freeMenu],
            ['tour','Los 18 puzzels op. Je hebt '+starCount(p)+'/54 sterren.',()=>showTour()],
            ['daily','Vijf handen, voor iedereen gelijk. Elke dag nieuw.',daily],
            ['boss','Versla zes eindbazen met Ruil en Schild.',boss],
            ['cup','Versla de bots of strijd met vrienden om de beker.',cup],
            ['party','Met 2 tot 4 online of op één scherm.',app.friends],
            ['duel','Speel dezelfde vijf handen via een link, op je eigen tijd.',()=>duel()],
            ['sprint','Maak zo vaak mogelijk 21 in 60 seconden.',sprint],
            ['trio','Verdeel de kaarten in groepjes van 21. Drie nieuwe puzzels per dag.',trio],
            ['stacks','Vier stapels, 52 kaarten. Kies vrij spel of de Dagstapel.',stacks],
            ['practice','Kies je eigen kaarten en probeer elke zet.',()=>practice()]
        ]
        for(const [kind,sub,fn] of entries) {
            const b=tile(kind,modes[kind],sub,fn)
            if(kind==='trio'?savedTrio():kind==='stacks'?savedStacks():resume(kind)) b.classList.add('saved')
            grid.append(b)
        }
        body.append(grid,hint('Een gele stip betekent dat je een partij kunt hervatten. Alleen Vrij spel gebruikt je vaste solosaldo.'))
    }

    function freeMenu() {
        const body=page('Vrij spel',showModes)
        if(resume('free')) {
            body.append(text('Je hebt nog een hand op tafel. Na deze ronde kun je andere tafelregels kiezen.'),
                button('Hervat de hand','gold',()=>app.restore('free')))
            return
        }
        body.append(text('Kies de tafelregels voor je volgende ronde. Je saldo blijft gelijk.'))
        for(const [id,v] of Object.entries(variants)) {
            const b=tile('free',v.name,v.description,()=>app.free(id))
            if(id===get('variant','classic')) b.classList.add('selected')
            body.append(b)
        }
    }

    function showTour(focus) {
        const body=page('De tour',showModes,'tour')
        const p=app.profile
        const saved=resume('tour')
        const at=focus??saved?.run.index??p.stars.findIndex(n=>!n)
        const world=at<0?5:Math.floor(at/3)
        const current=places[world]
        const image=el('canvas')
        const hero=el('div','','place')
        hero.append(image,el('b',current.name),el('span',tourCount(p)+'/18 levels · '+starCount(p)+'/54 ★'))
        const nav=el('div','','worlds')
        places.forEach((place,i)=>{
            const b=button(i+1,'',()=>showTour(i*3))
            b.setAttribute('aria-label','Wereld '+(i+1)+' · '+place.name)
            b.setAttribute('aria-pressed',i===world)
            if(p.stars[i*3+2]) b.classList.add('complete')
            nav.append(b)
        })
        body.append(hero,nav)
        requestAnimationFrame(()=>scenery(image,current.theme))
        for(const stage of tour.slice(world*3,world*3+3)) {
            const i=stage.index
            const lock=i>0 && !p.stars[i-1]
            const b=tile(lock?'lock':'tour',(i+1)+'. '+stage.title,objectives[stage.goal],()=>{
                if(saved?.run.index===i) return app.restore('tour')
                if(saved && saved.table.phase!=='bet') {
                    return confirm('Ander level?','Je vervangt de onderbroken hand van level '+(saved.run.index+1)+'. Je beste scores blijven staan.',
                        'Start level '+(i+1),()=>app.start('tour',{index:i}),()=>showTour(i))
                }
                app.start('tour',{index:i})
            })
            b.disabled=lock
            b.lastChild.replaceWith(starRow(p.stars[i]))
            b.classList.add('stage')
            if(saved?.run.index===i) b.classList.add('saved')
            body.append(b)
        }
        body.append(hint('Haal het doel om het volgende level te openen. Je verdient extra sterren met het bonusdoel en door zonder hint te spelen. Je beste resultaat blijft staan.'))
        if(p.stars[world*3+2] && world<5) body.append(button('Naar '+places[world+1].name,'gold',()=>showTour((world+1)*3)))
        if(world===5 && p.stars[17]) body.append(button('Eindresultaat','gold',tourResult))
    }

    function tourResult() {
        const body=page('Tour uitgespeeld!',()=>showTour(17),'tourResult')
        const p=app.profile,n=starCount(p)
        const trophy=icon('cup')
        body.append(trophy,el('div',n+' / 54 sterren','bigScore'),
            text(n===54?'Volle score! Je hebt in alle zes werelden elk bonusdoel gehaald zonder hint.':
                'Je hebt alle 18 levels gehaald. Verbeter een wereld om de laatste sterren te pakken.'))
        const worlds=el('div','','shop')
        for(const [i,place] of places.entries()) {
            const count=p.stars.slice(i*3,i*3+3).reduce((a,b)=>a+b,0)
            const b=button('','skin',()=>showTour(i*3))
            const sky=el('canvas')
            b.append(sky,el('b',place.name),el('strong',count+' / 9 ★'))
            worlds.append(b)
            requestAnimationFrame(()=>scenery(sky,place.theme))
        }
        body.append(worlds,shareButton('Kopieer score en link','Brainrot Blackjack · 18 levels · '+n+'/54 sterren! '+link('tour')))
        const next=p.stars.findIndex(s=>s<3)
        if(next>=0) body.append(button('Verbeter level '+(next+1),'violet',()=>showTour(next)))
        body.append(button('Terug naar vrij spel','gold',()=>app.free()))
    }

    function tourHint() {
        const {run}=app
        const stage=tour[run.index]
        const body=page(stage.title,()=>showTour(run.index))
        const v=variants[stage.variant]
        body.append(note('Doel · '+objectives[stage.goal]),heading('Bonusster'),text(objectives[stage.bonus]),heading(v.name),text(v.description))
        if(run.hintUsed || run.complete) body.append(note(stage.hint))
        else {
            const help=button('Toon hint','',()=>{
                app.hint()
                help.replaceWith(note(stage.hint))
            })
            body.append(hint('Gebruik je een hint? Dan kun je deze poging maximaal twee sterren halen.'),help)
        }
        body.append(button('Terug naar de tafel','gold',close))
    }

    function seriesOverview(body,kind,key) {
        const saved=resume(kind)
        const list=el('div','','series')
        seriesRules.forEach((id,i)=>{
            const net=key && saved?.run.key!==key?undefined:saved?.run.results[i]
            const item=row(el('span',(i+1)+' · '+variants[id].name),el('b',net===undefined?'–':delta(net),net<0?'minus':''))
            list.append(item)
        })
        body.append(list,hint('Je start met 1.000 aparte coins en zet steeds 50 in. Na vijf rondes telt je eindsaldo. Iedereen krijgt per ronde dezelfde kaartvolgorde.'))
    }
    function daily() {
        checkDate(app.profile)
        const body=page('Dagdeal',showModes)
        const day=app.profile.day
        body.append(note(day.best===null?'Nog geen score vandaag':'Beste score vandaag · '+fmt(day.best)),text('De vijf handen van '+today().split('-').reverse().join('-')+'. Om middernacht in Nederland komt er een nieuwe serie.'))
        if(day.best!==null) {
            const marks=day.results.map(n=>n>0?'🟩':n<0?'🟥':'🟨').join('')
            body.append(shareButton('Kopieer beste score en link','Dagdeal '+day.date+' · '+day.best+' coins · '+marks+' '+link('dagdeal')))
        }
        seriesOverview(body,'daily')
        startOrResume(body,'daily','Start de Dagdeal',()=>app.start('daily'),daily)
    }

    function duel(key='',target=null) {
        const saved=resume('duel')
        const selected=key || saved?.run.key || code()
        const body=page('Vriendenduel',showModes)
        body.append(text('Deel de link met een vriend. Speel wanneer het uitkomt en vergelijk daarna je eindscore. Je hebt geen online tafel nodig.'),
            note('Duelcode · '+selected+(target!==null?' · Te kloppen '+fmt(target):'')))
        if(saved && saved.run.key!==selected) body.append(hint('Je hebt nog een duel met code '+saved.run.key+'. Hervatten opent dat duel.'))
        const field=el('input')
        field.placeholder='Andere duelcode'
        field.setAttribute('aria-label','Duelcode')
        field.maxLength=6
        const go=button('Open','mini',()=>{
            const value=field.value.trim().toUpperCase()
            if(/^[A-Z2-9]{6}$/.test(value)) duel(value)
            else {field.setCustomValidity('Gebruik zes letters of cijfers van 2 t/m 9.');field.reportValidity()}
        })
        field.oninput=()=>field.setCustomValidity('')
        body.append(row(field,go),shareButton('Kopieer duellink',link('duel-'+selected)),button('Maak nieuwe code','',()=>duel(code())))
        seriesOverview(body,'duel',selected)
        startOrResume(body,'duel','Speel dit duel',()=>app.start('duel',{key:selected,target}),()=>duel(selected,target))
    }

    function boss() {
        const body=page('Boss Rush',showModes)
        body.append(text('Versla ze alle zes met zes levens. Per baas mag je één keer je laatste kaart ruilen en één keer alle schade van een ronde blokkeren. Na elke baas krijg je twee levens terug, tot maximaal zes.'))
        const list=el('div','','roster')
        bosses.forEach((b,i)=>{
            const info=el('div')
            info.append(el('b',b.name+' · '+b.hp+' ♥'),hint(b.perk))
            list.append(row(art(i),info))
        })
        body.append(list)
        startOrResume(body,'boss','Naar de arena',()=>app.start('boss'),boss)
    }

    function startCup(seats,rules) {
        const begin=()=>app.local(seats,rules)
        if(resume('cup')) confirm('Nieuwe beker?','Je vervangt de onderbroken beker tegen bots.','Start nieuwe beker',begin,cup)
        else begin()
    }
    function cup() {
        const body=page('Bekertoernooi',showModes)
        const selected=new Set(bots.map(b=>b.id))
        const rules={rounds:5,variant:'classic'}
        const begin=button('Start tegen de bots','gold',()=>{
            const seats=[player(1,get('name','')||'Jij')]
            for(const bot of bots) if(selected.has(bot.id)) seats.push(player(seats.length+1,bot.name,1000,bot.id))
            startCup(seats,rules)
        })
        body.append(text('Iedereen krijgt 1.000 coins. De beker eindigt na de laatste ronde of zodra iemand op nul staat. Het hoogste saldo wint. Bij gelijke stand telt het aantal gewonnen rondes.'))
        if(resume('cup')) body.append(button('Hervat mijn beker','violet',()=>app.restore('cup')))
        body.append(row(options(lengths,5,n=>rules.rounds=Number(n),'Aantal rondes'),
            options(variantOptions,'classic',v=>rules.variant=v,'Tafelregels')),heading('Kies je tegenstanders'))
        for(const bot of bots) {
            const field=el('label','','toggle')
            const check=el('input')
            check.type='checkbox'
            check.checked=true
            check.onchange=()=>{
                if(check.checked) selected.add(bot.id)
                else selected.delete(bot.id)
                begin.disabled=!selected.size
            }
            const description=el('div')
            description.append(el('b',bot.name),hint(bot.info))
            field.append(description,check)
            body.append(field)
        }
        body.append(begin,button('Met vrienden spelen','',app.friends),hint('Kies in Samen spelen een aantal rondes om een beker voor vrienden te maken.'))
    }

    function practice(last) {
        const body=page('Oefentafel',showModes)
        const fields=last?.opening?.split(' ').slice(0,3)||['8','10','8']
        const ranks=Array.from({length:13},(_,i)=>[rank(i),rank(i)])
        const choices=fields.map((v,i)=>options(ranks,v,x=>fields[i]=x,['Eerste kaart','Open kaart dealer','Tweede kaart'][i]))
        let variant=last?.variant||'classic'
        body.append(tile('practice','Leer spelen in 8 lessen',app.profile.lessons.length+' van 8 afgerond · De robot helpt je bij elke zet.',school),
            text('Kies zelf twee kaarten en de open kaart van de robot. Probeer dezelfde hand opnieuw met een andere zet. Je krijgt geen XP en je saldo blijft gelijk.'),
            heading('Jouw kaarten'),row(choices[0],choices[2]),heading('Dealer en tafelregel'),
            row(choices[1],options(variantOptions,variant,v=>variant=v,'Tafelregels')),heading('Probeer ook'))
        const cases=row()
        for(const [name,values] of [['Zachte 17',['A','8','6']],['Splitsen',['8','10','8']],['Lastige 16',['6','K','10']]]) {
            cases.append(button(name,'mini',()=>values.forEach((v,i)=>choices[i].value=fields[i]=v)))
        }
        body.append(cases,button('Start oefening','gold',()=>app.start('practice',{variant,opening:fields.join(' '),key:code()})))
    }

    function school() {
        const body=page('Leer spelen',()=>practice())
        const done=app.profile.lessons
        body.append(text('Volg het gemarkeerde voorstel of kies zelf. Na de ronde legt de robot de oefening uit. Je speelt zonder inzet.'),
            meter(done.length,lessons.length,'Lessen afgerond'))
        lessons.forEach((lesson,i)=>{
            const yet=!done.includes(i)
            const b=tile(yet?'practice':'star',(i+1)+'. '+lesson.title,lesson.goal,()=>app.start('practice',lessonOptions(i)))
            if(!yet) b.classList.add('learned')
            body.append(b)
        })
    }

    function lessonResult() {
        const i=app.run.lesson
        const complete=lessonStep(i,app.current())?.complete
        const body=page(lessons[i].title,school)
        body.append(note(complete?'Les afgerond · '+app.profile.lessons.length+' van 8':'Je koos een andere route. Dit was het voorbeeld.'),
            text(lessons[i].why),heading('De voorbeeldzetten'))
        for(const [,instruction] of lessons[i].steps) body.append(text(instruction))
        if(complete && i+1<lessons.length) body.append(button('Volgende les','gold',()=>app.start('practice',lessonOptions(i+1))))
        if(complete && app.profile.lessons.length===lessons.length) {
            body.append(note('Alle lessen gehaald! De 18 puzzels van de tour staan voor je klaar.'),
                button('Naar de tour','gold',()=>showTour()))
        }
        body.append(button('Herhaal deze les',complete?'':'gold',()=>app.start('practice',lessonOptions(i))),
            button('Alle lessen','',school),button('Terug naar vrij spel','',()=>app.free()))
    }

    function sprint() {openSprint(app,page,showModes)}
    function trio() {openTrio(page,showModes)}
    function stacks() {openStacks(app,page,showModes)}
    function dayStack() {openStacks(app,page,showModes,true)}
    function result() {
        const {run:r}=app
        const body=page(modes[r.kind],showModes)
        if(r.kind==='boss') {
            const cleared=r.index+Number(!r.enemy)
            body.append(art(r.index),heading(r.hp?'Eindbaas 404 verslagen!':'Tot hier, held.'),note(cleared+' van 6 verslagen · '+r.round+' rondes'),
                shareButton('Kopieer resultaat','Boss Rush · '+cleared+'/6 bazen in '+r.round+' rondes! '+link('bossrush')),
                button('Nieuwe poging','gold',()=>app.start('boss')))
        } else {
            const daily=r.kind==='daily'
            body.append(el('div',fmt(r.balance)+' coins','bigScore'),note((daily?'Dagdeal ':'Duel ')+r.key))
            if(!daily && r.target!=null) body.append(heading(r.balance===r.target?'Gelijkspel!':r.balance>r.target?'Je klopt de score!':'Te kloppen · '+fmt(r.target)))
            const list=el('div','','series')
            r.results.forEach((n,i)=>list.append(row(el('span',(i+1)+' · '+variants[seriesRules[i]].name),el('b',delta(n),n<0?'minus':''))))
            body.append(list)
            const hash=daily?'dagdeal':'duel-'+r.key+'-'+r.balance
            const summary=modes[r.kind]+' '+r.key+' · '+r.balance+' coins · '+r.results.map(n=>n>0?'🟩':n<0?'🟥':'🟨').join('')
            body.append(shareButton('Kopieer score en link',summary+' '+link(hash)),
                button('Speel opnieuw','gold',()=>app.start(r.kind,daily?{}:{key:r.key,target:r.target})))
            if(daily) {
                const games=el('a','Andere dagspellen','btn')
                games.href='/games/'
                body.append(games)
            }
        }
        body.append(button('Terug naar vrij spel','',()=>app.free()))
    }

    function details() {
        const {state,run}=app
        const p=app.current()
        const trial=state.phase==='play' && (run.kind==='free' || run.kind==='practice')
        const body=page(trial?'Kaartcoach':modes[run.kind])
        const v=variants[state.rules.variant]
        if(run.lesson!==undefined) {
            const lesson=lessons[run.lesson]
            if(!trial) body.append(heading(lesson.title),text(lesson.goal))
            body.append(note(lessonStep(run.lesson,p)?.message||'Je kunt zelf verder spelen en de les daarna herhalen.'))
        }
        if(run.kind==='boss') {
            const b=bosses[run.index]
            body.append(row(art(run.index),heading(b.name+' · '+run.enemy+' ♥')),note(b.perk),
                text('Je hebt '+run.hp+' van 6 levens. Gewone winst of verlies doet één schade, blackjack en Dubbel doen twee. Bij een split telt het gezamenlijke resultaat.'),
                text('Ruil vervangt je laatste kaart. Schild blokkeert alle schade voor deze ronde. Beide zijn direct verbruikt na gebruik en komen terug bij de volgende baas.'))
        }
        if(trial) {
            coach(body,state,p,close)
            body.append(hint(v.name+' · '+v.description))
            const moves=actions(state,p)
            if(moves.includes('split')) body.append(hint('Je kunt splitsen. Beide handen krijgen een eigen inzet.'))
            if(moves.includes('double')) body.append(hint('Bij Dubbel krijg je precies één extra kaart.'))
            return
        }
        body.append(heading(v.name),text(v.description))
        if(state.phase==='play') {
            const hand=activeHand(state,p)
            const count=points(hand.cards)
            const explanation=count.soft?'De aas telt voor 11. Hij kan nog terug naar 1.':'De volgende kaart telt voor zijn waarde. Een aas telt voor 1 of 11.'
            body.append(note('Jij · '+count.total+'   /   Dealer · '+score(state.dealer)),text(explanation))
            const moves=actions(state,p)
            if(moves.includes('split')) body.append(text('Je kunt splitsen. Beide handen krijgen een eigen inzet.'))
            if(moves.includes('double')) body.append(text('Bij Dubbel krijg je precies één extra kaart.'))
        }
        if(['daily','duel'].includes(run.kind)) {
            body.append(heading('Verloop'),text('Vijf rondes met 50 coins per ronde. Dubbel en Splits kosten extra.'))
            run.results.forEach((n,i)=>body.append(row(el('span','Ronde '+(i+1)),el('b',delta(n)))))
        }
        if(run.kind==='free' && state.phase==='bet') body.append(button('Wissel tafelregel','',freeMenu))
        body.append(button('Verder spelen','gold',close))
    }

    function fold() {
        const snapshot=app.state
        const amount=activeHand(snapshot,app.current()).bet
        const explanation=app.run.kind==='practice'?'Je stopt deze oefenhand. Bij een gewone inzet zou je de helft terugkrijgen.':
            'Je stopt deze hand en krijgt '+fmt(Math.floor(amount/2))+' van je '+fmt(amount)+' coins terug.'
        confirm('Opgeven?',explanation,'Geef op',()=>{
            close()
            if(snapshot===app.state) app.act('surrender')
        })
    }

    function stake(selected,p,apply) {
        const body=page('Stapel fiches',null,'stake')
        const field=el('input')
        field.inputMode='numeric'
        field.maxLength=16
        field.value=selected||''
        field.placeholder='Bijvoorbeeld 600'
        field.setAttribute('aria-label','Inzet in nepcoins')
        const preview=note('')
        preview.setAttribute('role','status')
        const submit=button('Leg fiches klaar','gold',()=>{
            apply(Number(field.value))
            close()
        })
        function update() {
            const n=Number(field.value)
            const valid=/^\d+$/.test(field.value) && validStack(n,p.money)
            submit.disabled=!valid
            if(!valid) {
                preview.textContent=n>p.money?'Je hebt '+fmt(p.money)+' coins.':'Kies een veelvoud van 10 of je hele saldo.'
                return
            }
            const {counts,remainder}=chipCounts([n])
            const pieces=counts.flatMap((count,i)=>count?[fmt(count)+' × '+stakes[i]]:[]).reverse()
            if(remainder) pieces.push(remainder+' losse coins')
            preview.textContent=pieces.join(' + ')+' = '+fmt(n)
        }
        function preset(n) {field.value=n||'';update()}
        const choices=row(button('Helft','mini',()=>preset(Math.floor(p.money/20)*10)),
            button('+250','mini',()=>preset(Math.min(p.money,(Number(field.value)||0)+250))),
            button('Max','mini',()=>preset(p.money)))
        choices.firstChild.disabled=p.money<20
        field.oninput=update
        field.onkeydown=e=>{
            if(e.key==='Enter') {e.preventDefault();submit.click()}
        }
        body.append(text('Saldo · '+fmt(p.money)+' nepcoins'),field,choices,preview,submit,
            hint('Pas na '+(app.mode==='solo'?'Deal':'Zet in')+' is je inzet definitief. Je kunt eerst nog fiches toevoegen of de stapel wissen.'))
        update()
        field.focus()
        field.select()
    }

    function pause() {
        const body=page('Spelmenu')
        body.append(button('Verder spelen','gold',close))
        if(app.mode==='solo') {
            body.append(button('Spelstanden','violet',showModes))
            if(app.run.kind==='tour') body.append(button('Bekijk de tour','',()=>showTour(app.run.index)))
            if(app.run.kind==='practice') body.append(button('Alle lessen','',school))
        } else body.append(button('Bekijk tafel','',app.friends))
        body.append(button('Mijn club','',()=>club(app,page)),button('Opties','',()=>settings(app,page)),button('Spelregels','',rules))
        if(app.mode==='solo' && app.run.kind!=='free') body.append(button('Terug naar vrij spel','',()=>app.free()))
        if(app.online()) body.append(hint('De online tafel speelt door zolang dit menu open is.'))
        else if(app.mode==='solo' && app.run.kind!=='practice') body.append(hint('Je onderbroken partij blijft op dit apparaat staan.'))
        const games=el('a','Alle games','btn')
        games.href='/games/'
        if(app.mode==='solo') body.append(games)
        const link=el('a','Naar overzicht','btn')
        link.href='/overzicht/'
        body.append(link)
    }

    function rules() {
        const body=page('Spelregels')
        body.append(text('Kom dichter bij 21 dan de robot. Ga je erboven, dan verlies je meteen, ook als de robot daarna bust gaat. Een aas is 1 of 11, plaatjes zijn 10.'),
            note('Huidige tafel · '+variants[app.state.rules.variant].name+'. '+variants[app.state.rules.variant].description))
        if(app.mode==='solo') body.append(labeled('Leer spelen in 8 lessen','practice','violet',school))
        const groups=[
            ['Fiches en nepcoins','Tik meerdere keren op fiches om te stapelen. Tik op het bedrag om zelf een inzet in te vullen. Met de pijl neem je één stap terug. Vorige herhaalt de begininzet en Max zet je hele saldo klaar. Alleen Deal of Zet in bevestigt. Onder 10 coins kun je in vrij spel gratis aanvullen.'],
            ['Kaart, Pas en Dubbel','Kaart voegt één kaart toe. Met Pas stop je. Dubbel kost je inzet nog een keer en geeft precies één kaart. Dat kan met je eerste twee kaarten, ook na een split, als je saldo voldoende is.'],
            ['Splits en Opgeven','Splits twee gelijke kaartwaarden één keer tegen een extra inzet. Speel eerst hand 1, daarna hand 2. Gesplitste azen krijgen elk één kaart. Bij Opgeven krijg je de helft van de eerste inzet terug, afgerond naar beneden. Dit kan alleen vóór je eerste actie en niet in de tour of Boss Rush.'],
            ['Kaartcoach','Tik tijdens Vrij spel of Oefenen op Coach of druk op C. Probeer kaarten, kijk hoe je totaal verandert en neem een stap terug. Na het sluiten speel je met je oorspronkelijke hand.'],
            ['Uitslag','Winst levert je inzet als winst op. Blackjack is een aas met een tien of plaatje als eerste twee kaarten en betaalt 3 op 2, naar boven afgerond. Een 21 na splitsen telt als gewone 21. Bij gelijkspel krijg je de inzet terug.'],
            ['Varianten',Object.values(variants).map(v=>v.name+'. '+v.description).join(' ')],
            ['Samen spelen','Speel vrij of kies 3, 5, 10 of 15 rondes voor een beker. Zodra iemand na uitbetaling op nul staat, eindigt de beker ook. Meeste coins wint, daarna tellen gewonnen rondes. Bij een gelijke stand deel je de beker.'],
            ['Sneltoetsen','1–5 fiches • I inzet invullen • Backspace terug • Delete wissen • V vorige • A max • Enter delen buiten knoppen. C kaartcoach bij Vrij spel en Oefenen • K kaart • P pas • D dubbel • S splits • O opgeven • R ruil • B schild • N volgende • M geluid • H hulp.'],
            ['Account en privacy','Je speelt uitsluitend met nepcoins. Profiel, onderbroken solopartijen en solobeker staan lokaal. Bij online spelen ziet de host de tafel en het deck. Gebruik een bijnaam en deel de link alleen met vrienden.']
        ]
        for(const [title,description] of groups) {
            const details=el('details')
            details.append(el('summary',title),text(description))
            body.append(details)
        }
        body.append(button('Begrepen!','gold',close))
    }
    return {modes:showModes,tour:showTour,daily,duel,sprint,trio,stacks,dayStack,boss,cup,practice,school,lessonResult,tourHint,tourResult,result,details,fold,stake,pause,rules,startCup,
        club:()=>club(app,page),settings:()=>settings(app,page),rewards:()=>rewards(app,page)}
}
