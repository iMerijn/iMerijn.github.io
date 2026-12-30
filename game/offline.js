const workerName='offline-worker.js';
const version=new URL(import.meta.url).search;

// Opnieuw registreren kan een nog actieve worker teruggeven zonder de
// installatie te herhalen. Vraag die worker de ontbrekende kopie te maken.
function verify(worker,repair=false) {
  return new Promise((resolve,reject)=>{
    const channel=new MessageChannel();
    const timer=setTimeout(()=>{
      channel.port1.close();
      reject(new Error('Geen antwoord van de offlinekopie'));
    },45000);
    channel.port1.onmessage=event=>{
      clearTimeout(timer);
      channel.port1.close();
      resolve(event.data===true);
    };
    worker.postMessage({type:'check-game',repair},[channel.port2]);
  });
}

function ready(worker) {
  return new Promise((resolve,reject)=>{
    const update=()=>{
      if(worker.state==='activated') resolve();
      else if(worker.state==='redundant') reject(new Error('Download mislukt'));
      else return;
      worker.removeEventListener('statechange',update);
    };
    worker.addEventListener('statechange',update);
    update();
  });
}

export class OfflineGame {
  constructor(refresh,prefix='quote-rush.offline.',path='./') {
    this.scope=new URL(path,location.href).href;
    this.source=new URL(workerName,this.scope).href+version;
    this.registered=this.outdated=false;
    this.prefix=prefix;
    this.refresh=refresh;
    this.supported=window.isSecureContext && /^https?:$/.test(location.protocol) &&
      'serviceWorker' in navigator && 'caches' in window;
    this.enabled=this.busy=false;
    this.message='';
  }

  async registration() {
    const {scope,source}=this;
    const reg=await navigator.serviceWorker.getRegistration(scope);
    if(reg?.scope!==scope) return null;
    for(const worker of [reg.active,reg.waiting,reg.installing]) {
      if(worker && worker.scriptURL.split('?')[0]!==source.split('?')[0]) throw new Error('Andere serviceworker');
    }
    return reg;
  }

  async check(automatic=true) {
    if(!this.supported || this.busy) return;
    const {scope,source}=this;
    try {
      const reg=await this.registration();
      if(this.busy) return;
      this.registered=!!reg;
      if(!reg?.active) {
        this.enabled=this.outdated=false;
        this.refresh();
        return;
      }
      const active=new URL(reg.active.scriptURL);
      // Browsers kunnen de bestanden opruimen zonder de registratie te wissen.
      const cached=active.href===source ? await verify(reg.active) :
        !!await caches.match(scope,{cacheName:this.prefix+active.search});
      if(this.busy) return;
      this.enabled=cached;
      this.outdated=active.href!==source;
      this.refresh();
      // In het downloadvenster kiest de bezoeker zelf wat er wordt bijgewerkt.
      if(automatic && (!cached || this.outdated) && navigator.onLine) await this.toggle(true);
    } catch {
      this.supported=false;
      this.refresh();
    }
  }

  async toggle(enable=!this.enabled) {
    if(!this.supported || this.busy) return;
    const {scope,source}=this;
    this.busy=true;
    this.message=enable?'Spelbestanden downloaden…':'Offlinekopie verwijderen…';
    this.refresh();
    try {
      const previous=await this.registration();
      if(enable) {
        const reg=await navigator.serviceWorker.register(source,{scope,updateViaCache:'none'});
        this.registered=true;
        const worker=reg.installing||reg.waiting||reg.active;
        if(!worker || worker.scriptURL!==source) throw new Error('Wacht op de nieuwe versie');
        await ready(worker);
        if(!await verify(worker,true)) throw new Error('Offlinekopie onvolledig');
        this.enabled=true;
        this.outdated=false;
        this.message='Het spel is ook zonder internet beschikbaar.';
      } else {
        if(previous) await previous.unregister();
        this.registered=this.enabled=this.outdated=false;
        for(const name of await caches.keys()) {
          if(name.startsWith(this.prefix)) await caches.delete(name);
        }
        this.message='Kopie verwijderd. Je spelstand blijft bewaard.';
      }
    } catch {
      this.message=enable?(this.enabled?'Bijwerken mislukt. De vorige versie blijft beschikbaar.':
        'Download mislukt. Controleer je verbinding en vrije ruimte.'):'Verwijderen mislukt. Probeer het nog eens.';
    } finally {
      this.busy=false;
      this.refresh();
    }
  }
}
