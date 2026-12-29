import { huntWorlds } from './hunt.js';
import { validHero, heroes, styles } from './crew.js';
import { chapter, adventure, tour, TOUR_START, levels, skins } from './data.js';

const prefix = 'quote-rush.v1';
const ghostKey = i => prefix+'.ghost.'+i;
const valid = n => Number.isFinite(n) && n>=0;
const best = (a,b) => !a || b<a ? b : a;

// Zelfde dagrun voor iedereen. De datum wisselt om middernacht in Nederland.
export function dayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('sv-SE',{
    timeZone:'Europe/Amsterdam', year:'numeric', month:'2-digit', day:'2-digit',
  }).formatToParts(date);
  const component = id => parts.find(part => part.type===id).value;
  return ['year','month','day'].map(component).join('-');
}

export function dailyLevels(date) {
  // De lokale datum is al bepaald. Tel kalenderdagen zonder zomer-/wintertijd.
  const day = Date.parse(date+'T00:00:00Z') / 86400000;
  const block = Math.floor(day/6);
  // Per zes dagen komt elke wereld één keer als start én als finale aan bod.
  // Verander na elk blok de afstand tussen die twee werelden.
  const start = day%6;
  const end = (start+1+block%5)%6;
  const others = [0,1,2,3,4,5].filter(w=>w!==start && w!==end);
  const middle = others[(day+Math.floor(block/5))%4];
  return [start*4+block%3, middle*4+(day+Math.floor(block/3))%3, end*4+3];
}

function cleanRecord(v) {
  if (!v || !valid(v.time) || !valid(v.score)) return null;
  return { time:v.time, score:v.score, gems:!!v.gems, clean:!!v.clean, first:!!v.first,
    heroes:heroes.filter(id=>Array.isArray(v.heroes) && v.heroes.includes(id)),
    wins:valid(v.wins)?v.wins:1 };
}

function fightRecord(r,limit) {
  return Number.isInteger(r?.cleared) && r.cleared>=1 && r.cleared<=limit && valid(r.score) && valid(r.time)
    ? {cleared:r.cleared,time:r.time,score:r.score} : null;
}

export const countStars = record => record ? 1 + Number(record.clean) + Number(record.gems) : 0;

export function cleanGhost(data) {
  if(!Array.isArray(data) || !data.length || data.length>8100 || data.length%3) return null;
  for(let i=0;i<data.length;i+=3) {
    const x=data[i],y=data[i+1],pose=data[i+2];
    if(!Number.isInteger(x) || x<0 || x>50000 || !Number.isInteger(y) || y<0 || y>500 ||
       !Number.isInteger(pose) || Math.abs(pose)<1 || Math.abs(pose)>4) return null;
  }
  return data;
}

