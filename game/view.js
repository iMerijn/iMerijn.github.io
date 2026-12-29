import { crew } from './crew.js';
import { worlds } from './data.js';
import { GHOST_FPS } from './run.js';
import { clamp } from './motion.js';
import { ink, block, box, line, sparkle } from './pixel.js';
import { drawHero } from './cat.js';
import { flag, glow, hazard, mailbox, pickup } from './objects.js';
import { monster } from './monsters.js';
import { atmosphere, paintTile, skyline, tileLayer } from './scenery.js';
import { distant } from './ambient.js';

const bursts = {
  hoop:['#ffbd42',20],portal:['#ff46de',28],warp:['#85ffff',30],bubble:['#b9ffff',22],
  power:['#fffba8',20],slam:['#ffb937',22],seed:['#b7ff54',4],
  land: ['#eadbfd',4], jump: ['#ffeab7',6], double: ['#b2ffff',14], dash: ['#76ffff',13],
  wind: ['#6be8ff',9], spring: ['#58ffc9',17], quote: ['#ffd23e',24], gem: ['#54eeff',18],
  coffee: ['#ffcc7b',12], spark: ['#ffdd65',4], flag: ['#54ffc0',16], heal: ['#ff5876',10],
  pop: ['#fff0c8',16], block: ['#55eeff',15], hurt: ['#ff426a',17], strike: ['#fca653',26],
  defeat: ['#ffc221',65], finish: ['#37ffc6',40],
};

