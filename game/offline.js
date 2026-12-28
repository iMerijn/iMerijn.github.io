const workerName='offline-worker.js';
const prefix='quote-rush.offline.';
const scope=new URL('./',location.href).href;
const source=new URL(workerName,scope).href+new URL(import.meta.url).search;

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
  constructor(refresh) {
    this.refresh=refresh;
    this.supported=window.isSecureContext && /^https?:$/.test(location.protocol) &&
      'serviceWorker' in navigator && 'caches' in window;
    this.enabled=this.busy=false;
    this.message='';
  }

  async registration() {
    const reg=await navigator.serviceWorker.getRegistration(scope);
    if(reg?.scope!==scope) return null;
    const worker=reg.active||reg.waiting||reg.installing;
    if(worker && worker.scriptURL.split('?')[0]!==source.split('?')[0]) throw new Error('Andere serviceworker');
    return reg;
  }

  async check() {
    if(!this.supported) return;
    try {
      const reg=await this.registration();
      if(this.busy || !reg?.active) return;
      this.enabled=true;
      this.refresh();
      if(reg.active.scriptURL!==source && navigator.onLine) await this.toggle(true);
    } catch {
      this.supported=false;
      this.refresh();
    }
  }

  async toggle(enable=!this.enabled) {
    if(!this.supported || this.busy) return;
    this.busy=true;
    this.message=enable?'Spelbestanden downloaden…':'Offline kopie verwijderen…';
    this.refresh();
    try {
      const previous=await this.registration();
      if(enable) {
        const reg=await navigator.serviceWorker.register(source,{scope,updateViaCache:'none'});
        const worker=reg.installing||reg.waiting||reg.active;
        if(!worker || worker.scriptURL!==source) throw new Error('Wacht op de nieuwe versie');
        await ready(worker);
        this.enabled=true;
        this.message='Het spel is ook zonder internet beschikbaar.';
      } else {
        if(previous) await previous.unregister();
        this.enabled=false;
        for(const name of await caches.keys()) {
          if(name.startsWith(prefix)) await caches.delete(name);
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
