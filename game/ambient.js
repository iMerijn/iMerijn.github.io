import { block, box, line, sparkle } from './pixel.js';

// De verre laag beweegt langzamer dan de daken. Alle posities volgen uit
// de scènetijd en de camera, zonder losse timers of groeiende deeltjeslijst.
const wrap=(n,span)=>((n%span)+span)%span;

function planes(c,x,y,t) {
  for (let i=0;i<3;i++) {
    const u=x-i*28, v=y+Math.sin(t*1.9+i)*6+[0,-11,6][i];
    for(let k=0;k<15;k++) {
      const row=Math.floor(k*.33);
      block(c,'#ffe7e6',u-k,v+row,1,1+Math.floor(k*.16));
      block(c,'#aba8ea',u-k,v+row+1+Math.floor(k*.16),1,1);
    }
    line(c,'#da9ac0',u-4,v+2,u-9,v+9,2);
    line(c,'#fff6db',u,v,u-10,v+7);
    for(let j=0;j<3;j++) block(c,'#ffd9a690',u-21-j*8,v+6,4-j,1);
  }
}

function trolley(c,x,y,t,w) {
  block(c,'#172a49',0,y,w,4);
  block(c,'#508798',0,y,w,1);
  for(const s of [-1,1]) {
    const dx=Math.cos(t*2.7)*3;
    const dy=29+Math.sin(t*1.8)*5;
    line(c,'#102b46',x+s*4,y+2,x+dx+s*9,y+dy);
    if(s===1) {
      box(c,'#16314e',x+dx-12,y+dy,25,17);
      block(c,'#c27d46',x+dx-10,y+dy+2,21,12);
      block(c,'#f3bb70',x+dx-2,y+dy+2,4,12);
      block(c,'#fedb95',x+dx+5,y+dy+4,4,3);
    }
  }
  box(c,'#112443',x-11,y-4,23,11);
  block(c,'#49738a',x-9,y-2,19,4);
  block(c,'#ffb152',x-8,y+3,17,2);
}

function flock(c,x,y,t) {
  for(let i=0;i<9;i++) {
    const u=x-Math.abs(4-i)*12, v=y+(4-i)*6+Math.sin(t*3+i*8)*3;
    const wing=Math.sin(t*8+i*12.7)*4;
    for(const dir of [-1,1]) {
      line(c,'#114653',u,v,u+dir*3,v-1-wing*.55,2);
      line(c,'#114653',u+dir*3,v-1-wing*.55,u+dir*6,v-wing);
    }
    block(c,'#f4a53e',u+2,v-1,2,1);
  }
}

function fireworks(c,cam,y,t,w) {
  const colors=['#ffacea','#ffdf77','#72e9ff'];
  for(let i=0;i<3;i++) {
    const age=(t+i*1.9)%4.8;
    if(age>1.8) continue;
    const x=wrap(w*(.18+i*.32)-cam*.085,w+80)-20;
    const v=y+13*(i%2);
    const color=colors[i];
    if(age<.46) {
      const a=v+(1-age/.46)**2*95;
      line(c,color,x,a,x,a+6);
      continue;
    }
    const p=(age-.46)/1.34;
    c.globalAlpha=.76*(1-p);
    for(let j=0;j<28;j++) {
      const a=j*Math.PI/14+i;
      const r=(j%2?34:24)*(1-(1-p)**3);
      const px=x+r*Math.sin(a),py=v+r*Math.cos(a)+18*p*p;
      if(j%4===0) sparkle(c,px,py,color,1);
      else block(c,color,px,py,2,2);
    }
  }
}

function express(c,x,y,w) {
  block(c,'#13173a',0,y,w,4);
  for (let i=0;i<5;i++) {
    const u=x+i*64;
    box(c,'#14193e',u,y-14,63,15,4);
    block(c,'#595caf',u+2,y-13,58,2);
    block(c,'#3582ad',u+1,y-4,61,2);
    for(let j=0;j<8;j++) block(c,j%3?'#9ae9ff':'#ffaf70',u+4+j*7,y-10,5,4);
    if(!i) block(c,'#fff7b2',u-1,y-6,5,3);
  }
}

function satellite(c,x,y,t) {
  for(const s of [-1,1]) {
    line(c,'#b3b0f4',x,y,x+s*14,y-2*s,2);
    for(let i=0;i<4;i++) {
      const u=x+s*(13+i*5), v=y-s*(3+i);
      block(c,'#b6bced',u-3,v-6,6,13);
      for(let j=0;j<2;j++) block(c,'#303285',u-2,v-5+j*6,4,5);
    }
  }
  box(c,'#231d53',x-7,y-6,15,14);
  box(c,'#d7cffe',x-5,y-5,11,11,1);
  block(c,'#aa94d7',x-5,y+2,11,4);
  line(c,'#e1ddff',x,y-5,x-3,y-14);
  if(t%1.35<.44) sparkle(c,x-3,y-14,'#ff838a',2);
  block(c,'#49377e',x-3,y-3,6,3);
}

export function distant(c,level,w,top,cam,t) {
  const y=top+108;
  const x=(speed,margin,seed=.7)=>wrap(w*seed+t*speed-cam*.14+level.index%4*107,w+margin*2)-margin;
  c.save();
  c.globalAlpha=.65;
  switch(level.world) {
    case 0: planes(c,x(34,80),y-6,t); break;
    case 1: trolley(c,x(-39,40),y-47,t,w); break;
    case 2: flock(c,x(39,70),y-4,t); break;
    case 3: fireworks(c,cam,y-14,t,w); break;
    case 4: express(c,x(-112,340,1.14),y+90,w); break;
    case 5: satellite(c,x(19,46),y-17+Math.sin(t*.6)*11,t);
  }
  c.restore();
}