export class View {
  constructor(canvas, backdrop) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.backdrop = backdrop;
    this.backdrop.addEventListener('load',()=>{
      if(backdrop.complete && backdrop.naturalWidth) backdrop.classList.add('ready');
    });
    this.resize();
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    // Laat in de arena ook op een smal scherm ruimte voor de held aan beide randen.
    const zoom = Math.min(h/360,w/(this.run?.boss?444:400));
    this.w = this.canvas.width = Math.round(w / zoom);
    this.h = this.canvas.height = Math.round(h / zoom);
    this.ctx.imageSmoothingEnabled = false;
    this.raised = Math.round((this.h-360) * .46);
  }

  prepare(theme) {
    // De lucht blijft zichtbaar tijdens de download en bij een netwerkfout.
    // Laat bij een wissel nooit de afbeelding van de vorige wereld staan.
    const image=this.backdrop;
    const src='./art/'+theme.id+'.webp';
    image.parentElement.dataset.world=theme.id;
    image.parentElement.style.backgroundColor=theme.sky;
    if(image.getAttribute('src')!==src || (image.complete && !image.naturalWidth)) {
      image.classList.remove('ready');
      image.src=src;
      if(image.complete && image.naturalWidth) image.classList.add('ready');
    }
  }

  load(run, options, ghost, crown=null) {
    this.crown=crown;
    this.run = run;
    this.theme = worlds[run.level.world];
    this.options = options;
    this.ghost = ghost;
    this.prepare(this.theme);
    this.blocks = run.map.tiles.map(tile => paintTile(tile,this.theme));
    this.mid = skyline(this.theme,run.level.index);
    this.cam = this.shake = this.lift = 0;
    this.fx = [];
    this.past = [];
    this.resize();
    if (run.rush) this.cam = run.map.arena+179-this.w/2;
  }

  event(type,x,y,value) {
    if (type==='respawn' || type==='warp') this.cam = Math.max(0,x-this.w*.32);
    if (this.options.reduced) return;
    if(type==='slam') this.fx.push({x,y,vx:0,vy:0,life:.36,max:.36,ring:true});
    if (type==='hurt' || type==='strike') this.shake = .17;
    if (type==='defeat') this.shake = .28;
    if (!bursts[type]) return;
    const [color,count] = bursts[type];
    const small = type==='spark' || type==='land' || type==='jump';
    for (let i=0;i<count;i++) {
      const angle=Math.random()*Math.PI*2;
      const speed=(small?42:134)*Math.random();
      const life=(small?.2:.48) * (.55+Math.random());
      this.fx.push({ x,y, vx:Math.cos(angle)*speed, vy:Math.sin(angle)*speed-34,
        life, max:life, color:i%4 ? color : '#fffddb', size:1+Math.floor(Math.random()*(small?2:4)) });
    }
    // Laat bij een lange reeks één bonus per groep zien, ook als er vijf
    // vonken in een fractie van een seconde worden opgepakt.
    const combo=type==='spark' && value===5 && !this.fx.some(f=>f.combo);
    const text=combo?'Combo +30':type==='quote'?'+300':typeof value==='string'?value:null;
    if(text && type!=='power') this.fx.push({x,y:y-18,vx:0,vy:-42,life:.66,max:.66,color,text,combo});
  }

  effects(c,dt) {
    this.fx = this.fx.filter(f => (f.life -= dt)>0);
    for(const f of this.fx) {
      f.x+=f.vx*dt;
      f.y+=f.vy*dt;
      c.globalAlpha = Math.min(1,f.life/f.max*2);
      if(f.ring) {
        const radius=114*(1-(f.life/f.max)**2);
        for(let i=0;i<96;i++) {
          const a=i/48*Math.PI;
          block(c,i%3?'#ffbf3b':'#fffee0',f.x+radius*Math.cos(a),f.y+radius*Math.sin(a),5,4);
        }
      } else if (f.text) {
        c.textAlign='center';
        c.font='bold 14px Pixel, monospace';
        c.lineWidth=3;
        c.strokeStyle=ink;
        c.fillStyle=f.color;
        c.strokeText(f.text,f.x,f.y);
        c.fillText(f.text,f.x,f.y);
      } else {
        f.vy+=220*dt;
        block(c,f.color,f.x,f.y,f.size,f.size);
      }
    }
    c.globalAlpha=1;
  }

  drawPlayer(c,p,t,dt) {
    const {reduced,ghost} = this.options;
    if (this.ghost && ghost) {
      const n = Math.floor(this.run.t*GHOST_FPS)*3;
      const [x,y,a] = this.ghost.slice(n,n+3);
      if (a && Math.abs(x-p.x)>13) {
        c.globalAlpha = .35;
        drawHero(c,{ x,y,dir:Math.sign(a),dash:Math.abs(a)===3,ground:Math.abs(a)<3,
          vx:Math.abs(a)===2?181:0,gait:t*21,vy:1 },this.options,t);
        c.globalAlpha = 1;
        sparkle(c,x,y-50,'#ceffff',3);
      }
    }
    if (p.ground) {
      box(c,'#190e4275',p.x-15,p.y-2,32,5);
    }
    if (!reduced) {
      // Afdrukken van eerdere loopstanden volgen het echte pad van de dash.
      if (p.dash && (!this.past.length || Math.abs(this.past.at(-1).x-p.x)>7)) this.past.push({...p,life:.15});
      this.past = this.past.filter(s=>(s.life-=dt)>0);
      for(const s of this.past) {
        c.globalAlpha = s.life*2;
        drawHero(c,s,this.options,t);
      }
      c.globalAlpha = 1;
      if(p.dash) {
        for(let i=0;i<5;i++) {
          const y=p.y-5-i*7;
          line(c,i%2 ? '#f5ffff':crew[this.options.hero].color,p.x-p.dir*10,y,p.x-p.dir*(48+Math.sin(t*23+i)*24),y,2);
        }
      }
    }
    if(p.shield) {
      glow(c,p.x,p.y-20,'#00e7ff',37);
      for(let i=0;i<26;i++) {
        const a=i/13*Math.PI+t;
        block(c,'#c7ffff',p.x+28*Math.cos(a),p.y-21+28*Math.sin(a),2,2);
      }
    }
    const power=this.run.power;
    if(power) {
      for(const seed of power.seeds) {
        box(c,ink,seed.x-5,seed.y-5,11,11,4);
        box(c,'#d7ff32',seed.x-3,seed.y-3,7,7,2);
        block(c,'#fff',seed.x,seed.y-2,2,2);
      }
      if(power.active) {
        const color=crew[this.run.hero].color;
        glow(c,p.x,p.y-21,color,38);
        if(power.id==='tralalero') {
          for(let i=0;i<18;i++) {
            const x=p.x+(15-i*3)*p.dir, y=p.y+Math.sin(i*.6+t*12)*2;
            block(c,'#178bfa',x,y,4,8);
            block(c,i%2?color:'#e4ffff',x,y,4,4);
          }
        }
        if(!reduced) for(let j=0;j<7;j++) {
          const a=j*6.28/7+t*4, r=power.magnet?44+16*Math.sin(a+t):30;
          sparkle(c,p.x+r*Math.cos(a),p.y-21+r*Math.sin(a),color,2);
        }
      }
    }
    const swing=power?.id==='tung' && power.active && power.next>.4;
    drawHero(c,swing?{...p,swing}:p,this.options,t);
    if(this.crown) {
      const diamond=this.crown==='diamond';
      const x=p.x, y=p.y-54-(reduced?0:Math.sin(t*5));
      box(c,ink,x-8,y-4,17,10);
      block(c,diamond?'#27c4f9':'#ffb031',x-6,y,13,4);
      for(const u of [-5,0,5]) block(c,diamond?'#b8ffff':'#fff387',x+u-1,y-2,3,4);
      block(c,diamond?'#8047ef':'#e64268',x-1,y+1,3,2);
      if(diamond) sparkle(c,x+6,y-3,'#fff',reduced?2:2+Math.round(Math.sin(t*6)));
    }
    if (!p.ground && p.jumps > 0 && !p.dash) {
      block(c,ink,p.x-6,p.y+4,13,4);
      block(c,'#54ffdf',p.x-5,p.y+5,11,2);
    }
  }

  draw(dt, clock) {
    const {p, map,boss, level} = this.run;
    const c = this.ctx, w=this.w, h=this.h;
    const reduced = this.options.reduced;
    if (reduced) {
      this.shake=0;
      this.fx.length=this.past.length=0;
    }
    const t = reduced ? this.run.t : clock;
    const end = Math.max(0,map.width-w);
    const target = boss?.hp && (boss.active || this.run.rush) ? map.arena+179-w/2 : p.x-w*.312;
    if(!dt) this.cam=target;
    else this.cam += (clamp(target,0,end)-this.cam) * (1 - Math.exp(-dt*10));
    this.cam = clamp(this.cam,0,end);
    // Volg bij hoge sprongen alleen het bovenste deel van de baan.
    this.lift += (Math.max(0,125-p.y-this.raised) - this.lift) * (1-Math.exp(-dt*8));
    this.shake = Math.max(0,this.shake-dt);
    const cam = Math.round(this.cam), top = this.raised + Math.round(this.lift);
    this.backdrop.style.transform='translate3d('+(-12*cam/map.width).toFixed(3)+'%,0,0)';
    c.clearRect(0,0,w,h);
    c.save();
    if (this.shake) c.translate(Math.round((Math.random()-.5)*this.shake*27),Math.round((Math.random()-.5)*this.shake*22));
    if (!reduced) distant(c,level,w,this.raised+this.lift*.36,cam,t);
    c.globalAlpha = this.theme.floor==='rock' ? .61 : .71;
    if(this.mid) {
      for(let i=-(Math.floor(cam*.28)%this.mid.width);i<w;i+=this.mid.width) c.drawImage(this.mid,i,top+172);
    }
    c.globalAlpha=1;
    if (!reduced) atmosphere(c,level.world,w,h,cam,t);
    c.translate(-cam,top);
    const visible = (x,margin=54) => x>cam-margin && x<cam+w+60;
    for(let i=0;i<map.tiles.length;i++) {
      const tile = map.tiles[i];
      if (visible(tile.x,tile.w+15)) tileLayer(c,tile,this.blocks[i],this.run.t);
    }
    for(const f of map.flags) if(visible(f.x)) flag(c,f,t);
    if(visible(map.finish)) mailbox(c,map.finish,284,t,this.run.parts===2 && !boss?.hp);
    for(const item of map.items) if(!item.taken && visible(item.x)) pickup(c,item,t,reduced);
    const gem=this.run.lesson?.target;
    if(gem && !gem.taken && visible(gem.x)) {
      const y=gem.y-31+(reduced?0:Math.round(Math.sin(t*5)*3));
      for(let i=0;i<4;i++) {
        block(c,ink,gem.x-10+i*2,y+2*i,20-i*4,5);
        block(c,'#ffe35b',gem.x-8+i*2,y+2*i,16-i*4,2);
      }
    }
    for(const obj of map.hazards) {
      if(obj.dead) continue;
      if(visible(obj.x)) hazard(c,obj,this.run.t);
      if(obj.exit && visible(obj.exit.x)) hazard(c,{...obj.exit,kind:'exit'},this.run.t);
    }
    if(boss && visible(boss.x,95)) monster(c,boss,this.run.t,reduced);
    this.drawPlayer(c,p,t,dt);
    this.effects(c,dt);
    c.restore();
    // In staande stand verdwijnt de onderkant onder de aanraakknoppen.
    const bottom = top+300;
    if (h>410) {
      const grad=c.createLinearGradient(0,bottom,0,bottom+163);
      grad.addColorStop(0,'#100d2800');
      grad.addColorStop(1,'#100d28');
      c.fillStyle=grad;
      c.fillRect(0,bottom,w,h-bottom);
    }
  }
}
