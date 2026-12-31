import { SERVICES, LANGUAGES } from './config.js';
import { closePreview } from './preview.js';
import { settings } from './storage.js';
import { discover, merge, genres, upcomingTrailers } from './tmdb.js';
import * as store from './store.js';
import { $, el, button, external, card, shelf, section } from './ui.js';
import { renderFeatured } from './featured.js';
import { renderTrailers } from './trailers.js';
import { renderAdult } from './adult.js';
import { pager } from './pager.js';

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
  // Later pages must use the filters the row was built with.
  const query = { ...filters };
  const fresh = chosen.map(async (service) => ({
    label: `New releases on ${service.label}`,
    service,
    items: await newOn(service, query),
    fetchPage: (page) => newOn(service, query, page),
  }));
  const popular = chosen.flatMap((service) => ['movie', 'tv'].map(async (type) => ({
    label: `Popular ${type === 'movie' ? 'movies' : 'series'} on ${service.label}`,
    service,
    items: await discover(service, type, query),
    fetchPage: (page) => discover(service, type, { ...query, page }),
  })));
  renderAdult($('adult'), chosen, filters.language).catch((e) => console.warn('18+ row failed', e));
  // A year filter asks for older titles, so the new-release rows are left out.
  const jobs = filters.year ? popular : [...fresh, ...popular];
  const rows = ok(await Promise.allSettled(jobs)).filter((r) => r.items?.length);
  if (mine !== rowTicket) return;
  $('rows').replaceChildren(...(rows.length
    ? rows.map((r) => {
      const toCard = (i) => card(i, { service: r.service });
      return section(r.label, shelf(r.items.map(toCard), 'row', pager(r.items, r.fetchPage, toCard)));
    })
    : [el('p', { className: 'empty', textContent: 'No titles match these filters.' })]));
}

async function renderFilters() {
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
  $('filters').replaceChildren(
    el('h2', { textContent: 'Browse' }),
    select('language', 'All languages', LANGUAGES),
    select('genre', 'All genres', names.map((n) => [n, n])),
    select('year', 'All years', Array.from({ length: 30 }, (_, i) => [String(thisYear - i), String(thisYear - i)])));
}

const chosen = () => enabled().filter((s) => filters.service === 'all' || s.id === filters.service);

const byPopularity = (a, b) => b.popularity - a.popularity;

async function newOn(service, { language = '', genre = '' } = {}, page = 1) {
  const results = await Promise.allSettled(['movie', 'tv']
    .map((type) => discover(service, type, { fresh: true, language, genre, page })));
  // Both failing is an error to retry, not the end of the row.
  if (results.every((r) => r.status === 'rejected')) throw results[0].reason;
  return ok(results).sort(byPopularity);
}

const newEverywhere = async (language) =>
  merge(ok(await Promise.allSettled(chosen().map((s) => newOn(s, { language }))))).sort(byPopularity);

// Platform tabs in the top bar filter the whole home screen.
export function renderPlatformTabs(onSelect) {
  if (!enabled().some((s) => s.id === filters.service)) filters.service = 'all';
  $('platform-tabs').replaceChildren(...[{ id: 'all', label: 'For you' }, ...enabled()].map((s) =>
    button(s.label, () => {
      filters.service = s.id;
      renderPlatformTabs(onSelect);
      onSelect();
    }, { className: `tab${filters.service === s.id ? ' active' : ''}` })));
}

function renderApps() {
  $('apps').replaceChildren(section('Your apps', shelf(enabled().map((s) =>
    external(s.home, { className: `app-tile ${s.id}`, textContent: s.label })), 'row apps')));
}

let homeTicket = 0;
let appliedLanguage;

export async function renderHome() {
  const mine = ++homeTicket;
  const current = () => mine === homeTicket;
  closePreview();
  // The saved default replaces the chosen filter only when the setting itself changes.
  if (settings().language !== appliedLanguage) filters.language = appliedLanguage = settings().language;
  const { language } = filters;
  renderCurrent();
  renderApps();

  const latest = newEverywhere(language);
  const featured = latest.then((items) => current() && renderFeatured(items.filter((i) => i.backdrop).slice(0, 10)));

  const top = latest.then((items) => {
    if (!current()) return;
    const ten = items.slice(0, 10);
    $('top10').replaceChildren(...(ten.length ? [section('Top 10 new right now', shelf(ten.map((item, i) =>
      el('div', { className: 'ranked' }, el('span', { className: 'rank', textContent: String(i + 1) }), card(item))), 'row'))] : []));
  });

  const trailers = upcomingTrailers().then((items) => renderTrailers($('trailers'), items));

  await renderFilters();
  const results = await Promise.allSettled([featured, top, trailers, renderRows()]);
  const failed = results.find((r) => r.status === 'rejected');
  if (failed) throw failed.reason;
}
