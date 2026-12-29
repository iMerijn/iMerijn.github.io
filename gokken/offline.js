import {el,button} from './ui.js'
import {OfflineGame} from '../game/offline.js'

let refresh=()=>{}
const offline=new OfflineGame(()=>refresh(),'brainrot-blackjack.offline.')
export const checkOffline=()=>offline.check()

export function offlineControls() {
    const section=el('div','','offline')
    const action=button('','',()=>offline.toggle())
    const status=el('small')
    status.setAttribute('role','status')
    section.append(el('h3','Zonder internet'),el('p','Bewaar het spel in deze browser om solo of op één scherm te spelen. Online tafels hebben een verbinding nodig.'),action,status)
    refresh=()=>{
        const {busy,enabled,supported,message}=offline
        action.disabled=busy || !supported
        action.textContent=enabled?'Offlinekopie verwijderen':'Bewaar voor offline spelen'
        status.textContent=supported?message:'Offline spelen wordt hier niet ondersteund.'
    }
    refresh()
    return section
}
