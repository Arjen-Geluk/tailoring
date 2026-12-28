// Pure scoring logic: no DOM access, so the tests can import it in Node.

export function totalPrice(machine) {
  if (machine.prijs_eur == null) return null;
  return machine.prijs_eur + (machine.extra_kosten_eur ?? 0);
}

/** 'ja' | 'nee' | 'onbekend' */
export function budgetStatus(machine, budget) {
  const total = totalPrice(machine);
  if (total == null) return 'onbekend';
  return total <= budget ? 'ja' : 'nee';
}

export function clusterOf(machine, section) {
  if (section === 'overlocks') {
    if (machine.categorie !== 'industrieel') return machine.categorie;
    return machine.combinatie?.startsWith('Veiligheidssteek') ? 'veiligheidssteek' : 'industrieel';
  }
  if (machine.categorie === 'Semi-industrieel') return 'semi-industrieel';
  return { onder: 'ondertransport', naald: 'naaldtransport' }[machine.transport] ?? 'walking-foot';
}

/** Partial score (0-1) per criterion; null means the criterion does not count. */
export function partialScore(machine, criterion, budget) {
  if (criterion.schaal) {
    const value = machine[criterion.key];
    return value == null ? null : value / criterion.schaal;
  }
  const value = criterion.key === 'binnen_budget' ? budgetStatus(machine, budget) : machine[criterion.key];
  return criterion.opties.find((option) => option.waarde === value)?.score ?? null;
}

export function scoreBreakdown(machine, criteria, settings) {
  return criteria.map((criterion) => ({
    key: criterion.key,
    label: criterion.criterium,
    weight: settings.weights[criterion.key] ?? criterion.gewicht,
    partial: partialScore(machine, criterion, settings.budget),
  }));
}

/** Weighted average on a 0-100 scale, or null when nothing counts. */
export function relevance(machine, criteria, settings) {
  let sum = 0;
  let weights = 0;
  for (const { weight, partial } of scoreBreakdown(machine, criteria, settings)) {
    if (partial == null) continue;
    sum += weight * partial;
    weights += weight;
  }
  return weights > 0 ? (100 * sum) / weights : null;
}

export function scoreLevel(score) {
  if (score == null) return 'none';
  const rounded = Math.round(score);
  return rounded >= 75 ? 'good' : rounded >= 50 ? 'mid' : 'low';
}

/** Adds the computed fields that are deliberately absent from the JSON. */
export function evaluate(machine, data, settings, section) {
  return {
    ...machine,
    totaal: totalPrice(machine),
    budgetStatus: budgetStatus(machine, settings.budget),
    cluster: clusterOf(machine, section),
    score: relevance(machine, data.weging, settings),
  };
}

export const average = (values) => {
  const known = values.filter((value) => value != null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
};

export function clusterStats(machines) {
  const prices = (status) => machines.filter((m) => m.status === status).map((m) => m.totaal);
  return {
    count: machines.length,
    denim: machines.filter((m) => m.denim === 'Ja').length,
    score: average(machines.map((m) => m.score)),
    priceNew: average(prices('Nieuw')),
    priceUsed: average(prices('Tweedehands')),
  };
}

/** Compares an evaluated offer with the evaluated machines in the overview. */
export function assessOffer(offer, machines) {
  const peers = machines.filter((m) => m.cluster === offer.cluster);
  const stats = clusterStats(peers);
  const samePrice = offer.status === 'Nieuw' ? stats.priceNew : stats.priceUsed;
  const reference = samePrice ?? average(peers.map((m) => m.totaal));
  const difference = reference == null ? null : offer.totaal - reference;
  const scoresWell = stats.score == null || Math.round(offer.score) >= Math.round(stats.score);
  const cheap = difference == null || difference <= 0;

  let verdict;
  if (difference == null) verdict = scoresWell ? 'Scoort goed, geen prijs om mee te vergelijken' : 'Onder clustergemiddelde, geen prijs om mee te vergelijken';
  else if (scoresWell) verdict = cheap ? 'Goede koop' : 'Scoort goed maar duurder dan gemiddeld';
  else verdict = cheap ? 'Goedkoop maar onder clustergemiddelde' : 'Duur en onder gemiddelde';

  const cheapest = machines
    .filter((m) => m.totaal != null && Math.round(m.score) >= Math.round(offer.score))
    .sort((a, b) => a.totaal - b.totaal)[0] ?? null;

  return {
    stats,
    reference,
    referenceIsSameStatus: samePrice != null,
    difference,
    verdict,
    tone: difference == null ? 'mid' : scoresWell && cheap ? 'good' : scoresWell || cheap ? 'mid' : 'low',
    rank: machines.filter((m) => Math.round(m.score) > Math.round(offer.score)).length + 1,
    rankTotal: machines.length + 1,
    cheapest,
    peers: [...peers].sort((a, b) => b.score - a.score),
  };
}
