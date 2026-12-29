import { chapter } from './data.js';
import { playback } from './guides.js';
import { STEP } from './motion.js';
import { Run } from './run.js';

// Volg eerst de al gespeelde levels waar nog iets te verdienen is.
export function nextStar(profile,level,after=false) {
  const list=chapter(level);
  const pivot=after ? list.indexOf(level)+1 : 0;
  const order=[...list.slice(pivot),...list.slice(0,pivot)];
  const open=order.filter(l=>profile.unlocked(l.index));
  return open.find(l=>{
    const r=profile.records[l.index];
    return r && (!r.gems || !r.clean);
  }) ?? open.find(l=>!profile.records[l.index]);
}

export function remaining(record) {
  if(!record) return 'Bezorg de quote';
  if(!record.gems && !record.clean) return 'Drie parels en foutloos';
  if(!record.gems) return 'Pak alle drie de parels';
  if(!record.clean) return 'Geen schade en direct goed';
  return 'Alle sterren binnen';
}

// Zoek een landingsplek vóór de gekozen parel met de bestaande, foutloze
// invoerreeks. Opnieuw afspelen tot dat punt behoudt ook de fase van liften,
// lasers, portalen en vijanden. Niets uit de echte poging wordt gekopieerd.
function startFrame(level,index) {
  const guide=new Run(level);
  const target=guide.map.items.filter(i=>i.kind==='gem')[index];
  const play=playback(level.index);
  const landings=[0];
  let frame=0;
  while(frame<5400 && !target.taken && !guide.finished) {
    guide.step(play());
    frame++;
    if(guide.p.ground && !guide.p.stun && !guide.p.dash) landings.push(frame);
  }
  const last=frame-Math.round(1.65/STEP);
  return landings.findLast(f=>f<=last) ?? 0;
}

export function gemLesson(level,index,hero,emit) {
  if(level.custom || !Number.isInteger(index) || index<0 || index>2) return null;
  const frame=startFrame(level,index);
  const run=new Run(level,undefined,null,hero);
  const play=playback(level.index);
  for(let n=0;n<frame;n++) run.step(play());
  const target=run.map.items.filter(i=>i.kind==='gem')[index];
  run.emit=emit ?? run.emit;
  run.started=false;
  run.points=0;
  run.lesson={index,target,start:run.t};
  return {run,play};
}

export function lessonDone(run) {
  const {target}=run.lesson;
  return target.taken || run.misses>0 || run.p.x>target.x+115 || run.finished;
}
