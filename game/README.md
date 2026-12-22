# Quote Rush

[Speel op doetdednssechetnogwel.nl](https://doetdednssechetnogwel.nl/game/) of start een statische server vanuit de hoofdmap van de repo.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000/game/](http://localhost:8000/game/). Gebruik HTTP voor de JavaScript-modules. Het spel draait zonder build, account of API-sleutel.

## Besturing

| Actie | Toetsen | Standaardcontroller |
|---|---|---|
| Lopen | ← → of A D | Linkerstick of D-pad |
| Springen | Spatie, ↑, W of Z | Onderste actieknop |
| Dash | Shift of X | Linker actieknop of rechterschouderknop |
| Pauze | Esc of P | Start |
| Antwoord kiezen | 1, 2 of 3 | D-pad en onderste actieknop |
| Geluid en volledig scherm | M en F | Via het menu |

Een korte tik maakt een lage sprong. Houd de knop vast voor extra hoogte, laat los en spring nog een keer in de lucht. Bij een sprong op een vijand krijg je je luchtsprong terug. De groene balk onder je hartjes geeft aan wanneer je weer kunt dashen.

**Kantoorduel** speel je met twee personen op hetzelfde scherm. De eerste speelt met A, D en W, de tweede met de pijltjestoetsen. Op aanraakschermen krijgt elk een eigen set knoppen. Alleen de eerste treffer telt. Spring je fout, dan krijgt de ander het punt. Bij twee gelijktijdige treffers scoort alleen de speler die als enige het goed had.

## Voortgang

Per level krijg je één ster voor de bezorgde quote, één voor alle drie de parels en één voor een foutloze ronde met direct het juiste antwoord. De sterren uit verschillende pogingen tellen samen. Uitgespeelde levels kun je herhalen om sneller te zijn of een betere score te halen. Met **Instellingen → Persoonlijk spook** kun je tegen je snelste poging racen.

De browser bewaart onder `quote-rush.v1` de instellingen, outfits, levelresultaten, arenarecords en maximaal 90 dagruns. De route van je snelste poging per level staat apart onder `quote-rush.v1.ghost.<index>` voor rondes korter dan drie minuten. Zonder lokale opslag blijft de huidige sessie speelbaar. Een score kopiëren zet alleen tekst en een link op het klembord.

## Testen

Voor de tests volstaat Node.js 22. Vanaf de hoofdmap kun je zonder pakketinstallatie de tests uitvoeren.

```sh
npm --prefix game test
```

- [De tests](../.github/tests/) vergelijken de spelvragen letterlijk met [de bronquotes](../quotes/quotes.md), inclusief interpunctie. Ze spelen alle levels en de zes losse gevechten met stuurcommando’s uit.
- Test zelf ook kort toetsen, geluid, aanraakknoppen, draaien van het scherm, pauzeren en het hervatten van een voorbeeld. Controleer of een nieuw record na herladen terugkomt.
- Gebruik voor een schone spelstand een apart browserprofiel. De gewone site gebruikt dezelfde herkomst voor andere instellingen.

## Aanpassen

- In `data.js` staat elke avonturenquote als twee delen, het ontbrekende antwoord en het slot, gescheiden door drie verticale strepen. De twee overige antwoorden zijn afleiders. `match.js` voegt twaalf korte quotes toe. `rush.js` kiest per baas een vraag uit zijn wereld of twee bonusvragen.
- Een regel van `courses.js` beschrijft een route van links naar rechts. De legenda staat bovenaan. Bewaar per level twee quotedelen, drie parels en een tussenpunt. Houd de volgorde van bestaande levels stabiel vanwege opgeslagen resultaten.
- `motion.js`, `run.js`, `hazards.js` en `arena.js` simuleren steeds 1/120 seconde. De reeksen in `guides.js` bevatten de stappen waarop Jekko springt of dasht en paren van stap en nieuwe richting. De beginsituatie is naar rechts met de springknop vast. Bij een wijziging in beweging of route moeten ook de bijbehorende voorbeelden de tests blijven halen.
- `game.js` regelt de schermen. `view.js` tekent de wereld, `ring.js` de woordarena en `sound.js` maakt de muziek en effecten. Lettertypen en hun licenties staan in `fonts/`. Alle illustraties staan in `art/`.
- Voeg een nieuwe geïmporteerde module ook toe aan de importmap in `index.html`. De bestaande Pages-workflow vervangt `?v=dev` door de korte commitcode.
