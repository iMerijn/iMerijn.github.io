import { drawHero } from './cat.js';
import { worlds, clock } from './data.js';
import { huntWidth, huntFloor } from './hunt.js';
import { paintTile, tileLayer } from './scenery.js';
import { pickup, glow } from './objects.js';
import { block, box, ink, line, sparkle } from './pixel.js';

const colors=['#4affca','#ff9ddd'];
const $=id=>document.getElementById(id);
function label(c,text,x,y,color,size=13) {
  c.textAlign='center';
  c.font='bold '+size+'px Pixel,monospace';
  c.strokeStyle=ink;
  c.lineWidth=3;
  c.strokeText(text,Math.round(x),Math.round(y));
  c.fillStyle=color;
  c.fillText(text,Math.round(x),Math.round(y));
}

function bomb(c,b,t) {
  const x=b.x, y=Math.round(b.y);
  if(b.delay>0) {
    block(c,'#f028513d',x-11,19,22,huntFloor-19);
    for(let i=0;i<18;i++) block(c,'#ffb0ac',x,25+i*12,1,6);
    box(c,ink,x-9,11,19,25,5);
    block(c,'#ffce43',x-2,15,5,11);
    block(c,'#ffce43',x-2,28,5,4);
    return;
  }
  glow(c,x,y,'#ff1641',25);
  box(c,ink,x-11,y-11,23,23,7);
  box(c,'#f3305a',x-9,y-9,19,19,6);
  block(c,ink,x-4,y-15,9,6);
  line(c,ink,x,y-14,x+4,y-18,3);
  sparkle(c,x+5,y-18,'#ffec46',3+Math.round(Math.sin(t*23)));
  for(const s of [-1,1]) {
    line(c,ink,x+s*4,y-4,x-s*4,y+4,5);
    line(c,'#fff7c0',x+s*4,y-4,x-s*4,y+4,2);
  }
}

export class HuntView {
  constructor(match,options,goal=null) {
    this.goal=goal;
    this.m=match;
    this.options=options;
    const canvas=$('hunt-screen');
    canvas.width=huntWidth;
    canvas.height=288;
    this.c=canvas.getContext('2d');
    this.c.imageSmoothingEnabled=false;
    const world=worlds[match.world];
    this.tiles=match.tiles.map(tile=>paintTile(tile,world));
  }

  draw() {
    const {c,m,options}=this;
    const t=options.reduced?0:m.t;
    const [a,b]=m.scores;
    if(a!==this.lastA || b!==this.lastB) {
      this.lastA=a;
      this.lastB=b;
      const score=$('ring-score');
      score.classList.toggle('met',!!this.goal && a>=this.goal);
      score.innerHTML=m.duo?'<span>1P · '+a+'</span><span>2P · '+b+'</span>':
        this.goal?'<span>'+a+'/'+this.goal+'</span><progress aria-label="Punten voor de cup" value="'+a+'" max="'+this.goal+'"></progress>':
        '<span>'+a+' pt</span>';
    }
    const timer=Math.ceil(m.remaining);
    if(timer!==this.timer) {
      $('round-no').textContent=clock(timer);
      $('round-no').classList.toggle('urgent',timer<=10);
      this.timer=timer;
    }
    const feedback=m.hunt==='team'?'Samen · '+m.total+' pt':m.hunt==='versus'?
      a===b?'Gelijkspel':(a>b?'1P':'2P')+' op kop':'Beste combo · '+m.bestCombo+'×';
    if(this.lastFeedback!==feedback) {
      $('ring-feedback').textContent=feedback;
      this.lastFeedback=feedback;
    }
    c.clearRect(0,0,c.canvas.width,c.canvas.height);
    for(let i=0;i<m.tiles.length;i++) tileLayer(c,m.tiles[i],this.tiles[i],t);
    for(const item of m.items) {
      if(item.life<.8) c.globalAlpha=.6;
      pickup(c,item.kind==='gold'?{...item,kind:'quote'}:item,t,options.reduced);
      c.globalAlpha=1;
    }
    for(const b of m.bombs) bomb(c,b,t);
    m.fighters.forEach((p,i)=>{
      const color=colors[i], x=p.x, y=p.y;
      if(p.ground) box(c,'#1c123f70',x-12,y-2,25,4);
      if(p.shield) {
        glow(c,x,y-21,'#33e7ff',38);
        for(let j=0;j<20;j++) {
          const ang=j*Math.PI/10+t;
          block(c,'#a4fdff',x+27*Math.cos(ang),y-21+27*Math.sin(ang),2,2);
        }
      }
      drawHero(c,p,options,t,i===1);
      const j=m.hunt==='team'?0:i;
      const combo=m.t-m.last[j]<3?m.combos[j]:0;
      if(m.duo||combo>1) {
        const txt=(m.duo?(i+1)+'P':'')+(combo>1?' ×'+combo:'');
        const tagX=m.duo && Math.abs(m.fighters[0].x-m.fighters[1].x)<38?x+(i?18:-18):x;
        label(c,txt,Math.max(20,Math.min(huntWidth-20,tagX)),y+14,color,12);
      }
    });
    if(!options.reduced) for(const f of m.effects) {
      const dt=f.until-m.t;
      c.globalAlpha=Math.min(1,dt*4);
      label(c,f.text,Math.max(18,Math.min(huntWidth-18,f.x)),Math.max(18,f.y-26+dt*36),colors[f.i],15);
    }
    c.globalAlpha=1;
    if(m.countdown || m.t>19.99 && m.t%20<1 && !m.finished) {
      const ready=m.countdown>0;
      const title=ready?'Klaar? '+Math.ceil(m.countdown/.8):m.phase===2?'Laatste sprint!':'Een tandje sneller!';
      const x=huntWidth/2;
      if(ready) box(c,'#170c38ec',x-120,64,240,73,7);
      label(c,title,x,ready?94:51,'#ffdf67',22);
      if(ready) label(c,'Vang parels en ontwijk de bommen',x,118,'#fff6ef',12);
    }
  }
}
