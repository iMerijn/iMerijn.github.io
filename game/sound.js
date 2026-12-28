// Eigen chiptunes. De sequencer gebruikt de audioklok en plant alleen de
// volgende fractie van een seconde, zodat pauze en dempen meteen reageren.
const tracks = [
  { bpm:124, key:60, chords:[0,-5,-3,-7], tune:[12,16,19,21,19,16,14,7,9,12,16,19,16,14,12,7] },
  { bpm:132, key:57, chords:[0,0,3,-2], tune:[0,7,12,10,7,3,7,14,12,7,17,15,12,10,7,3] },
  { bpm:110, key:62, chords:[0,5,-2,3], tune:[15,19,22,17,19,12,7,10,15,19,17,14,12,7,10,12] },
  { bpm:146, key:58, chords:[0,5,7,0], tune:[7,12,16,19,16,12,14,17,21,19,16,12,7,9,11,12] },
  { bpm:116, key:56, chords:[0,-4,3,-2], tune:[12,7,3,5,10,7,3,0,10,12,14,15,14,12,7,5] },
  { bpm:140, key:60, chords:[0,-2,-4,-5], tune:[12,15,19,22,24,22,19,17,19,15,14,10,12,15,17,19] },
  { bpm:128, key:58, chords:[0,5,3,-2], tune:[15,19,12,10,7,10,12,7,15,19,22,17,15,12,10,7] },
  { bpm:136, key:60, chords:[0,2,7,-3], tune:[16,19,14,9,12,14,16,19,21,14,19,12,16,9,7,14] },
  { bpm:152, key:55, chords:[0,3,-2,-5], tune:[12,19,10,15,7,14,12,10,15,22,19,14,10,7,12,15] },
];
const hz = note => 440 * 2**((note-69)/12);

export class Sound {
  constructor(options) {
    this.options=options;
    this.world=0;
    this.step=0;
    this.next=0;
    this.active=false;
  }

