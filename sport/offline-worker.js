// Eén optionele download voor de vier disciplines, alleen geldig op /sport/.
self.gameCache = {
  prefix: 'exit-sportdag.offline.',
  files: ['./icon-512.png'],
  shared: [
    '../game/fonts/outfit.woff2',
    '../subway/vendor/lilita.woff2',
    '../subway/exit-toys.svg',
    '../game/offline.js' + self.location.search,
  ],
}
importScripts('../game/offline-worker.js' + self.location.search)
