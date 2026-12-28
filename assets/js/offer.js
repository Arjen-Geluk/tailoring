import { assessOffer } from './score.js';
import { renderScatter } from './charts.js';
import { downloadJson } from './storage.js';
import { BUDGET_LABELS, announce, esc, euro, infoButton, scoreBadge, selectOptions } from './ui.js';

const COMPUTED = new Set(['binnen_budget', 'eigen_score']);

/** Fields that decide the cluster but carry no weight of their own. */
const EXTRA_FIELDS = {
  naaimachines: [{ key: 'categorie', criterium: 'Categorie', opties: [{ waarde: 'Industrieel', label: 'Industrieel' }, { waarde: 'Semi-industrieel', label: 'Semi-industrieel' }] }],
  overlocks: [{ key: 'combinatie', criterium: 'Combinatie', opties: [{ waarde: 'Geen', label: 'Geen' }, { waarde: 'Coverstitch', label: 'Coverstitch' }, { waarde: 'Veiligheidssteek (516)', label: 'Veiligheidssteek (5-draads)' }] }],
};
const DEFAULTS = {
  naaimachines: { status: 'Tweedehands', categorie: 'Industrieel', denim: 'Beperkt', transport: 'onder', onderdelen_service: 'redelijk', elektronica: 'eenvoudig' },
  overlocks: { status: 'Tweedehands', categorie: 'industrieel', combinatie: 'Geen', denim: 'Beperkt', inrijgen: 'handmatig', onderdelen_service: 'redelijk' },
};

const slug = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const amount = (value) => (value === '' || value == null || !(Number(value) >= 0) ? null : Number(value));

/** Turns the form draft into a record with the same shape as the machines in the JSON. */
function toMachine(state) {
  const draft = { ...DEFAULTS[state.section], ...state.draft };
  const price = amount(draft.prijs_eur);
  const model = draft.model?.trim();
  if (!model || price == null) return null;
  const template = Object.fromEntries(Object.keys(state.data.machines[0]).map((key) => [key, null]));
  const own = amount(draft.eigen_score);
  return {
    ...template,
    ...Object.fromEntries(Object.entries(draft).filter(([key, value]) => key in template && value !== '')),
    id: `aanbieding-${slug(model) || 'zonder-naam'}`,
    model,
    merk: draft.merk?.trim() || null,
    prijs_eur: price,
    extra_kosten_eur: amount(draft.extra_kosten_eur),
    eigen_score: own,
  };
}

/** The evaluated offer, or null while the form is incomplete. */
export function currentOffer(state) {
  const machine = toMachine(state);
  return machine && state.evaluate(machine);
}

function fieldSelect(field, draft, criteria) {
  const info = criteria.find((c) => c.key === field.key);
  const options = field.opties.map((o) => ({ value: o.waarde, label: o.label }));
  return `<div class="field"><div class="field-label"><label for="offer-${field.key}">${esc(field.criterium)}</label>${infoButton(info)}</div>
    <select id="offer-${field.key}" name="${field.key}">${selectOptions(options, draft[field.key])}</select></div>`;
}

export function renderOffer(root, state, { hidden, onOpen, onChange }) {
  const { data, section } = state;
  const draft = { ...DEFAULTS[section], ...state.draft };
  const fields = [...data.weging.filter((c) => !COMPUTED.has(c.key)), ...EXTRA_FIELDS[section]];
  const input = (name, label, attributes = '') => `<div class="field"><label for="offer-${name}">${label}</label><input id="offer-${name}" name="${name}" value="${esc(draft[name])}" ${attributes}></div>`;

  root.innerHTML = `
    <div class="offer-layout">
      <form class="panel offer-form" autocomplete="off" novalidate>
        <h2>De advertentie</h2>
        ${input('model', 'Merk en type', 'required placeholder="Bijvoorbeeld Juki DNU-1541"')}
        ${input('merk', 'Merk (optioneel)')}
        <div class="field-pair">
          ${input('prijs_eur', 'Prijs in euro', 'type="number" min="0" step="any" inputmode="decimal" required')}
          ${input('extra_kosten_eur', 'Extra kosten in euro', 'type="number" min="0" step="any" inputmode="decimal" aria-describedby="extra-hint"')}
        </div>
        <p class="note" id="extra-hint">Extra kosten: servomotor, revisie, tafel of transport. Reken bij prijzen ex btw 21% erbij.</p>
        ${fieldSelect({ key: 'status', criterium: 'Status', opties: ['Tweedehands', 'Nieuw'].map((s) => ({ waarde: s, label: s })) }, draft, data.criteria)}
        ${fields.map((field) => fieldSelect(field, draft, data.criteria)).join('')}
        <div class="field"><label for="offer-eigen_score">Eigen score (optioneel)</label>
          <select id="offer-eigen_score" name="eigen_score">${selectOptions([1, 2, 3, 4, 5].map((n) => ({ value: n, label: n })), draft.eigen_score, 'Niet ingevuld')}</select></div>
        <div class="field"><label for="offer-opmerkingen">Opmerkingen of link</label><textarea id="offer-opmerkingen" name="opmerkingen" rows="3">${esc(draft.opmerkingen)}</textarea></div>
        <button type="reset" class="button button--quiet">Formulier leegmaken</button>
      </form>
      <div class="offer-result" aria-live="polite"></div>
    </div>
    <button type="button" class="offer-summary" hidden></button>`;

  const form = root.querySelector('form');
  const result = root.querySelector('.offer-result');
  const summary = root.querySelector('.offer-summary');
  const update = () => {
    const verdict = renderResult(result, state, { hidden, onOpen, onChange, update });
    summary.hidden = !verdict;
    summary.innerHTML = verdict ? `${scoreBadge(verdict.score)}<span>${esc(verdict.text)}</span><span class="link">Bekijk</span>` : '';
  };
  summary.addEventListener('click', () => result.scrollIntoView());

  form.addEventListener('input', () => {
    state.draft = Object.fromEntries(new FormData(form));
    state.saveDraft();
    update();
  });
  form.addEventListener('submit', (event) => event.preventDefault());
  form.addEventListener('reset', (event) => {
    event.preventDefault();
    state.draft = {};
    state.saveDraft();
    renderOffer(root, state, { hidden, onOpen, onChange });
    root.querySelector('#offer-model').focus();
  });
  update();
}

