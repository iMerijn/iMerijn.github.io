import { levels, worlds, preciseTime } from './data.js';
import { huntWorlds } from './hunt.js';
import { paces } from './race.js';
import { icon } from './icons.js';
import { title, tagline, actions, button, points, changeHero } from './panels.js';

export const circuits=[
  {name:'Brons', track:0, answers:3, loot:2600},
  {name:'Zilver', track:13, answers:4, loot:4000},
  {name:'Goud', track:21, answers:5, loot:5500},
];
const events=['Quote-arena','Pareljacht','Sprint'];
const icons=['quote','gem','bolt'];
const primary='primary default';
const menu=()=>button('arena','Arena','back');
const stars=n=>'<span class="stars">'+[1,2,3].map(i=>icon(i<=n?'star':'empty')).join('')+'</span>';

export class Cup {
  constructor(index,duo=false) {
    this.index=index;
    this.circuit=circuits[index];
    this.track=levels[this.circuit.track];
    this.duo=duo;
    this.rounds=[];
    this.scores=[0,0];
  }

  get heat() { return this.rounds.length; }
  get done() { return this.heat===events.length; }
  get goal() {
    const {answers,loot}=this.circuit;
    if(this.heat===0) return this.duo?'Spring als eerste tegen het juiste woord.':'Beantwoord '+answers+' van de 6 vragen goed met drie hartjes.';
    if(this.heat===1) return this.duo?'Vang in 60 seconden meer punten dan je tegenstander.':'Verzamel in 60 seconden '+points(loot)+' punten.';
    return this.duo?'Bereik als eerste de brievenbus.':'Win de race tegen de computer op tempo '+paces[this.index]+'.';
  }

  finish(game) {
    if(!game.finished || this.done || this.duo!==game.duo ||
      this.heat===0 && !game.question || this.heat===1 && !game.hunt ||
      this.heat===2 && game.track!==this.track) return;
    let winner,summary;
    if(this.heat===2) {
      winner=game.winner;
      summary=game.runners.some(r=>r.finished)?preciseTime(game.time):'Tijd om';
    } else if(this.duo) {
      const [a,b]=game.scores;
      winner=a===b?null:a>b?0:1;
      summary=points(a)+' – '+points(b);
    } else if(this.heat===0) {
      winner=game.right>=this.circuit.answers?0:1;
      summary=game.right+' goed';
    } else {
      winner=game.total>=this.circuit.loot?0:1;
      summary=points(game.total)+' pt';
    }
    if(this.duo) {
      if(winner===null) this.scores=this.scores.map(s=>s+1);
      else this.scores[winner]+=2;
    } else if(winner===0) this.scores[0]++;
    this.rounds.push({winner,summary});
  }
}

function schedule(cup) {
  const hints=[cup.duo?'Tot 5 punten':cup.circuit.answers+' goed',
    worlds[huntWorlds[cup.index]].name,cup.track.title];
  return '<div class="cup-list">'+events.map((event,i)=>{
    const result=cup.rounds[i];
    const label=result ? cup.duo ? result.winner===null?'Gelijk':'Speler '+(result.winner+1) :
      result.winner===0?'Gehaald':'Gemist' : i===cup.heat?'Nu':'Straks';
    return '<div class="'+(!result && i===cup.heat?'current':'')+'">'+icon(icons[i])+
      '<span><b>'+event+'</b><small>'+(result?.summary??hints[i])+'</small></span><strong>'+label+'</strong></div>';
  }).join('')+'</div>';
}

export function cupSetup(profile,index) {
  const cup=new Cup(index);
  const c=cup.circuit;
  return title('Arcadecup')+tagline('Drie spellen, één beker. Pak solo een ster per doel of speel met twee op één scherm.')+
    actions(changeHero(profile),changeHero(profile,true))+
    '<div class="tabs">'+circuits.map(({name},i)=>
      '<button data-action="circuit" data-value="'+i+'" aria-pressed="'+(i===index)+'">'+name+'</button>').join('')+'</div>'+
    schedule(cup)+tagline('Solo · '+c.answers+' goede antwoorden, '+points(c.loot)+' punten bij Pareljacht en winst tegen de computer ('+paces[index]+').')+
    '<div class="personal">Beste solocup '+stars(profile.cupBest[index])+'</div>'+
    actions(button('cup-start','Solo','play',primary),button('cup-start','2 spelers','bolt','','duo'))+
    tagline('Duel · 2 punten bij winst, 1 bij gelijkspel. Speel alle drie de rondes.')+actions(menu());
}

export function cupBoard(cup,touch,saved=true) {
  const [a,b]=cup.scores;
  const heading=!cup.done?'Ronde '+(cup.heat+1)+' · '+events[cup.heat]:
    cup.duo?a===b?'Gelijkspel!':'Speler '+(a>b?'1':'2')+' wint!':a===3?'Beker gewonnen!':'Cup voltooid';
  const controls=cup.heat===2?
    (touch?'Kracht, sprong en dash.':'Kracht, sprong en dash · A W D'+(cup.duo?' / ← ↑ →':'')):
    (touch?'Loop en spring met de knoppen.':cup.duo?'Lopen en springen · A D W / ← → ↑':'Lopen en springen · ← → en spatie');
  return '<div class="label">Arcadecup · '+cup.circuit.name+'</div><h2 id="dialog-title">'+heading+'</h2>'+
    '<div class="final-score"'+(cup.done && (cup.duo || a===3)?' data-celebrate':'')+'>'+(cup.duo?a+' – '+b:stars(a))+'</div>'+
    schedule(cup)+(cup.done?
      (saved?'':tagline('Alleen deze sessie bewaard.'))+
      actions(button('cup-start','Revanche','reset',primary,cup.duo?'duo':''))+
      actions(button('cup','Kies cup','star'),menu()):
      tagline(cup.goal)+'<p class="race-keys">'+controls+'</p>'+
      actions(button('cup-play','Start ronde '+(cup.heat+1),'play',primary))+
      actions(button('cup','Verlaat de cup','back')));
}

export function cupPause(cup) {
  return title('Pauze')+'<div class="label">Arcadecup · '+events[cup.heat]+'</div>'+schedule(cup)+tagline(cup.goal)+
    actions(button(cup.heat===2?'race-resume':'ring-resume','Verder spelen','play',primary))+
    actions(button('cup','Verlaat de cup','back'));
}
