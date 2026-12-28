import { ink, block, box, line, pixels, sparkle } from './pixel.js';

// De voeten liggen op y=0. Alle figuren delen de timing van Jekko's loopcyclus,
// maar tekenen hun eigen lijf, ledematen en bewegende accessoires.
const white='#fff9eb', gold='#ffda47', red='#ff3e59', cyan='#5bf3ff';
function patch(c,x,y,w,h,fill,cut=2) {
  box(c,ink,x-1,y-1,w+2,h+2,cut+1);
  box(c,fill,x,y,w,h,cut);
}
function limb(c,x,y,u,v,color,w=3) {
  line(c,ink,x,y,u,v,w+2);
  line(c,color,x,y,u,v,w);
}
function eye(c,x,y,closed) {
  if(closed) return line(c,ink,x-2,y,x+2,y,2);
  box(c,ink,x-2,y-3,5,7,2);
  block(c,white,x,y-2,2,2);
}
function boots(c,a,color) {
  for(const [x,y] of a.feet) {
    limb(c,a.lean,-16+a.bob,x-1,y-4,color,4);
    patch(c,x-4,y-6,11,5,color,1);
    block(c,white,x-4,y-3,11,2);
    block(c,white,x+1,y-6,3,1);
  }
}

function tung(c,a) {
  const [wood,dark,light,highlight,grain]=a.colors;
  const {feet,lean:x,bob:y,arm,dash,closed}=a;
  for (const [u,v] of feet) {
    const k=u*.55+2;
    limb(c,x,-16+y,k,-9+v*.5,dark);
    limb(c,k,-9+v*.5,u,v-3,wood);
    patch(c,u-2,v-5,6,4,wood,1);
    patch(c,u,v-4,9,3,light,1);
    block(c,wood,u+3,v-3,1,2);
    block(c,wood,u+6,v-3,1,2);
  }
  const hand=x+12-arm*.58;
  limb(c,x+6,y-25,x+12,y-19,wood);
  limb(c,x+12,y-19,hand,y-15-Math.abs(arm)*.6,light);
  patch(c,hand-2,y-17-Math.abs(arm)*.6,5,5,wood,1);
  c.save();
  c.translate(x,y);
  patch(c,-9,-45,18,33,dark,5);
  box(c,wood,-7,-43,16,29,4);
  block(c,highlight,4,-40,4,23);
  block(c,light,7,-39,1,18);
  for(const [u,v,h] of [[-5,-23,7],[-2,-20,6],[1,-23,5],[6,-19,4]]) block(c,grain,u,v,1,h);
  box(c,light,-8,-45,17,6,3);
  block(c,'#ffe79d',-5,-45,11,2);
  block(c,grain,-3,-43,8,1);
  block(c,'#fff2c4',-6,-44,4,1);
  for(const u of [-2,7]) {
    patch(c,u-4,-38,8,9,white,3);
    block(c,'#ebc5ac',u-2,-30,4,1);
    eye(c,u+1,-34,closed);
    line(c,dark,u-4,-39,u+1,-40,2);
    block(c,ink,u-1,-40,4,1);
  }
  block(c,light,3,-33,1,4);
  block(c,dark,2,-29,3,1);
  pixels(c,['#.........#','.#WWWWWWW#.','..#######..','...#PPP#...','....###....'],{'#':ink,W:white,P:'#ff8291'},-3,-28);
  c.restore();
  const hx=dash?15:x-12+arm*.38, hy=dash?-20:y-14-Math.abs(arm)*.68;
  const tipX=dash?34:hx-13, tipY=dash?-27:hy+(a.air?-10:9);
  limb(c,x-7,y-25,x-12,y-21,wood);
  limb(c,x-12,y-21,hx,hy,light);
  // Knuppel met een smalle greep en een zwaarder uiteinde.
  limb(c,hx,hy,tipX,tipY,dark,4);
  limb(c,hx+(tipX-hx)*.51,hy+(tipY-hy)*.51,tipX,tipY,wood,6);
  line(c,light,hx,hy-1,tipX,tipY-2,2);
  patch(c,hx-2,hy-3,6,6,wood,2);
  block(c,light,hx-1,hy-2,4,2);
}

