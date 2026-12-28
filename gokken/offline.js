import {el,button} from './ui.js'

const scope=new URL('./',import.meta.url).href
const script=new URL('offline-worker.js',scope).href
const version=new URL(import.meta.url).search
const source=script+version
const prefix='brainrot-blackjack.offline.'
let enabled=false,busy=false,message='',refresh=()=>{}
let supported=window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window

async function registration() {
    const reg=await navigator.serviceWorker.getRegistration(scope)
    if(reg?.scope!==scope) return null
    for(const worker of [reg.installing,reg.waiting,reg.active]) {
        if(worker && worker.scriptURL.split('?')[0]!==script) throw Error('Andere game')
    }
    return reg
}

function activated(worker) {
    return new Promise((resolve,reject)=>{
        function update() {
            if(worker.state==='activated') resolve()
            else if(worker.state==='redundant') reject(Error('Installatie mislukt'))
            else return
            worker.removeEventListener('statechange',update)
        }
        worker.addEventListener('statechange',update)
        update()
    })
}

async function toggle(on) {
    if(!supported || busy) return
    busy=true
    message=on?'Spelbestanden downloaden…':'Offlinekopie verwijderen…'
    refresh()
    try {
        const previous=await registration()
        if(on) {
            // Recover from browser eviction of the cache independently of the worker.
            if(previous?.active?.scriptURL===source && !await caches.match(scope,{cacheName:prefix+version})) {
                await previous.unregister()
            }
            const reg=await navigator.serviceWorker.register(source,{scope,updateViaCache:'none'})
            const worker=reg.installing||reg.waiting||reg.active
            if(!worker || worker.scriptURL!==source) throw Error('Versie gewijzigd')
            await activated(worker)
            enabled=true
            message='Klaar! Open deze pagina ook zonder internet op dit apparaat.'
        } else {
            if(previous) await previous.unregister()
            for(const name of await caches.keys()) if(name.startsWith(prefix)) await caches.delete(name)
            enabled=false
            message='Offlinekopie verwijderd. Je profiel en spelstand blijven bewaard.'
        }
    } catch {
        message=on?(enabled?'Bijwerken mislukt. Je vorige versie blijft beschikbaar.':
            'Download mislukt. Controleer je verbinding en vrije ruimte.'):'Verwijderen mislukt. Probeer het nog een keer.'
    } finally {
        busy=false
        refresh()
    }
}

// Registration is opt-in. An installed copy can update when the user visits
// a more recent deployment, with no background polling.
export async function checkOffline() {
    if(!supported || busy) return
    try {
        const reg=await registration()
        if(!reg?.active || busy) return
        const url=new URL(reg.active.scriptURL)
        enabled=!!await caches.match(scope,{cacheName:prefix+url.search})
        if(navigator.onLine && (!enabled || url.href!==source)) await toggle(true)
    } catch {supported=false}
    refresh()
}

export function offlineControls() {
    const section=el('div','','offline')
    const action=button('','',()=>toggle(!enabled))
    const status=el('small')
    status.setAttribute('role','status')
    section.append(el('h3','Zonder internet'),el('p','Bewaar het spel in deze browser om solo of op één scherm te spelen. Online tafels hebben een verbinding nodig.'),action,status)
    refresh=()=>{
        action.disabled=busy || !supported
        action.textContent=enabled?'Offlinekopie verwijderen':'Bewaar voor offline spelen'
        status.textContent=supported?message:'Offline spelen wordt hier niet ondersteund.'
    }
    refresh()
    return section
}
