import { worlds, preciseTime } from './data.js';
import { arenaQuestions } from './match.js';
import { choices, decode, distances, encode, generate, pieces, randomSeed, remixLevel } from './remix.js';
import { course } from './courses.js';
import { block, box, ink, line } from './pixel.js';
import { flag, hazard, pickup } from './objects.js';
import { actions, button, changeHero, points, tagline, title } from './panels.js';
import { icon } from './icons.js';

const wrap=(n,len)=>(n+len)%len;
const arrow=(action,dir,text)=>'<button data-action="'+action+'" data-value="'+dir+'" '+
  'aria-label="'+text+'" class="pixel-btn square">'+icon('right')+'</button>';
const rail=(action,text,what)=>'<div class="rail">'+arrow(action,-1,'Vorige '+what)+text+arrow(action,1,'Volgende '+what)+'</div>';
const share=()=>button('share-route','Deel link','share');
const focus='primary default';
const scene=w=>'style="--image:url(./art/'+w.id+'.webp);--accent:'+w.color+'"';

export class Editor {
  constructor(profile,plan) {
    this.plan=plan || decode(profile.studio) || generate(randomSeed());
    this.index=0;
    this.history=[];
  }

  load(code) {
    const plan=decode(code);
    if(!plan) return;
    this.history.push(encode(this.plan));
    if(this.history.length>40) this.history.shift();
    this.plan=plan;
  }

  change(action,value) {
    if(action==='slot') {
      this.index=Number(value);
      return;
    }
    if(action==='undo') {
      if(this.history.length) this.plan=decode(this.history.pop());
      return;
    }
    const p=this.plan, b=p.blocks[this.index], types=choices(this.index);
    const before=encode(p);
    switch(action) {
      case 'piece': b.code=types[wrap(types.indexOf(b.code)+Number(value),types.length)]; break;
      case 'elevation': b.height=(b.height+1)%3; break;
      case 'gap': b.gap=(b.gap+1)%3; break;
      case 'theme': p.world=wrap(p.world+Number(value),worlds.length); break;
      case 'question': p.question=wrap(p.question+Number(value),arenaQuestions.length); break;
      case 'boss': p.boss=!p.boss; break;
      case 'shuffle': this.plan=generate(randomSeed(),1+Math.floor(Math.random()*6)); break;
    }
    if(before!==encode(this.plan)) {
      this.history.push(before);
      if(this.history.length>40) this.history.shift();
    }
  }

  panel(profile,message='') {
    const {plan:p,index}=this, w=worlds[p.world], b=p.blocks[index];
    const tiles=p.blocks.map((part,i)=>
      '<button data-action="slot" data-value="'+i+'" aria-pressed="'+(i===index)+'" '+
        'aria-label="Platform '+(i+1)+', '+pieces[part.code]+', hoogte '+(part.height+1)+', afstand '+distances[part.gap]+'">'+
        '<small>'+(i+1)+'</small><canvas width="52" height="51" aria-hidden="true"></canvas></button>'
    ).join('');
    const piece='<strong>'+pieces[b.code]+'</strong>';
    const fixed=choices(index).length===1;
    const hint=fixed?'De vlag en quotedelen horen bij de route. Je kunt wel hoogte en afstand aanpassen.':
      'Kies een platform. Wissel het onderdeel met de pijltjes of tik op hoogte en afstand.';
    const saved=profile.studio===encode(p);
    return title('Levelstudio')+
      '<div class="studio-top">'+rail('theme','<strong>'+w.name+'</strong>','wereld')+
      button('boss',p.boss?'Baas aan':'Baas uit',p.boss?'bolt':'','toggle-boss')+'</div>'+
      '<div class="blueprint" '+scene(w)+'>'+tiles+'</div>'+
      '<div class="edit-row">'+
        '<div class="part"><small>Platform '+(index+1)+'</small>'+(fixed?piece:rail('piece',piece,'keuze'))+'</div>'+
        button('elevation','Hoogte '+(b.height+1),'jump')+button('gap',distances[b.gap],'dash')+'</div>'+
      '<div class="editor-hint" role="status">'+(message||hint)+'</div>'+
      rail('question','<q>'+arenaQuestions[p.question].quote+'</q>','quote')+
      '<div class="studio-tools">'+button('shuffle','Verras me','reset')+
        '<button class="pixel-btn" data-action="undo" '+(this.history.length?'':'disabled')+'>'+icon('back')+' Herstel</button>'+
        (profile.studio && !saved && decode(profile.studio)?button('load-route','Laad','book'):'')+
        button('save-route',saved?'Bewaard':'Bewaar',saved?'check':'book')+'</div>'+
      actions(share(),button('studio-play','Test je level','play',focus));
  }

