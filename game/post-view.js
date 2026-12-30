import { levels } from './data.js';
import { dayKey } from './storage.js';
import { icon } from './icons.js';
import { title,button,actions,tagline } from './panels.js';
import {
  sizes,postKey,startPost,movePost,postSnapshot,readPost,address,fragment,
  available,turns,score,complete,correct,sent,shown,
} from './post.js';

const safe=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const steps=n=>n+' beurten';
const winner=g=>score(g,0)===score(g,1)?'Gelijkspel!':'Speler '+(score(g,0)>score(g,1)?1:2)+' wint!';
const tally=g=>g.duo?'1P · '+score(g,0)+' – '+score(g,1)+' · 2P':steps(turns(g));
const summary=g=>'Quote Rush · Postkamer · '+g.date+' · '+g.size+' quotes · '+tally(g)+
  '\nhttps://doetdednssechetnogwel.nl/game/#postkamer';

function envelope(g,i) {
  const match=sent(g,i);
  const open=g.opened.includes(i);
  const name=address(i);
  const label=i%2?'Einde ':'Begin ';
  const state=open?' open'+(shown(g)?correct(g)?' right':' wrong':''):match?' sent':'';
  const face=match?icon('check')+(g.duo?(match.player+1)+'P':name):
    open?safe(fragment(g,i)):icon('letter')+name;
  return '<button class="envelope'+state+'" data-action="post-open" data-value="'+i+'"'+
    (available(g,i)?'':' disabled')+' aria-label="'+label+name+(open?' · '+face:match?' bezorgd':'')+'">'+face+'</button>';
}

function feedback(g) {
  if(!shown(g)) {
    if(!g.opened.length) return 'Kies een begin en een einde.';
    const i=g.opened[0];
    return '<span class="post-sr">'+safe(fragment(g,i))+' </span>Zoek nu '+(i%2?'het begin bij ':'het einde bij ')+address(i)+'.';
  }
  const action=correct(g)?g.sent.length===g.size-1?'Bekijk uitslag':'Verstuur':g.duo?'Door naar '+(2-g.turn)+'P':'Leg terug';
  const text=correct(g)?'Dat klopt!':'Geen paar';
  const pair=g.opened.slice().sort((i,j)=>(i%2)-(j%2)).map(i=>safe(fragment(g,i))).join(' ');
  return '<span class="post-sr">'+pair+' </span><b>'+text+'</b>'+button('post-send',action,correct(g)?'check':'reset','primary default');
}

