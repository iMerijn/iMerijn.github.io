import { Power } from './powers.js';
import { course } from './courses.js';
import { STEP, clamp, runner, move, updateTiles } from './motion.js';
import { updateHazards } from './hazards.js';
import { bossFor, updateArena } from './arena.js';

export const GHOST_FPS = 15;

// Geen browserklok, opslag of rendering in de simulatie. Invoer per tijdstap
// bepaalt de route. De weergave luistert naar korte gebeurtenissen.
export class Run {
  constructor(level, emit = () => {}, rush = null, hero='jekko') {
    this.level = level;
    this.hero=hero;
    this.power=level.tour || level.custom || rush?.powered ? new Power(hero) : null;
    this.emit = emit;
    this.rush = rush;
    this.map = course(level, !!rush);
    this.p = runner(this.map.path[0], rush ? this.map.arena+7 : 81);
    this.boss = level.boss ? bossFor(level, this.map.arena) : null;
    this.t = this.penalty = this.gems = this.sparks = this.kills = 0;
    this.parts = rush ? 2 : 0;
    this.misses = this.points = this.wrong = this.combo = this.streak = 0;
    this.hearts = rush?.hearts ?? 3;
    this.started = this.finished = false;
    this.flag = null;
    this.ghost = [];
  }

  get time() { return this.t + this.penalty; }
  get stars() { return 1 + Number(this.gems === 3) + Number(!this.misses && !this.wrong); }
  get score() {
    if (this.rush) return this.points + Math.max(0,500-Math.ceil(this.time*10)) + (this.wrong ? 0 : 500);
    const clockBonus = Math.max(0, Math.ceil(this.map.finish * .23 - this.time * 17));
    return this.points + clockBonus + 250 * this.stars + (this.wrong ? 0 : 500);
  }

  add(n) {
    this.combo = this.streak > 0 ? Math.min(5, this.combo + 1) : 1;
    this.streak = 2.25;
    this.points += n;
  }

  collect(item) {
    item.taken = true;
    const { kind, x, y, part } = item;
    if (kind === 'quote') {
      this.parts++;
      this.add(300);
      this.emit(kind, x, y, part);
    } else if (kind === 'gem') {
      this.gems++;
      this.add(200);
      this.emit(kind, x, y, '+200');
    } else if (kind === 'coffee') {
      this.p.shield = true;
      this.emit(kind, x, y);
    } else {
      this.add(10);
      this.points += (this.combo - 1) * 5;
      this.sparks++;
      this.power?.fill(.6);
      this.emit(kind, x, y, this.combo);
      if (!this.level.round && this.sparks % 15 === 0 && this.hearts < 3) {
        this.hearts++;
        this.emit('heal', x, y);
      }
    }
  }

  damage(fall = false) {
    if (this.finished) return;
    const p = this.p;
    if (!fall && (this.power?.contact || p.dash > 0 || p.immunity > 0)) return;
    if (!fall && p.shield) {
      p.shield = false;
      p.immunity = 1.3;
      this.emit('block', p.x, p.y - 17);
      return;
    }
    this.misses++;
    this.combo = this.streak = 0;
    this.hearts--;
    this.emit('hurt', p.x, p.y - 16);
    if ((this.rush || this.level.round) && !this.hearts) {
      this.finished = true;
      this.emit('out', p.x, p.y);
      return;
    }
    if (fall || this.hearts <= 0) {
      const empty = this.hearts <= 0;
      if (empty) {
        this.hearts = 3;
        this.penalty += 5;
      }
      this.p = runner(this.flag?.tile ?? this.map.path[0], this.flag?.x ?? 81);
      this.p.immunity = 1.65;
      if (this.boss) this.boss.shots.length = 0;
      this.emit('respawn', this.p.x, this.p.y, empty);
    } else {
      p.vx = -p.dir * 104;
      p.vy = -197;
      p.stun = .17;
      p.dash = 0;
      p.immunity = 1.5;
      p.ground = null;
      p.jumps = 1;
      p.canCut = false;
    }
  }

  step(input) {
    if (this.finished) return;
    if (!this.started && !input.axis && !input.jump && !input.dash && !(this.power && input.power)) return;
    this.started = true;
    this.t += STEP;
    this.streak = Math.max(0, this.streak - STEP);
    const { map, p } = this;
    const previousY = p.y;
    updateTiles(map.tiles, this.t, STEP);
    this.power?.beforeMove(this,input);
    move(p, map.tiles, input, STEP, this.level.world === 5, this.emit);
    this.power?.afterMove(this);
    p.x = clamp(p.x, 15, map.finish + 36);
    if (p.y > 368) {
      this.damage(true);
      return;
    }
    for (const item of map.items) {
      if (item.taken) continue;
      const dx = item.x - p.x;
      // De gouden leestekens trekken naar je toe, ook op de hoge zijpaden.
      // Zo kan een snelle speler de verplichte zin nooit per ongeluk overslaan.
      if (item.kind === 'quote') {
        if (dx <= 29) this.collect(item);
      } else {
        const reach = item.kind === 'spark' ? 24 : 23;
        if (this.power?.magnet && Math.hypot(dx,item.y-p.y+17)<138) this.collect(item);
        else if (Math.abs(dx) < reach && Math.abs(item.y - p.y + 17) < reach + 6) this.collect(item);
      }
    }
    for (const flag of map.flags) {
      if (!flag.active && flag.x <= p.x + 10) {
        flag.active = true;
        this.flag = flag;
        if(!this.level.round) this.hearts = 3;
        this.emit('flag', flag.x, flag.y - 32);
      }
    }
    updateHazards(this, previousY);
    if (p !== this.p) return;
    updateArena(this, STEP, previousY);
    if (this.finished) return;
    if (!this.rush && !this.level.custom && this.ghost.length < 3 * GHOST_FPS * 180 && this.ghost.length <= 3 * Math.floor(this.t * GHOST_FPS)) {
      const pose = p.dash ? 3 : p.ground ? Math.abs(p.vx) < 10 ? 1 : 2 : 4;
      this.ghost.push(Math.round(p.x), Math.round(p.y), pose * p.dir);
    }
    if (!this.boss?.hp && p.x >= map.finish - 18 && this.parts === 2) {
      this.finished = true;
      this.emit('finish', map.finish, 244);
    }
  }
}
