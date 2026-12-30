// Alleen de Arcade. Elk spel heeft een eigen registratie en een eigen kopie.
const rev = self.location.search
self.gameCache = {
  prefix: 'dnssec-arcade.offline.',
  entry: './arcade.js',
  files: ['./icon-512.png'],
  shared: [
    '../assets/site.js' + rev, '../assets/dagtrio.js' + rev,
    '../game/offline.js' + rev, '../game/post.js' + rev, '../game/data.js' + rev,
    '../sport/series.js' + rev, '../subway/duel.js' + rev,
    '../game/fonts/pixelify.woff2', '../game/fonts/outfit.woff2',
    '../game/art/cover.webp', '../subway/exit-toys.svg', '../gokken/dealer.webp',
    ...['trampoline', 'voetbal', 'basketbal', 'zwembad'].map(name => '../sport/' + name + '.webp' + rev)
  ]
}
importScripts('../game/offline-worker.js' + rev)
