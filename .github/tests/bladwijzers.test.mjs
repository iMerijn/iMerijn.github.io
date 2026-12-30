import test from 'node:test'
import assert from 'node:assert/strict'
import { validFile, prepare, apply } from '../../overzicht/bladwijzers.js'
import { catalog } from '../../games/catalogus.js'
import { quoteId } from '../../quotes/collectie.js'

const pages = ['quotes', 'music', 'arcade']
const file = {
    format: 'dnssec-bladwijzers', version: 1,
    pages: ['quotes', 'music', 'quotes'], games: catalog.map(row => row.href),
    quotes: [quoteId('Een voorbeeld')], pearls: ['oud-12', 'demo']
}

function storage() {
    const data = new Map([
        ['dnssec.pages', '["arcade","quotes"]'], ['dnssec.pearls', '["demo"]'], ['slopify_momenten', 'privé']
    ])
    return {
        data, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v),
        removeItem: k => data.delete(k)
    }
}

test('Exporteer alleen bladwijzers en voeg vier collecties samen zonder dubbelen', () => {
    const db = storage()
    const { current, add, changes } = prepare(db, pages, file)
    assert.equal(JSON.stringify(current).includes('privé'), false)
    assert.deepEqual(add.pages, ['music'])
    assert.deepEqual(add.pearls, ['oud-12'])
    assert.equal(changes.length, 4)
    apply(db, changes)
    const result = prepare(db, pages, file)
    assert.deepEqual(result.current.pages, ['arcade','quotes','music'])
    assert.deepEqual(result.current.games, file.games)
    assert.deepEqual(result.changes, [])
    assert.equal(db.getItem('slopify_momenten'), 'privé')
})

test('Afwijkende versies, paden en beschadigde opslag worden niet overgenomen', () => {
    for (const bad of [
        { version: 2 }, { extra: 'ongewenst' }, { games: ['https://example.invalid/'] },
        { pages: ['onbekend'] }, { quotes: ['gewone tekst'] }, { games: {} },
        { pearls: ['a/b'] }, { pearls: ['..'] }, { pearls: ['x'.repeat(161)] }, { pearls: [null] }
    ]) assert.equal(validFile({ ...file, ...bad }, pages), false)
    const db = storage()
    db.setItem('dnssec.games', 'beschadigd')
    assert.throws(() => prepare(db, pages, file), /lezen/)
    assert.equal(db.getItem('dnssec.games'), 'beschadigd')
})

test('Ruimtegebrek herstelt de oude waarden en een gelijktijdige wijziging blijft bewaard', () => {
    const db = storage()
    const before = new Map(db.data)
    const { changes } = prepare(db, pages, file)
    const write = db.setItem
    db.setItem = (key, value) => {
        if (key === 'dnssec.games') throw Error('Vol')
        write(key, value)
    }
    assert.throws(() => apply(db, changes), /Opslaan mislukt/)
    assert.deepEqual(db.data, before)
    db.setItem = write
    db.setItem('dnssec.pearls','["andere"]')
    assert.throws(() => apply(db, changes), /Opslaan mislukt/)
    assert.equal(db.getItem('dnssec.pages'), before.get('dnssec.pages'))
    assert.equal(db.getItem('dnssec.pearls'), '["andere"]')
    assert.equal(db.getItem('dnssec.quotes'), null)
})
