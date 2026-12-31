// Full-size details view: trailer hero, watch buttons, library actions and similar titles.
import { IMG, serviceByLabel } from './config.js';
import { addRecent, settings } from './storage.js';
import { details, recommendations, trailersFor } from './tmdb.js';
import { el, button, external, dialog, services, hrefFor, image, section, actionButtons, paint } from './ui.js';
import { createPlayer, announce, onOtherPlayer } from './player.js';

const SIMILAR_LIMIT = 12;
let stopTrailer = () => {};
onOtherPlayer('details', () => stopTrailer());

async function addTrailer(hero, item, node) {
  const videos = await trailersFor(item).catch((e) => { console.debug('trailer lookup failed', e); return []; });
  if (!videos.length || !node.isConnected) return;
  const start = () => {
    const player = createPlayer(videos, item.title);
    hero.prepend(player.node, player.sound);
    stopTrailer = () => { player.node.remove(); player.sound.remove(); };
    announce('details');
  };
  if (settings().autoplay) start();
  else {
    const play = button('\u25b6 Play trailer', () => { play.remove(); start(); }, { className: 'btn solid hero-play' });
    hero.append(play);
  }
}

function similarTile(item, open) {
  const tile = button('', open, { className: 'similar', ariaLabel: `Details: ${item.title}` });
  tile.append(image(item.poster, 'w342', item.title), el('strong', { textContent: item.title }),
    el('small', { textContent: services(item).map((s) => s.label).join(', ') || 'Availability unknown' }));
  return tile;
}

// preferred: platform of the row the title was opened from, listed first.
export async function showDetails(item, preferred) {
  announce('details');
  const hero = el('div', { className: 'hero-detail' }, el('h2', { textContent: item.title }));
  if (item.backdrop) hero.style.backgroundImage = `url(${IMG}w1280${item.backdrop})`;

  const platforms = [...new Set([preferred && serviceByLabel(preferred.label), ...services(item)].filter(Boolean))];
  const watch = el('div', { className: 'toolbar' }, ...(platforms.length ? platforms : [null]).map((s) =>
    external(hrefFor(item, s), { className: 'btn solid', onclick: () => addRecent(item),
      textContent: s ? `Watch on ${s.label}` : 'Find where to watch' })));
  const actions = el('div', { className: 'preview-actions detail-actions' }, ...actionButtons(item));
  actions.item = item;
  const facts = el('p', { className: 'meta' });
  const overview = el('p', { textContent: item.overview });
  const extra = el('div', { className: 'detail-side' });
  const more = el('div', {});

  const node = dialog('details', hero,
    el('div', { className: 'detail-body' }, watch, actions,
      el('div', { className: 'detail-columns' }, el('div', {}, facts, overview), extra),
      more));
  node.addEventListener('close', () => hero.querySelectorAll('.player, .sound').forEach((n) => n.remove()));
  paint(actions);
  addTrailer(hero, item, node);

  // Loads separately so the details never wait for it.
  recommendations(item).then((found) => {
    if (!found.length || !node.isConnected) return;
    const tiles = found.slice(0, SIMILAR_LIMIT).map((next) =>
      similarTile(next, () => { node.close(); showDetails(next); }));
    more.replaceChildren(section('More like this', el('div', { className: 'similar-grid' }, ...tiles)));
  }).catch((e) => console.debug('recommendations failed', e));

  try {
    const d = await details(item);
    facts.textContent = [d.rating ? `\u2605 ${d.rating.toFixed(1)}` : '', item.date?.slice(0, 4),
      d.runtime ? `${d.runtime} min` : '', d.seasons ? `${d.seasons} season(s), ${d.episodes} episodes` : ''].filter(Boolean).join(' \u00b7 ');
    overview.textContent = d.overview || item.overview;
    extra.replaceChildren(...[
      d.cast.length ? el('p', { className: 'meta', textContent: `Cast: ${d.cast.join(', ')}` }) : null,
      d.genres.length ? el('p', { className: 'meta', textContent: `Genres: ${d.genres.join(', ')}` }) : null,
    ].filter(Boolean));
  } catch (e) {
    console.debug('details failed', e);
    facts.textContent = e.message;
  }
}
