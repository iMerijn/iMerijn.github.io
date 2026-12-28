import { adventure, levels, tour } from './data.js';
import { questions } from './match.js';

const bosses = levels.filter(l=>l.boss);

// Houd de klassieke vragenverdeling intact. De drie extra bazen hebben ieder
// vier eigen Tourquotes. Zo komt dezelfde vraag nooit twee keer in een reeks.
function round(level, random) {
  if(level.tour) {
    const pool=tour.filter(l=>l.world===level.world);
    const {a,b,answer,tail,quote,decoys}=pool[Math.floor(random()*pool.length)];
    return {...level,a,b,answer,tail,quote,decoys};
  }
  const choice=Math.floor(random()*6);
  const index=choice<4 ? level.world*4+choice : adventure.length+level.world*2+choice-4;
  const q=questions[index];
  return {...level,...q,a:q.lead,b:''};
}

export class Rush {
  constructor(random=Math.random,kind='classic',world=0) {
    this.practice=kind==='practice' && Number.isInteger(world) && !!bosses[world];
    this.kind=this.practice?'practice':kind==='heroes'?'heroes':'classic';
    this.powered=this.kind!=='classic';
    this.title=this.practice?'Training':this.powered?'Heldenstrijd':'Bazenstrijd';
    const rounds=this.practice?[bosses[world]]:this.powered?bosses:bosses.filter(l=>!l.tour);
    this.rounds=rounds.map(level=>round(level,random));
    this.cleared=this.score=this.time=this.correct=0;
    this.hearts=3;
  }

  get length() { return this.rounds.length; }
  get done() { return this.cleared===this.length; }
  get level() { return this.rounds[this.cleared]; }

  complete(run) {
    if (!run.finished || !run.hearts || run.level!==this.level) return;
    this.cleared++;
    this.score+=run.score;
    this.time+=run.time;
    if (!run.wrong) this.correct++;
    this.hearts=Math.min(3,run.hearts+Number(!run.wrong));
  }
}
