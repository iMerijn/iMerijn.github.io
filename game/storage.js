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
  let seed = Number(date.replaceAll('-',''));
  const random = n => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  };
  const worlds = [0,1,2,3,4,5];
  return [0,1,2].map(i => {
    const world = worlds.splice(random(worlds.length),1)[0];
    return 4*world + (i===2 ? 3 : random(3));
  });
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
      const { options, records, daily, soloBest } = this;
      this.storage.setItem(prefix,JSON.stringify({ options, records, daily, soloBest }));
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
      ['De volledige collectie','Red alle 24 quotes.',this.completed===24],
      ['200% zeker','Verdien alle 72 sterren.',this.stars===72],
    ];
  }
}
