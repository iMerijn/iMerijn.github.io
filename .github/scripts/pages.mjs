// Bouw één openbare map vanuit de bijgehouden bestanden. Lokale instellingen,
// logboeken, tests en ontwikkelbestanden komen zo niet in het Pages-artifact.
import { execFileSync } from 'node:child_process'
import { copyFileSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

export const root = fileURLToPath(new URL('../..', import.meta.url))
const pages = new Set(['index.html', '404.html', 'CNAME', 'quotes/quotes.md'])
const content = /\.(?:html|css|js|webmanifest|svg|png|jpe?g|gif|webp|avif|ico|woff2?|ttf|webm|mp4|m4a|mp3|wav|ogg|vtt|srt|lrc|txt)$/i

export function publicFiles() {
    // S = opzettelijk buiten deze lokale sparse checkout. Actions gebruikt een volledige checkout.
    const files = execFileSync('git', ['ls-files', '-t', '-z'], { cwd: root, encoding: 'utf8' })
        .split('\0').filter(line => line && !line.startsWith('S ')).map(line => line.slice(2))
    const directories = new Set(['assets'])
    for (const file of files) {
        if (/^[\w-]+\/index\.html$/.test(file)) directories.add(file.split('/')[0])
    }
    return files.filter(file => {
        if (pages.has(file)) return true
        if (!directories.has(file.split('/')[0]) || /(?:^|\/)(?:\.|node_modules\/)/.test(file)) return false
        if (file === 'klantparels/config.js' || file.endsWith('.example.js')) return false
        return content.test(file) || file === 'muziek/nummers.json' || file === 'muziek/artiesten.json'
    })
}

export function build(output, revision) {
    if (!/^(?:dev|[0-9a-f]{7,40})$/.test(revision)) throw Error('Ongeldige versie voor Pages')
    const version = revision.slice(0, 7)
    const files = publicFiles()
    // Maak altijd een nieuwe map. Zo blijven ook eerder verwijderde bestanden weg.
    mkdirSync(output)
    for (const file of files) {
        const input = join(root, file)
        if (!lstatSync(input).isFile()) throw Error('Geen gewoon bestand: ' + file)
        const dest = join(output, file)
        mkdirSync(dirname(dest), { recursive: true })
        if (file.endsWith('.html')) {
            const html = readFileSync(input, 'utf8')
            writeFileSync(dest, html.replaceAll('?v=dev', '?v=' + version))
        } else copyFileSync(input, dest)
    }
    return files
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
    const output = resolve(process.argv[2] || '_site')
    const files = build(output, process.env.GITHUB_SHA || 'dev')
    console.log(files.length, 'publieke bestanden in', relative(process.cwd(), output))
}
