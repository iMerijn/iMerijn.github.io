import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { changeVote, dayQuote, parseQuotes, Reader, similar, voteKey } from '../../quotes/collectie.js'

const raw = readFileSync(new URL('../../quotes/quotes.md', import.meta.url), 'utf8')
const rows = parseQuotes(raw)

test('De collectie toont elke tekst één keer en bewaart de oude stemsleutels', () => {
    const texts = new Set(raw.split(/\n---\n/).map(s => s.trim().split('\n').map(l => l.trim()).filter(Boolean).join(' ')).filter(Boolean))
    assert.deepEqual(rows.map(item => item.text), [...texts])
    assert.equal(new Set(rows.map(item => item.id)).size, rows.length)
    for (const item of rows) assert.equal(item.key, item.text.trim().substring(0, 60).replace(/[.#$\/\[\]\s]/g, '_'))
    assert.equal(voteKey('Vraag? #1.'), 'Vraag?__1_')
    const sample = ' Eén\r\nregel\r\n---\r\nTwee\r\n---\r\nEén regel '
    assert.deepEqual(parseQuotes(sample).map(q => q.text), ['Eén regel', 'Twee'])
    assert.equal(similar(parseQuotes(sample), 'Een regel!').text, 'Eén regel')
    assert.equal(similar(parseQuotes(sample), 'Iets heel anders'), undefined)
})

test('Rondes zonder herhaling, ook na een directe start, terugbladeren en hervatten', () => {
    const reader = new Reader()
    reader.update(rows)
    reader.select(rows[0].id)
    const seen = new Set([reader.current.id])
    for (let i = 1; i < rows.length; i++) {
        const previous = reader.current
        reader.next()
        const current = reader.current
        assert.ok(!seen.has(current.id))
        seen.add(current.id)
        reader.previous()
        assert.equal(reader.current, previous)
        reader.next()
        assert.equal(reader.current, current)
    }
    const last = reader.current
    reader.next()
    assert.notEqual(last, reader.current)
    const selected = reader.current
    reader.update([...rows].reverse())
    assert.equal(reader.current, selected)
    reader.update(rows.filter(item => item !== selected))
    assert.equal(reader.current, null)
    reader.next()
    assert.notEqual(reader.current, selected)
    reader.update([])
    reader.next()
    assert.equal(reader.current, null)
})

test('De dagquote wisselt om Nederlandse middernacht in zomer en winter', () => {
    for (const time of ['2026-07-07T21:59:59Z', '2026-12-30T22:59:59Z']) {
        const before = Date.parse(time)
        assert.equal(dayQuote(rows, new Date(before - 60000)), dayQuote(rows, new Date(before)))
        assert.notEqual(dayQuote(rows, new Date(before)), dayQuote(rows, new Date(before + 1000)))
    }
})

test('Wisselen en intrekken van stemmen houdt de score gelijk aan omhoog min omlaag', () => {
    const up = changeVote(null, 0, 1)
    assert.deepEqual(up, { ups: 1, downs: 0, total: 1 })
    const down = changeVote(up, 1, -1)
    assert.deepEqual(down, { ups: 0, downs: 1, total: -1 })
    assert.deepEqual(changeVote(down, -1, 0), { ups: 0, downs: 0, total: 0 })
    assert.deepEqual(changeVote(null, 1, -1), down)
})
