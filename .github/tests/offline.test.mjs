import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const root=new URL('../../game/',import.meta.url);
const read=file=>readFileSync(new URL(file,root),'utf8');
const files=dir=>readdirSync(new URL(dir,root));
const scope='https://example.test/game/';
const version='?v=b7bb7bb';
const page=read('index.html').replaceAll('?v=dev',version);
function worker() {
  const handlers={};
  const self={registration:{scope},location:{href:scope+'offline-worker.js'+version},
    addEventListener:(event,fn)=>{handlers[event]=fn}};
  const resources=runInNewContext(read('offline-worker.js')+'\nresources',{self,URL});
  return {handlers,resources};
}

test('De download bevat alle speelbare bestanden uit de Pages-versie en niets buiten de game',()=>{
  const {resources}=worker();
  const filesToSave=resources(page);
  assert.equal(new Set(filesToSave).size,filesToSave.length);
  assert.ok(filesToSave.every(url=>url.startsWith(scope)));
  const paths=filesToSave.map(url=>new URL(url).pathname.slice('/game/'.length));
  const scripts=files('./').filter(f=>/\.(js|css)$/.test(f) && f!=='offline-worker.js');
  const required=[...scripts,'app.webmanifest',...files('art/').map(f=>'art/'+f),
    ...files('fonts/').filter(f=>f.endsWith('.woff2')).map(f=>'fonts/'+f)];
  assert.deepEqual(new Set(paths),new Set(required));
  for(const name of scripts) assert.ok(filesToSave.includes(scope+name+version),name);
  assert.ok(!filesToSave.includes(scope+'iets.js'));
  assert.ok(!filesToSave.some(url=>url.includes('dev')));
});

test('Geen afhandeling van de andere onderdelen van de site of externe aanvragen',()=>{
  const {handlers}=worker();
  const unrelated=['https://example.test/muziek/','https://example.test/overzicht/','https://elsewhere.test/game/'];
  const respondWith=()=>assert.fail('Onderschepte een verzoek buiten het spel');
  for(const url of unrelated) handlers.fetch({request:{method:'GET',url},respondWith});
  handlers.fetch({request:{method:'POST',url:scope},respondWith});
});

test('De app start en blijft binnen de spelmap, met de juiste pictogrammaten',()=>{
  const manifest=JSON.parse(read('app.webmanifest'));
  assert.equal(new URL(manifest.start_url,scope).href,scope);
  assert.equal(new URL(manifest.scope,scope).href,scope);
  for(const item of manifest.shortcuts) assert.ok(new URL(item.url,scope).href.startsWith(scope+'#'));
  for(const icon of manifest.icons) {
    const file=readFileSync(new URL(icon.src,root));
    assert.equal(file.readUInt32BE(16)+'x'+file.readUInt32BE(20),icon.sizes);
  }
});

test('De Park Run-kopie bevat de 3D-engine, het park en alleen twee gedeelde bestanden',()=>{
  const base='https://example.test/subway/';
  const events={};
  const self={registration:{scope:base},location:new URL(base+'offline-worker.js'+version),
    addEventListener:(event,fn)=>{events[event]=fn}};
  const importScripts=path=>assert.equal(path,'../game/offline-worker.js'+version);
  runInNewContext(read('../subway/offline-worker.js'),{self,URL,importScripts});
  const resources=runInNewContext(read('offline-worker.js')+'\nresources',{self,URL});
  const html=read('../subway/index.html').replaceAll('?v=dev',version);
  const local=files('../subway/').filter(f=>/\.(js|css)$/.test(f) && f!=='offline-worker.js');
  const required=[
    ...local.map(f=>base+f+version),
    base+'app.webmanifest'+version,base+'icon-192.png',base+'icon-512.png',
    base+'exit-toys.svg'+version,base+'sky.svg',base+'vendor/three-180.js',base+'vendor/lilita.woff2',
    scope+'fonts/outfit.woff2',scope+'offline.js'+version,
  ];
  assert.deepEqual([...resources(html)].sort(),required.sort());
  for(const url of [scope+'game.js'+version,scope+'offline.js?v=other',scope+'art/cover.webp',scope]) {
    events.fetch({request:{method:'GET',url},respondWith:()=>assert.fail(url)});
  }
});