const sneaker=[
  '.####..###.....',
  '#BLLB##BBB##...',
  '#BLLBTWWTAWW##.',
  '#BBBBBBWWTTTTA#',
  '#LTBBBBBTTTTTT#',
  '#WWLLLLLAWWWWW#',
  '.#############.',
];
const shark=[
  '.................###.....................',
  '...............##DS#.....................',
  '..............#DSHS#.....................',
  '.............#DSHSS#.....................',
  '............#DSHHSS#.....................',
  '...........#DSHHSSS#.....................',
  '..........#DSHHSSSS#.....................',
  '.........##SHSSSSSS##....................',
  '.......##SHHHHHHHHHHH####................',
  '.....##SHHLLLLLLHHHHHHHHH####............',
  '....#DHHHHHHHHHHHHSSSSSHHHHHH####........',
  '...#DSSSSSSSSSSSSSSSSSSSSSSHHHHHH##......',
  '..#DSSSSSSSSSSSSDSSDSDSSSSSSSSSSSHH##....',
  '.#DSSSSSSSSSSSSSDSSDSDSSSSSSSSSSSSSHH##..',
  '#DSSSSSSSSSSSSSSDSSDSDSSSSSSSSSSSSSSSHH##',
  'DDSSSSSSSSSSSSSSDSSDSDSSSSSSSSSSSLLL#LWW#',
  'DSSSSSSSSSSSSSSSDLSDLDLLSSSLLLWWWWWWWWW#.',
  'DSSSSSSSSSSSSLLLDLLDLDWWWWWWWWWWWWWWWW#..',
  'DSSSSSSSSSLLLLLLDLWDWWWWWW############...',
  'LLLSSSSSLLLLWWWWDWWWWWWWW#WW#W#W#W##.....',
  '###LLLLLLLLWWWWWWWWWWWWWWW#######........',
  '...###LLLLLLLWWWWWWWWWWWWWWWWWW#.........',
  '......#####LLLLLLWWWWWWWWWWW###..........',
  '...........#################.............',
];
function tralalero(c,a) {
  const [B,T,A,S,D,H,L]=a.colors;
  const sea={'#':ink,B,T,A,S,D,H,L,W:white};
  const {feet,lean,bob,closed}=a;
  const x=lean*.65, y=bob-13;
  const shoe=(u,v)=>pixels(c,sneaker,sea,u-5,v-7);
  const fin=(base,u,v,fill)=>{
    limb(c,x+base,y-7,u,v-7,fill,5);
    shoe(u,v);
  };
  fin(9,15+feet[0][0]*.55,feet[0][1],L);
  fin(-13,-19+feet[0][0]*.36,feet[0][1]*.7,S);
  c.save();
  c.translate(Math.round(x),y);
  const tail=-7+Math.round(Math.sin(a.phase)*3);
  for(const [color,size] of [[ink,7],[sea.S,4]]) {
    line(c,color,-10,-6,-23,tail,size);
    line(c,color,-23,tail,-30,tail-11,size);
    line(c,color,-23,tail,-27,tail+6,size);
  }
  line(c,sea.H,-30,tail-12,-24,tail-5,2);
  line(c,white,-24,tail+1,-15,-4,2);
  pixels(c,shark,sea,-16,-24);
  eye(c,12,-10,closed);
  line(c,ink,9,-14,14,-13,2);
  block(c,sea.L,9,-5,2,2);
  c.restore();
  fin(-3,feet[1][0]*.65-4,feet[1][1],sea.S);
  line(c,sea.H,x-4,y-9,feet[1][0]*.65-5,feet[1][1]-9,2);
}

function fritto(c,a) {
  const [pink,carton,shade,fries]=a.colors;
  for(const [x,y] of a.feet) {
    limb(c,0,-18+a.bob,x-2,-10+y,pink,2);
    limb(c,x-2,-10+y,x,y-3,pink,2);
    patch(c,x-2,y-3,10,2,'#ffb554',1);
  }
  c.translate(a.lean,a.bob);
  for(let i=-3;i<=2;i++) {
    const h=-32-(i*7+27)%6;
    limb(c,i*3-3,-20,i*4-4,h,fries);
    block(c,white,i*4-5,h-1,2,2);
  }
  patch(c,-14,-25,22,12,carton,2);
  block(c,shade,-13,-17,20,3);
  for(let i=0;i<3;i++) block(c,'#ffe9a8',-11+6*i,-24,3,9);
  limb(c,5,-18,12,-24,pink,6);
  limb(c,12,-24,9,-35,pink,6);
  line(c,'#ffd3c3',12,-25,10,-32,2);
  patch(c,3,-43,16,13,pink,5);
  block(c,'#ffd1ba',7,-42,8,2);
  patch(c,16,-36,8,6,'#ffd18e',2);
  box(c,ink,21,-34,5,8,2);
  block(c,ink,4,-39,18,3);
  box(c,ink,9,-39,10,7,2);
  line(c,cyan,11,-35,13,-37);
  line(c,cyan,14,-35,16,-37);
  const wing=a.air ? -34 : -23+Math.sin(a.phase)*4;
  limb(c,-7,-20,-18,wing,pink,6);
  line(c,'#ffe0d2',-9,-22,-19,wing-2,2);
}

function disco(c,a) {
  const [mint,purple,light,glint,shine,blue]=a.colors;
  for(const x of [-14,-3,10]) {
    const y=a.air ? -5 : -3;
    patch(c,x-3,y-3,6,5,purple,2);
    block(c,gold,x-1,y-2,2,2);
  }
  c.translate(a.lean*.6,a.bob);
  patch(c,-23,-14,39,9,mint,4);
  patch(c,6,-29,11,20,mint,4);
  for(const x of [6,17]) {
    const u=x+(x===6?-1:1)*3;
    limb(c,x,-25,u,-34,mint);
    patch(c,u-4,-38,9,10,white,4);
    eye(c,u+1,-33,a.closed);
  }
  line(c,ink,13,-21,16,-20,2);
  line(c,ink,16,-20,19,-23,2);
  patch(c,-22,-37,26,26,purple,9);
  const tiles=[light,glint,cyan,white,shine,blue];
  for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) {
    if(Math.hypot(i,j)>2.6) continue;
    block(c,tiles[(17+i+j*4+a.frame)%tiles.length],i*4-10,j*4-25,3,3);
  }
  sparkle(c,-15,-31,white,4);
  sparkle(c,-5,-19,white,3);
  block(c,'#146784',-18,-7,31,2);
}

