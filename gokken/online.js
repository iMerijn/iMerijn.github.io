const prefix='imerijn-bj-2-'
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export const cleanName = name => String(name || '').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,14) || 'Sigma'

function loadPeer() {
    if(window.Peer) return Promise.resolve()
    return new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.src='https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'
        script.integrity='sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'
        script.crossOrigin='anonymous'
        script.onload=resolve
        script.onerror=reject
        document.head.append(script)
    })
}

// The host runs the table. Guests only send their own actions, never a deck or balance.
export function room(code,name,events) {
    const host=!code
    code ||= Array.from(crypto.getRandomValues(new Uint8Array(6)),n=>alphabet[n%32]).join('')
    const connections=new Map()
    let peer,closed=false,ready=false
    const timeout=setTimeout(()=>fail('Verbinding mislukt. Controleer de code of probeer één scherm.'),16000)
    function close() {
        if(closed) return
        closed=true
        for(const conn of connections.values()) if(conn.open) conn.send('bye')
        clearTimeout(timeout)
        clearInterval(heartbeat)
        peer?.destroy()
    }
    function fail(message) {
        if(closed) return
        close()
        events.error(message)
    }
    function start(id) {
        clearTimeout(timeout)
        ready=true
        events.start(id,code)
    }
    function bind(conn) {
        const id=conn.peer
        if(connections.has(id) || connections.size>=6) return conn.close()
        connections.set(id,conn)
        conn.lastSeen=Date.now()
        function drop() {
            if(closed || connections.get(id)!==conn) return
            connections.delete(id)
            if(!host) fail('De verbinding met de host is weg. Je bent terug in solo.')
            else if(conn.seated) events.leave(id)
            conn.close()
        }
        conn.drop=drop
        conn.on('error',drop)
        conn.on('close',drop)
        conn.on('open',()=>{
            if(!host) conn.send({name})
        })
        conn.on('data',msg=>{
            if(closed || connections.get(id)!==conn || !msg) return
            conn.lastSeen=Date.now()
            if(msg==='ping') return
            if(msg==='bye') return drop()
            if(host) {
                if(!conn.seated && typeof msg.name==='string') {
                    if(!events.join(id,cleanName(msg.name))) {
                        conn.send({error:'De tafel is vol of het spel is bezig. Bij een beker kun je alleen vóór de eerste ronde aansluiten.'})
                        setTimeout(drop,500)
                        return
                    }
                    conn.seated=true
                    events.sync()
                } else if(conn.seated && typeof msg.reaction==='number') events.reaction(id,msg.reaction)
                else if(conn.seated && typeof msg.action==='string') events.action(id,msg)
            } else {
                if(msg.error) return fail(String(msg.error))
                if(ready && typeof msg.reaction==='number') return events.reaction(msg.from,msg.reaction)
                if(!msg.state || !Array.isArray(msg.state.players) || !msg.state.rules ||
                    !msg.state.players.some(p=>p.id===peer.id)) return
                if(!ready) start(peer.id)
                events.state(msg.state)
            }
        })
    }
    const heartbeat=setInterval(()=>{
        for(const conn of connections.values()) {
            if(Date.now()-conn.lastSeen>13000) conn.drop()
            else if(conn.open) conn.send('ping')
        }
    },3000)
    loadPeer().then(()=>{
        if(closed) return
        peer=new window.Peer(host?prefix+code:undefined)
        peer.on('open',id=>{
            if(ready || closed) return
            if(host) start(id)
            else bind(peer.connect(prefix+code,{reliable:true,serialization:'json'}))
        })
        peer.on('connection',conn=>{
            if(host && ready) bind(conn)
            else conn.close()
        })
        peer.on('disconnected',()=>{
            if(!closed && !peer.destroyed) peer.reconnect()
        })
        peer.on('error',e=>{
            if(ready && ['peer-unavailable','webrtc','network'].includes(e.type)) return
            fail(e.type==='peer-unavailable'?'Geen tafel met deze code gevonden.':'Online verbinden lukt nu niet. Probeer opnieuw of speel op één scherm.')
        })
    }).catch(()=>fail('PeerJS kon niet laden. Probeer het later of speel op één scherm.'))
    return {
        close,
        send(msg) {
            for(const conn of connections.values()) {
                if(conn.open && (!host || conn.seated)) conn.send(msg)
            }
        }
    }
}
