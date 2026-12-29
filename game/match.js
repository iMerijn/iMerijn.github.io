import { adventure, tour } from './data.js';
import { STEP, clamp, runner, move, idle } from './motion.js';

// De arena leent de 24 hoofdvragen en heeft twaalf korte bonusquotes.
const bonus = [
  ['Keep u |posted|.', 'updated', 'busy'],
  ['Hi |Gents|,', 'Devs', 'Crew'],
  ['Data |driven|', 'science', 'entry'],
  ['Repost for more |reach| 👍🏽', 'likes', 'coffee'],
  ['De juiste oplossing is soms zo |eenvoudig|', 'duur', 'dichtbij'],
  ['Yusu, keine |ahnung|', 'zeit', 'fragen'],
  ['Het is een groot |larpbedrijf|', 'familiebedrijf', 'speelparadijs'],
  ['Happy |Larping|!', 'Camping', 'Shopping'],
  ['Thanks for touching |base|', 'grass', 'code'],
  ['Iets voor julie |wizzkids|?', 'techneuten', 'marketeers'],
  ['Jij was Mister |GitHub| toch?', 'Google', 'DNSSEC'],
  ['Met groene |groet|,', 'vingers', 'thee'],
];

const toQuestion=({a,b,answer,tail,quote,decoys})=>({lead:a+b,answer,tail,quote,decoys});
export const questions = [
  ...adventure.map(toQuestion),
  ...bonus.map(([script,...decoys])=>{
    const [lead,answer,tail]=script.split('|');
    return {lead,answer,tail,quote:lead+answer+tail,decoys};
  }),
];

// De volgorde in 'questions' bepaalt ook de vragen per baas in de Bazenstrijd.
export const arenaQuestions=[...questions,...tour.map(toQuestion)];

function shuffle(list,random) {
  const shuffled=[...list];
  for(let i=shuffled.length-1;i>0;i--) {
    const j=Math.floor(random()*(i+1));
    [shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]];
  }
  return shuffled;
}

export const fieldWidth=504, floorY=114;
export const answerX = i => fieldWidth*(i+.5)/3;
export const padAt = x => [0,1,2].find(i=>Math.abs(answerX(i)-x)<=72) ?? -1;

export class Match {
  constructor(duo,emit=()=>{},random=Math.random,limit=Infinity) {
    this.limit=limit;
    this.duo=duo;
    this.emit=emit;
    this.random=random;
    this.deck=[];
    this.floor={x:0,y:floorY,w:fieldWidth,dx:0,dy:0};
    this.scores=[0,0];
    this.round=this.right=this.chain=this.t=0;
    this.lives=3;
    this.finished=false;
    this.beginRound();
    this.wait=2.4;
  }

  beginRound() {
    this.round++;
    if (!this.deck.length) this.deck=shuffle(arenaQuestions,this.random);
    this.question=this.deck.pop();
    const {answer,decoys}=this.question;
    this.answers=shuffle([answer,...decoys],this.random);
    this.correct=this.answers.indexOf(answer);
    this.duration=this.duo ? 7 : Math.max(3,9-Math.floor(this.right/3)*.65);
    this.remaining=this.duration;
    this.fighters=[runner(this.floor,this.duo?213:252)];
    if (this.duo) {
      this.fighters.push(runner(this.floor,291));
      this.fighters[1].dir=-1;
    }
    this.wait=.5;
    this.verdict=null;
  }

  resolve(hits) {
    const first=hits.findIndex(i=>i===this.correct);
    // Twee treffers in hetzelfde frame zijn gelijkwaardig, ook bij twee
    // missers. Alleen als één speler goed zit is er dan een winnaar.
    const tie=hits.length===2 && hits.every(i=>i>=0) &&
      (hits[0]===this.correct)===(hits[1]===this.correct);
    const picked=hits.findIndex(i=>i>=0);
    let feedback;
    if(this.duo) {
      if(tie) feedback='Precies tegelijk! Geen punt.';
      else if(first>=0 || picked>=0) {
        const winner=first>=0 ? first : 1-picked;
        this.scores[winner]++;
        feedback=(first>=0?'Goed! ':'Mis! ')+'Punt voor speler '+(winner+1);
      } else feedback='Tijd om! Geen punt.';
    } else if (first===0) {
      this.right++;
      this.chain++;
      const amount=100+Math.ceil(this.remaining*10)+Math.min(this.chain,10)*5;
      this.scores[0]+=amount;
      feedback='Goed! +'+amount+' punten';
    } else {
      this.lives--;
      this.chain=0;
      feedback=picked===-1 ? 'Net te laat!' : 'Mis! Eén hartje kwijt.';
    }
    this.verdict={hits,feedback,good:first>=0};
    this.emit(first>=0?'gem':'wrong');
    this.wait=1.65;
  }

  step(a,b=idle) {
    if(this.finished) return;
    this.t+=STEP;
    if(this.wait>0) {
      this.wait=Math.max(0,this.wait-STEP);
      if(!this.wait && this.verdict) {
        const done=this.duo ? Math.max(...this.scores)>=5 || this.round>=12 : !this.lives || this.round>=this.limit;
        if(done) this.finished=true;
        else this.beginRound();
      }
      return;
    }
    this.remaining=Math.max(0,this.remaining-STEP);
    const hits=this.fighters.map((p,i)=>{
      const input=i===0?a:b;
      const before=p.y;
      move(p,[this.floor],{...input,dash:false},STEP,false,this.emit);
      p.x=clamp(p.x,17,fieldWidth-17);
      if (before>floorY-35 && p.y<=floorY-35) return padAt(p.x);
      return -1;
    });
    if(hits.some(i=>i>=0) || !this.remaining) this.resolve(hits);
  }
}
