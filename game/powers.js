import { crew } from './crew.js';
import { STEP } from './motion.js';
import { isEnemy, pop } from './hazards.js';
import { hitBoss } from './arena.js';

const duration={jekko:.65,tung:1.55,tralalero:4,fritto:5,disco:5,melon:4,robo:5,kiwi:4};
const recharge=12;
const distance=(p,target)=>Math.hypot(p.x-target.x,p.y-17-target.y);

// Eén volle lading bij vertrek. Daarna laden tijdens het lopen of sneller
// via vonken. De klok staat stil tijdens pauzes, uitleg en quizvragen.
export class Power {
  constructor(id) {
    this.id=id;
    this.duration=duration[id];
    this.charge=1;
    this.left=this.next=0;
    this.seeds=[];
    this.wave={x:0,dx:0,y:284,dy:0,w:0,kind:'wave'};
  }

  get active() { return this.left>0; }
  get ready() { return !this.active && this.charge>=1; }
  get contact() { return this.active && (this.id==='tralalero'||this.id==='melon'); }
  get magnet() { return this.active && this.id==='disco'; }

  fill(seconds) {
    if(!this.active) this.charge=Math.min(1,this.charge+seconds/recharge);
  }

  start(run) {
    this.left=this.duration;
    this.next=this.charge=0;
    const {p}=run;
    if(this.id==='jekko') {
      p.shield=true;
      run.hearts=Math.min(3,run.hearts+1);
    }
    run.emit('power',p.x,p.y-25,crew[this.id].power);
  }

  beforeMove(run,input) {
    const {p}=run;
    this.left=Math.max(0,this.left-STEP);
    this.fill(STEP);
    if(input.power && this.ready && !p.stun) this.start(run);
    if(!this.active) {
      if(p.ground===this.wave) p.ground=null;
      return;
    }
    if(this.id==='robo') {
      p.airDash=true;
      p.cooldown=Math.min(p.cooldown,.23);
    }
    if(this.id==='fritto') p.jumps=1;
    if(this.id==='tung'||this.id==='kiwi') {
      this.next-=STEP;
      if(this.next<=0) {
        if(this.id==='tung') this.strike(run);
        else this.shoot(run);
        this.next+=this.id==='tung'?.55:.32;
      }
    }
  }

  afterMove(run) {
    const {p}=run;
    if(this.active && this.id==='tralalero' && !p.ground && p.vy>=0 && p.y>=284) {
      p.y=284;
      p.vy=0;
      p.ground=this.wave;
    }
    if(!this.seeds.length) return;
    this.seeds=this.seeds.filter(seed=>{
      const target=seed.target;
      if(target.dead || target.hp===0 || (seed.life-=STEP)<=0) return false;
      const dx=target.x-seed.x, dy=target.y-seed.y;
      const d=Math.hypot(dx,dy);
      if(d<9) {
        if(target===run.boss) hitBoss(run);
        else pop(run,target);
        return false;
      }
      seed.x+=dx/d*STEP*405;
      seed.y+=dy/d*STEP*405;
      return true;
    });
  }

  strike(run) {
    const {p,boss:b}=run;
    const near=target=>distance(p,target)<=114;
    run.emit('slam',p.x,p.y-17);
    for(const h of run.map.hazards) if(isEnemy(h) && !h.dead && near(h)) pop(run,h);
    if(b?.active && b.hp) {
      b.shots=b.shots.filter(s=>!near(s));
      if(near(b)) hitBoss(run);
    }
  }

  shoot(run) {
    const {p,boss}=run;
    const targets=run.map.hazards.filter(h=>isEnemy(h) && !h.dead);
    if(boss?.active && boss.hp) targets.push(boss);
    const target=targets.sort((a,b)=>distance(p,a)-distance(p,b))[0];
    if(target && distance(p,target)<248) {
      this.seeds.push({x:p.x,y:p.y-17,target,life:1.2});
      run.emit('seed',p.x,p.y-17);
    }
  }
}
