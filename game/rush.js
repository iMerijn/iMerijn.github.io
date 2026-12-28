import { adventure } from './data.js';
import { questions } from './match.js';

// Elke baas krijgt een van de vier wereldquotes of twee eigen bonusvragen.
// Daardoor zit er nooit twee keer dezelfde vraag in een serie.
export class Rush {
  constructor(random=Math.random) {
    this.rounds=adventure.filter(l=>l.boss).map(l=>{
      const choice=Math.floor(random()*6);
      const index=choice<4 ? l.world*4+choice : adventure.length+l.world*2+choice-4;
      const q=questions[index];
      return {...l,...q,a:q.lead,b:''};
    });
    this.cleared=this.score=this.time=this.correct=0;
    this.hearts=3;
  }

  get done() { return this.cleared===this.rounds.length; }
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
