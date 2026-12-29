import { heroes } from './crew.js';
import { levels } from './data.js';
import { cleanGhost, Profile } from './storage.js';

// Een speler neemt alleen de resultaten mee. Lokale keuzes, geluidsinstellingen
// en het eigen ontwerp van de ontvanger blijven intact.
export const maxBackupBytes=2*1024*1024;
const format='quote-rush.progress.v1';

function results(p) {
  const {records,daily,soloBest,rushBest,heroesBest,raceBest,huntBest,cupBest,marathon}=p;
  return {records,daily,soloBest,rushBest,heroesBest,raceBest,huntBest,cupBest,marathon};
}

export function exportProgress(profile) {
  const ghosts=levels.map(l=>profile.ghost(l.index));
  return JSON.stringify({format,results:results(profile),ghosts});
}

function betterSeries(a,b) {
  if(!a || !b) return a||b;
  if(a.cleared!==b.cleared) return a.cleared>b.cleared?a:b;
  if(a.score!==b.score) return a.score>b.score?a:b;
  return b.time<a.time?b:a;
}

function readFile(text) {
  if(typeof text!=='string' || text.length>maxBackupBytes) return null;
  try {
    const raw=JSON.parse(text);
    const data=raw?.results;
    if(raw?.format!==format || !Array.isArray(data?.records) || data.records.length!==levels.length ||
      !Array.isArray(raw.ghosts) || raw.ghosts.length!==levels.length ||
      Object.keys(data.daily??{}).length>90) return null;
    const profile=new Profile(null,false,data);
    if(data.records.some((r,i)=>r!==null && !profile.records[i])) return null;
    return {profile,ghosts:raw.ghosts.map(cleanGhost)};
  } catch { return null; }
}

export function previewProgress(current,text) {
  const file=readFile(text);
  if(!file) return null;
  const incoming=file.profile;
  const next=new Profile(null,false,results(current));
  const ghosts=[];
  for(const {index:i} of levels) {
    const a=next.records[i], b=incoming.records[i];
    if(b) {
      if(!a || b.time<a.time || b.time===a.time && file.ghosts[i] && !current.ghost(i)) {
        ghosts.push([i,file.ghosts[i]]);
      }
      next.records[i]=!a?b:{
        time:Math.min(a.time,b.time),score:Math.max(a.score,b.score),
        gems:a.gems||b.gems,clean:a.clean||b.clean,first:a.first||b.first,
        heroes:heroes.filter(id=>a.heroes.includes(id)||b.heroes.includes(id)),
        wins:Math.max(a.wins,b.wins),
      };
    }
    const race=incoming.raceBest[i];
    if(race && (!next.raceBest[i] || race.time<next.raceBest[i].time)) next.raceBest[i]=race;
  }
  for(const [date,entry] of Object.entries(incoming.daily)) {
    const old=next.daily[date];
    next.daily[date]=old?{time:Math.min(old.time,entry.time),score:Math.max(old.score,entry.score)}:entry;
  }
  for(const date of Object.keys(next.daily).sort().slice(0,-90)) delete next.daily[date];
  next.cupBest=next.cupBest.map((n,i)=>Math.max(n,incoming.cupBest[i]));
  next.soloBest=Math.max(next.soloBest,incoming.soloBest);
  for(const key of ['rushBest','heroesBest','marathon']) next[key]=betterSeries(next[key],incoming[key]);
  for(const mode of ['solo','team']) {
    next.huntBest[mode]=next.huntBest[mode].map((n,i)=>Math.max(n,incoming.huntBest[mode][i]));
  }
  return {next,ghosts};
}

export function applyProgress(profile,preview) {
  Object.assign(profile,results(preview.next));
  const saved=profile.save();
  let complete=saved;
  if(saved) for(const [i,data] of preview.ghosts) {
    if(!profile.updateGhost(i,data)) complete=false;
  }
  return {saved,complete};
}
