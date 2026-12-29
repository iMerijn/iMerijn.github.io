import test from 'node:test'
import assert from 'node:assert/strict'
import { progress } from '../../games/arcade.js'
import { freshProfile } from '../../gokken/profile.js'
import { Profile } from '../../game/storage.js'
import { dailyRecord } from '../../subway/routes.js'

const date = '2026-12-29'
const store = () => {
    const values = new Map()
    return {
        getItem: (key) => values.get(key) ?? null,
        setItem: (key, v) => values.set(key, v),
        removeItem: (key) => values.delete(key)
    }
}

test('De dagkaart leest opgeslagen ronden van de spellen, ook een Dagdeal van nul', () => {
    const storage = store()
    const quote = new Profile(storage)
    quote.finishDay(date, 4397, 172.5)
    const days = dailyRecord({}, date, { distance: 600, coins: 102, hoops: 1 })
    storage.setItem('parkRun.days', JSON.stringify(days))
    const cards = freshProfile()
    cards.day = { date, best: 0, results: [-1, -1, -1, -1, -1] }
    storage.setItem('bj-profile', JSON.stringify(cards))
    storage.setItem(
        'slopify_kelder',
        JSON.stringify({ speldag: { datum: date, gespeeld: ['zin', 'zin', 'echt', 'onbekend'] } })
    )
    const { result } = progress(storage.getItem, date)
    assert.deepEqual(
        result.map((r) => r.done),
        [true, true, true, true]
    )
    assert.deepEqual(
        result.map((r) => r.label),
        ['4.397 punten', '600 m · ★★☆', '0 nepcoins', '2 van 6 gespeeld']
    )
    assert.ok(progress(storage.getItem, '2026-12-30').result.every((r) => !r.done))
})

test('De dagkaart telt tussenstanden en onderbroken spellen niet als eindscore', () => {
    const storage = store()
    storage.setItem('quote-rush.v1.day', JSON.stringify({ date, position: 1, time: 40, score: 1442, gems: 2 }))
    storage.setItem('parkRun.days', JSON.stringify(dailyRecord({}, date, { distance: 576, coins: 61, hoops: 2 })))
    storage.setItem('bj-resume-daily', JSON.stringify({ run: { kind: 'daily', round: 4, key: date } }))
    storage.setItem('bj-profile', JSON.stringify({ day: { date, best: null } }))
    const { result } = progress(storage.getItem, date)
    assert.ok(result.every((r) => !r.done))
    assert.deepEqual(
        result.map((r) => r.label),
        ['Verder bij level 2', '576 van 600 m', 'Verder bij hand 4', undefined]
    )
})

test('Geen opslag en ongeldige data houden de andere spelstanden bereikbaar', () => {
    const empty = progress(() => {
        throw Error('Geen toegang')
    }, date)
    assert.equal(empty.available, false)
    for (const raw of [null, '', 'null', 'false', '[]', '{', '{"records":[1,null]}', '{"speldag":{}}']) {
        const { result, records } = progress((key) => (key === 'parkRun.best' ? '1500' : raw), date)
        assert.ok(result.every((r) => !r.done))
        assert.equal(records.parkRecord, 'Afstandsrecord · 1.500 m')
    }
})
