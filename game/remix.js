import { levels, worlds } from './data.js';
import { arenaQuestions } from './match.js';

// Achttien platforms met vaste posities voor de noodzakelijke voorwerpen.
// Een gedeelde baan bevat alleen indices in deze lijsten, nooit vrije tekst.
export const slots=18;
export const gaps=['','+','>'];
export const distances=['Kort','Middel','Lang'];
export const pieces={
  '':'Vlak', e:'Envelop', s:'Springveer', p:'Koffie', o:'Vuurring', r:'Broos',
  v:'Lift', b:'Band mee', a:'Band tegen', d:'Drone', x:'Punten', m:'Krab',
  f:'Vuurbol', u:'Bubbel', i:'Kristallen', k:'Zaag', l:'Laser', t:'Wind',
  n:'Richel', h:'Schuiflift', q:'Quote', g:'Parel', G:'Hoge parel', c:'Vlag',
};
const codes=Object.keys(pieces);
const fixed={1:'g',3:'q',6:'g',8:'c',12:'q',15:'g'};
const obstacles=codes.slice(0,codes.indexOf('q'));
export const choices=i=>fixed[i]==='g'?['g','G']:fixed[i]?[fixed[i]]:obstacles;
const number=n=>n.toString(36).padStart(2,'0');

export function encode(plan) {
  const tiles=plan.blocks.map(b=>number(codes.indexOf(b.code)*9+b.height*3+b.gap));
  return '1'+plan.world+Number(plan.boss)+number(plan.question)+tiles.join('');
}

export function decode(s) {
  if(typeof s!=='string' || s.length!==5+slots*2 || !/^1[0-8][01][0-9a-z]+$/.test(s)) return null;
  const question=parseInt(s.slice(3,5),36);
  if(!arenaQuestions[question]) return null;
  const blocks=[];
  for(let i=0;i<slots;i++) {
    const n=parseInt(s.slice(5+i*2,7+i*2),36);
    const code=codes[Math.floor(n/9)];
    if(!choices(i).includes(code)) return null;
    blocks.push({code,height:Math.floor(n/3)%3,gap:n%3});
  }
  return {world:Number(s[1]),boss:s[2]==='1',question,blocks};
}

export const randomSeed=()=>1+Math.floor(Math.random()*999999);
export function generate(seed,round=1) {
  let n=seed+Math.imul(round,65537);
  function pick(list) {
    n=(Math.imul(n,1664525)+1013904223)>>>0;
    return list[Math.floor(n/4294967296*list.length)];
  }
  // Na negen rondes verschuift de volgorde, zodat ook alle negen bazen
  // aan bod komen. Binnen één blok bezoek je elke wereld precies één keer.
  const world=(seed+(round-1)*4+Math.floor((round-1)/worlds.length))%worlds.length;
  const question=(seed+(round-1)*13)%arenaQuestions.length;
  const boss=round%3===0;
  const blocks=[];
  const gentle=['','','o','s','e','p','m','u','v','t','b'];
  const hard=['k','i','l','x','d','f','r','h','a','n'];
  for(let i=0;i<slots;i++) {
    let code=fixed[i]||pick(round<3 || i<2 ? gentle : round<6 ? [...gentle,...hard] : hard);
    if(code==='g' && round>1) code=pick(['g','G']);
    if(i===slots-1) code=boss?'p':'o';
    // Een neergaande lift gevolgd door een hoge sprong blijft binnen bereik.
    const prev=blocks.at(-1);
    const height=prev && ['s','u','t'].includes(prev.code)?2:pick([0,1,1,2]);
    const gap=round===1 || prev?.code==='h' || code==='h'?0:pick(round<5?[0,0,1]:[0,1,2]);
    blocks.push({code,height,gap});
  }
  return {world,boss,question,blocks};
}

export function remixLevel(plan,round=0) {
  const {world,boss,blocks}=plan;
  const q=arenaQuestions[plan.question];
  const split=q.lead.lastIndexOf(' ',q.lead.length-2)+1 || Math.floor(q.lead.length/2);
  return {
    ...q, a:q.lead.slice(0,split), b:q.lead.slice(split),
    world,boss,index:levels.length+world,custom:true,round,
    number:round?'Ronde '+round:'Studio',title:worlds[world].name,
    route:blocks.map(b=>gaps[b.gap]+b.height+b.code).join(' '),
  };
}

export class Marathon {
  constructor(seed=randomSeed()) {
    this.seed=seed;
    this.cleared=this.score=this.time=0;
    this.hearts=3;
    this.level=this.nextLevel();
  }

  nextLevel() {
    const n=this.cleared+1;
    return remixLevel(generate(this.seed,n),n);
  }

  complete(run) {
    if(run.level!==this.level || !run.finished || !run.hearts) return;
    this.cleared++;
    this.score+=run.score;
    this.time+=run.time;
    this.hearts=Math.min(3,run.hearts+Number(!run.wrong));
    this.level=this.nextLevel();
  }
}

export function challenge(hash) {
  if(hash.startsWith('#baan=')) {
    const plan=decode(hash.slice(6));
    if(plan) return {plan};
  }
  if(/^#reeks=[1-9][0-9]{0,5}$/.test(hash)) return {seed:Number(hash.slice(7))};
  return null;
}
