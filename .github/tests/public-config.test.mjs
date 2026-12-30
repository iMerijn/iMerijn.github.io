import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'

test('Pages publiceert uitsluitend de twee uploadinstellingen, ook bij bijzondere tekens', () => {
    const script = fileURLToPath(new URL('../scripts/public-config.mjs', import.meta.url))
    const result = execFileSync(process.execPath, [script], { encoding: 'utf8', env: {
        CLOUDINARY_CLOUD_NAME: 'naam"\n\\',
        CLOUDINARY_UPLOAD_PRESET: 'preset',
        CLOUDINARY_API_KEY: 'privé', ADMIN_PASSWORD: 'privé', GITHUB_TOKEN: 'privé'
    } })
    assert.deepEqual(JSON.parse(result.match(/^const CONFIG = (.*);\s*$/)[1]), {
        cloudinaryCloudName: 'naam"\n\\',
        cloudinaryUploadPreset: 'preset'
    })
    for (const path of ['../workflows/deploy.yml', '../../klantparels/config.example.js']) {
        assert.doesNotMatch(readFileSync(new URL(path, import.meta.url), 'utf8'), /admin.?password|cloudinary.?api.?key/i)
    }
})
