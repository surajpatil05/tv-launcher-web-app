// Opt-in 18+ row: erotic-tagged titles from mainstream platforms. TMDB's porn catalogue stays excluded.
import { ADULT_ROW } from './config.js';
import { discoverErotic, merge } from './tmdb.js';
import { settings } from './storage.js';
import { el, card, shelf, section } from './ui.js';
import { pager } from './pager.js';

let ticket = 0;

export async function renderAdult(host, services, language) {
  const mine = ++ticket;
  if (!settings().adult) {
    host.replaceChildren();
    return;
  }
  const request = (page) => Promise.allSettled(services.flatMap((service) => ['movie', 'tv']
    .map((type) => discoverErotic(service, type, language, page))));
  const combine = (results) => merge(results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value))
    .sort((a, b) => b.popularity - a.popularity);
  const results = await request(1);
  if (mine !== ticket || !settings().adult) return;
  results.filter((r) => r.status === 'rejected').forEach((r) => console.warn('18+ row request failed', r.reason));
  const items = combine(results);
  const toCard = (item) => card(item);
  const fetchPage = async (page) => combine(await request(page));
  host.replaceChildren(section(ADULT_ROW.title, items.length
    ? shelf(items.map(toCard), 'row', pager(items, fetchPage, toCard))
    : el('p', { className: 'empty', textContent: 'No 18+ titles found for these platforms.' }), ADULT_ROW.subtitle));
}
