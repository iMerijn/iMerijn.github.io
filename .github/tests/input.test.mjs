import test from 'node:test';
import assert from 'node:assert/strict';
import { Input } from '../../game/input.js';
import { idle } from '../../game/motion.js';

// Test de adapter met directe invoer, los van DOM en animatieklok.
function controls(initial) {
  let mode=initial;
  const calls=[];
  const input=Object.assign(Object.create(Input.prototype),{
    mode:()=>mode,
    command:(...args)=>{
      calls.push(args);
      if(args[0]==='blur') mode=initial==='rivals'?'race-pause':'ring-pause';
    },
    held:new Map(),buttons:[],pad:{},
  });
  input.reset();
  const down=(code,options={})=>input.keydown({code,preventDefault(){},...options});
  return {input,calls,down};
}

test('Beide spelers springen onafhankelijk en een vastgehouden toets triggert geen extra sprong',()=>{
  const {input,down}=controls('duel');
  for(const key of ['KeyD','KeyW','ArrowLeft','ArrowUp']) down(key);
  assert.deepEqual(input.sampleSecond(),{...idle,axis:-1,jump:true,hold:true,power:false});
  assert.deepEqual(input.sample(),{...idle,axis:1,jump:true,hold:true,power:false});
  down('KeyW',{repeat:true});
  assert.equal(input.sample().jump,false);
  input.release('ArrowUp');
  assert.equal(input.sampleSecond().hold,false);
  assert.equal(input.sample().hold,true);
  input.reset();
  assert.equal(input.sample(),idle);
  assert.deepEqual(input.sampleSecond(),{...idle,power:false});
});

test('Sprint gebruikt de buitenste toetsen voor kracht en dash en verbruikt elke actie één keer',()=>{
  const {input,down}=controls('rivals');
  down('KeyA');
  down('ArrowRight');
  const first=input.sample(), second=input.sampleSecond();
  assert.deepEqual(first,{...idle,power:true});
  assert.deepEqual(second,{...idle,dash:true,power:false});
  assert.equal(input.sample(),idle);
  assert.deepEqual(input.sampleSecond(),{...idle,power:false});
  down('KeyD');
  down('ArrowLeft');
  assert.deepEqual(input.sample(),{...idle,dash:true,power:false});
  assert.deepEqual(input.sampleSecond(),{...idle,power:true});
});

test('Toetscombinaties van de browser starten geen kracht, wel een korte tik tussen twee frames',()=>{
  const {input,down}=controls('playing');
  for(const key of ['metaKey','ctrlKey','altKey','isComposing']) down('KeyC',{[key]:true});
  assert.equal(input.sample(),idle);
  down('KeyQ');
  input.release('KeyQ');
  assert.deepEqual(input.sample(),{...idle,power:true});
  down('KeyC');
  assert.deepEqual(input.sample(),{...idle,power:true});
  assert.equal(input.sample(),idle);
});

test('Een duim kan van richting wisselen terwijl de andere de springknop vasthoudt',()=>{
  const {input,calls}=controls('duel');
  input.press(17,'left');
  input.press(18,'jump');
  input.press(19,'twoRight');
  assert.equal(input.sample().axis,-1);
  input.press(17,'right');
  assert.deepEqual(input.sample(),{...idle,axis:1,hold:true,power:false});
  assert.equal(input.sampleSecond().axis,1);
  input.blur();
  assert.deepEqual(calls,[['blur']]);
  assert.equal(input.sample(),idle);
  assert.equal(input.sampleSecond().axis,0);
});

function devices(t) {
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const pads=[0,1].map(index=>({
    mapping:'standard', index, axes:[0,0],
    buttons:Array.from({length:16},()=>({pressed:false})),
  }));
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{getGamepads:()=>pads}});
  t.after(()=>{
    if(descriptor) Object.defineProperty(globalThis,'navigator',descriptor);
    else delete globalThis.navigator;
  });
  return pads;
}

test('Twee controllers besturen hun eigen speler, inclusief kracht, schouderknop en pauze',t=>{
  const [a,b]=devices(t);
  const {input,calls}=controls('rivals');
  a.buttons[3].pressed=b.buttons[5].pressed=b.buttons[0].pressed=true;
  input.poll();
  assert.deepEqual(input.sample(),{...idle,power:true});
  assert.deepEqual(input.sampleSecond(),{...idle,hold:true,dash:true,jump:true,power:false});
  input.poll();
  assert.equal(input.sample(),idle);
  assert.deepEqual(input.sampleSecond(),{...idle,hold:true,power:false});
  b.buttons[9].pressed=true;
  input.poll();
  input.poll();
  assert.deepEqual(calls,[['back']]);
});

for(const lost of [0,1]) {
  test('Loskoppelen van controller '+(lost+1)+' pauzeert tot de andere speler opnieuw op Start drukt',t=>{
    const pads=devices(t), remaining=pads[1-lost];
    const {input,calls}=controls('duel');
    pads[0].axes[0]=-.91;
    pads[1].buttons[15].pressed=true;
    input.poll();
    assert.equal(input.sample().axis,-1);
    assert.equal(input.sampleSecond().axis,1);
    pads[lost]=null;
    remaining.buttons[9].pressed=true;
    input.poll();
    input.poll();
    assert.deepEqual(calls,[['blur']]);
    assert.equal(input.sample(),idle);
    assert.equal(input.sampleSecond().axis,0);
    remaining.buttons[9].pressed=false;
    input.poll();
    remaining.buttons[9].pressed=true;
    input.poll();
    assert.deepEqual(calls,[['blur'],['back']]);
  });
}
