import { crew } from './crew.js';
import { worlds, clock } from './data.js';
import { icon } from './icons.js';
import { points } from './panels.js';
import { clamp } from './motion.js';

const byId = id => document.getElementById(id);
function text(el, str) {
  if(el.textContent!==str) el.textContent = str;
}
function toggle(el, on) {
  if (el.hidden===on) el.hidden=!on;
}

export class Hud {
  constructor(input) {
    this.input=input;
    for(const id of ['parts','gems','score','clock','travel','energy','message','hint','hearts','tutorial']) {
      this[id]=byId(id);
    }
    this.boss=byId('boss-meter');
    this.power=byId('power-meter');
    this.powerButton=document.querySelector('[data-hold="power"]');
    this.hearts.innerHTML=icon('heart').repeat(3);
  }

  load(run,demo,day) {
    const { level, rush }=run;
    this.demo=demo;
    this.power.hidden=this.powerButton.hidden=demo || !run.power;
    byId('stage').classList.toggle('has-power',!this.power.hidden);
    this.lastCharge='';
    if(run.power) {
      this.power.style.setProperty('--hero',crew[run.hero].color);
      this.powerButton.setAttribute('aria-label','Kracht · '+crew[run.hero].power);
    }
    this.msgUntil = this.assistUntil = 0;
    this.lastHeart=this.lastHP=-1;
    this.tutorial.hidden=this.message.hidden=this.hint.hidden=this.boss.hidden=true;
    byId('items').hidden=!!rush;
    byId('rush-count').hidden=!rush;
    if(rush) text(byId('battle'),(rush.cleared+1)+'/'+rush.length);
    const gems=run.map.items.filter(i=>i.kind==='gem');
    this.markers=gems.map(item=>{
      const mark=document.createElement('i');
      mark.style.left=100*clamp((item.x-80)/(run.map.finish-100),0,1)+'%';
      if(run.lesson?.target===item) mark.classList.add('target');
      return {item,mark};
    });
    byId('gem-map').replaceChildren(...this.markers.map(m=>m.mark));
    const prefix=run.lesson?(demo?'Kijk mee':'Oefenen')+' · Parel '+(run.lesson.index+1):demo ? 'Voorbeeld · ' : day ? 'Dagrun '+(day.position+1)+'/3 · ' : rush ? rush.title+' · ' : level.number+' · ';
    byId('level-title').textContent=run.lesson?prefix:prefix+(rush ? worlds[level.world].name : level.title);
    byId('end-demo').hidden=!demo;
    if (!demo && !run.started) {
      const touch=this.input.touch;
      const world=worlds[level.world];
      const name=run.lesson?'Oefensprong · Parel '+(run.lesson.index+1):run.hunting?'Sterrenjacht · '+level.number:rush?.practice ? 'Training · '+world.boss : rush ? 'Baas '+(rush.cleared+1)+' · '+world.boss : level.number+' · '+world.name;
      const intro = run.lesson?'Pak de gemarkeerde parel. Je eigen ronde blijft gepauzeerd.':
        run.hunting ? run.hunting.hint :
        rush?.practice ? 'Probeer je kracht uit. Je kunt onbeperkt oefenen zonder dat je scores veranderen.' :
        rush ? 'Spring op de baas of dash erdoorheen. Eén keer goed antwoorden levert een hartje op.' :
        level.round ? 'Behoud je hartjes. Een direct goed antwoord geeft één hartje terug.' :
        level.custom ? 'Pak beide quotedelen en test je eigen route. Je kracht is opgeladen!' :
        level.index===0 ? 'Pak beide gouden quotedelen en ren naar de brievenbus.' :
        level.boss ? 'Versla '+worlds[level.world].boss+' met dashes of door erop te springen.' :
        level.index%4===0 ? worlds[level.world].intro : 'Red de quote. Vind jij ook de drie blauwe parels?';
      const controls = touch ? '<span>'+icon('leftKey')+' Lopen</span><span>'+icon('jump')+' 2× springen</span><span>'+icon('dash')+' Dash</span>' :
        '<span><kbd>←</kbd><kbd>→</kbd> Lopen</span><span><kbd>Spatie</kbd> 2× springen</span><span><kbd>Shift</kbd> Dash</span>';
      const power=run.power?'<span>'+(touch?icon('bolt'):'<kbd>C</kbd>')+' '+crew[run.hero].power+'</span>':'';
      this.tutorial.innerHTML='<strong>'+name+'</strong>'+intro+'<div class="intro-controls">'+controls+power+'</div>';
      this.tutorial.hidden=false;
    }
    this.draw(run);
  }

  say(run, msg, length=1.6) {
    this.msgUntil=run.t+length;
    this.message.textContent=msg;
    this.message.hidden=false;
  }

  event(run,name,value) {
    switch (name) {
      case 'power': this.say(run,value+'!',1); break;
      case 'hoop': this.say(run,'Vuurring · dash en luchtsprong terug!',1); break;
      case 'warp': this.say(run,'Door het portaal! +175',1); break;
      case 'quote':
        this.say(run,'“'+(run.level.a+(value ? run.level.b : '')).trim()+' …”',2.55);
        break;
      case 'flag': this.say(run,run.level.round?'Tussenpunt':'Tussenpunt · alle hartjes terug',1.25); break;
      case 'heal': this.say(run,'15 vonken · hartje erbij!',1); break;
      case 'coffee': this.say(run,'Koffieschild · één treffer gratis'); break;
      case 'respawn':
        this.say(run,value ? 'Even bijkomen · +5 sec' : 'Nieuwe poging!',1.15);
        if (value || run.misses===2) this.assistUntil=run.t+3;
        break;
      case 'arena': this.msgUntil=0; break;
      case 'defeat': this.say(run,'Baas verslagen! Naar de brievenbus.'); break;
    }
  }

