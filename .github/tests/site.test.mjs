import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readFileSync, mkdtempSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { promisify } from 'node:util'
import { root, publicFiles, build } from '../scripts/pages.mjs'

const read = file => readFileSync(join(root, file), 'utf8')
const files = new Set(publicFiles())
const base = new URL('https://site.test/')
const pages = [...files].filter(path => path.endsWith('.html'))

function local(ref, file) {
    const url = new URL(ref, new URL(file, base))
    if (url.origin !== base.origin) return
    const path = decodeURIComponent(url.pathname.slice(1)) + (url.pathname.endsWith('/') ? 'index.html' : '')
    if (path === 'klantparels/config.js') return // Afzonderlijk gegenereerd.
    assert.ok(files.has(path), file + ' → ' + ref + ' ontbreekt of het hoofdlettergebruik klopt niet.')
    if (file.endsWith('.html') && /\.(?:css|js|webmanifest)$/.test(path)) {
        assert.equal(url.searchParams.get('v'), 'dev', file + ' → ' + ref + ' mist een versienummer')
    }
    if (path.endsWith('.svg') && url.hash) {
        assert.ok(read(path).includes('id="' + url.hash.slice(1) + '"'), file + ' → ' + ref)
    }
}

test('Pagina’s, stylesheets en appmanifesten verwijzen naar bestaande bestanden', () => {
    for (const file of pages) {
        const source = read(file).replace(/<!--[\s\S]*?-->/g, '')
        const html = source.replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1')
        const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1])
        assert.equal(ids.length, new Set(ids).size, 'Dubbele id in ' + file)
        assert.match(html, /<title>[^<]+<\/title>/i, file)
        for (const [, ref] of html.matchAll(/\s(?:href|src|poster)="([^"]+)"/gi)) local(ref, file)
        const imports = source.match(/<script type="importmap">([\s\S]*?)<\/script>/)?.[1]
        if (imports) for (const ref of Object.values(JSON.parse(imports).imports)) local(ref, file)
    }
    for (const file of files) {
        if (file.endsWith('.css')) {
            for (const [, ref] of read(file).matchAll(/\burl\(\s*['"]?([^'")\s]+)['"]?\s*\)/g)) local(ref, file)
        } else if (file.endsWith('.webmanifest')) {
            const manifest = JSON.parse(read(file))
            for (const ref of [manifest.start_url, manifest.scope, ...manifest.icons.map(icon => icon.src),
                ...(manifest.shortcuts || []).map(shortcut => shortcut.url)]) local(ref, file)
        } else if (file.endsWith('.json')) JSON.parse(read(file))
    }
})

test('Alle gepubliceerde scripts zijn syntactisch geldig en lokale imports zijn beschikbaar', async () => {
    const check = promisify(execFile)
    const scripts = [...files].filter(file => file.endsWith('.js'))
    // Maximaal vier processen tegelijk, ook op een kleine ontwikkelmachine.
    await Promise.all(Array.from({ length: 4 }, async () => {
        while (scripts.length) {
            const file = scripts.pop()
            await check(process.execPath, ['--check', join(root, file)])
            for (const [, ref] of read(file).matchAll(/(?:\bfrom\s+|\bimport\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+)['"]/g)) local(ref, file)
        }
    }))
})

test('De publicatiemap bevat uitsluitend de website en verandert in de HTML alleen de versiecode', t => {
    const dir = mkdtempSync(join(tmpdir(), 'site-test-'))
    t.after(() => rmSync(dir, { recursive: true, force: true }))
    const output = join(dir, 'pages')
    build(output, 'ab01cd23ef45')
    for (const file of ['index.html', 'CNAME', '404.html', 'quotes/quotes.md', 'muziek/nummers.json', 'muziek/artiesten.json',
        'game/fonts/outfit-LICENSE.txt', 'subway/vendor/three-LICENSE.txt']) assert.ok(existsSync(join(output, file)), file)
    for (const file of ['.github', '.git', 'README.md', '.claude', 'firebase.local.json', 'firestore.rules', 'database.rules.json',
        'klantparels/config.example.js', 'klantparels/config.js', 'game/package.json']) assert.ok(!existsSync(join(output, file)), file)
    for (const file of pages) {
        assert.equal(readFileSync(join(output, file), 'utf8'), read(file).replaceAll('?v=dev', '?v=ab01cd2'), file)
    }
    assert.throws(() => build(output, 'dev'), { code: 'EEXIST' })
})