  unlock() {
    if (!this.options.sound) return;
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.music = this.ctx.createGain();
        this.fx = this.ctx.createGain();
        this.music.connect(this.ctx.destination);
        this.fx.connect(this.ctx.destination);
        this.noise = this.ctx.createBuffer(1, Math.ceil(this.ctx.sampleRate * .2), this.ctx.sampleRate);
        const samples = this.noise.getChannelData(0);
        for(let i=0;i<samples.length;i++) samples[i]=(Math.random()*2-1);
        this.volume();
      }
      if (this.ctx.state==='suspended' || this.ctx.state==='interrupted') this.ctx.resume().catch(()=>{});
    } catch { /* Speel zonder geluid als de browser geen Web Audio biedt. */ }
  }

  volume() {
    if (!this.fx) return;
    const {sound,music,effects} = this.options, now=this.ctx.currentTime;
    this.music.gain.setTargetAtTime(sound && music && this.active ? .16:0,now,.018);
    this.fx.gain.setTargetAtTime(sound && effects ? .25:0,now,.01);
  }

  track(world,boss,reset=false) {
    this.world=world;
    this.boss=boss;
    this.active=true;
    if(reset) this.step=this.next=0;
    this.volume();
  }

  stop() { this.active=false; this.volume(); }

  note(bus, type, pitch, at, length, gain, end) {
    const source=this.ctx.createOscillator(), envelope=this.ctx.createGain();
    source.type=type;
    source.frequency.setValueAtTime(hz(pitch),at);
    if(end!=null) source.frequency.exponentialRampToValueAtTime(hz(end),at+length);
    envelope.gain.setValueAtTime(.0001,at);
    envelope.gain.exponentialRampToValueAtTime(gain,at+.008);
    envelope.gain.exponentialRampToValueAtTime(.0001,at+length);
    source.connect(envelope);
    envelope.connect(bus);
    source.start(at);
    source.stop(at+length+.01);
  }

  hiss(bus, at, length, volume, cutoff) {
    const source=this.ctx.createBufferSource(), gain=this.ctx.createGain(), filter=this.ctx.createBiquadFilter();
    source.buffer=this.noise;
    filter.type='bandpass';
    filter.frequency.value=cutoff;
    gain.gain.setValueAtTime(volume,at);
    gain.gain.exponentialRampToValueAtTime(.0001,at+length);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    source.start(at);
    source.stop(at+length);
  }

  tick() {
    if (!this.active || !this.options.music || !this.options.sound || !this.ctx || this.ctx.state!=='running') return;
    const now=this.ctx.currentTime, s=tracks[this.world];
    const interval=15/(s.bpm+(this.boss?24:0));
    if (this.next<now) this.next=now+.01;
    while(this.next<now+.105) {
      const t=this.next, pos=this.step%16, bar=Math.floor(this.step/16)%8;
      const root=s.key+s.chords[bar%4];
      if (pos%4===0 || this.boss && pos%4===2) {
        this.note(this.music,'sine',44,t,.145,.49,23);
        this.note(this.music,'triangle',root-(pos%8?17:24),t,interval*3,.37);
      }
      if (pos%8===4) this.hiss(this.music,t,.127,.24,2100);
      if (pos%4===2 || this.boss && pos%2) this.hiss(this.music,t,.057,.12,7600);
      if ([2,6,9,14].includes(pos)) this.note(this.music,'triangle',root+7,t,.19,.22);
      if (pos%2===0 && pos!==12 || pos===13 || pos===15 && bar%2) {
        const index=(Math.floor(pos/2) + 8*(bar%2))%16;
        const pitch=root+s.tune[bar>=4 ? 15-index : index];
        this.note(this.music,this.boss?'sawtooth':'square',pitch,t,interval*(pos===10?3.5:2.6),.085);
        if (!this.boss && bar>=4) this.note(this.music,'sine',pitch+12,t+interval*1.5,.18,.072);
      }
      this.next+=interval;
      this.step++;
    }
  }

  play(name,value) {
    if(!this.ctx || !this.options.sound || !this.options.effects) return;
    const now=this.ctx.currentTime+.002;
    const tone=(a,b,len=.16,volume=.21,type='square')=>this.note(this.fx,type,a,now,len,volume,b);
    const chord=(notes,spacing=.067) => notes.forEach((v,i)=>this.note(this.fx,'triangle',v,now+i*spacing,.31,.52));
    switch(name) {
      case 'power': chord([64,71,79,83],.04); break;
      case 'slam': tone(47,25,.22,.46,'triangle'); this.hiss(this.fx,now,.095,.25,510); break;
      case 'seed': tone(78,66,.08,.105); break;
      case 'bubble': tone(49,87,.24,.35,'sine'); break;
      case 'hoop': chord([72,79,84],.033); break;
      case 'warp': tone(55,94,.31,.16,'triangle'); break;
      case 'click': tone(69,78,.087,.17); break;
      case 'start': chord([60,67,72,76,79]); break;
      case 'jump': tone(54,73,.16,.12); break;
      case 'double': tone(67,84,.18,.115); break;
      case 'dash': this.hiss(this.fx,now,.14,.56,3000); tone(79,48,.12,.19,'triangle'); break;
      case 'wind': this.hiss(this.fx,now,.2,.29,1700); break;
      case 'spring': tone(39,87,.33,.2); break;
      case 'quote': chord([67,72,76,84]); break;
      case 'gem': chord([79,86,91],.042); break;
      case 'spark': tone(77+Number(value)*2,79+Number(value)*2,.1,.17,'sine'); break;
      case 'flag': chord([72,76,79]); break;
      case 'block': tone(85,67,.23,.26,'triangle'); break;
      case 'coffee': case 'heal': chord([60,64,67,72],.044); break;
      case 'pop': tone(76,45,.11,.21); break;
      case 'hurt': tone(54,32,.32,.27,'sawtooth'); break;
      case 'strike': this.hiss(this.fx,now,.16,.7,800); tone(39,27,.24,.31); break;
      case 'warning': tone(51,63,.18,.14); break;
      case 'arena': chord([48,43,39,36],.122); break;
      case 'defeat': chord([55,62,67,71,74,79]); break;
      case 'finish': chord([64,67,72]); break;
      case 'wrong': tone(48,41,.2,.17); break;
      case 'win': chord([60,64,67,72,76,79,84],.085); break;
      case 'final': chord([60,67,72,76,79,76,72,74,76,79,84,88],.113);
    }
  }
}
