import { HuntView } from './hunt-view.js';
import { pickup } from './objects.js';
import { drawHero } from './cat.js';
import { worlds } from './data.js';
import { icon } from './icons.js';
import { paintTile } from './scenery.js';
import { block, box, ink, line, sparkle } from './pixel.js';
import { fieldWidth, floorY, padAt } from './match.js';
import { monster } from './monsters.js';

const $ = id=>document.getElementById(id);
const colors=['#4affca','#ff9ddd'];

export function preview(canvas,options) {
  const mode=canvas.dataset.preview;
  const c=canvas.getContext('2d');
  if(mode==='cup') {
    // De handvatten, kelk en voet van de beker.
    for(const x of [30,66]) {
      box(c,ink,x,16,19,24,5);
      box(c,'#ffa028',x+2,18,15,20,4);
      box(c,ink,x+5,21,9,13,2);
    }
    block(c,ink,51,43,12,17);
    block(c,'#ffb121',53,43,8,15);
    box(c,ink,38,53,38,13);
    box(c,'#fff269',40,55,34,8);
    box(c,ink,37,10,40,36,7);
    box(c,'#ffac1a',39,12,36,32,6);
    box(c,'#ffe040',39,12,29,30,6);
    block(c,'#fff7b7',39,13,35,4);
    sparkle(c,57,28,'#fff',8);
    sparkle(c,25,11,'#ffec5d',4);
    sparkle(c,88,49,'#ffec5d',5);
  } else if(mode==='hunt') {
    drawHero(c,{dir:1,x:37,y:64,vy:-5},options,0);
    pickup(c,{x:82,y:30,kind:'gem'},0,true);
    sparkle(c,72,17,'#ffffbe',4);
  } else if(mode==='rush') {
    monster(c,{id:Number(canvas.dataset.world??5),hp:4,x:57,y:36,next:2,shots:[]},.3);
  } else if(mode==='race') {
    drawHero(c,{dir:1,x:25,y:68,ground:true,vx:181,gait:1},options,0,true);
    drawHero(c,{dir:1,x:73,y:46,vy:-30},options,0);
    sparkle(c,102,19,'#ffec5d',4);
  } else if(mode==='duel') {
    drawHero(c,{dir:1,x:32,y:62,ground:true,vx:150,gait:1},options,0);
    drawHero(c,{dir:-1,x:82,y:62,ground:true,vx:150,gait:1},options,0,true);
    sparkle(c,57,25,'#ffec5d',4);
  } else {
    drawHero(c,{dir:1,x:59,y:62,vy:-30},options,0);
    for (const [x,y] of [[19,38],[92,22],[78,7]]) sparkle(c,x,y,'#ffea55',3);
  }
}

export class Ring {
  constructor() {
    this.el=$('ring');
    this.c=$('fighters').getContext('2d');
    this.c.imageSmoothingEnabled=false;
    this.pads=Array.from($('pads').children);
    this.feedback=$('ring-feedback');
    this.bar=$('remaining');
  }

  load(match,options,goal=null) {
    this.goal=goal;
    this.m=match;
    this.options=options;
    const world=worlds[match.world ?? (match.duo?3:2)];
    this.hunt=match.hunt?new HuntView(match,options,goal):null;
    this.el.classList.toggle('hunt',!!this.hunt);
    $('round-no').classList.remove('urgent');
    this.el.style.backgroundImage='linear-gradient(#130b3490,#130b3424 60%,#130b34), url(./art/'+world.id+'.webp)';
    this.el.classList.toggle('duo',match.duo);
    if(this.hunt) return this.draw();
    this.floor=paintTile({ x:0,ox:0,w:fieldWidth,kind:'ground' },world);
    this.round=0;
    this.lastState='';
    this.draw();
  }

  updateQuestion() {
    const m=this.m;
    const q=m.question;
    $('round-no').textContent='Ronde '+m.round+(m.duo?' / 12':Number.isFinite(m.limit)?' / '+m.limit:'');
    $('ring-quote').innerHTML='“'+q.lead+'<span>…</span>'+q.tail+'”';
    this.pads.forEach((pad,i)=>{
      pad.textContent=m.answers[i];
      pad.style.setProperty('--chars',Math.max(7,m.answers[i].length));
      pad.className='';
    });
    this.round=m.round;
    this.answered=false;
    this.score();
  }

  score() {
    const m=this.m;
    const score=this.goal?m.right+'/'+this.goal+' goed':m.scores[0]+' pt';
    $('ring-score').innerHTML=m.duo ?
      '<span>1P · '+m.scores[0]+'</span><span>2P · '+m.scores[1]+'</span>' :
      '<span>'+icon('heart').repeat(m.lives)+'</span><span>'+score+'</span>';
    $('ring-score').classList.toggle('met',!!this.goal && m.right>=this.goal);
  }

  draw() {
    if(this.hunt) return this.hunt.draw();
    const {m,c}=this;
    if (this.round!==m.round) this.updateQuestion();
    if (m.verdict && !this.answered) {
      this.answered=true;
      this.pads.forEach((pad,i)=>{
        if(i===m.correct) pad.className='correct';
        else if(m.verdict.hits.includes(i)) pad.className='incorrect';
      });
      $('ring-quote').textContent='“'+m.question.quote+'”';
      this.score();
    }
    const ratio=m.remaining/m.duration;
    this.bar.style.transform='scaleX('+ratio.toFixed(3)+')';
    this.bar.style.background=ratio<.28 ? '#ff4872' : '#4affcb';
    let lineText;
    if(m.verdict) lineText=m.verdict.feedback;
    else if(m.wait>0 && m.round===1) lineText='Klaar? '+Math.ceil(m.wait/.8);
    else if(m.duo) lineText=document.body.classList.contains('touch-mode') ? 'Spring tegen het juiste woord!' : '1P · A D W     /     2P · ← → ↑';
    else lineText='Loop onder je antwoord en spring!';
    if(lineText!==this.lastState) {
      this.feedback.textContent=lineText;
      this.lastState=lineText;
    }
    c.clearRect(0,0,c.canvas.width,c.canvas.height);
    c.drawImage(this.floor,0,floorY-62);
    m.fighters.forEach((p,i)=>{
      const x=Math.round(p.x), y=Math.round(p.y);
      const color=colors[i];
      box(c,'#190e4275',x-15,floorY-2,32,5);
      const pad=padAt(x);
      if(!m.verdict && pad!==-1) {
        const yy=floorY-72;
        line(c,ink,x-5,yy+5,x,yy,4);
        line(c,ink,x+5,yy+5,x,yy,4);
        line(c,color,x-5,yy+5,x,yy,2);
        line(c,color,x+5,yy+5,x,yy,2);
      }
      drawHero(c,p,this.options,m.t,i===1);
      if(m.duo){
        box(c,ink,x-12,y+5,24,14);
        block(c,color,x-10,y+7,20,10);
        c.textAlign='center';
        c.font='bold 10px Pixel,monospace';
        c.fillStyle=ink;
        c.fillText((i+1)+'P',x,y+15);
      }
      if(m.verdict?.hits[i]===m.correct && !this.options.reduced) {
        for(let j=0;j<14;j++) {
          const phase=(j*31+m.t*74)%85;
          sparkle(c,x+Math.cos(j*2.7)*phase,y-28-phase,color,2);
        }
      }
    });
  }
}
