import { styleOf, styles } from './crew.js';
import { drawCrew } from './sprites.js';
import { skins } from './data.js';
import { ink, block, box, line, pixels, sparkle, surface } from './pixel.js';

// De kop beweegt los van de romp. De microfoon, ogen en oorstukken zijn
// ook bij de kleinste uitvoer nog een hele pixel breed.
const head = [
  '...###...............###....',
  '...#YF##...........##YY#....',
  '...#YFFF##.#########FFF#....',
  '...#YPPFF##VVVBBBB##FPF#....',
  '...#FPLP##VB######V##LF#....',
  '...#FPL#VB#YFFSFSF##FFF#....',
  '...#FPP#B#YFFFSFSFFF#FF#....',
  '...#SF#B#FFFFFSFFFFFSFF##...',
  '..##SF#B#FFFFFFFFFFFFFFF#...',
  '..#FS#VV#FFFFFFFFFFYFFFF#...',
  '..#S#######FFF##FFFFF##F#...',
  '..###HCCCC##F#WW#FFF#WW#F#..',
  '.##HCCTTTCV#F#W##FFF#W##F#..',
  '.#BHTCCCTCV#F####FFF####F#..',
  '.#BHTCCCTCV#F####FWW####F###',
  '.#BRTTCTTVB#SW##WWPPPW##W#..',
  '..#BRVVVVBB#SSWWWWRRWWWWW###',
  '..##BBB###BV#WWWWWWWWWWW#...',
  '...#S##SSSS#V#WWW#RRP#WW#...',
  '....##SSSSWL#VV##W###WW#....',
  '......##SWWLL###B#WWW##.....',
  '........###LLL###L###.......',
  '...........#######..........',
];

const body = [
  '...#########...',
  '..#WWHIIIHWW#..',
  '..#HIWW#WWIA##.',
  '.#HHIAWRAIIA#..',
  '.#HHI#RRAIAA#..',
  '.#IA#RRIIBAA#..',
  '.#A#RR#IBBAA#..',
  '.##RR#IIBBAA#..',
  '.#RR#IIAABB##..',
  '.###VVBBBBBB#..',
  '..#BB##Y#VV#...',
  '..##########...',
];
const shoe = [
  '..#######...',
  '.#WLRRRR##..',
  '.#RRTTRPWW#.',
  '#RRRRRWWWW#.',
  '#WLLLLLLLLL#',
  '.##########.',
];
const bag = [
  '..#######..',
  '.#YOOOOOO#.',
  '#YOOOOOOOD#',
  '#OOOOOOOO##',
  '##DDYYYDD##',
  '#O##YFY##D#',
  '#OO#####DD#',
  '#OOOODDDDD#',
  '.#########.',
];
const fist = [
  '..####..',
  '.#WWWW#.',
  '#WWWWWW#',
  '#WWLWLL#',
  '.#LLLL#.',
  '..####..',
];

const poses = {
  run: [
    [-10, -3, 7, 0, 7, -1], [-13, -7, 6, 0, 9, -3], [-9, -9, 2, 0, 6, -2],
    [-2, -6,-3, 0, 0, 0], [6,-4,-7,0,-6,-2], [9,-2,-12,-6,-9,-3],
    [5,0,-9,-8,-7,-2], [1,0,-2,-5,-1,0],
  ],
  jump: [[-10,-7,7,-4,9,-2]],
  fall: [[-8,-2,7,-6,9,0]],
  idle: [[-4,0,4,0,0,0],[-4,0,4,0,0,-1]],
  dash: [[-15,-5,-7,-1,13,1]],
  hurt: [[-8,-4,6,-3,-7,0]],
};

