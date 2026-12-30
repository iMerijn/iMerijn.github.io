// De registratie blijft bij /subway/. Ook het verwijderen van een kopie
// raakt alleen de cache van Park Run. Gedeelde bestanden staan hieronder.
self.gameCache = {
  prefix: 'park-run.offline.',
  files: ['./icon-512.png', './sky.svg', './vendor/lilita.woff2', './vendor/three-180.js'],
  shared: ['../game/fonts/outfit.woff2', '../game/offline.js' + self.location.search],
}
importScripts('../game/offline-worker.js' + self.location.search)
