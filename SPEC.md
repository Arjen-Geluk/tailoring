# Naaimachine-vergelijker — specificatie

Een statische website (HTML/CSS/JS) waarmee ik industriële naaimachines en overlockmachines vergelijk voor een eenpersoonsatelier, met de nadruk op het verwerken van denim en op een machine die jaren meegaat. De site draait op GitHub Pages en past in mijn portfolio (arjen-geluk.github.io, rubriek *Techniek & industrie*).

Taal van de site: **Nederlands**. Repo-naam, bestandsnamen en code: **Engels, lowercase** (voorstel: `tailoring`).

## 1. Twee onderdelen

| Onderdeel | Inhoud | Data |
| --- | --- | --- |
| **Naaimachines** | Rechte steek, naaldtransport, walking foot / drievoudig transport, semi-industrieel | `data/naaimachines.json` (36 machines, aangeleverd) |
| **Overlockmachines** | Huishoudelijk, semi-professioneel en industrieel; 3/4/5-draads | `data/overlocks.json` (nog te maken, zie §5) |

Beide onderdelen werken op dezelfde manier en delen dezelfde code; alleen de criteria, weging en data verschillen.

## 2. Functies per onderdeel

1. **Overzicht** van alle machines als kaarten (mobiel) of tabel (breed scherm), met:
   - zoeken, filteren (status nieuw/tweedehands, cluster, denim, binnen budget) en sorteren (relevantie, prijs, merk);
   - relevantiescore 0–100 als duidelijk gekleurd label (groen ≥ 75, geel 50–74, rood < 50).
2. **Detailweergave** van een machine met alle criteria, de toelichting per criterium, de Marktplaats-informatie en opmerkingen.
3. **Toelichting bij elk criterium**: een info-icoon of tooltip bij elke kolom/eigenschap die uitlegt wat het betekent en waarom het telt. Teksten staan in `criteria[].toelichting` in de JSON.
4. **Weging instellen**: schuifjes per criterium en een budgetveld. Scores, kleuren, sortering en grafieken passen zich direct aan. Instellingen bewaren in `localStorage` (met try/catch), met een knop "standaard herstellen".
5. **Grafieken** (zelf getekend in SVG, licht en donker thema):
   - *Prijs tegenover relevantie*: elke machine als punt, gekleurd per cluster, budget als verticale lijn, klikbare legenda om clusters aan/uit te zetten, tooltip met model, prijs en score.
   - *Per cluster*: gemiddelde prijs nieuw en tweedehands, aantal machines, aantal geschikt voor denim, gemiddelde relevantie.
6. **Aanbieding checken**: een formulier waarin ik een nieuwe (tweedehands) advertentie invul. Resultaat direct zichtbaar:
   - totaalprijs (prijs + extra kosten zoals servo, revisie, transport) en binnen budget ja/nee;
   - relevantiescore en rang ("20 van 37");
   - cluster, gemiddelde relevantie en gemiddelde prijs nieuw/tweedehands in dat cluster, en het prijsverschil;
   - de goedkoopste machine in het overzicht die minstens zo goed scoort;
   - een korte conclusie ("Goede koop", "Scoort goed maar duurder dan gemiddeld", "Goedkoop maar onder clustergemiddelde", "Duur en onder gemiddelde");
   - de aanbieding als opvallend punt (ring met naam) in de grafiek;
   - lijst van machines in hetzelfde cluster, hoogste score eerst;
   - knop "Bewaar in mijn lijst" (localStorage) en "Exporteer als JSON", zodat ik hem later in de repo-data kan opnemen.
7. **Eigen score en prioriteit** per machine (1–5 en Eerst kopen / Later / Optioneel), bewaard in `localStorage`, exporteerbaar.

## 3. Relevantiescore (naaimachines)

Gewogen gemiddelde, schaal 0–100. De standaardgewichten en de scoring staan in `weging` in `data/naaimachines.json`:

| Criterium | Gewicht | Scoring |
| --- | --- | --- |
| Geschikt voor denim | 4 | Ja 1 · Beperkt 0,4 · Nee 0 |
| Transport | 2 | Drievoudig of boven- + ondertransport 1 · Naaldtransport 0,7 · Ondertransport 0,4 |
| Binnen budget | 2 | Ja 1 · prijs onbekend 0,5 · Nee 0 |
| Onderdelen & service | 1 | Goed / NL-dealers 1 · Redelijk / via handelaar 0,7 · Beperkt 0,4 |
| Elektronica (levensduur) | 1,5 | Eenvoudig 1 · Geïntegreerd 0,6 · Complex of schaars 0,3 |
| Eigen score (1–5) | 1 | score/5, telt alleen mee als ingevuld |

Score = 100 × Σ(gewicht × deelscore) / Σ(gewichten die meetellen). Standaardbudget € 1.250.

