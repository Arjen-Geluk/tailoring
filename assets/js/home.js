import { openSection } from './state.js';
import { esc, euro, scoreBadge } from './ui.js';

for (const root of document.querySelectorAll('[data-top]')) {
  try {
    const state = await openSection(root.dataset.top);
    const machines = state.machines().sort((a, b) => b.score - a.score || (a.totaal ?? Infinity) - (b.totaal ?? Infinity));
    root.innerHTML = `<p class="note">${machines.length} machines. Nu bovenaan binnen je budget van ${euro(state.settings.budget)}:</p>
      <ol class="ranking">${machines.filter((m) => m.budgetStatus === 'ja').slice(0, 3)
        .map((m) => `<li>${scoreBadge(m.score)}<span class="ranking-name">${esc(m.model)}</span><span>${euro(m.totaal)}</span></li>`).join('')}</ol>`;
  } catch (error) {
    console.error(error);
    root.innerHTML = '<p class="note">De gegevens zijn niet geladen. Open de site via een webserver of GitHub Pages.</p>';
  }
}