function melon(c,a) {
  const [green,rind,flesh,wing,shine,shoe]=a.colors;
  boots(c,a,shoe);
  c.translate(a.lean,a.bob);
  const rise=Math.floor(a.air?-7:Math.cos(a.phase)*4);
  for(const s of [-1,1]) {
    for(let i=0;i<19;i++) {
      const px=s*(11+i), y=-28+Math.round(i/18*(rise-8))+Math.round(2*Math.cos(i*.28));
      const height=16-Math.floor(i*.5)-Math.round(Math.abs(Math.sin(i*.42))*6);
      block(c,ink,px,y,1,height+2);
      block(c,wing,px,y+2,1,height-2);
      block(c,shine,px,y+2,1);
    }
    limb(c,s*7,-31,s*9,-41,green,5);
  }
  patch(c,-14,-38,29,28,rind,10);
  box(c,green,-13,-37,27,24,9);
  box(c,'#eaff99',-11,-36,24,22,8);
  box(c,flesh,-10,-35,23,20,7);
  for(const x of [-4,6]) eye(c,x,-26,a.closed);
  for(const [x,y] of [[-8,-23],[-1,-32],[4,-33],[10,-23],[-4,-19]]) block(c,'#612244',x,y,1,2);
  box(c,ink,-3,-22,10,4,1);
  for (const x of [-2,4]) {
    block(c,white,x,-22,2,3);
    block(c,white,x,-19,1,1);
  }
  line(c,ink,-5,-30,-1,-29,2);
  line(c,ink,8,-30,4,-29,2);
}

function robo(c,a) {
  const [red,body,shade,cyan]=a.colors;
  boots(c,a,red);
  c.translate(a.lean,a.bob);
  patch(c,-12,-36,25,25,body,4);
  block(c,shade,-11,-24,23,10);
  patch(c,-8,-24,18,11,'#443159',1);
  block(c,'#ffce87',-1,-23,4,6);
  patch(c,4,-19,6,4,white,1);
  patch(c,-4,-20,11,6,white,1);
  block(c,'#a55638',-3,-20,9,1);
  patch(c,-10,-34,21,10,'#232245',3);
  for(const x of [-4,5]) block(c,cyan,x,-31,3,a.closed?1:5);
  patch(c,-7,-43,15,7,'#c7e9fa',2);
  for(const [x,y] of [[-5,-39],[0,-39],[3,-42],[-3,-42]]) box(c,'#7c3427',x,y,5,3,1);
  for(const s of [-1,1]) {
    const u=s*15-a.arm*.5;
    limb(c,s*10,-24,u,-18,'#baaed8',4);
    patch(c,u-4,-21,8,8,red);
    block(c,gold,u-2,-20,4,2);
    if(a.air || a.dash) {
      line(c,cyan,u,-12,u-3,-6,4);
      line(c,white,u,-12,u-2,-8,2);
    }
  }
}

function kiwi(c,a) {
  const [shoe,border,peel,flesh,center,wing]=a.colors;
  boots(c,a,shoe);
  c.translate(a.lean,a.bob);
  const tx=-14-a.arm*.35;
  limb(c,-5,-36,tx,-41,'#99613d',2);
  sparkle(c,tx,-41,red,5);
  sparkle(c,tx,-41,gold,3);
  patch(c,-15,-38,29,28,border,10);
  box(c,peel,-13,-37,26,24,9);
  box(c,flesh,-9,-36,23,23,9);
  box(c,center,-4,-32,14,16,6);
  for(let i=0;i<13;i++) {
    const angle=i*2*Math.PI/13;
    block(c,'#454329',2+8*Math.cos(angle),-26+9*Math.sin(angle),1,2);
  }
  eye(c,3,-27,a.closed);
  limb(c,8,-24,23,-19,'#ff9b35',3);
  line(c,gold,8,-25,23,-20,1);
  patch(c,-17,-26,11,9,wing,4);
  block(c,'#ed9f4e',-15,-25,6,2);
  block(c,white,0,-31,5,1);
}

const artists={tung,tralalero,fritto,disco,melon,robo,kiwi};

export function drawCrew(c,id,pose,frame,blink,[x1,y1,x2,y2,arm,lift],colors) {
  const dash=pose==='dash';
  artists[id](c,{
    feet:[[x1,y1],[x2,y2]], lean:dash?7:pose==='run'?3:0,
    arm, dash, frame, colors, bob:lift+(dash?4:0), closed:blink || pose==='hurt',
    phase:frame*Math.PI/4, air:pose==='jump'||pose==='fall',
  });
}
