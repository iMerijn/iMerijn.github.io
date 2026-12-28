import {get,save} from './storage.js'
import {$} from './ui.js'

let audio,noise,enabled=get('sound','on')==='on'
function unlock() {
    if(!enabled || !window.AudioContext) return
    try {
        audio??=new AudioContext()
        if(audio.state==='suspended') audio.resume().catch(()=>{})
        return audio
    } catch {return null}
}

export function tone(frequency,seconds=.09,end=frequency) {
    if(!unlock()) return
    const oscillator=audio.createOscillator(),gain=audio.createGain()
    const t=audio.currentTime
    oscillator.type='square'
    oscillator.frequency.setValueAtTime(frequency,t)
    oscillator.frequency.exponentialRampToValueAtTime(end,t+seconds)
    gain.gain.setValueAtTime(.025,t)
    gain.gain.exponentialRampToValueAtTime(.0001,t+seconds)
    oscillator.connect(gain).connect(audio.destination)
    oscillator.start(t)
    oscillator.stop(t+seconds)
}

// Brief filtered paper sound, generated locally and reused as each card lands.
export function slide() {
    if(!enabled || audio?.state!=='running') return
    if(!noise) {
        noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.09),audio.sampleRate)
        const samples=noise.getChannelData(0)
        let seed=81
        for(let i=0;i<samples.length;i++) samples[i]=(seed=seed*16807%2147483647)/1073741824-1
    }
    const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
    source.buffer=noise
    filter.type='bandpass'
    filter.frequency.value=3100
    const t=audio.currentTime
    gain.gain.setValueAtTime(.001,t)
    gain.gain.linearRampToValueAtTime(.075,t+.013)
    gain.gain.exponentialRampToValueAtTime(.001,t+.09)
    source.connect(filter).connect(gain).connect(audio.destination)
    source.start()
}

$('sound').setAttribute('aria-pressed',enabled)
$('sound').onclick=()=>{
    enabled=!enabled
    save('sound',enabled?'on':'off')
    $('sound').setAttribute('aria-pressed',enabled)
    tone(650)
}
