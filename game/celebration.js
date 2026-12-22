import { block, ink, pixels, sparkle } from './pixel.js';

const palette=['#fff5b4','#ff83ce','#51ffe4','#ffae32','#9fd2ff'];
const rocket=[
  '.......kkk.......',
  '......krrrk......',
  '.....krlrrrk.....',
  '....krrrroook....',
  '....kwwwwbbbk....',
  '...kwwwwwwbbbk...',
  '...kwwwkkkwwbk...',
  '...kwwkllckwbk...',
  '...kwwklcdkwbk...',
  '...kwwkcddkwbk...',
  '...kwwwkkkwwbk...',
  '..kkwwwwwwbbbkk..',
  '.krkwwwwwwbbbkrk.',
  '.krkrrrrrooookok.',
  'krrkkkkkkkkkkkook',
  'kok..kbbbbbk..kok',
  'kk....kkkkk....kk',
];
const shell={k:ink,r:'#fa3550',o:'#ae2542',w:'#fffcec',b:'#afaff8',l:'#ffffff',c:'#37f2fb',d:'#007dbc'};

function liftoff(c,w,h,t) {
  const x=w*.16+t*t*w*.12, y=h-12-55*t*t;
  if (y<-44) return;
  for(let i=0;i<20;i++) {
    const age=(i*.373+t*1.9)%1;
    const px=x+Math.sin(i*7.3)*age*8, py=y+10+age*32;
    c.globalAlpha=1-age;
    block(c,i%2?'#ff8b38':'#fcdd66',px-1,py,2,3);
  }
  c.globalAlpha=1;
  const length=8+Math.round(3*Math.sin(t*23));
  block(c,'#f14325',x-3,y+7,7,length);
  block(c,'#ffb239',x-2,y+7,5,length+3);
  block(c,'#ffffb3',x-1,y+7,3,length-2);
  pixels(c,rocket,shell,x-8,y-9);
}

function burst(c,x,y,age,phase,size) {
  if(age<0 || age>1) return;
  const radius=size*(1-(1-age)**3);
  c.globalAlpha=Math.min(1,(1-age)*2);
  for(let i=0;i<24;i++) {
    const a=phase+i*Math.PI/12;
    const r=radius*(i%2?.63:1);
    const px=x+r*Math.sin(a),py=y+r*Math.cos(a)+size*age*age*.62;
    const color=palette[(i+phase)%palette.length];
    if(i%4===0) sparkle(c,px,py,color,age>.5?1:2);
    else block(c,color,px,py,2,2);
  }
  c.globalAlpha=1;
}

// Los van de spelklok. De score blijft meteen bedienbaar en er blijft
// geen animatielus draaien als het venster is gesloten.
export function celebrate(target,launch) {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  target.append(canvas);
  const c=canvas.getContext('2d');
  const w=canvas.width=Math.ceil(canvas.clientWidth/2);
  const h=canvas.height=Math.ceil(canvas.clientHeight/2);
  const start=performance.now();
  function draw(now) {
    if(!canvas.isConnected) return;
    const t=(now-start)/1000;
    c.clearRect(0,0,w,h);
    if(launch) {
      liftoff(c,w,h,t);
      burst(c,w*.84,h*.32,t-.25,1,25);
      burst(c,w*.13,h*.34,t-.92,2,25);
      burst(c,w*.69,h*.26,t-1.6,3,28);
      burst(c,w*.37,h*.33,t-1.96,4,30);
    } else {
      burst(c,w*.13,h*.47,t*1.32-.12,0,17);
      burst(c,w*.87,h*.47,t*1.32-.28,2,17);
    }
    if(t<(launch?3:1.04)) requestAnimationFrame(draw);
    else canvas.remove();
  }
  draw(start);
}
