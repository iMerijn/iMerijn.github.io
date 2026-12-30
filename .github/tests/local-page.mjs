// Optional browser tests. Playwright serves just this checkout, without
// external network access, a live database or a media library.
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const { chromium, webkit } = createRequire(import.meta.url)('playwright')
export const engines = [chromium, webkit]
export const site = 'http://127.0.0.1:48731/'
const types = {
    js: 'text/javascript',
    html: 'text/html',
    css: 'text/css',
    svg: 'image/svg+xml',
    woff2: 'font/woff2',
    png: 'image/png',
    jpg: 'image/jpeg',
    webp: 'image/webp',
    webmanifest: 'application/manifest+json',
    json: 'application/json',
    md: 'text/markdown; charset=utf-8'
}

// Service workers require a real local origin. Allow local games and, on request, a synthetic music library.
export async function serveGames(t,slopify=null) {
    const server = createServer(async (req, res) => {
        const { pathname } = new URL(req.url, 'http://localhost/')
        const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname
        const ext = file.split('.').at(-1)
        if (slopify && /^\/stil\d$/.test(file)) {
            res.writeHead(200, { 'Content-Type': 'application/octet-stream' })
            return res.end(Buffer.alloc(1000 * (Number(file.at(-1)) + 1)))
        }
        if (slopify && file === slopify.skip) return res.writeHead(503).end()
        if (slopify && ['/muziek/nummers.json','/muziek/artiesten.json'].includes(file)) {
            res.writeHead(200, { 'Content-Type': types.json })
            return res.end(JSON.stringify(file === '/muziek/nummers.json' ? slopify.tracks : {}))
        }
        const player = slopify && /^\/(?:muziek|assets)\/(?:[\w-]+\/)*[\w-]+\.(?:js|css|html|webmanifest|svg|png)$/.test(file)
        const arcade = /^\/assets\/(?:site|dagtrio)\.js$/.test(file)
        if (!player && !arcade && (!/^\/(?:game|gokken|subway|sport|games)\/(?:[\w-]+\/)*[\w-]+\.\w+$/.test(file) || !Object.hasOwn(types, ext))) {
            return res.writeHead(404).end()
        }
        try {
            const data = await readFile(new URL('../..' + file, import.meta.url))
            res.writeHead(200, { 'Content-Type': types[ext] })
            res.end(ext === 'html' ? String(data).replaceAll('?v=dev', '?v='+(slopify?.version||'test123')) : data)
        } catch {
            res.writeHead(404).end()
        }
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const stop = async () => {
        if (!server.listening) return
        const closed = once(server, 'close')
        server.close()
        server.closeAllConnections()
        await closed
    }
    t.after(stop)
    return { url: 'http://127.0.0.1:' + server.address().port + '/', stop }
}

export async function localPage(t, engine, width = 390, height = 844) {
    const browser = await engine.launch({ args: engine === chromium ? ['--enable-unsafe-swiftshader'] : [] })
    const errors = []
    t.after(async () => {
        await browser.close()
        assert.deepEqual(errors, [])
    })
    const p = await browser.newPage({
        viewport: { width, height },
        isMobile: width < 1000,
        hasTouch: true,
        reducedMotion: 'reduce',
        serviceWorkers: 'block'
    })
    p.setDefaultTimeout(7500)
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
        if (m.type() === 'error' && m.text().startsWith('Slopkelder:')) errors.push(m.text())
    })
    await p.route('**/*', async (r) => {
        if (!r.request().url().startsWith(site)) return r.abort()
        const { pathname } = new URL(r.request().url())
        const file = pathname.endsWith('/') ? pathname + 'index.html' : pathname
        const ext = file.split('.').at(-1)
        if (file === '/klantparels/config.js') return r.fulfill({ contentType: types.js, body: '' })
        if (
            !/^\/(?:404\.html|(?:gokken|game|games|subway|sport|muziek|assets|overzicht|admin|quotes|klantparels)\/(?:[\w-]+\/)*[\w.-]+)$/.test(file) ||
            !Object.hasOwn(types, ext) ||
            file === '/muziek/nummers.json' || file.startsWith('/muziek/nummers/')
        )
            return r.abort()
        try {
            const data = await readFile(new URL('../..' + file, import.meta.url))
            return r.fulfill({
                contentType: types[ext],
                body: ext === 'html' ? String(data).replaceAll('?v=dev', '?v=test123') : data
            })
        } catch {
            return r.fulfill({ status: 404 })
        }
    })
    await p.addInitScript(() => {
        localStorage.setItem('parkRun.sound', 'off')
        localStorage.setItem('bj-sound', 'off')
    })
    return p
}
