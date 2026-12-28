import { ink, block, box, line, pixels, sparkle, surface } from './pixel.js';

const palette = {
  '#': ink, W: '#fffdeb', L: '#ffe47f', Y: '#ffcb21', O: '#f78603', B: '#a43b23',
  V: '#715baf', D: '#3e2f71', A: '#63f9ff', C: '#15c2f2', T: '#1763c6', P: '#ff49a9',
  R: '#e92753', H: '#c4b8ff',
};
const drawings = {
  quote: [
    '..#######..',
    '.#WWWWLLL#.',
    '#WWWLLLYYY#',
    '#WWLYYYYYO#',
    '#WLYYYYYYO#',
    '#LYYYYYOOO#',
    '#LYYYOOOOO#',
    '#YOOOOOOBO#',
    '.#BBBBBYOO#',
    '..####LYOB#',
    '....#LYOO#.',
    '...#LYYO#..',
    '..#LYOO#...',
    '.#YYOO#....',
    '.#BOB#.....',
    '..###......',
  ],
  gem: [
    '.....######.....',
    '...##WWWWAA##...',
    '..#WWWWAAAACC#..',
    '.#WWAAACAAACTT#.',
    '.#WAAACCAAACTT#.',
    '#WWAACCCCACCTTT#',
    '#WAAACCCCCCTTTT#',
    '#AACCCCCTCTTTTT#',
    '#AACCCCTTTTTTTV#',
    '#ACCCCTTTTTTTVV#',
    '.#CCTTTTTTTTVV#.',
    '..#TTTTTVVVVD#..',
    '...##VVVVVD##...',
    '.....######.....',
  ],
  coffee: [
    '.###########...',
    '#WWWWWWWWWWW#..',
    '#LLLLLLLLLLL#..',
    '.#OOOYYYOOO#...',
    '.#WWWWWWWWW###.',
    '.#WWWPRPRWW#WW#',
    '.#WWWPRRRWW##W#',
    '.#WWWPRRWWW#WW#',
    '.#HWWWRWWWH###.',
    '..#HHHHHHH#....',
    '...#######.....',
  ],
  heart: [
    '..###...###..',
    '.#WWW#.#PPP#.',
    '#WWPPP#PPPPR#',
    '#WPPPPPPPPRR#',
    '#PPPPPPPRRRR#',
    '#PPPPPRRRRRR#',
    '.#PPRRRRRRR#.',
    '..#RRRRRRR#..',
    '...#RRRRR#...',
    '....#RRR#....',
    '.....#R#.....',
    '......#......',
  ],
  spark: [
    '...##...',
    '..#WL#..',
    '.#WWY#..',
    '#WWYYOO#',
    '#LYYOOO#',
    '..#YO#..',
    '..#OB#..',
    '...##...',
  ],
};
const art = new Map();
export function icon(c, id, x, y, scale = 1) {
  const pattern = drawings[id];
  if (!art.has(id)) art.set(id, surface(pattern[0].length, pattern.length, ctx => pixels(ctx, pattern, palette)));
  const pic = art.get(id);
  c.drawImage(pic, Math.round(x-pic.width*scale/2), Math.round(y-pic.height*scale/2), pic.width*scale, pic.height*scale);
}
const halos = new Map();
export function glow(c, x, y, color, size) {
  if (!halos.has(color)) {
    halos.set(color, surface(96,96,g => {
      const grad = g.createRadialGradient(48,48,0,48,48,48);
      grad.addColorStop(0, color+'9e');
      grad.addColorStop(1, color+'00');
      g.fillStyle = grad;
      g.fillRect(0,0,96,96);
    }));
  }
  c.drawImage(halos.get(color),Math.round(x-size),Math.round(y-size),size*2,size*2);
}

