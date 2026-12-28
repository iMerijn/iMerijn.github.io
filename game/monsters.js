import { ink, block, box, line, sparkle } from './pixel.js';
import { glow } from './objects.js';

function parcel(c, x, y, w) {
  const size = w*2+1;
  box(c,ink,x-w,y-w,size,size);
  block(c,'#f9b555',x-w+2,y-w+2,size-4,size-4);
  block(c,'#bf5f31',x-w+2,y+w-4,size-4,3);
  block(c,'#ffec9f',x-w+2,y-w+2,size-4,2);
  block(c,'#e98235',x-2,y-w+2,5,size-4);
  block(c,'#fff6b8',x-w+3,y-w+5,Math.round(w*.55),Math.round(w*.35));
}

function paper(c,x,y) {
  box(c,ink,x-9,y-6,19,13);
  block(c,'#fff8df',x-7,y-4,15,9);
  for (const dir of [-1,1]) line(c,'#e43260',x+7*dir,y-4,x,y+1,2);
}

function flame(c,x,y,t) {
  const h = Math.round(14 + Math.sin(t*35)*4);
  for(let i=0;i<7;i++) {
    block(c,i<3 ? '#ff493b' : '#ffc024',x-7+i,y,15-i*2,Math.round(h*i/7)+2);
  }
  block(c,'#fff4ad',x-2,y,5,7);
}

function machine(c, b, t) {
  const pulse = Math.sin(t*6);
  switch (b.id) {
    case 6: // Gongzilla
      for(const s of [-1,1]) {
        const x=s*33,y=-8+s*pulse*9;
        line(c,ink,s*27,18,x,y,9);
        line(c,'#c46938',s*27,18,x,y,5);
        box(c,ink,x-8,y-8,17,17,6);
        box(c,'#e32848',x-6,y-6,13,13,4);
        block(c,'#ffb867',x-3,y-4,6,2);
      }
      for(const [r,color] of [[31,ink],[28,'#b34132'],[25,'#ffc347'],[22,'#89392a'],[19,'#eb7832']]) {
        box(c,color,-r,-r,r*2+1,r*2+1,Math.floor(r*.6));
      }
      for(let i=0;i<12;i++) {
        const angle=i*Math.PI/6+t*.6;
        sparkle(c,24*Math.cos(angle),24*Math.sin(angle),'#fff2a1',3);
      }
      break;
    case 7: // Kapitein Krab
      for(const s of [-1,1]) {
        for(let i=0;i<3;i++) {
          const x=s*(23-i*7), y=17+i*3;
          line(c,ink,x,y-9,x+s*10,y+pulse*5,9);
          line(c,'#de3541',x,y-9,x+s*10,y+pulse*5,5);
        }
        const u=s*35,v=-4+s*pulse*7;
        box(c,ink,u-12,v-14,25,28,8);
        box(c,'#ff4838',u-10,v-12,21,23,7);
        block(c,'#ff9956',u-7,v,15,5);
        block(c,ink,u-2,v-14,6,14);
      }
      box(c,ink,-28,-19,57,38,12);
      box(c,'#fe5a44',-25,-16,51,32,9);
      block(c,'#ff9b50',-18,11,37,4);
      box(c,ink,-22,-31,45,17,6);
      block(c,ink,-29,-20,59,6);
      block(c,'#ffce54',-20,-19,41,3);
      sparkle(c,0,-25,'#fff9e0',4);
      break;
    case 8: // Koning Glitch
      for(let i=-3;i<=3;i++) {
        const x=i*8, y=18+Math.sin(t*4+i)*4;
        block(c,ink,x-4,-19,9,Math.round(y+25));
        block(c,i%2?'#773be5':'#bf52fa',x-2,-18,6,Math.round(y+21));
        block(c,'#72fff5',x-2,y-3,5,5);
      }
      for(let i=-2;i<=2;i++) {
        const y=i%2?-29:-36;
        box(c,ink,i*10-6,y,13,-y-9);
        block(c,'#ffc344',i*10-3,y+3,7,-y-13);
        block(c,'#fffcae',i*10-2,y+3,3,6);
      }
      block(c,'#ff9d45',-23,-21,47,7);
      box(c,ink,-5,-23,11,11,4);
      box(c,'#48ffe1',-3,-21,7,7,2);
      for(let i=0;i<9;i++) {
        const y=Math.floor((t*37+i*21)%60)-32;
        block(c,i%3?'#49ffd4':'#ff75ce',i%2?-37:28,y,6+i,2);
      }
      break;
    case 0:
      for (const dir of [-1,1]) {
        for(let i=0;i<3;i++) {
          const y = -14 + i*7 + pulse*(10-i*3);
          box(c,ink, dir===1 ? 18 : -45+i*4, y,27-i*4,10,3);
          box(c,i ? '#ffd4db':'#fff4dc',dir===1 ? 20 : -43+i*4,y+2,23-i*4,6);
        }
      }
      box(c,ink,-29,-20,59,43,4);
      box(c,'#fff0c5',-26,-17,53,37);
      for(const s of [-1,1]) {
        line(c,'#da7791',26*s,18,0,0,3);
        line(c,ink,26*s,-16,0,0,3);
        line(c,'#ff9b88',24*s,-14,0,1,2);
      }
      box(c,'#ff355a',12,-28,17,17,4);
      block(c,'#fff',19,-25,3,7);
      block(c,'#fff',19,-17,3,3);
      break;
    case 1:
      for(const s of [-1,1]) {
        const y = s * pulse * 8;
        line(c,ink,s*20,3,s*36,y,11);
        line(c,'#766082',s*20,3,s*36,y,5);
        parcel(c,s*37,y,10);
      }
      parcel(c,0,0,25);
      block(c,ink,6,14,13,6);
      for(let i=8;i<19;i+=3) block(c,'#fff',i,14,1,6);
      for(const s of [-1,1]) {
        box(c,ink,s*15-9,22,18,10,3);
        block(c,'#de5476',s*15-5,25,10,3);
      }
      break;
    case 2:
      for (const s of [-1,1]) {
        for(let i=0;i<3;i++) {
          const y = (i-1)*12;
          const tip = y + Math.sin(t*10+i)*7;
          line(c,ink,s*19,y,s*34,tip-6,6);
          line(c,ink,s*34,tip-6,s*40,tip+4,5);
          line(c,'#7ddb6a',s*19,y,s*34,tip-6,2);
        }
        line(c,ink,s*10,-15,s*17,-28,4);
        box(c,ink,s*17-4,-32,9,9);
        block(c,'#fb5999',s*17-2,-30,5,5);
      }
      box(c,ink,-27,-22,55,47,10);
      box(c,'#279c85',-24,-19,49,41,9);
      box(c,'#a1f74c',-20,-18,41,33,7);
      for(let i=-1;i<=1;i++) block(c,ink,i*9-2,15,6,4);
      break;
    case 3:
      for(let k=0;k<12;k++) {
        const a = k*Math.PI/6 + t*1.6;
        const x = Math.sin(a)*26, y = Math.cos(a)*26;
        box(c,ink,x-8,y-8,17,17,5);
        box(c,k%2 ? '#f93686':'#ffa62c',x-6,y-6,13,13,4);
        block(c,'#fffad3',x-2,y-2,4,4);
      }
      box(c,ink,-25,-25,51,51,14);
      box(c,'#932e88',-22,-22,45,45,11);
      box(c,'#ff68b1',-18,-18,37,37,9);
      block(c,'#fff389',-10,-16,21,3);
      break;
    case 4:
      box(c,ink,-31,-22,63,45,5);
      box(c,'#7269d9',-28,-19,57,38,4);
      block(c,'#b3baff',-24,-18,48,3);
      box(c,ink,-26,-13,53,28,4);
      block(c,'#ff4884',-6,11,13,3);
      for (const s of [-1,1]) {
        box(c,ink,s*31-6,-13,13,28,4);
        box(c,'#28badd',s*31-4,-11,9,24,3);
      }
      line(c,ink,32,12,23,23,4);
      line(c,ink,23,23,7,23,4);
      box(c,ink,2,19,13,9);
      break;
    case 5:
      for(const s of [-1,1]) {
        flame(c,s*15,21,t);
        box(c,ink,s*22-10,-10,21,31,5);
        box(c,'#ff4354',s*22-7,-7,15,25,4);
        block(c,'#ff9673',s*22-4,-6,5,20);
      }
      box(c,ink,-23,-29,47,54,10);
      box(c,'#c9e8ff',-20,-26,41,48,9);
      box(c,'#ff394f',-13,-30,27,13,5);
      block(c,'#ffa69a',-7,-28,14,3);
      for(let i=-1;i<=1;i++) block(c,ink,i*7-1,15,4,6);
  }
}

