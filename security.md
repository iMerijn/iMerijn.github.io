# Beveiliging en privacy

## Vertrouwelijk melden

Stuur een probleem rechtstreeks naar de beheerders van deze repository. Gebruik [een privémelding op GitHub](https://docs.github.com/en/code-security/security-advisories/guidance-on-reporting-and-writing-information-about-vulnerabilities/privately-reporting-a-security-vulnerability) als die optie beschikbaar is. Houd persoonlijke gegevens, tokens en details over het probleem buiten openbare issues en pull requests.

Noem de pagina, het moment en wat er gebeurde. Gebruik fictieve gegevens om het gedrag te beschrijven. Verander geen gegevens van anderen. Voor het lokaal controleren van wijzigingen zijn er [browsertests en Firebase-emulators](Contributing.md#testen).

## Wat krijgt een bezoeker te zien?

GitHub Pages levert statische bestanden aan de browser. Behandel alle inhoud daarvan als openbaar. Dat geldt ook voor instellingen die tijdens de build uit GitHub Secrets zijn gelezen.

- `.github/scripts/public-config.mjs` schrijft alleen de openbare Cloudinary-cloudnaam en uploadpreset naar `klantparels/config.js`. Beperk toegestane bestandstypen, grootte en andere opties ook in de [uploadpreset](https://cloudinary.com/documentation/upload_presets).
- Houd persoonlijke tokens, wachtwoorden en geheime API-sleutels buiten de website, logs, voorbeelden en Git-geschiedenis. Zet een geheim dat een server nodig heeft uitsluitend in de serveromgeving.
- Laat persoonsgegevens weg uit quotes, klantparels, reacties en media. De tekstcontrole in `assets/public-text.js` doet lokale suggesties. Controleer het volledige bericht en de bijlagen zelf. Een vervaagde weergave kan het oorspronkelijke bestand openbaar laten.
- Bij vertalen kiest de lezer een externe dienst na het bekijken van de tekst. Alles wat in het voorbeeld staat, gaat bij bevestiging naar die dienst.

## Wie mag wat?

**GitHub.** Beheer vraagt met het ingevoerde token de repositorygegevens op en controleert het schrijfrecht van het account. Gebruik waar mogelijk [een token met korte looptijd](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens) voor alleen deze repository. Voor publiceren via de inhouds-API heeft het token zelf schrijfrechten voor de inhoud nodig. De pagina houdt het token in het geheugen tot je uitlogt of herlaadt en verwijdert een eventuele oude `admin_pat` uit lokale opslag.

**Firebase.** De GitHub-controle geldt voor de beheerinterface. Deze site gebruikt geen Firebase-login. De onderstaande regels staan voor de gebruikte onderdelen ook anonieme wijzigingen en verwijderingen toe. De vormcontroles beperken wat een veld mag bevatten. Ze bepalen niet wie beheerder is. Behandel ook gegevens die in de interface verborgen of nog in behandeling zijn als openbaar.

| Project | Dienst | Bron |
|---|---|---|
| `dnssec-quotes` | Realtime Database voor stemmen, inzendingen en Slopify | [database.rules.json](database.rules.json) |
| `dnssec-cs` | Firestore voor klantparels en reacties | [firestore.rules](firestore.rules) |

De live regels kunnen afwijken van de bestanden in Git. Vergelijk ze per project, bewaar de huidige versie en draai [de lokale tests](Contributing.md#firebase-lokaal-testen) vóór [afzonderlijke publicatie](https://firebase.google.com/docs/rules/manage-deploy). De Pages-workflow zet de regels niet live. De configuratie `firebase.local.json` combineert de twee diensten uitsluitend voor lokale tests.

Voor afgeschermde gegevens of exclusieve beheeracties is een vertrouwde identiteitscontrole nodig. Gebruik daarvoor bijvoorbeeld [Firebase Authentication met toegangsregels](https://firebase.google.com/docs/rules/basics) of een eigen backend. Test vooraf openbare toegang, beheertoegang en geweigerde toegang voor beide projecten.

## Een geheim is per ongeluk gedeeld

1. Trek het betrokken geheim in bij de uitgever of vervang het direct. Vervang het ook op andere plekken waar het werd hergebruikt.
2. Meld het incident vertrouwelijk. Controleer de toegangslogboeken en de handelingen die met het geheim mogelijk waren.
3. Verwijder de oorzaak uit broncode en publicatie, controleer eerder gepubliceerde bestanden en overleg met de beheerder over achtergebleven kopieën. Volg de [herstelstappen van GitHub](https://docs.github.com/en/code-security/secret-scanning/working-with-secret-scanning-and-push-protection/remediating-a-leaked-secret).