export function pickup(c, obj, t, reduced) {
  const { kind, x } = obj;
  const phase = reduced ? 0 : t * 3.8 + x;
  const y = Math.round(obj.y + Math.sin(phase)*(kind==='spark' ? 1 : 3));
  if (kind === 'quote') {
    glow(c,x,y,'#ffb100',37);
    icon(c,kind,x-8,y,1.5);
    icon(c,kind,x+8,y,1.5);
    sparkle(c,x-13,y-12,'#fff6a0',Math.round(3+2*Math.cos(phase)));
    sparkle(c,x+12,y+11,'#ffffff',3);
  } else if (kind === 'gem') {
    glow(c,x,y,'#27ebff',24);
    icon(c,kind,x,y,1.25);
    sparkle(c,x+5,y-6,'#ebffff',Math.round(3+2*Math.cos(phase)));
  } else if (kind === 'coffee') {
    glow(c,x,y,'#ff9251',23);
    icon(c,kind,x,y,1.5);
    for (let i=0;i<6;i++) block(c,'#fff6dd',x-3+Math.sin(phase+i*.8)*1.5,y-11-i*1.5,2,2);
  } else {
    icon(c,'spark',x,y);
    if (Math.sin(phase)>.93) sparkle(c,x-2,y-2,'#fff9b0',3);
  }
}

export function flag(c, f, t) {
  const {x,y,active} = f;
  const color = active ? '#36f4a8' : '#f05488';
  box(c,ink,x-8,y-6,17,7);
  block(c,'#77669d',x-5,y-4,11,2);
  block(c,ink,x-2,y-58,5,55);
  block(c,'#ffe9bf',x,y-58,1,55);
  box(c,ink,x-4,y-61,9,9,2);
  box(c,color,x-2,y-59,5,5,1);
  for (let i=0;i<31;i++) {
    const dy = Math.sin(t*5-i*.25)*1.6;
    block(c,ink,x+2+i,y-52+dy,1,20);
    if (i<29) block(c,color,x+2+i,y-50+dy,1,16);
  }
  if (active) {
    line(c,ink,x+10,y-43,x+15,y-38,3);
    line(c,ink,x+15,y-38,x+24,y-47,3);
  } else {
    block(c,'#fff',x+14,y-48,4,7);
    block(c,'#fff',x+14,y-39,4,3);
  }
}

export function mailbox(c, x, y, t, open) {
  const light = open ? '#51ffd3' : '#ff6274';
  if (open) glow(c,x,y-37,light,53);
  box(c,ink,x-20,y-9,41,10,3);
  block(c,'#555382',x-17,y-6,35,3);
  block(c,ink,x-8,y-31,16,24);
  block(c,'#b7b2d8',x-5,y-31,5,23);
  block(c,'#5f5e98',x,y-31,5,23);
  box(c,ink,x-23,y-62,46,42,7);
  box(c,'#9b183d',x-20,y-59,40,36,5);
  box(c,'#ff4752',x-20,y-59,34,32,5);
  block(c,'#ff9b80',x-15,y-58,24,3);
  box(c,ink,x-15,y-52,26,10);
  block(c,light,x-12,y-49,20,3);
  block(c,'#ffe791',x-8,y-37,12,7);
  block(c,ink,x-6,y-35,8,2);
  block(c,ink,x+14,y-68,5,25);
  block(c,'#ffeabe',x+16,y-68,2,25);
  block(c,ink,x+14,y-72,18,12);
  block(c,light,x+17,y-69,12,6);
  if (open) {
    const dy = Math.sin(t*4)*3;
    line(c,ink,x-8,y-83+dy,x,y-76+dy,6);
    line(c,ink,x,y-76+dy,x+8,y-83+dy,6);
    line(c,light,x-8,y-83+dy,x,y-76+dy,3);
    line(c,light,x,y-76+dy,x+8,y-83+dy,3);
  }
}