export function monster(c,b,t,reduced=false) {
  if (!b?.hp) return;
  if (b.targets && (b.id===1 || b.id===8 && b.volley%2)) {
    for(const x of b.targets) {
      block(c,'#ff3b5f40',x-10,81,20,203);
      block(c,'#ff304b',x-10,281,20,3);
      sparkle(c,x,89,'#ff4758',5);
    }
  }
  for(const s of b.shots) {
    const x = Math.round(s.x), y = Math.round(s.y);
    glow(c,x,y,'#ff3d61',16);
    if (b.id===0) paper(c,x,y);
    else if (b.id===1) parcel(c,x,y,9);
    else if(b.id===7) {
      box(c,ink,x-8,y-8,17,17,6);
      box(c,'#ff529c',x-6,y-6,13,13,4);
      block(c,'#fff',x-3,y-5,6,3);
    } else if(b.id===6) {
      box(c,ink,x-8,y-8,17,17,6);
      box(c,'#ffa435',x-6,y-6,13,13,5);
      box(c,ink,x-3,y-3,7,7,3);
    } else if (b.id===3 || b.id===8) {
      sparkle(c,x,y,'#ff2967',9);
      sparkle(c,x,y,'#fff386',6);
    } else {
      box(c,ink,x-7,y-7,15,15,5);
      box(c,'#fc2455',x-5,y-5,11,11,4);
      block(c,'#ffdd9c',x-3,y-3,6,6);
      block(c,'#fff',x-1,y-1,3,3);
    }
  }
  c.save();
  c.translate(Math.round(b.x),Math.round(b.y));
  if (b.cooldown && !reduced && Math.floor(b.cooldown*10)%2) c.globalAlpha = .45;
  if (b.next<.66) glow(c,0,0,'#ff4169',57);
  machine(c,b,t);
  box(c,ink,-18,-10,37,22,6);
  for (const s of [-1,1]) {
    const tilt = b.cooldown ? -5 : 5;
    line(c,b.cooldown ? '#8dfaff' : '#ff2958',s*13,-tilt,s*4,1,5);
    block(c,'#fff2ad',s*9-1,-1,3,4);
  }
  if (b.next<.66) {
    const dy = -46;
    box(c,ink,-6,dy-9,13,20);
    block(c,'#ffe250',-2,dy-6,5,9);
    block(c,'#ffe250',-2,dy+5,5,3);
  }
  c.restore();
}
