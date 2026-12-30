# Bijdragen aan doetdednssechetnogwel.nl

Een leuker spel, een vastgelopen knop of een quote met een verdwaalde spatie? Beschrijf wat je wilt veranderen, in welke browser je het hebt getest en hoe iemand het resultaat kan bekijken. Voor een beveiligingsmelding gebruik je [de vertrouwelijke route](security.md).

## Een pagina bekijken

Open een terminal in de hoofdmap en start een eenvoudige webserver.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open het [overzicht](http://127.0.0.1:8000/overzicht/) of de [Arcade](http://127.0.0.1:8000/games/). De site heeft geen bundelstap. Serveer vanaf de hoofdmap zodat ook paden als `/assets/` kloppen.

**Let op bij handmatig testen.** Een lokale server verandert de Firebase-projecten in de paginacode niet. Stemmen, reageren, uploaden en beheer kunnen dan echte gegevens veranderen. Gebruik voor die handelingen de afgeschermde browsertests of de lokale emulators hieronder. Gebruik fictieve tekst en media in tests, screenshots en voorbeelden.

## Testen

Gebruik Node.js 22 vanuit de hoofdmap. Voor de eerste twee opdrachten hoef je geen pakketten te installeren.

```sh
# Alle sitecontroles en spelregels
npm test --prefix game

# Alleen de publieke bestanden, verwijzingen en scripts
node --test .github/tests/site.test.mjs
```

Met Playwright, Chromium en WebKit kun je ook knoppen, aanraakbediening, offline gebruik en volledige spelrondes controleren. Installeer ze zo nodig lokaal in de hoofdmap. De browsertests gebruiken tijdelijke browserprofielen en gesimuleerde diensten.

```sh
npm install --no-save --package-lock=false playwright@1.58.2
npx playwright install chromium webkit
node --test --test-concurrency=1 .github/tests/*.browser.mjs
```

Werk je aan één onderdeel? Vervang de laatste opdracht bijvoorbeeld door `node --test .github/tests/pearls.browser.mjs` voor Klantparels of `node --test .github/tests/downloads.browser.mjs` voor de offline Arcade. De offlinetests wachten tot de serviceworker de pagina bedient en stoppen daarna de lokale server.

## Firebase lokaal testen

De [regeltests](.github/tests/firebase.emulator.mjs) gebruiken één tijdelijk demoproject voor Realtime Database en Firestore. Gebruik de Firebase CLI en een recente Java-runtime. De eerste keer downloadt de CLI de [lokale emulators](https://firebase.google.com/docs/emulator-suite/install_and_configure).

```sh
firebase emulators:exec --config firebase.local.json --project demo-dnssec \
  --only firestore,database 'node --test .github/tests/firebase.emulator.mjs'
```

De configuratie bindt aan `127.0.0.1` met poort 19279 voor Firestore en 19280 voor Realtime Database. De tests stoppen als de adressen afwijken. Ze controleren onder meer inzendingen, stemmen, bijlagen, reacties, scoreverbeteringen en een reset. Deze opdracht publiceert geen regels. Zie [security.md](security.md) voor de scheiding tussen de twee werkelijke projecten.

## Een wijziging voorbereiden

- Gebruik bij nieuwe HTML-verwijzingen naar scripts, stijlen en appmanifesten `?v=dev`. Voeg modules ook toe aan de importmap en de offlinebestanden van het spel. Test zowel een eerste download als een update.
- Houd bestaande routes en sleutels voor opgeslagen spelstanden bruikbaar. Test een lege browser, een herladen spel en een browser waarin opslag uitstaat.
- Controleer de tabvolgorde, zichtbare focus, sluitknop en **Esc** bij een dialoogvenster. Bekijk het resultaat op een smal scherm en met beide thema’s. Test animaties ook met minder beweging.
- Pas de paginastijlen in `assets/pages*.css` aan voor het overzicht en de kantoorpagina’s. De startpagina gebruikt eigen navigatie en themacode.
- Voeg nieuwe openbare bestanden toe aan Git vóór de sitecontrole. De publicatiemap wordt samengesteld uit `git ls-files`. Testbestanden, configuratievoorbeelden en documentatie horen buiten de website.
- Voor wijzigingen in het spel zelf vind je meer uitleg in [de handleiding bij Quote Rush](game/README.md).

## De publicatie bekijken

Bouw de openbare bestanden in een nieuwe map. De configuratie in dit voorbeeld bevat uitsluitend lege uploadinstellingen. Voor een tweede build gebruik je een nieuwe doelmap.

```sh
GITHUB_SHA=$(git rev-parse HEAD) node .github/scripts/pages.mjs _site
CLOUDINARY_CLOUD_NAME='' CLOUDINARY_UPLOAD_PRESET='' \
  node .github/scripts/public-config.mjs > _site/klantparels/config.js
python3 -m http.server 8001 --bind 127.0.0.1 --directory _site
```

Op `main` voert [GitHub Actions](.github/workflows/deploy.yml) de automatische site- en speltests uit en vervangt `?v=dev` in HTML door de eerste zeven tekens van de commitcode. Pages publiceert alleen `_site/`. De browsertests en de lokale Firebase-controles draai je apart.

Stuur je een pull request in? Vermeld wat er verandert, de geteste browsers en de relevante testresultaten. Voeg bij een visuele wijziging een schermafbeelding met voorbeeldgegevens toe.
