import { levels } from './data.js';

export const sizes=[3,4,6];
export const postKey=(size,duo)=>'quote-rush.post.v1.'+size+(duo?'.duo':'.solo');

function mix(items,seed) {
  const shuffled=items.slice();
  let n=1;
  for(const ch of seed) n=(n*31+ch.charCodeAt(0))%2147483647;
  for(let i=shuffled.length-1;i>0;i--) {
    n=((n||1)*16807)%2147483647;
    const j=n%(i+1);
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  return shuffled;
}

// Eén rij per quote. De linker- en rechterhelft behouden hun eigen kleur
// en hun eigen kolom. Een dag gebruikt 13 verschillende zinnen.
export function dailyMail(date,size) {
  const day=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);
  if(!sizes.includes(size) || !Number.isInteger(day)) throw Error('Onbekende postronde');
  const batch=mix(levels.map(l=>l.index),'post/'+Math.floor(day/levels.length));
  const first=day*13+sizes.filter(n=>n<size).reduce((a,b)=>a+b,0);
  return Array.from({length:size},(_,i)=>batch[(first+i)%batch.length]);
}

export function startPost(date,size,duo=false,practice=null) {
  const ids=practice||dailyMail(date,size);
  const seed=date+'/'+size+(practice?'/oefen':'');
  const left=mix(ids,seed+'/begin');
  const right=mix(ids,seed+'/eind');
  const letters=left.flatMap((id,i)=>[id,right[i]]);
  return {date,size,duo,letters,practice:!!practice,turn:0,opened:[],sent:[],missed:[],moves:[],best:0};
}

export const address=i=>(i%2?'B':'A')+(1+Math.floor(i/2));
export function fragment(g,i) {
  const l=levels[g.letters[i]];
  return i%2?(l.b+l.answer+l.tail).trim():l.a.trim();
}
export const turns=g=>Math.floor((g.moves.length+1)/3);
export const complete=g=>g.sent.length===g.size;
export const score=(g,player)=>g.sent.filter(mail=>mail.player===player).length;
export const shown=g=>g.opened.length===2;
export const correct=g=>shown(g) && g.letters[g.opened[0]]===g.letters[g.opened[1]];
export const sent=(g,i)=>g.sent.find(m=>m.id===g.letters[i]);
export const available=(g,i)=>Number.isInteger(i) && i>=0 && i<g.letters.length &&
  !sent(g,i) && !shown(g) && (!g.opened.length || (i%2)!==(g.opened[0]%2));

// Er is bewust geen timer. Beide spelers kunnen de tekst rustig uitlezen
// voordat ze de post versturen of terugleggen. -1 is die bevestiging.
export function movePost(g,i) {
  if(i===-1 && shown(g)) {
    if(correct(g)) g.sent.push({id:g.letters[g.opened[0]],player:g.turn});
    else {
      for(const pos of g.opened) {
        const id=g.letters[pos];
        if(!g.missed.includes(id)) g.missed.push(id);
      }
      if(g.duo) g.turn=1-g.turn;
    }
    g.opened=[];
  } else if(available(g,i)) g.opened.push(i);
  else return false;
  g.moves.push(i);
  if(complete(g) && !g.practice && !g.duo && (!g.best || turns(g)<g.best)) g.best=turns(g);
  return true;
}

export function postSnapshot(g) {
  if(g.practice || g.moves.length>4096) return null;
  const {date,size,duo,moves,best}=g;
  return JSON.stringify({date,size,duo,moves,best});
}

// Alleen de kaartnummers en de bevestigingen worden bewaard. Een partij
// opnieuw afspelen voorkomt dubbele punten en onmogelijke beurtwissels.
export function readPost(raw,date,size,duo) {
  try {
    const s=JSON.parse(raw);
    if(s?.date!==date || s.size!==size || s.duo!==duo || !Number.isInteger(s.best) ||
      s.best<0 || (s.best && (duo || s.best<size || s.best>1365)) ||
      !Array.isArray(s.moves) || s.moves.length>4096) return null;
    const g=startPost(date,size,duo);
    g.best=s.best;
    for(const i of s.moves) if(!movePost(g,i)) return null;
    return g;
  } catch {return null;}
}