**Datamodel opschonen:** in de huidige JSON zijn `transport`, `onderdelen_service` en `elektronica` vrije tekst. Zet ze om naar vaste waarden (enum) plus een apart vrij tekstveld voor de toelichting, zodat de scoring niet afhangt van zoeken in tekst. Clusters: `ondertransport`, `naaldtransport`, `walking-foot` (drievoudig of boven- + ondertransport), `semi-industrieel`. Laat de berekende velden uit de export (`relevantie_sheet`, `totaal_eur`, `binnen_budget`, `cluster`) weg uit de data en reken ze in de app uit; gebruik `relevantie_sheet` alleen om je berekening te controleren.

## 4. Vormgeving

- Mooi, rustig en intuïtief; eerst mobiel (ik gebruik vaak de telefoon), daarna breed scherm.
- Licht en donker thema via `prefers-color-scheme`, kleuren als CSS-variabelen.
- Duidelijke navigatie tussen *Naaimachines* en *Overlocks*, en binnen elk: *Overzicht · Grafieken · Aanbieding checken · Weging*.
- Geen framework of build-stap; vanilla HTML/CSS/JS met ES-modules, zodat GitHub Pages het direct serveert. Geen externe libraries tenzij echt nodig (dan via CDN).
- Toegankelijk: toetsenbord, voldoende contrast, `aria`-labels bij grafieken.

## 5. Overlocks: onderzoek en data

Maak `data/overlocks.json` met dezelfde opbouw (criteria met toelichting, weging, machines).

**Criteria om op te nemen** (met toelichting): aantal draden (2/3/4/5), differentieel transport (bereik), steekbreedte en -lengte, rolzoom, uitschakelbaar mes, inrijgsysteem (kleurcodes / luchtinrijging), combinatie met coverstitch of veiligheidssteek (516), max. toerental, geschiktheid voor denim en zware stoffen (mes- en doorsteekkracht), huishoudelijk / semi-pro / industrieel, aandrijving (servo / direct drive), tafel nodig, onderdelen & service in NL, elektronica, prijs, Marktplaats.

**Voorgestelde weging** (aanpasbaar): geschikt voor denim/zware stoffen 4, bouwkwaliteit/categorie 2, binnen budget 2, gebruiksgemak inrijgen 1,5, onderdelen & service 1, eigen score 1. Budget voor overlocks apart instelbaar.

**Startlijst om te onderzoeken** (prijzen en specs zelf opzoeken en bronnen noteren):
- Huishoudelijk/semi-pro: Juki MO-644D, Juki MO-654DE, Juki MO-1000, Juki MO-2000QVP, Brother 1034D, Baby Lock (Victory, Ovation, Enlighten), Janome 9300DX, Bernina L 460.
- Industrieel: Juki MO-6814S (nieuw € 1.550 bij Merhaletex, Amsterdam), Juki MO-6700/MO-6900-serie, Jack E4 (actie € 1.000 bij Merhaletex), Jack C4, Siruba 747, Pegasus M700/EXT, Brother 3/4/5-draads industrieel.
- Zoek op Marktplaats naar tweedehands aanbod (zoektermen als "overlock", "lockmachine", "industriële lockmachine") en noteer prijs, staat, plaats, verkoper (particulier/handelaar) en datum, net als bij de naaimachines. Bekende handelaren: Merhaletex (Amsterdam), TB Naaimachines (De Kwakel), Jack Naaimachines (Geesteren, handelaar — geen Jack-dealer).
- Gebruik waar mogelijk fabrikantpagina's voor specs. Vul onzekere waarden niet in maar laat ze leeg met een opmerking.

## 6. Repo-opbouw (voorstel)

```
tailoring/
├─ index.html            start: keuze Naaimachines / Overlocks
├─ lockstitch.html       of één pagina met tabs
├─ overlock.html
├─ assets/
│  ├─ css/style.css
│  └─ js/ (app.js, score.js, charts.js, offer.js, storage.js)
├─ data/
│  ├─ naaimachines.json
│  └─ overlocks.json
├─ docs/bronnen.md       bronnen en datum per prijs
├─ README.md             wat het is, hoe je data bijwerkt
└─ LICENSE               CC BY-NC-ND 4.0
```

## 7. Klaar als

- Beide onderdelen werken volledig, met data, score, filters, grafieken, aanbieding-check en weging.
- De berekende scores voor naaimachines komen overeen met `relevantie_sheet` bij standaardinstellingen (op afronding na).
- Geen fouten in de console; getest op telefoonbreedte (390 px) en desktop, licht en donker thema, met screenshots gecontroleerd.
- README legt uit hoe ik een machine of aanbieding toevoeg aan de JSON en hoe GitHub Pages aan staat.
- Alles gecommit met duidelijke commitberichten.