export class Profile {
  constructor(storage, reduceMotion = false, initial) {
    this.storage = storage;
    const raw = initial ?? this.read(prefix) ?? {};
    const options = raw.options || {};
    this.records = levels.map(l => cleanRecord(raw.records?.[l.index]));
    this.huntBest={};
    for(const mode of ['solo','team']) {
      this.huntBest[mode]=huntWorlds.map((_,i)=>{
        const score=raw.huntBest?.[mode]?.[i];
        return valid(score)?score:0;
      });
    }
    this.raceBest={};
    for(const {index,boss} of levels) {
      const entry=raw.raceBest?.[index];
      if(!boss && valid(entry?.time) && entry.time>0 && entry.time<=90 && validHero(entry.hero)) {
        const {time,hero,code}=entry;
        this.raceBest[index]={time,hero,code:typeof code==='string' && code.length<=1850?code:null};
      }
    }
    this.cupBest=[0,1,2].map(i=>{
      const n=raw.cupBest?.[i];
      return Number.isInteger(n) && n>=0 && n<=3?n:0;
    });
    this.soloBest=valid(raw.soloBest) ? raw.soloBest : 0;
    this.rushBest=fightRecord(raw.rushBest,6);
    this.heroesBest=fightRecord(raw.heroesBest,9);
    const series=raw.marathon;
    this.marathon=Number.isSafeInteger(series?.cleared) && series.cleared>0 && valid(series.score) &&
      Number.isInteger(series.seed) && series.seed>=1 && series.seed<=999999 ?
      {cleared:series.cleared,score:series.score,seed:series.seed} : null;
    this.studio=typeof raw.studio==='string' && raw.studio.length<60?raw.studio:null;
    this.daily = {};
    for (const [key,record] of Object.entries(raw.daily || {})) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(key) && valid(record?.score) && valid(record?.time)) {
        this.daily[key] = { score:record.score, time:record.time };
      }
    }
    this.options = {
      sound:options.sound!==false, music:options.music!==false, effects:options.effects!==false,
      reduced:typeof options.reduced==='boolean' ? options.reduced : reduceMotion,
      slow:options.slow===true, ghost:options.ghost===true,
      hero:validHero(options.hero)?options.hero:'jekko',
      partner:validHero(options.partner)?options.partner:'tung',
      styles:this.cleanStyles(options.styles,false),
      partnerStyles:this.cleanStyles(options.partnerStyles,true),
      skin:Number.isInteger(options.skin) && skins[options.skin]?.cost <= this.stars ? options.skin : 0,
    };
  }

  canWear(id,index) {
    return validHero(id) && Number.isInteger(index) &&
      styles[id][index]?.cost<=(id==='jekko'?this.stars:this.tourStars);
  }

  cleanStyles(raw,second) {
    const choices={};
    for(const id of heroes) {
      if((second || id!=='jekko') && this.canWear(id,raw?.[id])) choices[id]=raw[id];
    }
    return choices;
  }

  chooseStyle(slot,index) {
    const id=this.options[slot];
    if(!this.canWear(id,index)) return false;
    if(slot==='hero' && id==='jekko') this.options.skin=index;
    else this.options[slot==='partner'?'partnerStyles':'styles'][id]=index;
    return true;
  }

  get stars() { return adventure.reduce((n,l)=>n+countStars(this.records[l.index]),0); }
  get tourStars() { return tour.reduce((n,l)=>n+countStars(this.records[l.index]),0); }
  get completed() { return adventure.filter(l=>this.records[l.index]).length; }
  get tourCompleted() { return tour.filter(l=>this.records[l.index]).length; }
  get next() { return adventure.find(l=>!this.records[l.index])?.index ?? 0; }
  get nextTour() { return tour.find(l=>!this.records[l.index])?.index ?? TOUR_START; }

  totalFor(level,key) {
    return chapter(level).reduce((sum,l)=>sum+(this.records[l.index]?.[key]||0),0);
  }

  heroWins(id) {
    return tour.filter(l=>this.records[l.index]?.heroes.includes(id)).length;
  }

  crown(id) {
    const n=this.heroWins(id);
    return n===tour.length?'diamond':n>=3?'gold':null;
  }

  crowned(id) { return !!this.crown(id); }

  // Bied een al geopende etappe aan waar deze held nog geen stempel heeft.
  nextForHero(id) {
    return tour.find(l=>this.unlocked(l.index) && !this.records[l.index]?.heroes.includes(id)) ?? tour[0];
  }

  unlocked(i) {
    return Number.isInteger(i) && i>=0 && i<levels.length && (i===0 || i===TOUR_START || !!this.records[i-1]);
  }

  read(key) {
    try { return JSON.parse(this.storage.getItem(key)); } catch { return null; }
  }

  save() {
    try {
      const { options, records, daily, soloBest, rushBest, heroesBest, raceBest, huntBest, cupBest, studio, marathon } = this;
      this.storage.setItem(prefix,JSON.stringify({ options, records, daily, soloBest, rushBest, heroesBest, raceBest, huntBest, cupBest, studio, marathon }));
      return true;
    } catch { return false; }
  }

  ghost(index) {
    return cleanGhost(this.read(ghostKey(index)));
  }

  updateGhost(index,data) {
    try {
      if(data) this.storage.setItem(ghostKey(index),JSON.stringify(data));
      else this.storage.removeItem(ghostKey(index));
      return true;
    } catch { return false; }
  }

  finish(run) {
    const i = run.level.index;
    const old = this.records[i];
    const record = {
      time:best(old?.time,run.time),
      score:Math.max(old?.score||0,run.score),
      gems:old?.gems || run.gems===3,
      clean:old?.clean || run.misses===0 && run.wrong===0,
      first:old?.first || run.wrong===0,
      heroes:heroes.filter(id=>old?.heroes.includes(id) || id===run.hero),
      wins:(old?.wins||0)+1,
    };
    this.records[i]=record;
    // De spelstand heeft voorrang als privéopslag bijna vol is.
    const saved=this.save();
    const faster=!old || run.time<old.time;
    if(faster && saved) this.updateGhost(i,run.t<180?run.ghost:null);
    return { saved, faster, high:!!old && run.score>old.score, gained:countStars(record)-countStars(old) };
  }

  dayCheckpoint(date) {
    const saved=this.read(prefix+'.day');
    if(saved?.date!==date || ![1,2].includes(saved.position)) return null;
    const {position,score,gems,time}=saved;
    if(!Number.isSafeInteger(gems) || gems<0 || gems>position*3 ||
      !Number.isSafeInteger(score) || score<0 || score>position*100000 || !valid(time) || !time) return null;
    return {date,position,score,gems,time,levels:dailyLevels(date)};
  }

  saveDay({date,position,score,time,gems}) {
    try {
      // Een ronde die gisteren begon mag de nieuwe dagrun niet overschrijven.
      if(date!==dayKey()) return true;
      if(position===2) this.storage.removeItem(prefix+'.day');
      else this.storage.setItem(prefix+'.day',JSON.stringify({date,position:position+1,score,time,gems}));
      return true;
    } catch { return false; }
  }

  finishDay(date,score,time) {
    const old = this.daily[date];
    this.daily[date] = {score:Math.max(score,old?.score||0), time:best(old?.time,time)};
    for(const key of Object.keys(this.daily).sort().slice(0,-90)) delete this.daily[key];
    return { saved:this.save(), high:!old || score>old.score };
  }

  finishMarathon({cleared,score,seed}) {
    const best=this.marathon;
    const high=cleared>0 && (!best || cleared>best.cleared || cleared===best.cleared && score>best.score);
    if(high) this.marathon={cleared,score,seed};
    return {high,saved:this.save()};
  }

  finishRace(race) {
    const {index}=race.track, record=race.result;
    if(!record || this.raceBest[index]?.time<=record.time) return {high:false,record};
    this.raceBest[index]=record;
    return {high:true,saved:this.save(),record};
  }

  finishHunt(match) {
    const {hunt,stage,total}=match;
    if(!match.finished || hunt==='versus' || total<=this.huntBest[hunt][stage]) return {high:false};
    this.huntBest[hunt][stage]=total;
    return {high:true,saved:this.save()};
  }

  finishFight({cleared,score,time,kind}) {
    if(kind==='practice'||!cleared) return {saved:false,high:false};
    const key=kind==='heroes'?'heroesBest':'rushBest';
    // Vergelijk complete series. Meer verslagen bazen gaat vóór punten en tijd.
    const old=this[key];
    const high=!old || cleared>old.cleared ||
      cleared===old.cleared && (score>old.score || score===old.score && time<old.time);
    if(high) this[key]={cleared,score,time};
    return {saved:this.save(),high};
  }

  badges() {
    const count = key => adventure.filter(l=>this.records[l.index]?.[key]).length;
    return [
      ['Ingecheckt','Red je eerste quote.',this.completed>=1],
      ['Spamfilter','Versla Spamzilla.',!!this.records[3]],
      ['Parelvisser','Pak alle parels in zes levels.',count('gems')>=6],
      ['Geen typefout','Vul tien quotes direct goed aan.',count('first')>=10],
      ['Jekko','Haal een level binnen 25 seconden.',adventure.some(l=>this.records[l.index]?.time<25)],
      ['Nachtdienst','Rond een dagrun af.',Object.keys(this.daily).length>0],
      ['Ongrijpbaar','Speel zes levels foutloos uit.',count('clean')>=6],
      ['Houston','Versla alle zes de eindbazen.',adventure.filter(l=>l.boss).every(l=>this.records[l.index])],
      ['Overuren','Win de Bazenstrijd met één voorraad hartjes.',this.rushBest?.cleared===6],
      ['De volledige collectie','Red alle 24 quotes.',this.completed===24],
      ['200% zeker','Verdien alle 72 sterren.',this.stars===72],
      ['Nachtritme','Versla Gongzilla op de nachtmarkt.',!!this.records[27]],
      ['Schaakmat','Versla Kapitein Krab op het rif.',!!this.records[31]],
      ['Glitchvrij','Red alle twaalf quotes uit de Tour.',this.tourCompleted===tour.length],
      ['Gekroond','Haal met dezelfde held drie verschillende Tourlevels.',heroes.some(id=>this.crowned(id))],
      ['Volle bezetting','Haal met alle acht helden een Tourlevel.',heroes.every(id=>this.heroWins(id)>0)],
      ['Parelduiker','Pak 3.000 punten in je eentje in Pareljacht.',this.huntBest.solo.some(n=>n>=3000)],
      ['Tandem','Verzamel samen 5.000 punten in Pareljacht.',this.huntBest.team.some(n=>n>=5000)],
      ['Lange adem','Haal zes rondes in Eindeloos.',this.marathon?.cleared>=6],
      ['Fotofinish','Zet je eerste racetijd neer.',Object.keys(this.raceBest).length>0],
      ['Wereldreiziger','Zet in alle negen werelden een racetijd neer.',new Set(Object.keys(this.raceBest).map(i=>levels[i].world)).size===9],
      ['Boss boven baas','Versla alle negen bazen in de Heldenstrijd.',this.heroesBest?.cleared===9],
      ['Koningshuis','Verdien met alle acht helden een kroon.',heroes.every(id=>this.crowned(id))],
      ['Tour de force','Pak alle 36 sterren van de Tour.',this.tourStars===tour.length*3],
    ];
  }
}
