import { SERVICES, LANGUAGES } from './config.js';
import { settings } from './storage.js';
import { discover, merge, genres, upcomingTrailers } from './tmdb.js';
import * as store from './store.js';
import { $, el, button, card, shelf, section } from './ui.js';
import { renderFeatured } from './featured.js';
import { renderTrailers } from './trailers.js';

const filters = { service: 'all', language: '', genre: '', year: '' };
let rowTicket = 0;

const enabled = () => SERVICES.filter((s) => !settings().hidden.includes(s.id));
const ok = (results) => results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value);

export function renderCurrent() {
  const items = store.byStatus('watching');
  $('current').replaceChildren(...(items.length ? [section('Currently watching', shelf(items.map((i) => card(i))))] : []));
}

async function renderRows() {
  const mine = ++rowTicket;
  const chosen = enabled().filter((s) => filters.service === 'all' || s.id === filters.service);
  const jobs = chosen.flatMap((service) => ['movie', 'tv'].map(async (type) => ({
    label: `${type === 'movie' ? 'Movies' : 'Series'} on ${service.label}`,
    service,
    items: await discover(service, type, filters),
  })));
  const rows = ok(await Promise.allSettled(jobs)).filter((r) => r.items?.length);
  if (mine !== rowTicket) return;
  $('rows').replaceChildren(...(rows.length
    ? rows.map((r) => section(r.label, shelf(r.items.map((i) => card(i, { service: r.service })))))
    : [el('p', { className: 'empty', textContent: 'No titles match these filters.' })]));
}

async function renderFilters() {
  const chips = [{ id: 'all', label: 'All platforms' }, ...enabled()].map((s) =>
    button(s.label, () => { filters.service = s.id; renderFilters(); renderRows(); },
      { className: `chip${filters.service === s.id ? ' active' : ''}` }));
  const select = (name, label, options) => {
    const node = el('select', { ariaLabel: label }, el('option', { value: '', textContent: label }),
      ...options.map(([value, textContent]) => el('option', { value, textContent })));
    node.value = filters[name];
    node.onchange = () => { filters[name] = node.value; renderRows(); };
    return node;
  };
  const lists = await Promise.allSettled([genres('movie'), genres('tv')]);
  const names = [...new Set(ok(lists).map((g) => g.name))].sort();
  const thisYear = new Date().getFullYear();
  $('filters').replaceChildren(...chips,
    select('language', 'All languages', LANGUAGES),
    select('genre', 'All genres', names.map((n) => [n, n])),
    select('year', 'All years', Array.from({ length: 30 }, (_, i) => [String(thisYear - i), String(thisYear - i)])));
}

const byService = async (sort, type, language) =>
  merge(ok(await Promise.allSettled(enabled().map((s) => discover(s, type, { sort, language })))));

export async function renderHome() {
  filters.language = settings().language;
  if (!enabled().some((s) => s.id === filters.service)) filters.service = 'all';
  const { language } = filters;
  renderCurrent();

  const featured = byService('date', 'movie', language).then((items) => renderFeatured(
    items.filter((i) => i.backdrop).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10)));

  const top = byService('popularity', 'movie', language).then((items) => {
    const ten = items.sort((a, b) => b.popularity - a.popularity).slice(0, 10);
    $('top10').replaceChildren(...(ten.length ? [section('Top 10 to watch', shelf(ten.map((item, i) =>
      el('div', { className: 'ranked' }, el('span', { className: 'rank', textContent: String(i + 1) }), card(item))), 'row'))] : []));
  });

  const trailers = upcomingTrailers().then((items) => renderTrailers($('trailers'), items));

  await renderFilters();
  const results = await Promise.allSettled([featured, top, trailers, renderRows()]);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
}
