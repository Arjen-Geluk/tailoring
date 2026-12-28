# Tailoring — conventies

Topic-repo voor tailoring, onderdeel van het portfolio van Arjen Geluk. De algemene conventies
(structuur, licentie, publiceren) staan in `CLAUDE.md` van `Arjen-Geluk/arjen-geluk.github.io`.
Gebruik, dataformaat en gemaakte keuzes staan in `README.md`.

## Huisstijl (design system)

- De huisstijl staat in het design system **Navigation**:
  https://claude.ai/artifact/6F27EjgQKsX2xBuRW7kX1i — lees daar eerst `project/README.md`, en voor
  waarden `project/tokens.json` en `project/components/bundle.css`.
- De waarden zijn overgenomen in `assets/css/style.css`, dat de drie pagina's delen. Ze worden niet
  uit het design system geladen.
- Eigen aan deze site: de scorekleuren (`good`, `mid`, `low`) en de clusterkleuren (`cluster-0` tot
  en met `cluster-3`). Clusters hebben ook een eigen vorm, zodat kleur nooit het enige kenmerk is.
- Elke pagina heeft in de kopbalk een terugknop (`<a class="back">`) naar één niveau hoger:
  `lockstitch.html` en `overlock.html` naar `./` ("← Tailoring"), `index.html` naar
  `https://arjen-geluk.github.io/` ("← Arjen Geluk").
- Elke pagina heeft het favicon-blok uit de portfolio-repo, met het SVG-icoon als data-URI.
