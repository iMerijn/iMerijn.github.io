import { idle } from './motion.js';

const keys = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  KeyW: 'jump', ArrowUp: 'jump', Space: 'jump', KeyZ: 'jump',
  KeyC:'power', KeyQ:'power', KeyX: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
};

const duelKeys = {
  KeyA:'left',KeyD:'right',KeyW:'jump',Space:'jump',
  ArrowLeft:'twoLeft',ArrowRight:'twoRight',ArrowUp:'twoJump',
};
const raceKeys = {
  ...keys, KeyA:'power', KeyD:'dash', ArrowLeft:'power', ArrowRight:'dash',
};
const rivalKeys = {
  ...raceKeys, ArrowLeft:'twoPower', ArrowRight:'twoDash', ArrowUp:'twoJump',
};
const moving = mode => ['playing','solo','duel','racing','rivals'].includes(mode);
const duo = mode => mode==='duel'||mode==='rivals';

export class Input {
  constructor(command, getMode) {
    this.command = command;
    this.mode = getMode;
    this.held = new Map();
    this.touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0;
    this.pad = {};
    this.buttons = [...document.querySelectorAll('[data-hold]')];
    this.reset();
    this.toggleTouch(this.touch);
    window.addEventListener('keydown', e => this.keydown(e));
    window.addEventListener('keyup', e => this.release(e.code));
    window.addEventListener('blur', () => this.blur());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.blur(); });
    window.addEventListener('pagehide', () => this.blur());
    document.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') this.toggleTouch(true);
    },true);
    for(const button of this.buttons) {
      button.addEventListener('pointerdown', e => {
        if (!moving(this.mode())) return;
        e.preventDefault();
        button.setPointerCapture(e.pointerId);
        this.press(e.pointerId, button.dataset.hold);
      });
      // Sleep van links naar rechts zonder eerst je duim los te laten.
      button.addEventListener('pointermove', e => {
        if (!button.hasPointerCapture(e.pointerId)) return;
        const to = document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-hold]');
        if (to && to.dataset.hold !== this.held.get(e.pointerId)) {
          this.press(e.pointerId, to.dataset.hold);
        } else if (!to) this.release(e.pointerId);
      });
      for(const type of ['pointerup','pointercancel','lostpointercapture']) {
        button.addEventListener(type, e => this.release(e.pointerId));
      }
      // Ondersteun ook activering door hulpsoftware zonder pointer-events.
      // Een echte aanraking is hierboven al verwerkt.
      button.addEventListener('click', e => {
        if(e.detail!==0 || e.pointerType || !moving(this.mode())) return;
        const id=Symbol();
        this.press(id,button.dataset.hold);
        setTimeout(()=>this.release(id),160);
      });
      button.addEventListener('contextmenu', e => e.preventDefault());
    }
  }

  toggleTouch(on) {
    this.touch = on;
    document.body.classList.toggle('touch-mode', on);
  }

  blur() {
    this.reset();
    if (moving(this.mode()) || this.mode()==='demo') this.command('blur');
  }

  keydown(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
    const mode = this.mode();
    const key = e.code;
    const map=mode==='duel'?duelKeys:mode==='rivals'?rivalKeys:mode==='racing'?raceKeys:keys;
    const focused=(key==='Space'||key==='Enter') && e.target?.closest?.('button,a');
    const action=focused?focused.dataset.hold:map[key];
    if (moving(mode) && action) {
      e.preventDefault();
      if (!e.repeat) this.press(key,action);
      return;
    }
    if (e.repeat) return;
    if (key === 'Escape') {
      e.preventDefault();
      this.command('back');
    } else if (key === 'KeyM') this.command('sound');
    else if (key === 'KeyF') this.command('full');
    else if (key === 'KeyP' && (moving(mode)||mode==='pause'||mode==='lesson-pause'||mode==='ring-pause'||mode==='race-pause')) this.command('pause');
    else if (key === 'KeyR' && mode==='pause') this.command('retry');
    else if (mode==='post-game' && /^(Digit|Numpad)[1-6]$/.test(key)) this.command('post-row',Number(key.at(-1)));
    else if (mode==='quiz' && /^(Digit|Numpad)[1-3]$/.test(key)) this.command('answer',Number(key.at(-1))-1);
    else if (mode==='home' && (key==='Space'||key==='Enter') && !e.target.closest('button,a')) {
      e.preventDefault();
      this.command('play');
    }
  }

  press(id, action) {
    if (this.held.get(id)===action) return;
    this.held.set(id,action);
    if (action==='jump') this.jump=true;
    if (action==='twoJump') this.twoJump=true;
    if (action==='twoPower') this.twoPower=true;
    if (action==='twoDash') this.twoDash=true;
    if (action==='dash') this.dash=true;
    if (action==='power') this.power=true;
    this.sync();
  }

  release(id) {
    if (this.held.delete(id)) this.sync();
  }

  sync() {
    const held = new Set(this.held.values());
    this.axis = Number(held.has('right')) - Number(held.has('left'));
    this.hold = held.has('jump');
    this.secondAxis = Number(held.has('twoRight'))-Number(held.has('twoLeft'));
    this.secondHold = held.has('twoJump');
    for (const button of this.buttons) button.classList.toggle('held', held.has(button.dataset.hold));
  }

  reset() {
    this.held.clear();
    this.jump = this.dash = this.power = this.twoJump = this.twoDash = this.twoPower = false;
    this.sync();
  }

  sample() {
    if (!this.jump && !this.dash && !this.power && !this.axis && !this.hold) return idle;
    const input = { axis:this.axis, jump:this.jump, dash:this.dash, power:this.power, hold:this.hold };
    this.dash = this.jump = this.power = false;
    return input;
  }

  sampleSecond() {
    const input={axis:this.secondAxis, hold:this.secondHold, jump:this.twoJump, dash:this.twoDash, power:this.twoPower};
    this.twoJump=this.twoDash=this.twoPower=false;
    return input;
  }

  poll() {
    // De standaardindeling gebruikt dezelfde knoppen voor Xbox en PlayStation.
    let pads;
    try {
      pads=Array.from(navigator.getGamepads?.() ?? []).filter(p=>p?.mapping==='standard');
    } catch { return; }
    const [pad,second]=pads;
    const mode=this.mode();
    // Pauzeer bij loskoppelen. Zo verhuist de invoer van de tweede speler
    // nooit midden in een duel ongemerkt naar de eerste speler.
    const changed=this.pad.connected && (pad?.index!==this.pad.index ||
      duo(mode) && this.pad.second!=null && second?.index!==this.pad.second);
    if(changed) this.blur();
    if(!pad) {
      this.pad={};
      return;
    }
    const button = i => !!pad.buttons[i]?.pressed;
    const current = {
      index:pad.index, second:second?.index,
      twoLeft:!!second && (second.buttons[14]?.pressed || second.axes[0]<-.38),
      twoRight:!!second && (second.buttons[15]?.pressed || second.axes[0]>.38),
      twoJump:!!second?.buttons[0]?.pressed,
      twoPause:!!second?.buttons[9]?.pressed,
      twoPower:!!second?.buttons[3]?.pressed,
      twoDash:!!(second?.buttons[2]?.pressed||second?.buttons[5]?.pressed),
      connected:true, left:button(14)||pad.axes[0]<-.38, right:button(15)||pad.axes[0]>.38,
      up:button(12)||pad.axes[1]<-.6, down:button(13)||pad.axes[1]>.6,
      jump:button(0), power:button(3), dash:button(2)||button(5), back:button(1), start:button(9),
    };
    // Blijf na loskoppelen luisteren naar de overgebleven controller. Neem
    // de huidige toetsen over zonder daarmee meteen de pauze te sluiten.
    if(changed) {
      this.pad=current;
      return;
    }
    const tapped = action => current[action] && !this.pad[action];
    if ((duo(mode)||mode==='ring-pause'||mode==='race-pause') && tapped('twoPause')) this.command('back');
    else if (tapped('back') || tapped('start') && mode!=='home') this.command('back');
    else if (moving(mode)) {
      const actions=mode==='duel'?['left','right','jump','twoLeft','twoRight','twoJump']:
        mode==='rivals'?['jump','dash','power','twoJump','twoDash','twoPower']:['left','right','jump','dash','power'];
      for (const action of actions) {
        if (current[action]) this.press('pad-'+action, action);
        else this.release('pad-'+action);
      }
    } else {
      if (tapped('jump') || tapped('start')) this.command('confirm');
      if (tapped('left')||tapped('up')) this.command('focus',-1);
      if (tapped('right')||tapped('down')) this.command('focus',1);
    }
    this.pad=current;
  }
}
