import { block, box, ink, line, surface, sparkle } from './pixel.js';
import { glow } from './objects.js';

// Ontkoppel vaste decoratie van de speltijd. Dezelfde plek heeft bij het
// teruglopen dezelfde ramen, bouten, dakranden en planten.
function randomFor(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function fern(c,x,y,seed) {
  const rand = randomFor(seed);
  for (let i=0;i<8;i++) {
    const dir = i%2 ? 1 : -1;
    const h = Math.round(rand()*19)+6;
    const w = Math.round(rand()*15)+4;
    for(let k=0;k<8;k++) {
      const px = x+dir*k*w/8;
      const py = y - Math.sin(k*.29)*h;
      block(c,i%3 ? '#15564c':'#136455',px-2,py-2,5,6);
      if (k>2) block(c,i%3 ? '#4eba62':'#8adb54',px-1,py-3,3,2);
    }
  }
}

function windowPane(c,x,y,w,h,theme,rand) {
  const lit = rand()>.65;
  block(c,ink,x,y,w,h);
  block(c,lit ? theme.side : theme.deep,x+2,y+2,w-4,h-4);
  if(lit) {
    block(c,rand()>.5 ? theme.light : '#57b7df',x+3,y+3,w-6,5);
    block(c,'#fff5b480',x+3,y+3,w-6,2);
  } else {
    block(c,'#a577ff23',x+2,y+2,3,h-4);
  }
  block(c,ink,x,y+Math.floor(h*.55),w,2);
}

// Middelste laag scrolt trager dan de baan. De laag wordt één keer getekend.
export function skyline(theme, index) {
  if(['market','reef','crystal'].includes(theme.floor)) return null;
  return surface(1176, 480, c => {
    const rand = randomFor(8734+index);
    const color = theme.deep;
    for(let x=0;x<1176;x+=42) {
      const w = Math.round(rand()*68+39);
      const y = Math.round(44+rand()*74);
      block(c,color,x,y,w,480);
      if (theme.floor === 'rock') {
        box(c,'#0e4044',x-12,y-8,w+20,52,10);
        fern(c,x+20,y+4,x);
        fern(c,x+42,y+5,x*5);
        for(let j=0;j<4;j++) block(c,'#25545a',x+6+j*11,y+20,3,50+rand()*62);
      } else {
        for(let u=0;u<3;u++) {
          const h = Math.round(rand()*22);
          block(c,color,x+u*13,y-h,12,h);
        }
        if(rand()>.59) {
          const mast = Math.round(rand()*41+20);
          block(c,color,x+11,y-mast,2,mast);
          block(c,theme.light,x+10,y-mast,4,4);
        }
        for(let dx=6;dx<w-7;dx+=9) {
          for(let dy=10;dy<218;dy+=11) {
            if(rand()<.4) block(c,rand()<.8?theme.side:theme.light,x+dx,y+dy,5,6);
          }
        }
      }
    }
  });
}

function pillar(c,theme,tile,base,rand) {
  const { w } = tile;
  const { side, deep, light, floor } = theme;
  const bottom = c.canvas.height;
  block(c,ink,1,base,w-2,bottom);
  block(c,deep,5,base,w-10,bottom);
  if(floor==='market') {
    for(let x=6;x<w-8;x+=13) {
      block(c,side,x,base,6,bottom);
      block(c,'#e06246',x,base+9,2,26);
    }
    for(let y=base+22;y<bottom;y+=47) {
      block(c,ink,4,y,w-8,8);
      block(c,'#793455',4,y+2,w-8,4);
      for(let x=18;x<w-11;x+=36) {
        box(c,ink,x-8,y+7,17,20,5);
        box(c,'#e74042',x-6,y+9,13,15,4);
        block(c,'#ffaf53',x-3,y+10,7,12);
        glow(c,x,y+17,'#ff7625',14);
      }
    }
  } else if(floor==='reef') {
    for(let x=5;x<w-8;x+=14) {
      const h=Math.round(20+rand()*18);
      block(c,'#854447',x,base,12,h);
      block(c,'#ef9955',x,base,9,h-7);
      block(c,'#f8cb74',x+1,base,3,h-14);
    }
    for(let y=base+40;y<bottom;y+=17) {
      for(let x=7;x<w-9;x+=12) {
        if(rand()<.45) block(c,rand()<.8?side:light,x,y,9,3);
      }
    }
    for(const x of [7,w-15]) block(c,ink,x,base+12,6,bottom);
  } else if(floor==='crystal') {
    for(let x=7;x<w-14;x+=15) {
      const depth=Math.floor(15+rand()*50);
      box(c,side,x,base+8,12,depth,4);
      block(c,ink,x+5,base+9,6,depth-6);
      block(c,x%2?light:'#7afdf1',x+4,base+9,2,depth-9);
      block(c,light,x+5,base+depth+20,3,8);
    }
  } else if(floor==='roof' || floor==='office') {
    for(let y=base+19; y<bottom;y+=36) {
      block(c,side,5,y-3,w-10,2);
      for(let x=12; x<w-19; x+=23) windowPane(c,x,y,17,28,theme,rand);
    }
    for (const x of [6,w-10]) block(c,side,x,base,3,bottom);
    if(w>115) {
      const x = w-37;
      block(c,ink,x-2,base+6,10,bottom);
      block(c,side,x,base+8,5,bottom);
      block(c,'#c8dbff54',x,base+8,2,bottom);
      for(let y=base+20;y<bottom;y+=54) {
        block(c,ink,x-3,y,11,6);
        block(c,side,x-2,y+1,9,3);
      }
    }
  } else if (floor==='rock') {
    for (let y=base+9;y<bottom;y+=13) {
      for (let x=8+(y%2)*10;x<w-22;x+=23) {
        box(c,rand()>.5 ? '#1b4950':'#19444c',x,y,21,12);
        if (rand()>.7) block(c,side,x+3,y+1,9,2);
      }
    }
    for(let i=8;i<w-10;i+=9) {
      const depth = 11+Math.round(rand()*38);
      block(c,side,i,base,2,depth);
      for(let j=15;j<depth;j+=7) block(c,'#4eaf61',i+(j%2 ? -2:1),base+j,4,4);
    }
  } else if (floor==='tent') {
    for(let x=7;x<w-12;x+=18) block(c,'#5d285e',x,base+11,10,bottom);
    for(let y=base+19;y<bottom;y+=42) {
      block(c,ink,4,y,w-8,5);
      for(let x=12;x<w-9;x+=12) {
        const color = rand()>.5 ? '#ffe4a3' : '#f05488';
        box(c,color,x,y-1,6,6,1);
        glow(c,x+2,y+2,color,9);
      }
    }
  } else {
    for(let y=base+13;y<bottom;y+=52) {
      block(c,ink,5,y,w-10,5);
      for(let x=9;x<w-31;x+=37) {
        box(c,ink,x,y+8,34,41,3);
        box(c,side,x+2,y+10,30,37,2);
        box(c,deep,x+3,y+13,28,33,2);
        for(let i=0;i<4;i++) block(c,ink,x+7,y+19+i*4,20,2);
        block(c,light,x+8,y+39,6,2);
        block(c,side,x+16,y+39,9,2);
      }
    }
  }
}

function ledge(c,theme,tile,base) {
  const {w,kind} = tile;
  const fragile = kind==='crumble';
  box(c,ink,0,base,w,19,4);
  box(c,fragile ? '#9a483e' : theme.side,3,base+4,w-6,12,3);
  block(c,theme.deep,5,base+9,w-10,6);
  for(let x=10;x<w-7;x+=13) {
    if (fragile) {
      line(c,ink,x,base+2,x+4,base+9,2);
      line(c,ink,x+4,base+9,x,base+16,2);
    } else block(c,theme.light,x,base+10,6,2);
  }
  if (kind==='lift'||kind==='shuttle') {
    for (const x of [13,w-26]) {
      box(c,ink,x,base+16,14,7);
      block(c,'#4addff',x+3,base+20,8,2);
    }
  }
}

function decoration(c,tile,theme,base) {
  const x = 14;
  if(theme.floor==='market') {
    block(c,ink,x,base-47,5,47);
    block(c,ink,x-4,base-48,31,5);
    for(const y of [base-37,base-19]) {
      box(c,ink,x+9,y-4,17,19,4);
      box(c,'#f24832',x+11,y-3,13,16,5);
      block(c,'#ffb448',x+15,y,6,10);
      glow(c,x+17,y+4,'#ff7024',16);
    }
    return;
  }
  if(theme.floor==='reef') {
    for(const [color,size] of [[ink,21],['#ff4c54',17],['#fff9d8',10],[ink,6]]) {
      box(c,color,x+13-size/2,base-12-size/2,size,size,Math.floor(size*.3));
    }
    return;
  }
  if(theme.floor==='crystal') {
    for(let i=0;i<3;i++) {
      const h=i===1?35:18;
      box(c,ink,x+i*11,base-h,14,h,7);
      box(c,i===1?'#b159ed':'#5bdedd',x+i*11+2,base-h+3,10,h-6,5);
      block(c,'#ffeaff',x+i*11+4,base-h+8,2,h-12);
    }
    return;
  }
  if (theme.floor==='rock') {
    fern(c,x+6,base,tile.ox);
    return;
  }
  if (theme.floor==='steel') {
    for (let i=0;i<2;i++) {
      const u=x+i*15, h=17+i*6;
      box(c,'#301d37',u,base-h,19,h,1);
      block(c,'#875745',u+2,base-h+2,15,h-2);
      block(c,'#d58b55',u+8,base-h+2,4,7);
    }
    return;
  }
  if (theme.floor==='office') {
    fern(c,23,base-10,tile.ox);
    box(c,ink,10,base-16,26,17);
    block(c,'#897199',13,base-14,20,12);
    return;
  }
  if (theme.floor==='tent') {
    block(c,ink,x+8,base-30,2,30);
    box(c,ink,x,base-41,18,18,5);
    box(c,'#ffb669',x+2,base-39,14,14,4);
    glow(c,x+9,base-32,'#ff9944',19);
    return;
  }
  // Dakventilatie en kleine antenne.
  box(c,ink,x,base-23,38,24,2);
  block(c,theme.side,x+2,base-21,34,20);
  box(c,theme.deep,x+5,base-18,27,16);
  for(let i=0;i<4;i++) block(c,'#9886c0',x+8,base-16+i*4,19,1);
  block(c,ink,x+7,base-54,2,31);
  block(c,ink,x+1,base-48,16,2);
  block(c,theme.light,x+6,base-56,4,4);
}

export function paintTile(tile, theme) {
  const base = 62;
  const {kind,w} = tile;
  const full = kind === 'ground' || kind==='forward' || kind==='reverse';
  const rand = randomFor(tile.ox+4);
  return surface(w,full ? 430 : base+25, c => {
    if (full) {
      pillar(c, theme, tile, base, rand);
      if (tile.x===0 || (w>120 && !tile.code) || (w>=150 && tile.code==='q')) decoration(c,tile,theme,base);
      block(c,ink,0,base,w,17);
      block(c,theme.side,2,base+4,w-4,9);
      for(let x=5;x<w-12;x+=20) {
        block(c,theme.deep,x,base+8,15,4);
        block(c,theme.light,x+1,base+8,5,1);
      }
    } else ledge(c,theme,tile,base);
    const color = kind==='crumble' ? '#ff8b67' : theme.top;
    block(c,ink,0,base-2,w,6);
    block(c,color,2,base,w-4,5);
    block(c,'#fff8d5',3,base,w-6,2);
    if (theme.floor === 'rock' && full) {
      for(let x=3;x<w-6;x+=6) block(c,'#78ca4c',x,base+4,5,Math.round(rand()*7+2));
    }
    if(kind==='crumble') {
      for(let x=10;x<w-8;x+=13) line(c,ink,x-1,base,x+2,base+5,2);
    }
  });
}

export function tileLayer(c, tile, bitmap, t) {
  const { x, y, w, kind, gone } = tile;
  if (gone > 0) {
    for(let i=2;i<w;i+=7) block(c,'#fc99a95c',x+i,y,4,2);
    return;
  }
  const shake = tile.collapse > 0 ? Math.sin(t*56)*2 : 0;
  c.drawImage(bitmap,Math.round(x+shake),Math.round(y-62));
  if (kind==='forward' || kind==='reverse') {
    const d = kind==='forward' ? 1 : -1;
    const offset = Math.floor(t*40*d)%18;
    block(c,ink,x+3,y+4,w-6,11);
    for (let i=-18; i<w+18; i+=18) {
      const u = x+i+offset;
      if(u<=x+8 || u>=x+w-8) continue;
      for(const s of [-1,1]) line(c,'#ffe679',u-d*2,y+9+s*3,u+d*2,y+9,2);
    }
  }
  if (kind==='lift'||kind==='shuttle') {
    for (const i of [19,w-20]) {
      glow(c,x+i,y+24,'#47ecff',13);
      block(c,'#7effff',x+i-2,y+22,5,Math.floor(4+Math.sin(31*t)*2));
    }
  }
}

export function atmosphere(c, world, width, height, cam, t) {
  const count = world===4 ? 72 : 26;
  for(let i=0;i<count;i++) {
    const span = width + 60;
    const x = ((i*187.19 + t*(i%3+1)*-6 - cam*.12) % span + span)%span - 25;
    const y = (i*127 + t*(world===4?211:(i%4+1)*5))%height;
    if(world===4) line(c,'#aeccfc43',x,y,x-3,y+11);
    else if(world===2) {
      line(c,'#96ed767d',x,y,x+Math.sin(t*2+i)*3,y+3,2);
    } else if (world===0 && i%4===0) {
      const dy = Math.sin(t*4+i);
      line(c,'#ffebd4bc',x,y,x+5,y+dy*3,2);
    } else if (world===5 && i%8===0) {
      line(c,'#fff3d990',x,y,x+8,y-5);
    } else sparkle(c,x,y,'#ffe9a1',Math.max(1,Math.round(1.6+Math.sin(t*3+i))));
  }
}
