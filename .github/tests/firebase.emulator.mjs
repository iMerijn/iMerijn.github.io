// Expliciet uitvoeren met firebase emulators:exec, zie Contributing.md.
// Ook bij verkeerd ingestelde omgevingsvariabelen worden alleen loopback-URL's gebruikt.
import test from 'node:test'
import assert from 'node:assert/strict'

const project = 'demo-dnssec'
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:19279')
assert.equal(process.env.FIREBASE_DATABASE_EMULATOR_HOST, '127.0.0.1:19280')

async function write(url, method, data, expected) {
    const response = await fetch(url, {
        method, redirect: 'error', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
    })
    const body = await response.text()
    assert.equal(response.status, expected, method + ' ' + url + ' → ' + response.status + ' ' + body)
}
const doc = (id, fields, status = 200) =>
    write(`http://127.0.0.1:19279/v1/projects/${project}/databases/(default)/documents/klantenservice-quotes/${id}`,
        'PATCH', { fields }, status)
const db = (path, data, status = 200, method = 'PUT') =>
    write(`http://127.0.0.1:19280/${path}.json?ns=${project}-default-rtdb`, method, data, status)

const text = stringValue => ({ stringValue })
const stamp = { timestampValue: '2025-03-26T23:15:00Z' }
const parel = { quote: text('Een vraag'), timestamp: stamp, category: text('sport') }
const clip = 'https://res.cloudinary.com/demo/video/upload/v1/test.m4a'

test('Klantparels met tekst, beeld of geluid en een stem opslaan', async () => {
    await doc('tekst', parel)
    await doc('tekst', { ...parel, votes: { integerValue: '1' } })
    for (const kind of ['image', 'video', 'audio']) {
        const imageUrl = text(kind === 'image' ? 'https://res.cloudinary.com/demo/image/upload/foto.jpg' : clip)
        const extra = kind === 'audio' ? {} : { blurFaces: { booleanValue: true } }
        await doc(kind, { ...parel, imageUrl, mediaType: text(kind), ...extra })
    }
    await doc('audio', { ...parel, imageUrl: text(clip), mediaType: text('audio'), quote: text('Correctie') })
    await doc('tekst/comments/een', { name: text('Demo'), text: text('Een reactie'), timestamp: stamp })
})

test('Grenzen voor een klantparel, de bijlage en reacties', async () => {
    await doc('lang', { ...parel, quote: text('x'.repeat(2000)) })
    await doc('telang', { ...parel, quote: text('x'.repeat(2001)) }, 403)
    await doc('ontbreekt', { ...parel, mediaType: text('audio') }, 403)
    await doc('verkeerd', { ...parel, mediaType: text('audio'), imageUrl: text('https://example.invalid/a') }, 403)
    await doc('tekst/comments/leeg', { name: text('Demo'), text: text(''), timestamp: stamp }, 403)
})

test('Quote indienen, goedkeuring in één keer bewaren en stemmen tellen', async () => {
    const value = 'Een testquote'
    await db('pending_quotes/een', { text: value, submitted_at: 20, status: 'pending' })
    await db('', {
        'pending_quotes/een/status': 'approved',
        'approved_quotes/een': { text: value, approved_at: 21 }
    }, 200, 'PATCH')
    await db('votes/een', { total: 1, ups: 2, downs: 1 })
    await db('votes/een', { total: -1, ups: -1, downs: 0 }, 401)
    await db('pending_quotes/twee', { text: 'a'.repeat(1001), submitted_at: 40, status: 'pending' }, 401)
})

test('Slopify accepteert een volledige aanvraag, een reactie en een beter spelresultaat', async () => {
    const song = { titel: 'Demo', artiest: 'Voorbeeld', audio: clip, submitted_at: 100, status: 'pending' }
    await db('pending_songs/een', song)
    await db('pending_songs/twee', { ...song, slop: 101 }, 401)
    await db('muziek_stats/een', { plays: 1, likes: 1 })
    await db('muziek_reacties/een/1/klap', 1)
    await db('muziek_reacties/een/1/klap', 2)
    await db('muziek_scores/raad/demo', 2)
    await db('muziek_scores/raad/demo', 3)
    await db('muziek_scores/raad/demo', 2, 401)
})
