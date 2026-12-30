import { getKey } from './storage.js';
import * as store from './store.js';
import { clearCache, tmdb } from './tmdb.js';
import { setupSearch } from './search.js';
import { $, repaint, toast, onToastView, onDetails, onCard, onPeek } from './ui.js';
import { attachPreview, openPreview, closePreview } from './preview.js';
import { renderHome, renderCurrent, renderPlatformTabs } from './home.js';
import { renderWatchlist, setTab, onBrowse } from './watchlist.js';
import { enableVoice } from './voice.js';
import { showDetails } from './details.js';
import { showSettings } from './settings.js';
import { enableRemoteKeys } from './remote.js';

let view = 'home';

function setStatus(message = '', error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

function setView(next) {
  closePreview();
  view = next;
  document.querySelectorAll('.view').forEach((n) => { n.hidden = n.id !== `view-${view}`; });
  document.querySelectorAll('.nav-tab').forEach((n) => n.classList.toggle('active', n.dataset.view === view));
  document.querySelector('.app-header').classList.toggle('on-watchlist', view === 'watchlist');
  if (view === 'watchlist') renderWatchlist();
  window.scrollTo(0, 0);
}

function updateCount() {
  $('queue-count').textContent = String(store.byStatus('queued').length);
}

async function load({ fresh = false } = {}) {
  if (!getKey()) {
    setStatus('Open Settings and add your TMDB credential to load titles.');
    return;
  }
  if (fresh) clearCache();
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

document.addEventListener('library', () => {
  updateCount();
  repaint();
  renderCurrent();
  if (view === 'watchlist') renderWatchlist();
});
onDetails(showDetails);
onBrowse(() => setView('home'));
enableVoice($('mic'), $('search-input'));
onCard(attachPreview);
onPeek(openPreview);
onToastView((tab) => { setTab(tab); setView('watchlist'); });
document.querySelectorAll('.nav-tab').forEach((b) => { b.onclick = () => setView(b.dataset.view); });
$('brand').onclick = (e) => { e.preventDefault(); setView('home'); };
$('refresh').onclick = () => { load({ fresh: true }); toast('Refreshing'); };
$('settings').onclick = () => { closePreview(); showSettings(() => { tabs(); load({ fresh: true }); }); };
$('fullscreen').onclick = () => {
  const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  action?.catch((e) => console.debug('fullscreen refused', e));
};
const tabs = () => renderPlatformTabs(() => { setView('home'); load(); });
const tick = () => { $('clock').textContent = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
tabs();
tick();
setInterval(tick, 15000);
setupSearch();
enableRemoteKeys();
updateCount();
renderCurrent();
load();