export class PostOffice {
  constructor(storage,show,copy) {
    this.storage=storage;
    this.show=show;
    this.copy=copy;
    this.duo=false;
    this.temp=new Map();
  }
  read(key) {
    if(this.temp.has(key)) return this.temp.get(key);
    try {return this.storage?.getItem(key)??null;} catch {return null;}
  }
  menu(message='',focus) {
    this.date=dayKey();
    this.game=null;
    const tab=(v,name)=>'<button data-action="post-mode" data-value="'+v+'" aria-pressed="'+(v===Number(this.duo))+'">'+name+'</button>';
    const option=size=>{
      const g=readPost(this.read(postKey(size,this.duo)),this.date,size,this.duo);
      const resume=g && !complete(g);
      const label=resume?'Verder · '+g.sent.length+' bezorgd':g?this.duo?winner(g):'Record · '+steps(g.best):size*2+' enveloppen';
      return '<button data-action="post-start" data-value="'+size+'" class="setting post-choice'+(size===3?' default':'')+'">'+
        '<span><strong>'+size+' quotes</strong><small>'+label+'</small></span>'+icon(resume?'play':'right')+'</button>';
    };
    this.show('post',title('Postkamer')+
      '<div class="post-art" aria-hidden="true">'+icon('letter')+icon('quote')+icon('letter')+'</div>'+
      '<div class="tabs">'+tab(0,'Solo')+tab(1,'Twee spelers')+'</div>'+
      '<p class="post-intro">Open twee enveloppen en maak de quote af. '+
      (this.duo?'Bij een goed paar mag je nog eens. Wie bezorgt de meeste quotes?':'Onthoud waar de helften liggen en gebruik zo min mogelijk beurten.')+'</p>'+
      '<div class="settings">'+sizes.map(option).join('')+'</div>'+
      '<p role="status" class="tagline">'+(message||'Elke dag drie nieuwe rondes. Dezelfde post voor iedereen.')+'</p>',focus);
  }
  start(size,retry=false) {
    if(!sizes.includes(size) || dayKey()!==this.date) return this.menu();
    this.key=postKey(size,this.duo);
    this.previous=this.read(this.key);
    const saved=readPost(this.previous,this.date,size,this.duo);
    this.game=saved && !retry?saved:startPost(this.date,size,this.duo);
    if(saved && retry) this.game.best=saved.best;
    this.render(true);
  }
  save() {
    const raw=postSnapshot(this.game);
    if(!raw) return;
    this.previous=raw;
    if(this.storage) try {
      this.storage.setItem(this.key,raw);
      this.temp.delete(this.key);
      return;
    } catch { /* Tot het tabblad dichtgaat. */ }
    this.temp.set(this.key,raw);
  }
  render(reset=false) {
    const g=this.game;
    const notice=g.practice?'Oefenronde · je dagrecord blijft staan.':
      !this.storage || this.temp.has(this.key)?'Alleen in dit tabblad bewaard.':'';
    if(complete(g)) {
      const byPlayer=m=>g.duo?'<b>'+(m.player+1)+'P</b>':icon('check');
      this.show('post-end',title(g.duo?winner(g):'Alle post bezorgd!')+
        '<div class="final-score" data-celebrate>'+tally(g)+'</div>'+
        tagline(g.practice?'Oefenronde voltooid.':g.duo?steps(turns(g))+' · '+g.size+' quotes':'Dagrecord · '+steps(g.best))+
        '<ol class="post-list">'+g.sent.map(m=>'<li>'+byPlayer(m)+'<span>'+safe(levels[m.id].quote)+'</span></li>').join('')+'</ol>'+
        (!g.practice && g.missed.length?actions(button('post-practice','Oefen '+g.missed.length+' quotes','book','primary default')):'')+
        actions(button('post-replay',g.duo?'Revanche':'Opnieuw','reset'),button('post-menu','Rondes','letter'))+
        (!g.practice?actions(button('post-copy','Score kopiëren','share')):'')+
        (notice?tagline(notice):'')+'<a class="source" href="/games/">Naar alle games</a>');
      return;
    }
    const label=g.duo?'Speler '+(g.turn+1):g.practice?'Oefenen':'Postkamer';
    const scoreline=g.duo?tally(g):'Beurt '+(turns(g)+(shown(g)?0:1));
    const grid=g.letters.map((_,i)=>envelope(g,i)).join('');
    const content=title(label,'<span class="post-number">'+g.sent.length+' / '+g.size+'</span>')+
      '<div class="post-play"><div class="post-state"><b>'+scoreline+'</b><div class="post-action" role="status">'+feedback(g)+'</div></div>'+
      '<div class="post-grid"><b>Begin</b><b>Einde</b>'+grid+'</div></div>'+
      (notice?tagline(notice):'')+'<p class="post-keys">1 t/m '+g.size+' voor de volgende helft · Enter om te bevestigen</p>';
    const target=shown(g)?'[data-action="post-send"]':'.envelope:enabled';
    this.show('post-game',content,target);
    if(reset) document.getElementById('panel').scrollTop=0;
  }
  command(action,value) {
    if(action==='post-mode') {
      this.duo=value==='1';
      return this.menu('','[data-action="post-mode"][aria-pressed=true]');
    }
    if(action==='post-menu') return this.menu();
    if(action==='post-start') return this.start(Number(value));
    const g=this.game;
    if(!g) return;
    if(action==='post-copy') return this.copy(action,summary(g));
    if(dayKey()!==this.date) return this.menu('Het is middernacht geweest. Er ligt nieuwe post klaar.');
    if(this.previous!==this.read(this.key)) return this.menu('Je ronde is in een ander tabblad veranderd. Kies je bord opnieuw.');
    if(action==='post-replay') {
      if(!g.practice) return this.start(g.size,true);
      this.game=startPost(this.date,g.size,false,g.letters.filter((_,i)=>i%2===0));
      return this.render(true);
    }
    if(action==='post-practice' && complete(g) && g.missed.length) {
      this.game=startPost(this.date,g.missed.length,false,g.missed);
      return this.render(true);
    }
    const i=action==='post-send'?-1:action==='post-row'?(Number(value)-1)*2+(g.opened[0]%2===0?1:0):Number(value);
    if(!movePost(g,i)) return;
    if(!g.practice) this.save();
    this.render();
  }
}