export function hazard(c,h,t) {
  const { kind } = h;
  c.save();
  c.translate(Math.round(h.x),Math.round(h.y));
  if(kind==='hoop' || kind==='portal' || kind==='exit' || kind==='bubble') {
    const bubble=kind==='bubble', hoop=kind==='hoop';
    const color=hoop?'#ffbf2c':kind==='portal'?'#ff72f5':'#58faff';
    const w=bubble?18:hoop?12:16, height=bubble?18:hoop?23:27;
    if(bubble && h.pressed && t-h.pressed<.24) c.globalAlpha=.38;
    glow(c,0,0,color,34);
    for(const [tone,r] of [[ink,6],[color,3]]) {
      for(let i=0;i<60;i++) {
        const a=i/30*Math.PI;
        block(c,tone,w*Math.cos(a)-r/2,height*Math.sin(a)-r/2,r,r);
      }
    }
    for(let i=0;i<5;i++) {
      const a=i*1.257+t*2.7;
      sparkle(c,w*Math.cos(a),height*Math.sin(a),'#fffad9',2);
    }
    if(bubble) {
      block(c,'#fff',-11,-11,5,3);
      block(c,'#fff',-13,-8,3,3);
    }
    for(const s of [-1,1]) {
      const x=bubble?6*s:-3, y=bubble?3:s*7;
      line(c,ink,x,y,bubble?0:4,bubble?-4:0,5);
      line(c,color,x,y,bubble?0:4,bubble?-4:0,2);
    }
  } else if(kind==='crystals') {
    box(c,ink,-36,-5,72,8);
    block(c,h.active||h.warning?'#ff396e':'#47eeba',-34,-4,68,3);
    for(let i=-2;i<=2;i++) {
      const x=i*13, height=h.active?36+(i%2===0?8:0):h.warning?10:4;
      for(let j=0;j<height;j++) {
        const r=Math.min(6,Math.floor(j/2)+1);
        block(c,ink,x-r,j-height,r*2+1,1);
        if(r>=2) block(c,h.active?'#ff225a':'#ab72c1',x-r+2,j-height,r*2-3,1);
        if(r>3) block(c,'#ffb3da',x-3,j-height,2,1);
      }
    }
    if(h.warning) {
      box(c,ink,-5,-34,11,18);
      block(c,'#ffdf40',-1,-31,3,8);
      block(c,'#ffdf40',-1,-21,3,3);
    }
  } else if(kind==='fire') {
    const y=h.oy-h.y;
    box(c,ink,-12,y-8,25,9);
    block(c,'#c43c43',-9,y-6,19,4);
    glow(c,0,0,'#ff5119',24);
    for(let i=-2;i<=2;i++) {
      const height=Math.round(11+(Math.sin(i*17+t*21)+1)*5);
      block(c,'#fe383e',i*3-1,-height,3,height);
    }
    box(c,ink,-10,-10,21,21,7);
    box(c,'#ff352d',-8,-9,17,18,6);
    box(c,'#ffb928',-6,-7,13,13,4);
    box(c,'#fff795',-3,-3,7,9,3);
  } else if(kind==='crab') {
    for(const s of [-1,1]) {
      for(let i=0;i<3;i++) {
        const y=8+Math.sin(t*14+i*2)*2;
        line(c,ink,s*(i*4+4),3,s*(i*4+8),y,4);
        line(c,'#ff6941',s*(i*4+4),3,s*(i*4+8),y,2);
      }
      const y=Math.sin(t*7*s)*2;
      box(c,ink,s*15-6,y-11,13,13,4);
      box(c,'#ff4a42',s*15-4,y-10,9,10,3);
      block(c,ink,s*15,y-11,2,5);
    }
    box(c,ink,-13,-8,27,15,4);
    box(c,'#ff5935',-11,-6,23,11,3);
    block(c,'#ffb758',-8,1,16,3);
    for(const s of [-1,1]) {
      box(c,ink,s*5-4,-13,9,11,3);
      block(c,'#fffcef',s*5-2,-11,5,6);
      block(c,ink,s*5,-9,2,4);
    }
  } else if (kind === 'spring') {
    const dy = h.pressed && t-h.pressed < .11 ? 5 : 0;
    box(c,ink,-20,-6,40,7,1);
    for (let i=-1;i<=1;i++) {
      line(c,'#2ca6da',i*10-2,-4,i*10+3,-11+dy,4);
      line(c,'#bbffff',i*10-2,-4,i*10+3,-11+dy,2);
    }
    box(c,ink,-20,-17+dy,40,10);
    box(c,'#23ffcc',-18,-15+dy,36,5,1);
    block(c,'#cffffc',-16,-15+dy,32,2);
    for(let i=0;i<2;i++) {
      const y = -29+i*6+Math.sin(t*6)*2;
      for(const s of [-1,1]) {
        line(c,ink,0,y,s*6,y+4,5);
        line(c,'#28ffc8',0,y,s*6,y+4,2);
      }
    }
  } else if (kind === 'wind') {
    box(c,ink,-32,-9,64,10);
    block(c,'#3692bf',-30,-7,60,5);
    for(let i=-26;i<=26;i+=6) block(c,'#a4fdff',i,-7,3,5);
    for(let i=0;i<10;i++) {
      const y = (t*103 + i*47)%110;
      const x = (i*17)%64 - 32 + Math.sin(i+y*.05)*2;
      c.globalAlpha = 1-y/110;
      block(c,'#defffe',x,-y-10,2,9);
      if (i%2) {
        line(c,'#33e3ff',x,-y-10,x-4,-y-6,2);
        line(c,'#33e3ff',x,-y-10,x+4,-y-6,2);
      }
    }
  } else if (kind === 'spikes') {
    for(let x=-21; x<=21; x+=14) {
      for (let i=0;i<8;i++) {
        const y = -15+i*2;
        block(c,ink,x-i,y,2*i+1,2);
        if(i>1) {
          block(c,'#ff284f',x-i+2,y,2*i-3,2);
          block(c,'#ffe6e1',x-i+2,y,1,2);
        }
      }
    }
  } else if (kind === 'laser') {
    for(const y of [-111,-8]) {
      box(c,ink,-12,y,24,10);
      block(c,h.active || h.warning ? '#ff244b' : '#5edea0',-9,y+3,18,4);
    }
    if (h.active) {
      block(c,'#ff396281',-6,-102,12,95);
      block(c,'#ff0937',-3,-102,6,95);
      block(c,'#fff8cd',-1,-102,2,95);
    } else {
      for(let y=-99; y<-10; y+=8) block(c,h.warning ? '#ff395f' : '#f296ac7a',-1,y,2,4);
      if (h.warning) {
        box(c,ink,-6,-131,12,18);
        block(c,'#ffdb3d',-1,-128,3,8);
        block(c,'#ffdb3d',-1,-118,3,3);
      }
    }
  } else if (kind === 'saw') {
    const sx = h.ox-h.x, sy = h.oy-h.y-46;
    line(c,ink,sx,sy,0,0,4);
    line(c,'#af97d1',sx,sy,0,0,2);
    box(c,ink,sx-5,sy-5,11,11);
    for (let i=0;i<10;i++) {
      const a=i/5*Math.PI + t*3;
      const x=Math.cos(a)*12, y=Math.sin(a)*12;
      block(c,ink,x-3,y-3,7,7);
      block(c,'#ffddd9',x-2,y-2,4,4);
    }
    box(c,ink,-12,-12,25,25,6);
    box(c,'#fc2e56',-9,-9,19,19,5);
    box(c,ink,-5,-5,11,11,3);
    block(c,'#ffe48a',-1,-1,3,3);
  } else if (kind === 'mail') {
    for(const i of [-1,1]) {
      const foot = i*6+Math.sin(t*16)*3;
      block(c,ink,foot-3,9,7,4);
      block(c,'#ea3459',foot-2,10,5,2);
    }
    envelope(c);
  } else if (kind === 'drone') {
    for (const i of [-1,1]) {
      block(c,ink,i*13-1,-11,3,10);
      box(c,ink,i*13-8,-12,17,4,1);
      block(c,'#ddd8ff',i*13-7,-11,Math.floor(10+5*Math.sin(t*42)),2);
    }
    box(c,ink,-15,-9,31,20,5);
    box(c,'#d7c6ff',-12,-7,25,15,4);
    box(c,'#382955',-10,-5,21,10,3);
    block(c,'#ff3e59',-6,-2,13,4);
    block(c,'#fff3b1',-2,-2,4,3);
    glow(c,0,0,'#ff2745',9);
  }
  c.restore();
}

function envelope(c) {
  box(c,ink,-15,-10,31,21);
  block(c,'#d18baf',-13,-8,27,17);
  block(c,'#ffecce',-13,-8,27,14);
  for(const s of [-1,1]) {
    line(c,'#a65f81',s*13,7,s*4,1,2);
    line(c,ink,s*13,-7,0,2,2);
    line(c,'#ff395e',s*9,-4,s*4,-1,3);
    block(c,ink,s*6-1,0,3,4);
  }
}
