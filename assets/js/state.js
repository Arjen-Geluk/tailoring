import { evaluate } from './score.js';
import { load, remove, save } from './storage.js';

export const DATA_FILES = { naaimachines: 'data/naaimachines.json', overlocks: 'data/overlocks.json' };

/** Loads one section and keeps settings, own scores and saved offers together. */
export async function openSection(section) {
  const response = await fetch(DATA_FILES[section]);
  if (!response.ok) throw new Error(`${DATA_FILES[section]}: ${response.status}`);
  const data = await response.json();

  const defaults = () => ({
    budget: data.budget_eur,
    weights: Object.fromEntries(data.weging.map((c) => [c.key, c.gewicht])),
  });
  const storedSettings = load(section, 'settings', {});
  const base = defaults();
  const state = {
    section,
    data,
    settings: {
      budget: Number.isFinite(storedSettings.budget) ? storedSettings.budget : base.budget,
      weights: { ...base.weights, ...storedSettings.weights },
    },
    ratings: load(section, 'ratings', {}),
    offers: load(section, 'offers', []),
    draft: load(section, 'draft', {}),

    evaluate: (machine) => evaluate(machine, data, state.settings, section),
    machines: () =>
      [...data.machines, ...state.offers.map((offer) => ({ ...offer, isOffer: true }))].map((machine) =>
        state.evaluate({ ...machine, ...state.ratings[machine.id] })),

    saveSettings: () => save(section, 'settings', state.settings),
    resetSettings() {
      state.settings = defaults();
      remove(section, 'settings');
    },
    rate(id, values) {
      state.ratings[id] = { ...state.ratings[id], ...values };
      return save(section, 'ratings', state.ratings);
    },
    saveDraft: () => save(section, 'draft', state.draft),
    addOffer(offer) {
      state.offers = [...state.offers.filter((o) => o.id !== offer.id), offer];
      return save(section, 'offers', state.offers);
    },
    removeOffer(id) {
      state.offers = state.offers.filter((o) => o.id !== id);
      delete state.ratings[id];
      save(section, 'ratings', state.ratings);
      return save(section, 'offers', state.offers);
    },
  };
  return state;
}
