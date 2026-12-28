import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assessOffer, evaluate, scoreLevel } from '../assets/js/score.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const data = { naaimachines: read('../data/naaimachines.json'), overlocks: read('../data/overlocks.json') };
const reference = read('./sheet-reference.json');

const defaults = (set) => ({
  budget: set.budget_eur,
  weights: Object.fromEntries(set.weging.map((c) => [c.key, c.gewicht])),
});
const evaluateAll = (section) =>
  data[section].machines.map((m) => evaluate(m, data[section], defaults(data[section]), section));

test('all 36 sewing machines match the spreadsheet', () => {
  const machines = evaluateAll('naaimachines');
  assert.equal(machines.length, 36);
  const labels = Object.fromEntries(data.naaimachines.clusters.map((c) => [c.key, c.label]));
  const budget = { ja: 'Ja', nee: 'Nee', onbekend: '?' };
  const differences = [];
  for (const m of machines) {
    const expected = reference[m.id];
    const actual = { score: Math.round(m.score), cluster: labels[m.cluster], totaal: m.totaal, binnen_budget: budget[m.budgetStatus] };
    for (const key of Object.keys(expected)) {
      if (expected[key] !== actual[key]) differences.push(`${m.id} ${key}: sheet ${expected[key]}, app ${actual[key]} (${m.score})`);
    }
  }
  assert.deepEqual(differences, []);
});

for (const [section, set] of Object.entries(data)) {
  test(`${section}: ids are unique and enum values are known`, () => {
    assert.equal(new Set(set.machines.map((m) => m.id)).size, set.machines.length);
    const clusters = set.clusters.map((c) => c.key);
    for (const m of evaluateAll(section)) {
      assert.ok(clusters.includes(m.cluster), `${m.id}: ${m.cluster}`);
      assert.ok(['Nieuw', 'Tweedehands'].includes(m.status), m.id);
      for (const c of set.weging.filter((w) => w.opties && w.key !== 'binnen_budget')) {
        if (m[c.key] != null) assert.ok(c.opties.some((o) => o.waarde === m[c.key]), `${m.id}: ${c.key}=${m[c.key]}`);
      }
      assert.ok(m.score >= 0 && m.score <= 100, m.id);
    }
  });
}

test('an own score only counts when filled in', () => {
  const set = data.naaimachines;
  const machine = set.machines.find((m) => m.id === 'juki-ddl-8700');
  const without = evaluate(machine, set, defaults(set), 'naaimachines').score;
  const withFive = evaluate({ ...machine, eigen_score: 5 }, set, defaults(set), 'naaimachines').score;
  assert.ok(withFive > without);
});

test('colour thresholds', () => {
  assert.deepEqual([75, 74, 50, 49, null].map(scoreLevel), ['good', 'mid', 'mid', 'low', 'none']);
});

test('offer verdicts cover the four outcomes', () => {
  const set = data.naaimachines;
  const machines = evaluateAll('naaimachines');
  const verdict = (fields) => {
    const offer = { status: 'Tweedehands', categorie: 'Industrieel', transport: 'onder', onderdelen_service: 'goed', elektronica: 'eenvoudig', extra_kosten_eur: 0, ...fields };
    return assessOffer(evaluate(offer, set, defaults(set), 'naaimachines'), machines);
  };
  assert.equal(verdict({ denim: 'Ja', prijs_eur: 300 }).verdict, 'Goede koop');
  assert.equal(verdict({ denim: 'Ja', prijs_eur: 1200 }).verdict, 'Scoort goed maar duurder dan gemiddeld');
  assert.equal(verdict({ denim: 'Nee', prijs_eur: 100 }).verdict, 'Goedkoop maar onder clustergemiddelde');
  assert.equal(verdict({ denim: 'Nee', prijs_eur: 2000 }).verdict, 'Duur en onder gemiddelde');
  assert.equal(verdict({ denim: 'Ja', prijs_eur: 300 }).rankTotal, 37);
});
