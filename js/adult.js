// Opt-in 18+ row: erotic-tagged titles from mainstream platforms. TMDB's porn catalogue stays excluded.
import { ADULT_ROW } from './config.js';
import { discoverErotic, merge } from './tmdb.js';
import { settings } from './storage.js';
import { el, card, shelf, section } from './ui.js';

let ticket = 0;

export async function renderAdult(host, services, language) {
  const mine = ++ticket;
  if (!settings().adult) {
    host.replaceChildren();
    return;
  }
  const results = await Promise.allSettled(services.flatMap((service) => ['movie', 'tv']
    .map((type) => discoverErotic(service, type, language))));
  if (mine !== ticket || !settings().adult) return;
  results.filter((r) => r.status === 'rejected').forEach((r) => console.warn('18+ row request failed', r.reason));
  const items = merge(results.filter((r) => r.status === 'fulfilled').flatMap((r) => r.value))
    .sort((a, b) => b.popularity - a.popularity);
  host.replaceChildren(section(ADULT_ROW.title, items.length
    ? shelf(items.map((item) => card(item)))
    : el('p', { className: 'empty', textContent: 'No 18+ titles found for these platforms.' }), ADULT_ROW.subtitle));
}
