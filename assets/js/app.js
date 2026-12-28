import { renderClusters, renderScatter } from './charts.js';
import { currentOffer, renderOffer } from './offer.js';
import { scoreBreakdown, scoreLevel } from './score.js';
import { openSection } from './state.js';
import { downloadJson } from './storage.js';
import { BUDGET_LABELS, announce, clusterMark, esc, euro, infoButton, initTooltips, number, scoreBadge, selectOptions } from './ui.js';

const section = document.body.dataset.section;
const TABS = ['overzicht', 'grafieken', 'aanbieding', 'weging'];
const PRIORITIES = ['Eerst kopen', 'Later', 'Optioneel'];
const TABLE_COLUMNS = {
  naaimachines: ['transport', 'elektronica', 'onderdelen_service'],
  overlocks: ['draden', 'inrijgen', 'onderdelen_service'],
};
const wide = matchMedia('(min-width: 1080px)');
const $ = (selector, root = document) => root.querySelector(selector);

const filters = { query: '', status: '', cluster: '', denim: '', budget: false, sort: 'relevantie' };
const hiddenClusters = new Set();
let state;
let activeTab;

const criterion = (key) => state.data.criteria.find((c) => c.key === key);
const clusterIndex = (key) => state.data.clusters.findIndex((c) => c.key === key);
const clusterLabel = (key) => state.data.clusters[clusterIndex(key)].label;

/** Readable text for any criterion, including enums and computed fields. */
function display(machine, key) {
  const computed = {
    totaal_eur: () => euro(machine.totaal),
    binnen_budget: () => BUDGET_LABELS[machine.budgetStatus],
    cluster: () => clusterLabel(machine.cluster),
    prijs_eur: () => euro(machine.prijs_eur),
    extra_kosten_eur: () => (machine.extra_kosten_eur == null ? null : euro(machine.extra_kosten_eur)),
    max_steken_per_min: () => (machine[key] == null ? null : number(machine[key])),
  }[key];
  if (computed) return computed();
  const option = state.data.weging.find((c) => c.key === key)?.opties?.find((o) => o.waarde === machine[key]);
  return option?.label ?? machine[key];
}

/* ---------- Overview ---------- */

function filteredMachines() {
  const words = filters.query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (m) => {
    const text = [m.model, m.merk, m.marktplaats, m.opmerkingen, m.stofzwaarte, m.combinatie].join(' ').toLowerCase();
    return (
      words.every((word) => text.includes(word)) &&
      (!filters.status || m.status === filters.status) &&
      (!filters.cluster || m.cluster === filters.cluster) &&
      (!filters.denim || m.denim === filters.denim) &&
      (!filters.budget || m.budgetStatus === 'ja')
    );
  };
  const byScore = (a, b) => (b.score ?? -1) - (a.score ?? -1);
  const byPrice = (direction) => (a, b) => {
    if (a.totaal == null || b.totaal == null) return (a.totaal == null) - (b.totaal == null);
    return direction * (a.totaal - b.totaal);
  };
  const sorters = {
    relevantie: byScore,
    'prijs-op': byPrice(1),
    'prijs-af': byPrice(-1),
    merk: (a, b) => (a.merk ?? '').localeCompare(b.merk ?? '', 'nl'),
  };
  const tieBreak = (a, b) => byScore(a, b) || a.model.localeCompare(b.model, 'nl');
  return state.machines().filter(matches).sort((a, b) => sorters[filters.sort](a, b) || tieBreak(a, b));
}

