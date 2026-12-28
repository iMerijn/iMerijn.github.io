import { STEP, clamp, idle, move, runner, updateTiles } from './motion.js';

export const huntWidth=432, huntFloor=252, huntDuration=60;
export const huntModes={solo:'Solo',team:'Samen',versus:'Duel'};
export const huntWorlds=[6,7,8];
const layouts=[
  [[26,180,111],[158,112,116],[295,180,111]],
  [[39,177,89,'lift'],[172,154,88],[304,177,89,'lift']],
  [[41,185,94,'shuttle'],[167,110,98],[297,185,94,'shuttle']],
];
function platform(x,y,w,kind='ledge') {
  return {x,y,w,kind,ox:x,oy:y,dx:0,dy:0};
}

// Per opstelling dezelfde reeks vakken voor alle spelers. Het tempo neemt
// iedere twintig seconden toe en er ligt nooit twee keer buit op één plek.
export class Hunt {
  constructor(mode,stage,emit=()=>{}) {
    this.hunt=mode;
    this.stage=stage;
    this.world=huntWorlds[stage];
    this.emit=emit;
    this.duo=mode!=='solo';
    this.tiles=layouts[stage].map(args=>platform(...args));
    const floor=platform(0,huntFloor,huntWidth,'ground');
    this.tiles.push(floor);
    this.fighters=[runner(floor,this.duo?120:216)];
    if(this.duo) {
      this.fighters.push(runner(floor,312));
      this.fighters[1].dir=-1;
    }
    this.spots=[...this.tiles.slice(0,3).map(tile=>({tile,offset:tile.w/2})),
      ...[51,159,273,381].map(offset=>({tile:floor,offset}))];
    this.scores=[0,0];
    this.combos=[0,0];
    this.last=[-10,-10];
    this.t=this.frame=this.drops=this.hits=this.bestCombo=0;
    this.countdown=2.4;
    this.finished=false;
    this.items=[];
    this.bombs=[];
    this.effects=[];
    this.nextDrop=0;
    this.nextBomb=4;
    this.seed=1777+stage;
  }

  get remaining() { return Math.max(0,huntDuration-this.t); }
  get total() { return this.scores[0]+this.scores[1]; }
  get phase() { return Math.min(2,Math.floor(this.t/20)); }

  pick(list) {
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return list[Math.floor(this.seed/4294967296*list.length)];
  }

  drop() {
    const free=this.spots.filter(s=>!this.items.some(item=>item.spot===s));
    if(!free.length) return;
    let spot=this.pick(free);
    this.drops++;
    const kind=this.drops%11===0?'coffee':this.drops%5===0?'gold':'gem';
    if(this.hunt==='versus') {
      // Begin met een spiegelpaar en laat beide spelers om het goud in het midden strijden.
      if(this.drops===1) spot=this.spots[0];
      if(kind==='gold' && free.includes(this.spots[1])) spot=this.spots[1];
    }
    const add=s=>this.items.push({spot:s,kind,life:5.5,x:s.tile.x+s.offset,y:0});
    add(spot);
    if(this.hunt==='versus' && this.drops%3===1 && kind!=='gold') {
      const mirror=this.spots[[2,1,0,6,5,4,3][this.spots.indexOf(spot)]];
      if(spot!==mirror && free.includes(mirror)) add(mirror);
    }
  }

  collect(item,players) {
    if(item.kind==='coffee') {
      for(const i of players) this.fighters[i].shield=true;
      this.emit('coffee');
      return;
    }
    // Bij twee even goede vangsten delen de spelers de punten van de parel.
    const amount=item.kind==='gold'?300:100;
    const chains=this.hunt==='team'?[0]:players;
    for(const i of chains) {
      this.combos[i]=this.t-this.last[i]<=3?Math.min(5,this.combos[i]+1):1;
      this.bestCombo=Math.max(this.bestCombo,this.combos[i]);
      this.last[i]=this.t;
    }
    for(const i of players) {
      const bonus=(this.combos[this.hunt==='team'?0:i]-1)*20;
      const value=(amount+bonus)/players.length;
      this.scores[i]+=value;
      this.effect(i,'+'+value);
    }
    this.emit(item.kind==='gold'?'quote':'gem');
  }

  effect(i,text) {
    const p=this.fighters[i];
    this.effects.push({i,text,x:p.x,y:p.y-42,until:this.t+.65});
  }

  collide(bomb) {
    let hit=false;
    for(const [i,p] of this.fighters.entries()) {
      if(p.immunity>0 || Math.hypot(p.x-bomb.x,p.y-18-bomb.y)>24) continue;
      hit=true;
      p.immunity=1.35;
      if(p.shield) {
        p.shield=false;
        this.emit('block');
        this.effect(i,'Schild!');
        continue;
      }
      this.hits++;
      const loss=Math.min(100,this.scores[i]);
      this.scores[i]-=loss;
      const chain=this.hunt==='team'?0:i;
      this.combos[chain]=0;
      this.last[chain]=-10;
      this.effect(i,loss?'-'+loss:'Boem!');
      p.stun=.22;
      p.vx=p.x<bomb.x?-91:91;
      p.vy=-153;
      p.ground=null;
      this.emit('hurt');
    }
    return hit;
  }

  step(a=idle,b=idle) {
    if(this.finished) return;
    if(this.countdown>0) {
      this.countdown=Math.max(0,this.countdown-STEP);
      return;
    }
    this.t=++this.frame*STEP;
    updateTiles(this.tiles,this.t,STEP);
    this.fighters.forEach((p,i)=>{
      move(p,this.tiles,{...(i?b:a),dash:false},STEP,false,this.emit);
      p.x=clamp(p.x,17,huntWidth-17);
    });
    if(this.t>=this.nextDrop) {
      this.drop();
      this.nextDrop+=1.24-this.phase*.21;
    }
    if(this.t>=this.nextBomb) {
      const x=this.pick([44,101,159,216,273,331,388]);
      this.bombs.push({x,y:0,delay:.9});
      this.emit('warning');
      this.nextBomb+=3.8-this.phase*1.1;
    }
    this.items=this.items.filter(item=>{
      item.life-=STEP;
      const {spot}=item;
      item.x=spot.tile.x+spot.offset;
      item.y=Math.min(spot.tile.y-23,item.y+STEP*207);
      const distances=this.fighters.map(p=>Math.hypot(p.x-item.x,p.y-18-item.y));
      const d=Math.min(...distances);
      if(d<25) {
        const players=distances.map((v,i)=>v-d<.5?i:-1).filter(i=>i>=0);
        this.collect(item,players);
        return false;
      }
      return item.life>0;
    });
    this.bombs=this.bombs.filter(bomb=>{
      if(bomb.delay>0) { bomb.delay-=STEP; return true; }
      bomb.y+=STEP*(164+this.phase*35);
      return bomb.y<huntFloor && !this.collide(bomb);
    });
    this.effects=this.effects.filter(f=>f.until>this.t);
    this.finished=this.remaining<=0;
  }
}
