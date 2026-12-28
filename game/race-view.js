import { crew, styleOf } from './crew.js';
import { worlds, preciseTime } from './data.js';
import { icon } from './icons.js';
import { STEP } from './motion.js';
import { actions, button, changeHero, tagline, title } from './panels.js';
import { paces, tracks } from './race.js';
import { View } from './view.js';

const $=id=>document.getElementById(id);
const theme=w=>'style="--image:url(./art/'+w.id+'.webp);--accent:'+w.color+'"';
const arrow=(direction,text)=>'<button data-action="race-world" data-value="'+direction+'" class="pixel-btn square" aria-label="'+text+'">'+icon('right')+'</button>';
const mainMenu=()=>button('home','Hoofdmenu','home');
const setup=()=>button('race','Kies race','map');
const start='primary default';
const change=(action,items,current)=>'<div class="tabs">'+items.map((item,i)=>
  '<button data-action="'+action+'" data-value="'+i+'" aria-pressed="'+(current===i)+'">'+item+'</button>').join('')+'</div>';
const mini=(hero,second=false)=>'<canvas data-hero="'+hero+'" '+(second?'data-second ':'')+'aria-hidden="true"></canvas>';
const person=(race,i)=>i===0?'1P':race.duo?'2P':race.rival?'Rivaal':'CPU';

function controls(touch,duo) {
  if(touch) return 'Tik op '+icon('bolt')+' voor je kracht, '+icon('jump')+' om te springen en '+icon('dash')+' voor een dash.'+
    (duo?' Speler 1 links, speler 2 rechts.':'');
  return 'Kracht · springen · dash <br><b>1P &nbsp; A W D</b>'+(duo?' &nbsp; &nbsp; <b>2P &nbsp; ← ↑ →</b>':'')+' &nbsp; / &nbsp; Controller Y A X';
}

export function racePanel(profile,track,pace,rival,touch) {
  const w=worlds[track.world], best=profile.raceBest[track.index];
  const courses=tracks.filter(t=>t.world===track.world);
  const select=rival?'<div class="race-opponent">'+mini(rival.hero,true)+
    '<div><b>'+crew[rival.hero].name+'</b>Te kloppen tijd · '+preciseTime(rival.frames*STEP)+'</div></div>':
    change('race-course',courses.map(t=>t.number+' '+(profile.raceBest[t.index]?icon('check'):'')),courses.indexOf(track));
  const options=rival?actions(button('race-start','Versla de tijd','play',start))+actions(setup()):
    '<div class="label">Tempo van de computer</div>'+change('pace',paces,pace)+
    actions(button('race-start','Tegen CPU','play',start),button('race-start','2 spelers','bolt','','duo'))+
    (best?.code?actions(button('race-best','Race tegen je record','time')):'');
  return title(rival?'Race-uitdaging':'Sprint')+
    '<div class="world-banner" '+theme(w)+'>'+
      (rival?'':arrow(-1,'Vorige wereld'))+
      '<div><div class="label">'+w.name+' · '+track.number+'</div><h3>'+track.title+'</h3></div>'+
      (rival?'':arrow(1,'Volgende wereld'))+'</div>'+
    select+
    (rival?actions(changeHero(profile)):actions(changeHero(profile),changeHero(profile,true)))+
    tagline('Je rent vanzelf. Bereik als eerste de brievenbus binnen 90 seconden. '+
      (best?'Record · '+crew[best.hero].short+' in '+preciseTime(best.time)+'.':''))+
    '<p class="race-keys">'+controls(touch,!rival)+'</p>'+options;
}

export function racePause(race,touch) {
  return title('Pauze')+'<div class="label">'+race.track.number+' · '+race.track.title+'</div>'+
    '<p class="race-keys">'+controls(touch,race.duo)+'</p>'+
    actions(button('race-resume','Verder spelen','play',start))+
    actions(button('race-retry','Opnieuw','reset'),setup())+actions(mainMenu());
}

export function raceEnd(race,result) {
  const w=worlds[race.track.world];
  const winner=race.winner===null?!result.record?'Tijd is om!':'Gelijkspel!':
    race.duo?'Speler '+(race.winner+1)+' wint!':race.winner===0?'Je wint!':race.rival?'Rivaal wint!':'Computer wint!';
  const podium=race.runners.map((r,i)=>{
    const score=r.finished?preciseTime(race.time):Math.floor(100*race.progress(i))+'%';
    return '<div>'+mini(r.hero,i===1)+'<b>'+person(race,i)+' · '+crew[r.hero].short+'</b><strong>'+score+'</strong></div>';
  }).join('');
  return '<div class="pause-banner'+(result.record?' ending':'')+'" '+theme(w)+'>'+
    '<div class="label">'+race.track.title+'</div><h2 id="dialog-title">'+winner+'</h2></div>'+
    '<div class="podium">'+podium+'</div>'+
    (result.high?tagline('Nieuw baanrecord!'+(result.saved?'':' Alleen deze sessie bewaard.')):'')+
    actions(button('race-retry','Revanche','reset',start),button('race-next','Volgende','right'))+
    (result.record?.code?actions(button('race-share','Deel jouw race','share'))+
      tagline('Met de link racet iemand tegen jouw bewegingen op deze baan.'):
      result.record?tagline('Deze rit heeft te veel stuurcommando’s om in één link te delen.'):'')+
    actions(setup(),mainMenu());
}

function text(el,value) {
  if(el.textContent!==value) el.textContent=value;
}

export class RaceView {
  constructor() {
    this.el=$('racetrack');
    this.lanes=Array.from(this.el.querySelectorAll('.lane'),(el,i)=>({
      view:new View(el.querySelector('canvas'),el.querySelector('img')),
      info:el.querySelector('.lane-info'),
      power:this.el.querySelector('[data-hold="'+(i?'twoPower':'power')+'"]'),
    }));
  }

  load(race,profile) {
    this.race=race;
    this.el.hidden=false;
    this.el.classList.toggle('duo',race.duo);
    text($('race-title'),race.track.number+' · '+race.track.title);
    this.lanes.forEach(({view,info},i)=>{
      const run=race.runners[i];
      const previewStyle=styleOf(profile.options,run.hero,i===1);
      view.load(run,{...profile.options,hero:run.hero,previewStyle},null,profile.crowned(run.hero));
      text(info.children[0],person(race,i)+' · '+crew[run.hero].short);
      info.children[2].innerHTML=(i===1&&!race.duo&&!race.rival?'':icon('bolt'))+'<small></small>';
    });
    this.draw(0);
  }

  resize() {
    this.lanes.forEach(lane=>lane.view.resize());
    this.draw(0);
  }

  draw(dt) {
    const race=this.race;
    const countdown=$('countdown');
    countdown.hidden=race.time>.55;
    if(!countdown.hidden) text(countdown,String(race.countdown||'GO!'));
    text($('race-clock'),preciseTime(race.time));
    this.lanes.forEach(({view,info,power},i)=>{
      const run=race.runners[i], skill=run.power, progress=race.progress(i);
      view.draw(dt,run.t);
      text(info.children[1],Math.floor(progress*100)+'%');
      const status=skill.active?'active':skill.ready?'ready':'charging';
      const available=i===0||race.duo||race.rival;
      text(info.querySelector('small'),available?(skill.active?Math.ceil(skill.left)+'s':skill.ready?'':Math.floor(skill.charge*100)+'%'):paces[race.pace]);
      if(power.dataset.state!==status) power.dataset.state=status;
      info.lastElementChild.firstElementChild.style.transform='scaleX('+progress.toFixed(3)+')';
    });
  }
}