function renderOverviewShell(root) {
  const filterSelect = (name, label, options, all) =>
    `<div class="field"><label for="filter-${name}">${label}</label><select id="filter-${name}" name="${name}">${selectOptions(options, filters[name], all)}</select></div>`;
  const plain = (values) => values.map((value) => ({ value, label: value }));
  root.innerHTML = `
    <form class="filters" role="search" aria-label="Machines filteren">
      <div class="field field--search"><label for="filter-query">Zoeken</label><input type="search" id="filter-query" name="query" value="${esc(filters.query)}" placeholder="Merk, type of plaats"></div>
      <div class="field"><label for="filter-sort">Sorteren op</label><select id="filter-sort" name="sort">${selectOptions([
        { value: 'relevantie', label: 'Relevantie' }, { value: 'prijs-op', label: 'Prijs, laag naar hoog' },
        { value: 'prijs-af', label: 'Prijs, hoog naar laag' }, { value: 'merk', label: 'Merk' }], filters.sort)}</select></div>
      ${filterSelect('cluster', 'Cluster', state.data.clusters.map((c) => ({ value: c.key, label: c.label })), 'Alle')}
      ${filterSelect('status', 'Status', plain(['Nieuw', 'Tweedehands']), 'Alle')}
      ${filterSelect('denim', 'Denim', plain(['Ja', 'Beperkt', 'Nee']), 'Alle')}
      <label class="check"><input type="checkbox" name="budget"${filters.budget ? ' checked' : ''}> Binnen budget</label>
    </form>
    <p class="count" role="status"></p>
    <div class="results"></div>
    <div class="overview-footer">
      <button type="button" class="button button--quiet" data-export="ratings">Eigen scores exporteren</button>
      <button type="button" class="button button--quiet" data-export="offers">Bewaarde aanbiedingen exporteren</button>
      <p class="note">${esc(state.data.prijzen[0].toUpperCase() + state.data.prijzen.slice(1))} Bron: ${esc(state.data.bron)}.</p>
    </div>`;
  const form = $('form', root);
  form.addEventListener('input', () => {
    for (const element of form.elements) if (element.name) filters[element.name] = element.type === 'checkbox' ? element.checked : element.value;
    renderResults();
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  root.onclick = (event) => {
    const open = event.target.closest('[data-open]');
    if (open) openDetail(open.dataset.open);
    if (event.target.closest('[data-clear]')) {
      Object.assign(filters, { query: '', status: '', cluster: '', denim: '', budget: false });
      renderOverviewShell(root);
    }
    const target = event.target.closest('[data-export]')?.dataset.export;
    if (target) exportOwn(target);
  };
  renderResults();
}

function exportOwn(target) {
  const value = target === 'ratings' ? state.ratings : state.offers;
  if (!Object.keys(value).length) {
    announce(target === 'ratings' ? 'Je hebt nog geen eigen scores ingevuld. Open een machine om dat te doen.' : 'Je hebt nog geen aanbiedingen bewaard.');
    return;
  }
  downloadJson(`${section}-${target === 'ratings' ? 'eigen-scores' : 'aanbiedingen'}.json`, value);
}

const offerTag = (m) => (m.isOffer ? '<span class="tag tag--own">Bewaarde aanbieding</span>' : '');
const ownRating = (m) => [m.eigen_score && `${m.eigen_score} van 5`, m.prioriteit].filter(Boolean).join(', ');

function tableView(machines) {
  const columns = ['status', 'totaal_eur', 'denim', 'cluster', ...TABLE_COLUMNS[section]];
  const head = (key) => `<th scope="col"><span class="th">${esc(criterion(key).kolom.replace(/ \(.*\)/, ''))}${infoButton(criterion(key))}</span></th>`;
  const cell = (m, key) => {
    if (key === 'totaal_eur') return `<td class="num${m.budgetStatus === 'nee' ? ' over' : ''}">${euro(m.totaal)}</td>`;
    if (key === 'cluster') return `<td><span class="with-mark">${clusterMark(clusterIndex(m.cluster))}${esc(clusterLabel(m.cluster))}</span></td>`;
    return `<td>${esc(display(m, key) ?? '–')}</td>`;
  };
  return `<table class="machines"><thead><tr>${head('relevantie')}<th scope="col">Machine</th>${columns.map(head).join('')}<th scope="col"><span class="th">Eigen oordeel${infoButton(criterion('eigen_score'))}</span></th></tr></thead>
    <tbody>${machines.map((m) => `<tr data-open="${esc(m.id)}"><td>${scoreBadge(m.score)}</td>
      <th scope="row"><button type="button" class="link">${esc(m.model)}</button>${offerTag(m)}</th>
      ${columns.map((key) => cell(m, key)).join('')}<td>${esc(ownRating(m) || '–')}</td></tr>`).join('')}</tbody></table>`;
}

function cardView(machines) {
  return `<ul class="cards">${machines.map((m) => `<li class="card" data-open="${esc(m.id)}">
      ${scoreBadge(m.score)}
      <div class="card-body"><h3><button type="button" class="link">${esc(m.model)}</button></h3>${offerTag(m)}
        <p class="card-price">${m.totaal == null ? 'Prijs onbekend' : euro(m.totaal)}<span>${m.status}${m.budgetStatus === 'nee' ? ', boven budget' : ''}</span></p>
        <p class="card-meta"><span class="with-mark">${clusterMark(clusterIndex(m.cluster))}${esc(clusterLabel(m.cluster))}</span><span>Denim: ${esc((m.denim ?? 'onbekend').toLowerCase())}</span>${ownRating(m) ? `<span>${esc(ownRating(m))}</span>` : ''}</p>
      </div></li>`).join('')}</ul>`;
}

function renderResults() {
  const machines = filteredMachines();
  const total = state.machines().length;
  $('.count').textContent = machines.length === total ? `${total} machines` : `${machines.length} van ${total} machines`;
  $('.results').innerHTML = machines.length
    ? wide.matches ? tableView(machines) : cardView(machines)
    : '<div class="panel empty"><h3>Geen machines met deze filters</h3><p>Maak een filter ruimer of begin opnieuw.</p><button type="button" class="button" data-clear>Filters wissen</button></div>';
}

/* ---------- Detail ---------- */

function openDetail(id) {
  const machine = state.machines().find((m) => m.id === id);
  if (!machine) return;
  const dialog = $('#detail');
  const parts = scoreBreakdown(machine, state.data.weging, state.settings);
  const skip = new Set(['relevantie', 'eigen_score', 'prioriteit', 'model']);
  const sources = machine.bronnen ?? [];
  const safeUrl = (url) => (/^https?:\/\//.test(url) ? url : '#');

  dialog.innerHTML = `
    <header class="detail-head">${scoreBadge(machine.score, 'score--large')}
      <div><h2 id="detail-title">${esc(machine.model)}</h2>
      <p>${esc([machine.merk, machine.status, machine.totaal == null ? 'prijs onbekend' : euro(machine.totaal)].filter(Boolean).join(', '))}</p>${offerTag(machine)}</div>
      <button type="button" class="close" data-close aria-label="Sluiten">×</button></header>
    <div class="detail-body">
      <section><h3>Jouw oordeel</h3>
        <div class="field-pair">
          <div class="field"><label for="own-score">Score eigen werk (1–5)</label><select id="own-score">${selectOptions([1, 2, 3, 4, 5].map((n) => ({ value: n, label: n })), machine.eigen_score, 'Niet ingevuld')}</select></div>
          <div class="field"><label for="own-priority">Prioriteit</label><select id="own-priority">${selectOptions(PRIORITIES.map((p) => ({ value: p, label: p })), machine.prioriteit, 'Niet ingevuld')}</select></div>
        </div></section>
      <section><h3>Opbouw van de score</h3>
        <ul class="breakdown">${parts.map((p) => `<li><span>${esc(p.label)}</span><span class="part-bar part-bar--${scoreLevel(p.partial == null ? null : p.partial * 100)}" style="--part:${(p.partial ?? 0) * 100}%"></span><span class="breakdown-value">${p.partial == null ? 'telt niet mee' : `${number(p.partial * p.weight)} van ${number(p.weight)}`}</span></li>`).join('')}</ul></section>
      <section><h3>Eigenschappen</h3>
        <dl class="properties">${state.data.criteria.filter((c) => !skip.has(c.key)).map((c) => {
          const value = display(machine, c.key);
          const extra = machine[`${c.key}_toelichting`];
          return `<div><dt>${esc(c.kolom)}</dt><dd><p class="${value == null ? 'unknown' : ''}">${esc(value ?? 'Niet bekend')}</p>${extra && extra !== value ? `<p>${esc(extra)}</p>` : ''}<p class="note">${esc(c.toelichting)}</p></dd></div>`;
        }).join('')}</dl></section>
      ${sources.length ? `<section><h3>Bronnen</h3><ul class="sources">${sources.map((s) => `<li><a href="${esc(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a> <span class="note">geraadpleegd ${esc(s.datum.split('-').reverse().join('-'))}</span></li>`).join('')}</ul></section>` : ''}
      ${machine.isOffer ? '<section><button type="button" class="button button--danger" data-remove>Verwijder uit mijn lijst</button></section>' : ''}
    </div>`;

  dialog.onchange = (event) => {
    const { id: field, value } = event.target;
    const stored = field === 'own-score' ? state.rate(id, { eigen_score: value ? Number(value) : null }) : state.rate(id, { prioriteit: value || null });
    if (!stored) announce('Bewaren lukt niet: deze browser blokkeert lokale opslag.');
    openDetail(id);
    dialog.querySelector(`#${field}`).focus();
    showTab(activeTab);
  };
  dialog.onclick = (event) => {
    if (event.target === dialog || event.target.closest('[data-close]')) dialog.close();
    if (event.target.closest('[data-remove]')) {
      state.removeOffer(id);
      dialog.close();
      announce('Verwijderd uit je lijst.');
      showTab(activeTab);
    }
  };
  if (!dialog.open) {
    dialog.showModal();
    dialog.scrollTop = 0;
  }
}

/* ---------- Charts ---------- */

function renderCharts(root) {
  const machines = state.machines();
  root.innerHTML = `
    <section class="panel"><h2>Prijs tegenover relevantie</h2><p class="lead">Linksboven staan de beste kansen: veel relevantie voor weinig geld.</p><div id="scatter"></div></section>
    <section class="panel"><h2>Per cluster</h2><p class="lead">Gemiddelden over de machines met een bekende prijs.</p><div id="clusters"></div></section>`;
  const offer = currentOffer(state);
  renderScatter($('#scatter'), {
    machines: offer ? machines.filter((m) => m.id !== offer.id) : machines,
    clusters: state.data.clusters,
    budget: state.settings.budget,
    hidden: hiddenClusters,
    offer,
    onOpen: openDetail,
    onToggle: (key) => {
      hiddenClusters.has(key) ? hiddenClusters.delete(key) : hiddenClusters.add(key);
      renderCharts(root);
      root.querySelector(`[data-cluster="${key}"]`).focus();
    },
  });
  renderClusters($('#clusters'), { machines, clusters: state.data.clusters });
}

/* ---------- Weights ---------- */

function renderWeights(root) {
  const { settings, data } = state;
  root.innerHTML = `
    <div class="weights-layout">
      <form class="panel weights">
        <h2>Wat telt voor jou?</h2>
        <p class="lead">Een hoger gewicht laat een criterium zwaarder meetellen. Bij 0 doet het niet mee.</p>
        <div class="field budget-field"><label for="budget">Budget in euro</label><input id="budget" type="number" min="0" step="50" inputmode="numeric" value="${settings.budget}"></div>
        ${data.weging.map((c) => `<div class="weight"><div class="weight-head"><span class="field-label"><label for="weight-${c.key}">${esc(c.criterium)}</label>${infoButton(criterion(c.key))}</span><output for="weight-${c.key}">${number(settings.weights[c.key])}</output></div>
          <input type="range" id="weight-${c.key}" data-key="${c.key}" min="0" max="5" step="0.5" value="${settings.weights[c.key]}">
          <p class="note">${c.opties ? c.opties.map((o) => `${esc(o.label)} ${number(o.score)}`).join('; ') : 'Score gedeeld door 5; telt alleen mee als je die hebt ingevuld'}</p></div>`).join('')}
        <button type="button" class="button button--quiet" data-reset>Standaard herstellen</button>
      </form>
      <section class="panel preview"><h2>Hoogste scores nu</h2><ol class="ranking"></ol></section>
    </div>`;
  const preview = () => {
    $('.preview .ranking', root).innerHTML = state.machines().sort((a, b) => (b.score ?? -1) - (a.score ?? -1)).slice(0, 8)
      .map((m) => `<li>${scoreBadge(m.score)}<button type="button" class="link" data-open="${esc(m.id)}">${esc(m.model)}</button><span>${euro(m.totaal)}</span></li>`).join('');
  };
  root.oninput = (event) => {
    const input = event.target;
    if (input.id === 'budget') {
      if (input.value === '' || Number(input.value) < 0) return;
      settings.budget = Number(input.value);
    } else {
      settings.weights[input.dataset.key] = Number(input.value);
      input.closest('.weight').querySelector('output').textContent = number(Number(input.value));
    }
    state.saveSettings();
    preview();
  };
  $('form', root).addEventListener('submit', (event) => event.preventDefault());
  root.onclick = (event) => {
    const open = event.target.closest('[data-open]');
    if (open) openDetail(open.dataset.open);
    if (event.target.closest('[data-reset]')) {
      state.resetSettings();
      renderWeights(root);
      $('[data-reset]', root).focus();
      announce('De standaardgewichten en het standaardbudget staan weer ingesteld.');
    }
  };
  preview();
}

/* ---------- Tabs ---------- */

const RENDER = {
  overzicht: (root) => ($('.results', root) ? renderResults() : renderOverviewShell(root)),
  grafieken: renderCharts,
  aanbieding: (root) => renderOffer(root, state, { hidden: hiddenClusters, onOpen: openDetail, onChange: () => {} }),
  weging: renderWeights,
};

function showTab(name) {
  activeTab = TABS.includes(name) ? name : 'overzicht';
  for (const tab of TABS) {
    $(`#${tab}`).hidden = tab !== activeTab;
    const link = $(`.tabs a[href="#${tab}"]`);
    tab === activeTab ? link.setAttribute('aria-current', 'page') : link.removeAttribute('aria-current');
  }
  RENDER[activeTab]($(`#${activeTab}`));
}

async function start() {
  initTooltips();
  try {
    state = await openSection(section);
  } catch (error) {
    console.error(error);
    $('#overzicht').innerHTML = '<div class="panel empty"><h2>De machinegegevens zijn niet geladen</h2><p>Open de site via een webserver of GitHub Pages, niet als los bestand, en laad de pagina opnieuw.</p></div>';
    return;
  }
  showTab(location.hash.slice(1));
  addEventListener('hashchange', () => {
    showTab(location.hash.slice(1));
    scrollTo(0, 0);
  });
  wide.addEventListener('change', () => activeTab === 'overzicht' && renderResults());
  let lastWidth = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === lastWidth) return;
    lastWidth = innerWidth;
    if (activeTab === 'grafieken') renderCharts($('#grafieken'));
  });
}

start();
