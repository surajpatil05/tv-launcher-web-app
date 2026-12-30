import { getKey } from './storage.js';
import * as store from './store.js';
import { clearCache, search, tmdb } from './tmdb.js';
import { $, el, image, repaint, toast, onToastView, onDetails, services } from './ui.js';
import { renderHome, renderCurrent } from './home.js';
import { renderWatchlist, setTab } from './watchlist.js';
import { showDetails } from './details.js';
import { showSettings } from './settings.js';
import { renderGoldmines } from './goldmines.js';
import { enableRemoteKeys } from './remote.js';

let view = 'home';

function setStatus(message = '', error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

function setView(next) {
  view = next;
  document.querySelectorAll('.view').forEach((n) => { n.hidden = n.id !== `view-${view}`; });
  document.querySelectorAll('.nav-tab').forEach((n) => n.classList.toggle('active', n.dataset.view === view));
  if (view === 'watchlist') renderWatchlist();
  window.scrollTo(0, 0);
}

function updateCount() {
  $('queue-count').textContent = String(store.byStatus('queued').length);
}

async function load() {
  if (!getKey()) {
    setStatus('Open Settings and add your TMDB credential to load titles.');
    return;
  }
  clearCache();
  setStatus('Loading\u2026');
  try {
    await tmdb('/configuration');
    await renderHome();
    setStatus();
  } catch (e) {
    console.debug('load failed', e);
    setStatus(e.message, true);
  }
}

function setupSearch() {
  const input = $('search-input');
  const box = $('suggestions');
  let timer;
  let ticket = 0;
  const run = async () => {
    const query = input.value.trim();
    const mine = ++ticket;
    if (query.length < 2) { box.hidden = true; return; }
    box.hidden = false;
    box.replaceChildren(el('p', { textContent: 'Searching\u2026' }));
    try {
      const found = await search(query);
      if (mine !== ticket) return;
      box.replaceChildren(...(found.length ? found.map((item) => el('button', { type: 'button', className: 'result',
        onclick: () => { box.hidden = true; showDetails(item); } },
      image(item.poster, 'w92'),
      el('span', { textContent: `${item.title} \u00b7 ${item.date.slice(0, 4)} \u00b7 ${services(item).map((s) => s.label).join(', ') || 'Availability unknown'}` })))
        : [el('p', { textContent: 'No match.' })]));
    } catch (e) {
      if (mine === ticket) box.replaceChildren(el('p', { textContent: e.message }));
    }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 320); });
  $('search').onsubmit = (e) => { e.preventDefault(); clearTimeout(timer); run(); };
  document.addEventListener('click', (e) => { if (!e.target.closest('#search')) box.hidden = true; });
}

document.addEventListener('library', () => {
  updateCount();
  repaint();
  renderCurrent();
  if (view === 'watchlist') renderWatchlist();
});
onDetails(showDetails);
onToastView((tab) => { setTab(tab); setView('watchlist'); });
document.querySelectorAll('.nav-tab').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
$('brand').onclick = (e) => { e.preventDefault(); setView('home'); };
$('refresh').onclick = () => { load(); toast('Refreshing'); };
$('settings').onclick = () => showSettings(load);
setupSearch();
enableRemoteKeys();
updateCount();
renderCurrent();
renderGoldmines($('goldmines'));
load();
