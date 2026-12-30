import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const src = readFileSync(new URL('../../assets/parel-media.js', import.meta.url), 'utf8')
const media = runInNewContext(src + '\nParelMedia')

test('Per bestandstype dezelfde uploadlimiet bij inzenden en bewerken', () => {
    for (const [type, mb] of [['image/png', 10], ['video/mp4', 50], ['audio/mp4', 20]]) {
        const size = mb * 1024 * 1024
        assert.equal(media.check({ type, size }).kind, type.split('/')[0])
        assert.ok(media.check({ type, size: size + 1 }).error.includes(mb + ' MB'))
        assert.ok(media.check({ type, size: 0 }).error)
    }
    assert.ok(media.check({ type: 'text/plain', size: 1 }).error)
})

test('De Nederlandse kalenderdag blijft kloppen rond middernacht in zomer en winter', () => {
    assert.equal(media.date(new Date('2025-03-26T23:15Z')), '2025-03-27')
    assert.equal(media.date(new Date('2025-07-12T22:15Z')), '2025-07-13')
    assert.equal(media.date(new Date('2025-12-01T22:55Z')), '2025-12-01')
})
