import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const root = new URL('../../', import.meta.url)
const read = file => readFileSync(new URL(file, root), 'utf8')
const rev = '?v=197adaa'

for (const name of ['games', 'sport', 'subway']) {
  test(name + ' · de offlinekopie bevat de afbeeldingen, hulpbestanden en snelkoppelingen van dezelfde app', () => {
    const scope = 'https://site.test/' + name + '/'
    const self = { registration: { scope }, location: new URL(scope + 'offline-worker.js' + rev), addEventListener() {} }
    const importScripts = url => assert.equal(url, '../game/offline-worker.js' + rev)
    runInNewContext(read(name + '/offline-worker.js'), { self, importScripts })
    const resources = runInNewContext(read('game/offline-worker.js') + '\nresources', { self, URL })
    const html = read(name + '/index.html').replaceAll('?v=dev', rev)
    const absolute = path => new URL(path, scope).href
    const list = resources(html)
    const urls = new Set(list)
    assert.equal(urls.size, list.length)
    for (const url of urls) {
      const file = new URL(url)
      assert.equal(file.origin, 'https://site.test')
      assert.doesNotMatch(file.pathname, /^\/(?:muziek|klantparels|admin)\/|^\/(?:index\.html)?$/)
      assert.ok(statSync(new URL(file.pathname.slice(1), root)).size, file.pathname)
    }
    const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css|woff2|webmanifest|svg|png|jpe?g|webp)(?:\?v=\w+)?)"/g)]
    const imports = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports
    for (const path of [...refs.map(m => m[1]), ...Object.values(imports)]) {
      assert.ok(urls.has(absolute(path)), path)
    }
    const manifest = JSON.parse(read(name + '/app.webmanifest'))
    for (const key of ['scope', 'id', 'start_url']) assert.equal(absolute(manifest[key]), scope)
    for (const shortcut of manifest.shortcuts) assert.ok(absolute(shortcut.url).startsWith(scope + '#'))
    for (const icon of manifest.icons) {
      const png = readFileSync(new URL(name + '/' + icon.src, root))
      assert.equal(png.readUInt32BE(16) + 'x' + png.readUInt32BE(20), icon.sizes)
      assert.ok(urls.has(absolute(icon.src)), icon.src)
    }
  })
}
