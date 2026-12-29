// Eigen registratie, versies en downloads voor Blackjack. Alleen de
// lettertypen en de bediening van de offlinekopie worden gedeeld.
self.gameCache = {
    prefix: 'brainrot-blackjack.offline.',
    files: ['./felt.svg', './icon-192.png', './icon-512.png'],
    shared: [
        ...['outfit','pixelify','press-start'].map(id=>'../game/fonts/'+id+'.woff2'),
        '../game/offline.js' + self.location.search,
    ],
}
importScripts('../game/offline-worker.js' + self.location.search)
