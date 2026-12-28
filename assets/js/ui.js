import { scoreLevel } from './score.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

const euroFormat = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const euro = (value) => (value == null ? 'onbekend' : euroFormat.format(value));
export const number = (value) => new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 2 }).format(value);

export const BUDGET_LABELS = { ja: 'Ja', nee: 'Nee', onbekend: 'Prijs onbekend' };
const LEVEL_LABELS = { good: 'goed', mid: 'matig', low: 'laag', none: 'geen score' };

export function scoreBadge(score, extraClass = '') {
  const level = scoreLevel(score);
  const text = score == null ? '–' : Math.round(score);
  return `<span class="score score--${level} ${extraClass}" title="Relevantie: ${LEVEL_LABELS[level]}"><span class="visually-hidden">Relevantie </span>${text}</span>`;
}

// One shape per cluster, so colour is never the only cue. Drawn around 0,0.
const SHAPES = [
  '<circle r="6"/>',
  '<path d="M0-7 7 0 0 7-7 0Z"/>',
  '<rect x="-5.5" y="-5.5" width="11" height="11" rx="1"/>',
  '<path d="M0-7 7 5.5H-7Z"/>',
];
export const clusterShape = (index) => SHAPES[index % SHAPES.length];
export const clusterMark = (index) =>
  `<svg class="mark cluster-${index}" viewBox="-8 -8 16 16" width="14" height="14" aria-hidden="true">${clusterShape(index)}</svg>`;

export const infoButton = (criterion) =>
  criterion
    ? `<button type="button" class="info" data-tip="${esc(criterion.toelichting)}" aria-label="Uitleg bij ${esc(criterion.kolom)}">i</button>`
    : '';

const tooltip = () => document.getElementById('tooltip');
let tooltipOwner = null;

export function showTooltip(target, html) {
  const tip = tooltip();
  tip.innerHTML = html;
  tip.hidden = false;
  tooltipOwner = target;
  target.setAttribute('aria-describedby', 'tooltip');
  const anchor = target.getBoundingClientRect();
  const box = tip.getBoundingClientRect();
  const width = document.documentElement.clientWidth;
  const left = Math.min(Math.max(8, anchor.left + anchor.width / 2 - box.width / 2), width - box.width - 8);
  const above = anchor.top - box.height - 8;
  tip.style.left = `${left}px`;
  tip.style.top = `${above > 8 ? above : anchor.bottom + 8}px`;
}

export function hideTooltip() {
  tooltipOwner?.removeAttribute('aria-describedby');
  tooltipOwner = null;
  tooltip().hidden = true;
}

/** Info buttons explain themselves on hover, focus and tap. */
export function initTooltips() {
  const infoFrom = (event) => event.target.closest?.('.info');
  const show = (event) => {
    const button = infoFrom(event);
    if (button) showTooltip(button, esc(button.dataset.tip));
  };
  const hide = (event) => {
    if (infoFrom(event)) hideTooltip();
  };
  document.addEventListener('mouseover', show);
  document.addEventListener('mouseout', hide);
  document.addEventListener('focusin', show);
  document.addEventListener('focusout', hide);
  document.addEventListener('click', (event) => {
    if (infoFrom(event)) show(event);
    else if (!event.target.closest?.('.point')) hideTooltip();
  });
  document.addEventListener('keydown', (event) => event.key === 'Escape' && hideTooltip());
  window.addEventListener('scroll', hideTooltip, { passive: true, capture: true });
}

export function announce(message) {
  const region = document.getElementById('status');
  region.textContent = message;
  region.classList.add('is-visible');
  clearTimeout(announce.timer);
  announce.timer = setTimeout(() => region.classList.remove('is-visible'), 3500);
}

export const selectOptions = (options, selected, placeholder) =>
  (placeholder == null ? '' : `<option value="">${esc(placeholder)}</option>`) +
  options
    .map(({ value, label }) => `<option value="${esc(value)}"${String(value) === String(selected ?? '') ? ' selected' : ''}>${esc(label)}</option>`)
    .join('');
