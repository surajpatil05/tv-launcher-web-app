// Top bar search: suggestions with quick library actions.
import { search } from './tmdb.js';
import * as store from './store.js';
import { $, el, button, image, services, showDetails, toggleQueue, toggleWatching } from './ui.js';

const DELAY = 320;

function resultRow(item, close) {
  const platforms = services(item).map((s) => s.label).join(', ') || 'Availability unknown';
  const open = button('', () => { close(); showDetails(item); }, { className: 'result' });
  open.append(image(item.poster, 'w92'), el('span', {},
    el('strong', { textContent: item.title }),
    el('small', { textContent: [item.date.slice(0, 4), platforms].filter(Boolean).join(' \u00b7 ') })));

  const queue = button('', () => {
    if (store.statusOf(item) === 'watching') toggleWatching(item);
    else toggleQueue(item);
    paint();
  }, { className: 'quick' });
  const watching = button('', () => { toggleWatching(item); paint(); }, { className: 'quick' });

  function paint() {
    const status = store.statusOf(item);
    queue.textContent = status === 'queued' ? '\u2665 Queued' : status === 'watched' ? '\u2713 Watched' : '\u2661 Watchlist';
    queue.ariaPressed = String(status === 'queued' || status === 'watched');
    watching.textContent = status === 'watching' ? '\u25c9 Watching' : '\u25b6 Watching';
    watching.ariaPressed = String(status === 'watching');
    queue.ariaLabel = `Watchlist: ${item.title}`;
    watching.ariaLabel = `Currently watching: ${item.title}`;
  }
  paint();

  return el('div', { className: 'result-row' }, open, el('div', { className: 'quick-actions' }, queue, watching));
}

export function setupSearch() {
  const input = $('search-input');
  const box = $('suggestions');
  const close = () => { box.hidden = true; };
  // On phones the search bar is only shown while open.
  const dismiss = () => { close(); $('search').classList.remove('open'); };
  const message = (textContent) => box.replaceChildren(el('p', { textContent }));
  let timer;
  let ticket = 0;

  const run = async () => {
    const query = input.value.trim();
    const mine = ++ticket;
    if (query.length < 2) return close();
    box.hidden = false;
    message('Searching\u2026');
    try {
      const found = await search(query);
      if (mine !== ticket) return undefined;
      if (!found.length) return message('No match.');
      return box.replaceChildren(...found.map((item) => resultRow(item, close)));
    } catch (e) {
      console.debug('search failed', e);
      return mine === ticket ? message(e.message) : undefined;
    }
  };

  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, DELAY); });
  input.addEventListener('focus', () => { if (box.childElementCount && input.value.trim().length >= 2) box.hidden = false; });
  $('search').onsubmit = (e) => { e.preventDefault(); clearTimeout(timer); run(); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#search') && e.target.isConnected) dismiss(); });
  $('search').addEventListener('keydown', (e) => { if (e.key === 'Escape') dismiss(); });
}