/** Draws the result and returns the verdict, or null while the form is incomplete. */
function renderResult(result, state, options) {
  const offer = currentOffer(state);
  if (!offer) {
    result.innerHTML = `<div class="panel empty"><h2>Nog geen resultaat</h2><p>Vul merk en type en een prijs in. Je ziet dan meteen of de aanbieding past bij je budget en hoe die scoort tegenover de andere machines.</p></div>`;
    return null;
  }
  // A saved copy of this same offer should not compete with itself.
  const machines = state.machines().filter((m) => m.id !== offer.id);
  const check = assessOffer(offer, machines);
  const cluster = state.data.clusters.find((c) => c.key === offer.cluster).label;
  const isSaved = state.offers.some((o) => o.id === offer.id);
  const over = offer.totaal - state.settings.budget;
  const compared = check.referenceIsSameStatus ? `gemiddeld ${offer.status.toLowerCase()} in dit cluster` : 'gemiddelde van alle prijzen in dit cluster';
  const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;

  result.innerHTML = `
    <section class="panel verdict verdict--${check.tone}">
      ${scoreBadge(offer.score, 'score--large')}
      <div><h2>${esc(check.verdict)}</h2>
      <p>${esc(offer.model)}: ${euro(offer.totaal)} in totaal, ${offer.budgetStatus === 'ja' ? 'binnen je budget' : `${euro(over)} boven je budget`}.</p></div>
    </section>
    <section class="panel">
      <h3>Vergelijking</h3>
      <dl class="facts">
        ${row('Totaalprijs', `${euro(offer.totaal)}${offer.extra_kosten_eur ? ` (${euro(offer.prijs_eur)} + ${euro(offer.extra_kosten_eur)})` : ''}`)}
        ${row('Binnen budget', `${BUDGET_LABELS[offer.budgetStatus]}, budget is ${euro(state.settings.budget)}`)}
        ${row('Rang op relevantie', `${check.rank} van ${check.rankTotal}`)}
        ${row('Cluster', esc(cluster))}
        ${row('Gemiddelde relevantie in cluster', check.stats.score == null ? 'onbekend' : Math.round(check.stats.score))}
        ${row('Gemiddelde prijs nieuw', euro(check.stats.priceNew))}
        ${row('Gemiddelde prijs tweedehands', euro(check.stats.priceUsed))}
        ${row('Prijsverschil', check.difference == null ? 'niet te bepalen' : Math.round(check.difference) === 0 ? `gelijk aan ${compared}` : `${euro(Math.abs(check.difference))} ${check.difference < 0 ? 'goedkoper' : 'duurder'} dan ${compared}`)}
        ${row('Goedkoopste die minstens zo goed scoort', check.cheapest ? `<button type="button" class="link" data-open="${esc(check.cheapest.id)}">${esc(check.cheapest.model)}</button>, ${euro(check.cheapest.totaal)}, relevantie ${Math.round(check.cheapest.score)}` : 'geen machine met bekende prijs')}
      </dl>
      <div class="actions">
        <button type="button" class="button" data-action="save">${isSaved ? 'Bijwerken in mijn lijst' : 'Bewaar in mijn lijst'}</button>
        <button type="button" class="button button--quiet" data-action="export">Exporteer als JSON</button>
      </div>
    </section>
    <section class="panel"><h3>Plek in de grafiek</h3><div data-chart></div></section>
    <section class="panel"><h3>Zelfde cluster: ${esc(cluster)}</h3>
      <ol class="ranking">${check.peers.map((m) => `<li>${scoreBadge(m.score)}<button type="button" class="link" data-open="${esc(m.id)}">${esc(m.model)}</button><span>${euro(m.totaal)}</span></li>`).join('')}</ol>
    </section>`;

  const chart = result.querySelector('[data-chart]');
  const draw = () => renderScatter(chart, {
    machines,
    clusters: state.data.clusters,
    budget: state.settings.budget,
    hidden: options.hidden,
    offer,
    onOpen: options.onOpen,
    onToggle: (key) => {
      options.hidden.has(key) ? options.hidden.delete(key) : options.hidden.add(key);
      draw();
    },
  });
  draw();

  result.onclick = (event) => {
    const open = event.target.closest('[data-open]');
    if (open) options.onOpen(open.dataset.open);
    const action = event.target.closest('[data-action]')?.dataset.action;
    if (action === 'save') {
      const stored = state.addOffer(toMachine(state));
      announce(stored ? 'Bewaard in je lijst; je vindt de aanbieding terug bij Overzicht.' : 'Bewaren lukt niet: deze browser blokkeert lokale opslag. Exporteer als JSON.');
      options.onChange();
      options.update();
      result.querySelector('[data-action="save"]').focus();
    }
    if (action === 'export') {
      const machine = toMachine(state);
      downloadJson(`${machine.id}.json`, machine);
    }
  };
  return { score: offer.score, text: check.verdict };
}
