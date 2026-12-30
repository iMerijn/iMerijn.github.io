import assert from 'node:assert/strict'

// Geen echte media of upload. De inhoud wordt door de testserver genegeerd.
export const audioFile = { name: 'voorbeeld.m4a', mimeType: 'audio/mp4', buffer: Buffer.from('test') }
export const audioUrl = 'https://res.cloudinary.com/demo/video/upload/v1/voorbeeld.m4a'

export async function uploadFixture(page) {
    await page.addInitScript(() => { window.CONFIG = { cloudinaryCloudName: 'demo', cloudinaryUploadPreset: 'test' } })
    let uploads = 0
    await page.route('https://api.cloudinary.com/v1_1/demo/video/upload', route => {
        const headers = {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers': '*'
        }
        const req = route.request()
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
        assert.equal(req.method(), 'POST')
        uploads++
        return route.fulfill({ headers, json: { secure_url: audioUrl } })
    })
    return () => uploads
}
