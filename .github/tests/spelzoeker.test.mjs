import test from 'node:test'
import assert from 'node:assert/strict'
import { catalog, filterGames, bonus, weekData } from '../../games/spellen.js'
import { postKey, startPost, movePost, postSnapshot } from '../../game/post.js'

test('Spelzoeker · afzonderlijke, lokale bestemmingen en een bruikbare combinatie van filters',()=>{
  assert.equal(new Set(catalog.map(g=>g.href)).size, catalog.length)
  for(const g of catalog) assert.match(g.href,/^\/(muziek|gokken|game|sport|subway)\/(#[a-z0-9/]+)?$/)
  const results=filterGames({player:'2',group:'rush',saved:true,time:'kort'},()=>true,path=>path.endsWith('#postkamer'))
  assert.deepEqual(results.map(g=>g.name),['Postkamer'])
})

test('Arcade · extra standen zijn onafhankelijk, ongeldig geheugen telt niet',()=>{
  const date='2026-12-29'
  const g=startPost(date,3)
  movePost(g,1)
  const data={
    [postKey(3,false)]:postSnapshot(g),
    'bj-trio-3':JSON.stringify({date,best:3}),
    'bj-trio-4':JSON.stringify({date,best:4}),
    'bj-trio-5':JSON.stringify({date:'2026-12-28',best:2}),
    'exit-sportdag.v1.estafette.1':JSON.stringify({date,best:0}),
    'exit-sportdag.v1.estafette.2':JSON.stringify({date,best:2}),
    'slopify_kelder':JSON.stringify({speldag:{datum:date,gespeeld:['zin','zin']}}),
    'slopify_spelweek':JSON.stringify({[date]:['bingo','zin']})
  }
  assert.deepEqual(bonus(k=>data[k],()=>'{',date,['zin','raad','bingo']),{
    cardHint:'3/9 sterren',postHint:'Ronde hervatten',relayHint:'2/12 punten',slopHint:'2/3 gespeeld'
  })
  const fail=()=>{throw Error('opslag geblokkeerd')}
  assert.deepEqual(bonus(fail,fail,date,[]),{})
})

test('Speelweek · zeven kalenderdagen, ongeldige invoer, zomertijd en eerder verdiende vinkjes',()=>{
  const old=JSON.stringify({'2026-03-23':'1101','2026-03-24':'1111','2026-03-25':'ab01','2026-03-30':'0010'})
  const result=[true,false,false,false].map(done=>({done}))
  const next=weekData(old,'2026-03-30',result)
  assert.deepEqual(JSON.parse(next.json),{'2026-03-24':'1111','2026-03-30':'1010'})
  assert.equal(next.rows.length,7)
  assert.equal(next.rows[5].key,'2026-03-29')
  assert.equal(next.rows[6].n,2)
  assert.equal(weekData(next.json,'2026-03-30',result).json,next.json)
})