  draw(panel) {
    const map=course(remixLevel(this.plan)), w=worlds[this.plan.world];
    const icons={g:'gem',G:'gem',p:'coffee',q:'quote'};
    panel.querySelectorAll('.blueprint canvas').forEach((canvas,i)=>{
      const c=canvas.getContext('2d'), b=this.plan.blocks[i], tile=map.path[i+1];
      c.imageSmoothingEnabled=false;
      const y=43-b.height*5, x=2+b.gap*5;
      box(c,ink,x,y,51-x,8);
      block(c,tile.kind==='crumble'?'#ff7850':w.top,x+1,y+1,49-x,3);
      block(c,w.side,x+2,y+5,47-x,2);
      c.translate(26,y);
      const h=map.hazards.find(a=>a.ox===tile.ox+tile.w/2);
      if(h) {
        const offsets={crab:-13,fire:-15,hoop:-25,drone:-20,bubble:-21,mail:-13};
        const scale=['wind','laser'].includes(h.kind)?.24:.58;
        c.scale(scale,scale);
        hazard(c,{...h,active:true,x:0,ox:0,y:offsets[h.kind]??0,oy:0},1);
      } else if(icons[b.code]) {
        pickup(c,{kind:icons[b.code],x:0,y:b.code==='G'?-22:-13},1,true);
        if(b.code==='G') block(c,w.top,-11,-7,22,3);
      } else if(b.code==='c') {
        c.scale(.49,.49);
        flag(c,{x:-6,y:0,active:true},0);
      } else if(b.code) {
        const vertical=b.code==='v';
        c.translate(0,-12);
        if(vertical) c.rotate(-Math.PI/2);
        if(b.code==='a') c.scale(-1,1);
        if(b.code==='r') {
          for(let j=0;j<4;j++) line(c,'#ffb88c',j%2?3:-3,j*4-7,j%2?-3:3,j*4-3,3);
        } else {
          line(c,w.color,-9,0,9,0,3);
          for(const s of [-1,1]) {
            line(c,w.color,3,s*6,9,0,3);
            if(['v','h','n'].includes(b.code)) line(c,w.color,-3,s*6,-9,0,3);
          }
        }
      }
    });
  }
}

export function invitePanel(profile,plan) {
  const w=worlds[plan.world];
  return title('Gedeeld level')+
    '<div class="pause-banner" '+scene(w)+'><h3>'+w.name+'</h3></div>'+
    tagline('18 platforms · 3 parels · '+(plan.boss?'Eindbaas '+w.boss:'Geen eindbaas'))+
    actions(changeHero(profile),button('studio-play','Spelen','play',focus))+
    actions(button('studio','Bewerk level','map'),share())+
    tagline('Dit level staat los van je avontuur. Je eigen ontwerp blijft bewaard totdat je op Bewaar drukt.');
}

export function marathonPanel(profile,series) {
  const best=profile.marathon, w=worlds[series.level.world];
  return title('Eindeloos')+
    '<div class="pause-banner" '+scene(w)+'><div class="label">Reeks '+series.seed+'</div><h3>'+w.name+'</h3></div>'+
    tagline('Hoe ver kom je met drie hartjes? Elke derde ronde wacht een baas. Een meteen goed antwoord herstelt één hartje. Gebruik je kracht!')+
    actions(changeHero(profile),button('series-start','Start','play',focus))+
    actions(button('series-new','Nieuwe reeks','reset'),share())+
    (best?tagline('Record · '+best.cleared+' rondes · '+points(best.score)+' pt')+
      actions(button('series-best','Speel recordreeks '+best.seed,'time')):'')+
    tagline('Iedereen met dezelfde link krijgt dezelfde platforms, bazen en quotes.');
}

export function remixResult(run,series,result) {
  const end=!run.hearts, level=run.level;
  const heading=end?'Hartjes op!':level.boss?'Baas verslagen!':'Quote gered!';
  const medals=series?icon('heart').repeat(series.hearts):icon('star').repeat(run.stars);
  const label=series?'Reeks '+series.seed+' · '+series.cleared+' rondes gehaald':'Levelstudio · '+level.title;
  const score=series?series.score:run.score;
  const time=series?series.time:run.time;
  let extra=series?end?'Alleen afgemaakte rondes tellen mee.':run.hearts<series.hearts?'Eén hartje terug!':'Volgende halte · '+series.level.title:
    'Je ontwerp telt niet mee voor het avontuur.';
  if(result?.high) extra='Nieuw record! '+extra;
  if(result?.saved===false) extra+=' Alleen deze sessie bewaard.';
  return '<div class="label">'+label+'</div><h2 id="dialog-title">'+heading+'</h2>'+
    (end?'':'<blockquote>“'+level.quote+'”</blockquote><div class="reward">'+medals+'</div>')+
    '<div class="stats"><span>'+icon('time')+preciseTime(time)+'</span><span>'+points(score)+' pt</span></div>'+
    tagline(extra)+
    (series?actions(end?button('series-retry','Zelfde reeks','reset',focus):button('series-next','Volgende ronde','play',focus)):
      actions(button('studio','Bewerk level','map'),button('studio-play','Opnieuw','reset',focus)))+
    actions(share(),button('home','Hoofdmenu','home'));
}
