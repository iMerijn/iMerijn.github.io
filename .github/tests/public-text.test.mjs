import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const src = readFileSync(new URL('../../assets/public-text.js', import.meta.url), 'utf8')
const check = runInNewContext(src + '\nPublicText.check')

test('Contactgegevens kunnen lokaal uit de invoer worden gehaald', () => {
    const text = 'Mail test+2@example.invalid. Order #A-40052, 1234 XX. Bel +31 (0)6 12 34 56 78 of 0314-123456.'
    const safe = check(text)
    assert.equal(safe.text, 'Mail […]. Order #[…], […]. Bel […] of […].')
    assert.deepEqual([...safe.labels].sort(), ['bestelnummer', 'e-mailadres', 'postcode', 'telefoonnummer'])
    assert.equal(check('NL00 TEST 0000 0000 00').text, '[…]')
    assert.equal(check(safe.text).labels.length, 0)
    assert.equal(check('Dit is de trampoline van 244 cm, gekocht op 2024-12-29.').labels.length, 0)
})