const cache = new Map();
function makeFrame(hero, skin, pose, frame, blink) {
  if(hero!=='jekko') return surface(78,60,c=>{
    c.translate(39,57);
    drawCrew(c,hero,pose,frame,blink,poses[pose][frame],styles[hero][skin].colors);
  });
  const s = skins[skin];
  const colors = {
    '#': ink, F: s.fur, S: s.shade, P: '#ff91a9', W: '#fff9ee', L: '#d8d1f6', Y: '#ffe47f',
    I: s.shirt, H: '#c4f9ff', A: '#268fcd', R: s.tie, V: '#484783', B: '#292550',
    C: s.phone, T: '#059fbd', D: '#7d3e2e', O: '#d8873d',
  };
  return surface(78, 60, c => {
    c.translate(39, 57);
    const [leg1,y1,leg2,y2,arm,lift] = poses[pose][frame];
    const dash = pose === 'dash', running = pose === 'run';
    const lean = dash ? 9 : running ? 3 : 0;
    const bob = lift + (dash ? 4 : 0);
    const tail = Array.from({length: 17}, (_, i) => {
      const phase = i * .24 + frame * (running ? .73 : 1.4);
      return [-5-i*1.27, -12 - i * (dash ? .12 : .61) + Math.sin(phase) * (dash ? 1 : 3.2) + bob*.35];
    });
    for (const [x,y] of tail) box(c, ink, x-3, y-3, 8, 8, 2);
    for (const [i,[x,y]] of tail.entries()) {
      box(c, i>13 ? colors.W : i%5>2 ? s.shade : s.fur, x-2, y-2, 6, 6, 1);
    }
    const leg = (x, y, front) => {
      const kneeX = x*.58+2, kneeY = -7 + y*.45;
      for (const [color,size] of [[ink,7],[front ? colors.V : colors.B,4]]) {
        line(c,color,0,-12+bob,kneeX,kneeY,size);
        line(c,color,kneeX,kneeY,x,y-4,size);
      }
      pixels(c,shoe,colors,x-4,y-6);
    };
    leg(leg1, y1, false);
    leg(leg2, y2, true);
    const paw = (x,y) => {
      line(c,ink,lean*.55,-19+bob,x,y,7);
      line(c,s.fur,lean*.55,-19+bob,x,y,4);
      pixels(c,fist,colors,x-3,y-3);
    };
    paw(lean+5-arm, -14+bob-Math.abs(arm)*.56);
    pixels(c,body,colors,-6+lean*.55,-22+bob);
    if (running || dash || pose === 'jump') {
      const tip = dash ? -26 : -17;
      for (const [color, size] of [[ink,5],[s.tie,3]]) {
        line(c,color,lean+2,-20+bob,-9,-22+bob,size);
        line(c,color,-9,-22+bob,tip,-24 + Math.sin(frame)*2,size);
      }
    }
    pixels(c,bag,colors,-11+lean*.5,-16+bob);
    paw(arm + (dash ? 11 : -4) + lean*.55,-14+bob-(dash ? 9 : Math.abs(arm)*.56));
    const hx = -12 + lean, hy = -42+bob;
    pixels(c, head, colors, hx, hy);
    if (blink || pose === 'hurt') {
      for (const x of [13,20]) {
        block(c,s.fur,hx+x,hy+10,4,5);
        block(c,colors.W,hx+x,hy+15,4,1);
        line(c,ink,hx+x,hy+14,hx+x+3,hy+13,2);
      }
    }
    if (skin === 7) sparkle(c,hx+15,hy+7,'#fff9b2',2);
  });
}

export function drawHero(c,p,options,t,second=false) {
  const {reduced}=options;
  const hero=second?options.partner:options.hero;
  const skin=options.previewStyle??styleOf(options,hero,second);
  const pose = p.stun ? 'hurt' : p.dash || p.swing ? 'dash' : !p.ground ? p.vy<=0 ? 'jump':'fall' :
    Math.abs(p.vx)>8 ? 'run' : 'idle';
  const frame = pose === 'run' ? Math.floor(p.gait) % 8 : pose === 'idle' ? Math.floor(t * 2.8) % 2 : 0;
  const blink = pose === 'idle' && (t % 4) > 3.86;
  const key = [hero,skin,pose,frame,blink].join(':');
  if (!cache.has(key)) cache.set(key,makeFrame(hero,skin,pose,frame,blink));
  c.save();
  c.translate(Math.round(p.x), Math.round(p.y));
  c.scale(p.dir, 1);
  if (p.immunity > 0) {
    if(reduced) c.globalAlpha *= .72;
    else if(Math.floor(p.immunity*14)%2) c.globalAlpha *= .48;
  }
  c.drawImage(cache.get(key), -39, -57);
  c.restore();
}

export function portrait(canvas, hero, skin=0) {
  canvas.width = 64;
  canvas.height = 52;
  const c = canvas.getContext('2d');
  drawHero(c,{x:34,y:48,dir:1,vx:0,ground:true},{hero,previewStyle:skin},0);
}

// Speel een korte loopcyclus op de sokkel. De dialoog ruimt zijn eigen
// animatie op door het canvas te verwijderen zodra de selectie verandert.
export function showcase(canvas,options,second) {
  const c=canvas.getContext('2d');
  const start=performance.now();
  function paint(now) {
    if(!canvas.isConnected) return;
    const t=Math.max(0,now-start)/1000, run=!options.reduced && t%5>1.5 && t%5<3.4;
    c.clearRect(0,0,112,70);
    box(c,ink,18,57,76,15,5);
    box(c,'#604791',20,59,72,12,4);
    block(c,'#ffe97b',24,59,64,2);
    block(c,'#2d1f58',21,64,70,6);
    for(let i=0;i<5;i++) block(c,'#53e1ea',27+i*13,65,6,2);
    for(let i=0;i<6;i++) {
      const r=2+Math.round(Math.cos(i*3+t*4));
      sparkle(c,(i%2?92:16)+i%3*3,11+i%3*15,'#fff6af',r);
    }
    drawHero(c,{x:56,y:58,dir:1,vx:run?160:0,gait:t*15,ground:true},options,t,second);
    if(!options.reduced) requestAnimationFrame(paint);
  }
  paint(start);
}
