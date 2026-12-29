import {score} from './table.js'
import {sprintQuestion,retryQuestion,explainSprint} from './challenges.js'
import {recordSprint,trackRewards} from './profile.js'
import {tone} from './sound.js'
import {$,el,button,card,meter,row,copy,labeled} from './ui.js'

export function openSprint(app,page,back) {
    const body=page('21 Sprint',back,'sprint')
    const panel=$('panel')
    const intro=()=>{
        body.replaceChildren()
        const example=row(card(5),card(8),card(18))
        example.className='example'
        body.append(example,el('h3','Welke kaart maakt 21?'),
            el('p','Tik op de juiste kaart of gebruik 1, 2 en 3. Je hebt 60 seconden. Een goed antwoord levert 10 punten op, plus één voor elk vorig goed antwoord op rij, tot 10 extra.'),
            el('p','Bij een fout begint je reeks opnieuw. Na afloop kun je gemiste handen nog eens proberen, zonder klok of punten.'),
            el('div','Record · '+app.profile.sprint.best+' punten','callout'),
            labeled('Start 60 seconden','sprint','gold',()=>start(false)),
            button('Oefen zonder klok','',()=>start(true)))
    }
    function start(practice,retry=null) {
        const mistakes=[]
        body.scrollTop=0
        const result={score:0,correct:0,combo:0}
        let deadline=performance.now()+60000,remaining=60000,combo=0,picked=0
        let question,paused=false,locked=false,tick,wait,ended=false
        const scoreLabel=el('b')
        const time=el('strong',retry?'Herkansing':practice?'Oefenen':'60 s')
        const countdown=meter(60,60,'Resterende seconden')
        countdown.hidden=practice
        const deck=el('div','','sprintCards')
        const choices=el('div','','answers')
        const info=el('div','','sprintHint')
        info.setAttribute('role','status')
        const pause=button(practice?'Stop oefenen':'Pauze','',()=>practice?end():toggle())
        const field=el('div')
        const veil=el('div')
        veil.hidden=true
        veil.append(el('h3','Sprint gepauzeerd'),button('Verder','gold',toggle),button('Stop sprint','',()=>{cleanup();intro()}))
        field.append(deck,el('h3','Maak precies 21'),choices,info,pause)
        body.replaceChildren(row(scoreLabel,time),countdown,field,veil)
        function update() {
            if(!panel.open || !body.contains(field)) return cleanup()
            if(ended || paused || practice) return
            remaining=Math.max(0,deadline-performance.now())
            time.textContent=Math.ceil(remaining/1000)+' s'
            countdown.value=remaining/1000
            if(!remaining) end()
        }
        function toggle() {
            if(ended || practice) return
            if(!paused) update()
            if(ended) return
            paused=!paused
            veil.hidden=!paused
            field.hidden=paused
            if(!paused) {
                deadline=performance.now()+remaining
                if(locked) draw()
            }
        }
        function draw() {
            if(ended || paused) return
            clearTimeout(wait)
            locked=false
            if(retry && picked===retry.length) return end()
            question=retry?retryQuestion(retry[picked]):sprintQuestion()
            scoreLabel.textContent=retry?'Hand '+(picked+1)+' / '+retry.length:
                practice?result.correct+' goed':result.score+' punten · '+combo+' op rij'
            deck.replaceChildren(...question.cards.map(card))
            choices.replaceChildren(...question.options.map((c,i)=>{
                const node=button('','answer',()=>answer(i))
                node.append(card(c),el('span',i+1))
                return node
            }))
            info.textContent=practice?'Je hebt '+score(question.cards)+' punten.':
                app.profile.settings.keys?'Kies 1, 2 of 3':'Kies je kaart'
        }
        function answer(i) {
            if(locked || paused || ended) return
            update()
            if(ended) return
            locked=true
            picked++
            const {correct,chosen,tip}=explainSprint(question,i)
            const good=i===correct
            if(!good) mistakes.push(question)
            combo=good?combo+1:0
            if(good) {
                result.correct++
                result.combo=Math.max(combo,result.combo)
                result.score+=10+Math.min(10,combo-1)
            }
            tone(good?500:250,.12,good?860:140)
            choices.children[correct].classList.add('correct')
            if(!good) choices.children[i].classList.add('wrong')
            info.textContent=practice?tip:good?'Precies 21!':chosen+' punten. Kaart '+(correct+1)+' maakt 21.'
            if(practice) {
                pause.hidden=picked===retry?.length
                const next=button(picked===retry?.length?'Bekijk resultaat':'Volgende','mini',draw)
                info.append(next)
                next.focus({preventScroll:true})
            }
            else wait=setTimeout(draw,good?270:670)
        }
        function keyboard(e) {
            if(!panel.open || !body.contains(field)) return cleanup()
            if(!app.profile.settings.keys || e.repeat || e.isComposing || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
            if(['1','2','3'].includes(e.key)) {
                e.preventDefault()
                answer(Number(e.key)-1)
            } else if(e.key.toLowerCase()==='p' && !practice) {
                e.preventDefault()
                toggle()
            }
        }
        function visible() {if(document.hidden && !paused) toggle()}
        function cleanup() {
            ended=true
            clearInterval(tick)
            clearTimeout(wait)
            document.removeEventListener('keydown',keyboard)
            document.removeEventListener('visibilitychange',visible)
            panel.removeEventListener('close',cleanup)
        }
        function end() {
            if(ended) return
            cleanup()
            body.scrollTop=0
            const prize=practice?null:trackRewards(app.profile,()=>recordSprint(app.profile,result))
            if(prize) app.settings()
            body.replaceChildren(el('h3',retry?'Herkansing afgerond':practice?'Klaar met oefenen':prize.best?'Nieuw record!':'Tijd is om'),
                el('div',practice?result.correct+' goed':result.score+' punten','bigScore'),
                el('p',result.correct+' van de '+picked+' goed · '+result.combo+' op rij'))
            if(prize) {
                body.append(el('p','+'+prize.xp+' XP · Record '+app.profile.sprint.best))
                if(prize.badges.length) body.append(el('p','Badges · '+prize.badges.join(', '),'callout'))
                if(prize.items.length) body.append(el('p','Vrijgespeeld · '+prize.items.map(i=>i.name).join(', ')))
                if(prize.completed.length) body.append(el('p','Dagmissie · '+prize.completed.join(', ')))
                const share=button('Kopieer score','',()=>copy('21 Sprint · '+result.score+' punten · '+result.combo+' op rij! '+location.origin+location.pathname+'#sprint21',share))
                body.append(share)
            }
            if(retry) {
                const unplayed=retry.slice(picked)
                mistakes.push(...unplayed)
                if(unplayed.length) body.append(el('small',unplayed.length+' nog niet gespeeld'))
                else if(!mistakes.length) body.append(el('div','Alle gemiste handen goedgemaakt!','callout'))
            }
            if(mistakes.length) {
                const title=mistakes.length===1?'Oefen je gemiste hand':'Oefen '+mistakes.length+' gemiste handen'
                body.append(button(title,'violet',()=>start(true,mistakes)),el('small','Zonder tijdslimiet. Je sprintscore blijft staan.'))
            }
            body.append(button(retry?'Nieuwe sprint':'Nog een keer','gold',()=>start(practice && !retry)),button('Naar 21 Sprint','',intro))
        }
        document.addEventListener('keydown',keyboard)
        document.addEventListener('visibilitychange',visible)
        panel.addEventListener('close',cleanup)
        // The back button must also release the clock if the dialog stays open.
        $('back').onclick=()=>{cleanup();back()}
        draw()
        if(!practice) tick=setInterval(update,100)
    }
    intro()
}
