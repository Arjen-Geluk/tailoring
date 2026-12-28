# Tailoring

Een statische website om industriële naaimachines en overlocks te vergelijken voor een eenpersoonsatelier. De nadruk ligt op denim en op een machine die jaren meegaat.

- **Naaimachines** (`lockstitch.html`): 36 machines uit mijn spreadsheet.
- **Overlocks** (`overlock.html`): 38 machines, onderzocht op 28 december 2026. Zie [docs/bronnen.md](docs/bronnen.md).

Elk onderdeel heeft een overzicht, grafieken, een check voor nieuwe aanbiedingen en een instelbare weging. Eigen scores, weging en bewaarde aanbiedingen staan in de `localStorage` van je browser. Ze gaan dus niet mee naar een ander apparaat; daarvoor zijn de exportknoppen.

## Lokaal bekijken

De pagina's laden JSON, dus ze werken niet als los bestand. Start een webserver in deze map, bijvoorbeeld:

```
npx serve .
```

De berekening controleren (Node 20 of nieuwer, geen installatie nodig):

```
npm test
```

De test vergelijkt alle 36 naaimachines met de scores uit de spreadsheet (`tests/sheet-reference.json`) en controleert of vaste waarden geldig zijn. Voeg je een naaimachine toe, wijzig je een prijs of pas je de standaardweging aan, dan hoort de vergelijking met de spreadsheet te veranderen: werk dan ook het aantal en de verwachte scores bij.

## Een machine toevoegen

1. Open `data/naaimachines.json` of `data/overlocks.json`.
2. Kopieer een bestaande machine in `machines` en pas die aan. Geef een unieke `id` in kleine letters met streepjes.
3. Laat onbekende waarden op `null` staan en zet de reden in `opmerkingen`.
4. Vul prijzen incl. btw in. Totaal, binnen budget, cluster en relevantie rekent de site zelf uit.

Voor deze velden gelden vaste waarden. De toelichting zet je in het veld met `_toelichting` erachter.

| Veld | Waarden |
| --- | --- |
| `status` | `Nieuw`, `Tweedehands` |
| `denim` | `Ja`, `Beperkt`, `Nee` |
| `onderdelen_service` | `goed`, `redelijk`, `beperkt` |
| `transport` (naaimachines) | `drievoudig`, `boven-onder`, `naald`, `onder` |
| `elektronica` (naaimachines) | `eenvoudig`, `geintegreerd`, `complex` |
| `categorie` (naaimachines) | vrije tekst; `Semi-industrieel` bepaalt het cluster |
| `categorie` (overlocks) | `huishoudelijk`, `semi-professioneel`, `industrieel` |
| `inrijgen` (overlocks) | `lucht`, `kleurcode-hulp`, `kleurcode`, `handmatig` |
| `combinatie` (overlocks) | `Geen`, `Coverstitch`, `Veiligheidssteek (516)` |

Standaardgewichten, deelscores en budget staan in dezelfde bestanden, onder `weging` en `budget_eur`.

### Een aanbieding opnemen

Vul de advertentie in bij *Aanbieding checken* en kies *Exporteer als JSON*. Het bestand heeft dezelfde velden als de machines in de data. Plak de inhoud in `machines`, vul de toelichtingen aan en commit.

De export van eigen scores bevat per `id` een `eigen_score` en `prioriteit`. Neem die over bij de machine als je ze in de repo wilt vastleggen.

## GitHub Pages

De site heeft geen build-stap. Aanzetten: *Settings → Pages → Build and deployment → Deploy from a branch*, kies `main` en `/ (root)`. Na een paar minuten staat de site op `https://arjen-geluk.github.io/tailoring/`.

## Opbouw

| Pad | Inhoud |
| --- | --- |
| `assets/js/score.js` | Berekening: score, budget, cluster, oordeel over aanbiedingen |
| `assets/js/state.js`, `storage.js` | Data laden, instellingen en `localStorage` |
| `assets/js/app.js` | Overzicht, details, weging en tabs |
| `assets/js/charts.js`, `offer.js`, `ui.js`, `home.js` | Grafieken, aanbieding, gedeelde onderdelen, startpagina |
| `data/` | Machines, criteria en weging |
| `tests/` | Controle van de berekening |

## Keuzes

- **Dezelfde code voor beide onderdelen.** De JSON bepaalt criteria, weging en clusters.
- **Lege velden tellen niet mee** in de score. Een onbekende prijs telt wel, met 0,5, zoals in de spreadsheet.
- **Prijzen van overlocks zijn incl. btw.** De startlijst noemde € 1.550 voor de Juki MO-6814S en € 1.000 voor de Jack E4. Beide bleken excl. btw te zijn, en de € 1.550 geldt voor de automaat. Omgerekend is dat € 1.876 en € 1.210. De gewone MO-6814S kost € 1.250 ex btw (€ 1.513).
- **Budget voor overlocks: € 1.250**, gelijk aan dat voor naaimachines, omdat er geen ander bedrag was opgegeven. Aan te passen bij Weging.
- **"Ja" bij denim is streng.** Bij overlocks staat het alleen als fabrikant, handleiding of verkoper zware stof, werkkleding of jeans noemt. Daardoor scoren gewone industriële modellen lager dan hun zware uitvoering.
- **Clusters voor overlocks**: huishoudelijk, semi-professioneel, industrieel 3/4-draads en industrieel 5-draads. Die laatste groep maakt een veiligheidssteek en is voor denim apart interessant.
- **Oordeel over een aanbieding**: de score wordt vergeleken met het clustergemiddelde, de prijs met het gemiddelde voor dezelfde status (nieuw of tweedehands). Is dat er niet, dan met alle prijzen in het cluster.
- **Marktplaats-advertenties van particulieren** staan zonder naam in de data, alleen met plaats en datum.
- **Lettertypen** komen van het apparaat zelf, zodat de site niets van derden laadt.
- **Huisstijl**: het design system Navigation, zoals op de rest van het portfolio. De waarden staan in `assets/css/style.css`. Alleen de scorekleuren (groen, geel, rood) en de vier clusterkleuren zijn eigen aan deze site.