  instruction(run) {
    if (this.demo || !run.started) return '';
    if(run.lesson) return 'Oefensprong · Pak parel '+(run.lesson.index+1);
    if (!run.level.custom && run.t<this.assistUntil) return 'Tip · Kies Voorbeeld in het pauzemenu om de route te zien.';
    const {p, map, boss, level} = run;
    if(boss?.active && boss.hp) return 'Spring op de baas of dash erdoorheen.';
    if(run.hunting?.needsGems && run.gems<3) {
      const missed=this.markers.findLastIndex(({item})=>!item.taken && item.x<p.x-30 && item.x>p.x-300);
      if(missed>=0) return '← Parel '+(missed+1)+' gemist. Oefen de sprong via pauze.';
    }
    if(map.finish-p.x < 330 && !boss?.hp) return 'Naar de rode brievenbus!';
    const h=map.hazards.find(h=>!h.dead && h.x>p.x-10 && h.x-p.x<242);
    if (level.index===0) {
      if(p.x<400) return this.input.touch ? 'Houd ↑ vast voor een hogere sprong.' : 'Houd spatie vast voor een hogere sprong.';
      if(p.x<723) return 'Spring nog eens in de lucht om hoger te komen.';
      if(p.x<1100) return this.input.touch ? 'Spring op de post of dash met ».' : 'Spring op de post of dash met Shift.';
      if(p.x<1440) return 'Een dubbele sprong brengt je bij de blauwe parel.';
      if(p.x>1880 && p.x<2230) return 'De groene veer lanceert je vanzelf.';
    }
    if (!h) return '';
    if(h.kind==='hoop') return 'Door de ring krijg je je dash en luchtsprong terug.';
    if(h.kind==='fire') return 'Spring over de vuurbal of dash erdoor.';
    if(h.kind==='bubble') return 'Stap in de bubbel om omhoog te schieten.';
    if(h.kind==='crab') return 'Spring op de krab of dash door zijn scharen.';
    if(h.kind==='portal') return 'Spring door het roze portaal voor een kortere route.';
    if(h.kind==='crystals') return 'Pas op! Bij rood schieten de kristallen omhoog.';
    if (h.kind==='laser') return 'Wacht op groen of dash door de laser.';
    if (h.kind==='wind') return 'Laat je optillen en spring in de lucht nog eens.';
    if (h.kind==='spikes' && level.world===0) return 'Spring of dash over de punten.';
    if (h.kind==='saw' && level.world===3) return 'Dash door de zaag als hij dichtbij komt.';
    return '';
  }

  draw(run) {
    if (run.started && !this.tutorial.hidden) this.tutorial.hidden=true;
    if(run.power && !this.demo) {
      const power=run.power;
      const ratio=power.active?power.left/power.duration:power.charge;
      const state=power.active?'active':power.ready?'ready':'charging';
      const label=(this.input.touch?'':'C · ')+crew[run.hero].power+
        (power.ready?'':power.active?' · '+Math.ceil(power.left)+'s':' · '+Math.floor(100*ratio)+'%');
      if(label!==this.lastCharge) {
        this.lastCharge=label;
        text(this.power.querySelector('span'),label);
        this.power.dataset.state=this.powerButton.dataset.state=state;
      }
      this.power.lastElementChild.style.transform='scaleX('+ratio.toFixed(3)+')';
    }
    text(this.parts,run.parts+'/2');
    text(this.gems,run.gems+'/3');
    text(this.clock,clock(run.time+(run.rush?.time||0)-(run.lesson?.start||0)));
    for(const {item,mark} of this.markers) {
      const status=item.taken?'taken':item.x<run.p.x-30?'missed':'ahead';
      if(mark.dataset.status!==status) mark.dataset.status=status;
    }
    const score=run.points+(run.rush?.score||0);
    if (this.lastScore!==score) {
      text(this.score,points(score));
      this.lastScore=score;
    }
    if(this.lastHeart!==run.hearts) {
      this.lastHeart=run.hearts;
      this.hearts.setAttribute('aria-label',run.hearts+' van 3 levens');
      [...this.hearts.children].forEach((el,i)=>el.classList.toggle('spent',i>=run.hearts));
    }
    const progress=run.rush ? (run.rush.cleared+1-run.boss.hp/run.boss.max)/run.rush.length :
      clamp((run.p.x-80)/(run.map.finish-100),0,1);
    this.travel.style.transform='scaleX('+progress.toFixed(3)+')';
    const energy=Math.round(100*clamp(1-run.p.cooldown/.62,0,1));
    if(energy!==this.lastEnergy) {
      this.lastEnergy=energy;
      this.energy.style.transform='scaleX('+(energy/100)+')';
      this.energy.parentElement.setAttribute('aria-valuenow',energy);
    }
    const b=run.boss;
    const combat=!!(b?.active && b.hp);
    toggle(this.boss,combat);
    if(combat && this.lastHP!==b.hp) {
      this.lastHP=b.hp;
      this.boss.firstElementChild.textContent=worlds[b.id].boss;
      this.boss.lastElementChild.innerHTML='<i></i>'.repeat(b.hp)+'<i class="gone"></i>'.repeat(b.max-b.hp);
    }
    toggle(this.message,!combat && this.msgUntil>run.t);
    const msg=this.instruction(run);
    toggle(this.hint,!!msg);
    if(msg) text(this.hint,msg);
  }
}
