import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { crew } from '../../game/crew.js';
import { worlds } from '../../game/data.js';

const root=new URL('../../game/',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');
const index=read('index.html');
const files=readdirSync(root);

test('Overzicht en spel wijzen naar elkaar en alle lokale afbeeldingen, lettertypen en stijlen bestaan',()=>{
  assert.match(read('../overzicht/index.html'),/href="\/game\/"/);
  assert.match(index,/href="\/overzicht\/"/);
  const local=new Set(worlds.map(w=>'./art/'+w.id+'.webp'));
  for(const [id,hero] of Object.entries(crew)) {
    if(id!=='jekko') local.add('./art/hero-'+id+'.webp');
    local.add('./art/'+hero.scene+'.webp');
  }
  for(const name of files.filter(f=>f.endsWith('.css')||f==='index.html')) {
    const re=/(?:srcset="|href="|src="|url\(['"]?)(\.\/[^'")?]+)/g;
    for(const [,path] of read(name).matchAll(re)) local.add(path);
  }
  for(const path of local) assert.ok(statSync(new URL(path,root)).size>0,path);
});

test('De Pages-versiecode bereikt het startscript, alle imports en alle stylesheets',()=>{
  const map=JSON.parse(index.match(/<script type="importmap">([\s\S]+?)<\/script>/)[1]).imports;
  for(const file of files) {
    if(file==='offline-worker.js') continue; // Draait zelfstandig buiten de importmap.
    if(file.endsWith('.css') || file==='game.js') {
      assert.ok(index.includes('./'+file+'?v=dev'),file);
    } else if(file.endsWith('.js')) {
      assert.equal(map['./'+file],'./'+file+'?v=dev');
    }
    if(!file.endsWith('.js')) continue;
    for(const [,path] of read(file).matchAll(/from ['"](\.\/[^'"]+)['"]/g)) {
      assert.ok(files.includes(path.slice(2)),file+' → '+path);
      assert.equal(map[path],path+'?v=dev');
    }
  }
  const modules=files.filter(f=>f.endsWith('.js')&&!['game.js','offline-worker.js'].includes(f));
  assert.equal(Object.keys(map).length,modules.length);
});
