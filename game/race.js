import { validHero } from './crew.js';
import { levels } from './data.js';
import { playback } from './guides.js';
import { clamp, idle, STEP } from './motion.js';
import { Run } from './run.js';

export const tracks=levels.filter(l=>!l.boss);
export const paces=['Rustig','Snel','Expert'];
const speeds=[55,80,100];
const startDelay=3/STEP;
const limit=90/STEP;
const maxEvents=450;
const trackLevel=track=>({...track,custom:true});

// Een uitnodiging bevat alleen de baan, de held, de duur en de invoer per
// tijdstap. De ontvanger simuleert alle sprongen zelf, ook voor de controle.
function buffer() {
  let held=false;
  const events=[];
  return {
    events,
    add(frame,{jump,hold,dash,power}) {
      if(events.length>maxEvents || !(jump||dash||power||!!hold!==held)) return;
      held=!!hold;
      events.push(frame*16+(jump?1:0)+(held?2:0)+(dash?4:0)+(power?8:0));
    },
  };
}

function replay(events) {
  let held=false, i=0, frame=0;
  return ()=>{
    const action=events[i];
    if(Math.floor(action/16)!==frame++) return {axis:1,hold:held};
    i++;
    held=!!(action&2);
    return {axis:1,hold:held,jump:!!(action&1),dash:!!(action&4),power:!!(action&8)};
  };
}

function encode(track,hero,frames,events) {
  if(!events.length || events.length>maxEvents) return null;
  const data=events.map(n=>n.toString(36).padStart(4,'0')).join('');
  return ['1',track.index,hero,frames,data].join('.');
}

export function readRace(code) {
  if(typeof code!=='string' || code.length>1850) return null;
  const match=/^1\.([0-9]{1,2})\.([a-z]{3,10})\.([1-9][0-9]{0,4})\.([a-z0-9]+)$/.exec(code);
  if(!match) return null;
  const [,index,hero,duration,data]=match;
  const track=tracks.find(t=>t.index===Number(index)), frames=Number(duration);
  if(!track || !validHero(hero) || frames>limit || data.length%4 || data.length>maxEvents*4) return null;
  const events=[];
  let previous=-1;
  for(let i=0;i<data.length;i+=4) {
    const n=parseInt(data.slice(i,i+4),36);
    const frame=Math.floor(n/16);
    if(frame<=previous || frame>=frames) return null;
    previous=frame;
    events.push(n);
  }
  const input=replay(events);
  const run=new Run(trackLevel(track),undefined,null,hero);
  for(let frame=0;frame<frames;frame++) {
    run.step(input());
    if(run.finished) return frame+1===frames ? {track,hero,frames,events,code} : null;
  }
  return null;
}

export class Race {
  constructor(track,heroes,{duo=false,pace=0,rival=null,emit=()=>{}}={}) {
    this.track=rival?.track??track;
    this.duo=!rival && duo;
    this.pace=pace;
    this.rival=rival;
    this.emit=emit;
    this.runners=[heroes[0],rival?.hero??heroes[1]].map((hero,i)=>
      new Run(trackLevel(this.track),(...args)=>emit(i,...args),null,hero));
    this.opponent=rival ? replay(rival.events) : playback(this.track.index);
    this.tapes=[buffer(),buffer()];
    this.wait=startDelay;
    this.frame=this.carry=0;
    this.finished=false;
    this.winner=null;
  }

  get time() { return this.frame*STEP; }
  get remaining() { return (limit-this.frame)*STEP; }
  get countdown() { return Math.ceil(this.wait*STEP); }
  get result() {
    if(!this.finished || !this.runners.some(run=>run.finished)) return null;
    const i=this.runners[0].finished?0:1;
    if(i===1 && !this.duo) return null;
    const hero=this.runners[i].hero;
    return {hero,time:this.time,code:encode(this.track,hero,this.frame,this.tapes[i].events)};
  }

  progress(i) {
    const run=this.runners[i];
    return clamp((run.p.x-81)/(run.map.finish-18-81),0,1);
  }

  step(first=idle,second=idle) {
    if(this.finished) return;
    if(this.wait) {
      this.wait--;
      if(this.wait%(1/STEP)===0) this.emit(0,this.wait?'click':'start');
      return;
    }
    const play=(i,input)=>{
      this.tapes[i].add(this.frame,input);
      this.runners[i].step({...input,axis:1});
    };
    play(0,first);
    if(this.duo) play(1,second);
    else {
      // De computer volgt de foutloze voorbeeldroute op het gekozen tempo.
      // Een gedeelde race wordt altijd op de oorspronkelijke snelheid afgespeeld.
      this.carry+=this.rival?100:speeds[this.pace];
      if(this.carry>=100) {
        this.runners[1].step(this.opponent());
        this.carry-=100;
      }
    }
    this.frame++;
    const [a,b]=this.runners;
    if(a.finished || b.finished || this.frame===limit) {
      this.finished=true;
      this.winner=a.finished===b.finished?null:a.finished?0:1;
    }
  }
}
