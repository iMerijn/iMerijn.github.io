// Korte contactgeluiden. De audiocontext ontstaat pas bij een spelactie.
const sounds = {
  jump: [155, 610, 0.23],
  zone: [745, 1020, 0.083],
  switch: [1080, 580, 0.115],
  kick: [155, 38, 0.13],
  throw: [280, 90, 0.16],
  bounce: [410, 120, 0.075],
  star: [815, 1380, 0.17],
  turn: [525, 270, 0.066],
  locked: [180, 95, 0.083],
  hint: [710, 1060, 0.1],
  point: [450, 1090, 0.26],
  miss: [145, 74, 0.24],
}
export class Effects {
  constructor() {
    this.enabled = true
    try {
      this.enabled = localStorage.getItem('exit-sportdag.sound') !== 'off'
    } catch {}
  }
  unlock() {
    if (!this.enabled) return
    try {
      this.ctx ??= new AudioContext()
      if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
    } catch {
      /* Ook zonder audio kun je spelen. */
    }
  }
  toggle() {
    this.enabled = !this.enabled
    try {
      localStorage.setItem('exit-sportdag.sound', this.enabled ? 'on' : 'off')
    } catch {}
    if (this.enabled) {
      this.unlock()
      this.play('turn')
    } else this.ctx?.suspend().catch(() => {})
  }
  play(name) {
    if (!this.ctx || !this.enabled || !sounds[name]) return
    const [start, end, length] = sounds[name]
    const wave = this.ctx.createOscillator()
    const envelope = this.ctx.createGain()
    const now = this.ctx.currentTime
    wave.type = 'sine'
    wave.frequency.setValueAtTime(start, now)
    wave.frequency.exponentialRampToValueAtTime(end, now + length)
    envelope.gain.setValueAtTime(0.001, now)
    envelope.gain.exponentialRampToValueAtTime(0.095, now + 0.009)
    envelope.gain.exponentialRampToValueAtTime(0.001, now + length)
    wave.connect(envelope).connect(this.ctx.destination)
    wave.start(now)
    wave.stop(now + length)
  }
}
