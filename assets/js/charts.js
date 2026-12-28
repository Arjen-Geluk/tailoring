import { clusterStats } from './score.js';
import { clusterMark, clusterShape, esc, euro, hideTooltip, scoreBadge, showTooltip } from './ui.js';

function niceStep(range, ticks) {
  const raw = range / ticks;
  const power = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((n) => n * power).find((step) => step >= raw);
}

/**
 * Price (x) against relevance (y). Machines without a price are counted in a note.
 * `offer` is drawn as a ring with its name.
 */
export function renderScatter(container, { machines, clusters, budget, hidden, offer, onToggle, onOpen }) {
  const priced = machines.filter((m) => m.totaal != null && m.score != null);
  const visible = priced.filter((m) => !hidden.has(m.cluster));
  const all = offer ? [...priced, offer] : priced;
  const width = Math.max(300, Math.min(container.clientWidth || 640, 1100));
  const height = width < 560 ? 360 : 440;
  const margin = { top: 26, right: 18, bottom: 46, left: 40 };
  const plotWidth = width - margin.left - margin.right;
  const plotHeight = height - margin.top - margin.bottom;

  const highest = Math.max(budget, 100, ...all.map((m) => m.totaal)) * 1.04;
  const stepX = niceStep(highest, width < 560 ? 4 : 7);
  const maxX = Math.ceil(highest / stepX) * stepX;
  const minY = Math.max(0, Math.floor((Math.min(50, ...all.map((m) => m.score)) - 4) / 10) * 10);
  const x = (value) => margin.left + (value / maxX) * plotWidth;
  const y = (value) => margin.top + (1 - (value - minY) / (100 - minY)) * plotHeight;

  const xTicks = Array.from({ length: Math.round(maxX / stepX) + 1 }, (_, i) => i * stepX);
  const yTicks = [];
  for (let value = minY; value <= 100; value += minY < 30 ? 20 : 10) yTicks.push(value);
  const indexOf = (key) => clusters.findIndex((c) => c.key === key);
  const budgetRight = x(budget) > width - 130;

  const point = (m) => `
    <g class="point cluster-${indexOf(m.cluster)}" transform="translate(${x(m.totaal)} ${y(m.score)})" data-id="${esc(m.id)}"
       tabindex="0" role="button" aria-label="${esc(m.model)}, ${euro(m.totaal)}, relevantie ${Math.round(m.score)}">
      <circle class="hit" r="14"/>${clusterShape(indexOf(m.cluster))}
    </g>`;
  const offerMark = offer && (() => {
    const cx = x(offer.totaal);
    const cy = y(offer.score);
    const flip = cx > width * 0.6;
    const name = offer.model.length > 24 ? `${offer.model.slice(0, 23)}…` : offer.model;
    return `<g class="offer-point cluster-${indexOf(offer.cluster)}" transform="translate(${cx} ${cy})">
      ${clusterShape(indexOf(offer.cluster))}<circle class="ring" r="13"/>
      <text x="${flip ? -19 : 19}" y="${cy < margin.top + 20 ? 18 : -10}" text-anchor="${flip ? 'end' : 'start'}">${esc(name)}</text></g>`;
  })();

  const missing = machines.length - priced.length;
  container.innerHTML = `
    <div class="legend" role="group" aria-label="Clusters tonen of verbergen">
      ${clusters.map((c, i) => `<button type="button" class="chip" data-cluster="${c.key}" aria-pressed="${!hidden.has(c.key)}">${clusterMark(i)}${esc(c.label)}</button>`).join('')}
    </div>
    <svg class="chart" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group"
      aria-label="Spreidingsdiagram van prijs tegenover relevantie, ${visible.length} machines met prijs${offer ? `, plus je aanbieding ${esc(offer.model)}` : ''}. Budgetlijn bij ${euro(budget)}.">
      ${yTicks.map((v) => `<line class="grid" x1="${margin.left}" x2="${width - margin.right}" y1="${y(v)}" y2="${y(v)}"/><text class="tick" x="${margin.left - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}
      ${xTicks.map((v) => `<text class="tick" x="${x(v)}" y="${height - margin.bottom + 20}" text-anchor="middle">${Math.round(v).toLocaleString('nl-NL')}</text>`).join('')}
      <line class="axis" x1="${margin.left}" x2="${width - margin.right}" y1="${y(minY)}" y2="${y(minY)}"/>
      <text class="axis-title" x="${width - margin.right}" y="${height - 6}" text-anchor="end">Totaalprijs in euro</text>
      <text class="axis-title" x="2" y="12">Relevantie</text>
      <line class="budget-line" x1="${x(budget)}" x2="${x(budget)}" y1="${margin.top - 8}" y2="${y(minY)}"/>
      <text class="budget-label" x="${x(budget) + (budgetRight ? -6 : 6)}" y="${margin.top - 6}" text-anchor="${budgetRight ? 'end' : 'start'}">Budget ${euro(budget)}</text>
      ${visible.map(point).join('')}${offerMark || ''}
    </svg>
    <p class="note">${missing ? `${missing} ${missing === 1 ? 'machine zonder prijs staat' : 'machines zonder prijs staan'} niet in de grafiek. ` : ''}Tik op een punt voor de gegevens; de legenda zet clusters aan en uit.</p>`;

  const near = (target) => {
    const own = visible.find((m) => m.id === target.dataset.id);
    return visible.filter((m) => Math.hypot(x(m.totaal) - x(own.totaal), y(m.score) - y(own.score)) < 7);
  };
  const show = (event) => {
    const target = event.target.closest('.point');
    if (!target) return;
    showTooltip(target, near(target).map((m) => `<strong>${esc(m.model)}</strong><br>${euro(m.totaal)}, relevantie ${Math.round(m.score)}`).join('<hr>'));
  };
  const svg = container.querySelector('svg.chart');
  svg.addEventListener('pointerover', show);
  svg.addEventListener('focusin', show);
  svg.addEventListener('pointerout', (event) => event.pointerType === 'mouse' && hideTooltip());
  svg.addEventListener('focusout', hideTooltip);
  svg.addEventListener('click', (event) => {
    const target = event.target.closest('.point');
    if (!target) return;
    // Touch only shows the tooltip; a mouse click opens the details.
    if (event.pointerType === 'touch') show(event);
    else onOpen(target.dataset.id);
  });
  svg.addEventListener('keydown', (event) => {
    const target = event.target.closest('.point');
    if (!target || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    onOpen(target.dataset.id);
  });
  container.querySelector('.legend').addEventListener('click', (event) => {
    const chip = event.target.closest('[data-cluster]');
    if (!chip) return;
    onToggle(chip.dataset.cluster);
    container.querySelector(`[data-cluster="${chip.dataset.cluster}"]`)?.focus();
  });
}

/** Average prices per cluster as paired bars, followed by a table with the other figures. */
export function renderClusters(container, { machines, clusters }) {
  const rows = clusters.map((c, index) => ({ ...c, index, ...clusterStats(machines.filter((m) => m.cluster === c.key)) }));
  const width = Math.max(300, Math.min(container.clientWidth || 640, 1100));
  const max = Math.max(1, ...rows.flatMap((r) => [r.priceNew ?? 0, r.priceUsed ?? 0]));
  const rowHeight = 78;
  const barSpace = width - 80;
  const height = rows.length * rowHeight;
  const bar = (value, top, type) =>
    value == null
      ? `<text class="bar-empty" x="0" y="${top + 13}">${type === 'new' ? 'Nieuw' : 'Tweedehands'}: geen prijs bekend</text>`
      : `<rect class="bar bar--${type}" x="1" y="${top + 1}" width="${Math.max(3, (value / max) * barSpace)}" height="16" rx="3"/>
         <text class="bar-value" x="${(value / max) * barSpace + 9}" y="${top + 14}">${euro(value)}</text>`;
  const describe = rows.map((r) => `${r.label}: nieuw ${euro(r.priceNew)}, tweedehands ${euro(r.priceUsed)}`).join('; ');

  container.innerHTML = `
    <div class="legend legend--static"><span><i class="swatch swatch--new"></i>Gemiddeld nieuw</span><span><i class="swatch swatch--used"></i>Gemiddeld tweedehands</span></div>
    <svg class="chart" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="Gemiddelde prijs per cluster. ${esc(describe)}">
      <defs><pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hatch-line" width="2.4" height="6"/></pattern></defs>
      ${rows.map((r, i) => `<g transform="translate(0 ${i * rowHeight})"><text class="bar-label" x="0" y="16">${esc(r.label)}</text>${bar(r.priceNew, 24, 'new')}${bar(r.priceUsed, 44, 'used')}</g>`).join('')}
    </svg>
    <div class="table-scroll" tabindex="0" role="region" aria-label="Cijfers per cluster"><table class="figures">
      <thead><tr><th scope="col">Cluster</th><th scope="col">Aantal</th><th scope="col">Denim: ja</th><th scope="col">Gem. relevantie</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row">${clusterMark(r.index)}${esc(r.label)}</th><td>${r.count}</td><td>${r.denim}</td><td>${scoreBadge(r.score)}</td></tr>`).join('')}</tbody>
    </table></div>`;
}
