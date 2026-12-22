import { levels, skins } from './data.js';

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
  return { score:v.score, time:v.time, gems:!!v.gems, clean:!!v.clean, first:!!v.first,
    wins:valid(v.wins)?v.wins:1 };
}

export const countStars = record => record ? 1 + Number(record.clean) + Number(record.gems) : 0;

export class Profile {
  constructor(storage, reduceMotion = false) {
    this.storage = storage;
    const raw = this.read(prefix) || {};
    const options = raw.options || {};
    this.records = levels.map(l => cleanRecord(raw.records?.[l.index]));
    this.soloBest=valid(raw.soloBest) ? raw.soloBest : 0;
    const r=raw.rushBest;
    this.rushBest=Number.isInteger(r?.cleared) && r.cleared>=1 && r.cleared<=6 && valid(r.score) && valid(r.time)
      ? {cleared:r.cleared,time:r.time,score:r.score} : null;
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
      skin:Number.isInteger(options.skin) && skins[options.skin]?.cost <= this.stars ? options.skin : 0,
    };
  }

  get stars() { return this.records.reduce((n,r) => n+countStars(r),0); }
  get completed() { return this.records.filter(Boolean).length; }
  get next() {
    const i = this.records.findIndex(r=>!r);
    return i===-1 ? 0 : i;
  }

  unlocked(i) {
    return Number.isInteger(i) && i>=0 && i<levels.length && (i===0 || !!this.records[i-1]);
  }

  read(key) {
    try { return JSON.parse(this.storage.getItem(key)); } catch { return null; }
  }

  save() {
    try {
      const { options, records, daily, soloBest, rushBest } = this;
      this.storage.setItem(prefix,JSON.stringify({ options, records, daily, soloBest, rushBest }));
      return true;
    } catch { return false; }
  }

  ghost(index) {
    const data = this.read(ghostKey(index));
    if (!Array.isArray(data) || data.length>8100 || data.length%3 || !data.every(Number.isFinite)) return null;
    return data;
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
      wins:(old?.wins||0)+1,
    };
    this.records[i]=record;
    // De spelstand heeft voorrang als privéopslag bijna vol is.
    const saved=this.save();
    const faster=!old || run.time<old.time;
    if (faster) {
      try {
        this.storage.removeItem(ghostKey(i));
        if (run.t<180) this.storage.setItem(ghostKey(i),JSON.stringify(run.ghost));
      } catch { /* Ook zonder spook blijft de tijd geldig. */ }
    }
    return { saved, faster, high:!!old && run.score>old.score, gained:countStars(record)-countStars(old) };
  }

  finishDay(date,score,time) {
    const old = this.daily[date];
    this.daily[date] = {score:Math.max(score,old?.score||0), time:best(old?.time,time)};
    for(const key of Object.keys(this.daily).sort().slice(0,-90)) delete this.daily[key];
    return { saved:this.save(), high:!old || score>old.score };
  }

  finishFight({cleared,score,time}) {
    // Vergelijk complete series. Meer verslagen bazen gaat vóór punten en tijd.
    const old=this.rushBest;
    const high=!old || cleared>old.cleared ||
      cleared===old.cleared && (score>old.score || score===old.score && time<old.time);
    if(high) this.rushBest={cleared,score,time};
    return {saved:this.save(),high};
  }

  badges() {
    const count = key => this.records.filter(r => r?.[key]).length;
    return [
      ['Ingecheckt','Red je eerste quote.',this.completed>=1],
      ['Spamfilter','Versla Spamzilla.',!!this.records[3]],
      ['Parelvisser','Pak alle parels in zes levels.',count('gems')>=6],
      ['Geen typefout','Vul tien quotes direct goed aan.',count('first')>=10],
      ['Jekko','Haal een level binnen 25 seconden.',this.records.some(r=>r && r.time<25)],
      ['Nachtdienst','Rond een dagrun af.',Object.keys(this.daily).length>0],
      ['Ongrijpbaar','Speel zes levels foutloos uit.',count('clean')>=6],
      ['Houston','Versla alle zes de eindbazen.',levels.filter(l=>l.boss).every(l=>this.records[l.index])],
      ['Overuren','Win de Bazenstrijd met één voorraad hartjes.',this.rushBest?.cleared===6],
      ['De volledige collectie','Red alle 24 quotes.',this.completed===24],
      ['200% zeker','Verdien alle 72 sterren.',this.stars===72],
    ];
  }
}
