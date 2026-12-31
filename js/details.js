import { IMG } from './config.js';
import { addRecent } from './storage.js';
import { details, recommendations } from './tmdb.js';
import { el, button, external, dialog, services, hrefFor, image, shelf, section } from './ui.js';

export async function showDetails(item) {
  const body = el('div', {}, el('p', { textContent: 'Loading\u2026' }));
  const banner = el('div', { className: 'banner' });
  if (item.backdrop) banner.style.backgroundImage = `url(${IMG}w780${item.backdrop})`;
  const more = el('div', {});
  const node = dialog('details', banner, el('h2', { textContent: item.title }), body, more);

  // Loads separately so the details never wait for it.
  recommendations(item).then((found) => {
    if (!found.length || !node.isConnected) return;
    const tiles = found.map((next) => {
      const tile = button('', () => { node.close(); showDetails(next); }, { className: 'similar', ariaLabel: `Details: ${next.title}` });
      tile.append(image(next.poster, 'w185'), el('strong', { textContent: next.title }),
        el('small', { textContent: services(next).map((s) => s.label).join(', ') || 'Availability unknown' }));
      return tile;
    });
    more.replaceChildren(section('More like this', shelf(tiles)));
  }).catch((e) => console.debug('recommendations failed', e));

  const links = () => el('div', { className: 'toolbar' }, ...(services(item).length ? services(item) : [null]).map((s) =>
    external(hrefFor(item, s), { className: 'btn solid', onclick: () => addRecent(item),
      textContent: s ? `Watch on ${s.label}` : 'Find where to watch' })));
  try {
    const d = await details(item);
    const facts = [d.rating ? `\u2605 ${d.rating.toFixed(1)}` : '', d.genres.join(', '),
      d.runtime ? `${d.runtime} min` : '', d.seasons ? `${d.seasons} season(s), ${d.episodes} episodes` : ''];
    body.replaceChildren(...[
      el('p', { className: 'meta', textContent: facts.filter(Boolean).join(' \u00b7 ') }),
      el('p', { textContent: d.overview || item.overview }),
      d.cast.length ? el('p', { className: 'meta', textContent: `Cast: ${d.cast.join(', ')}` }) : null,
      links(),
      d.video ? external(`https://www.youtube.com/watch?v=${encodeURIComponent(d.video)}`, { className: 'btn', textContent: 'Trailer on YouTube' }) : null,
    ].filter(Boolean));
  } catch (e) {
    console.debug('details failed', e);
    body.replaceChildren(el('p', { textContent: e.message }), links());
  }
}
