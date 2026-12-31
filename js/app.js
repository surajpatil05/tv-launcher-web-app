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
import { showSettings, renderProfile } from './settings.js';
import { enableRemoteKeys } from './remote.js';
import { startSync } from './sync.js';
import { enableMomentum, toTop } from './momentum.js';
import { setupShortcuts } from './shortcuts.js';
import { watchProfile } from './profile.js';

let view = 'home';
let leaveProfile = null;

function setStatus(message = '', error = false) {
  $('status').textContent = message;
  $('status').classList.toggle('error', error);
}

function setView(next) {
  closePreview();
  leaveProfile?.();
  leaveProfile = null;
  view = next;
  document.body.dataset.page = view;
  document.querySelectorAll('.view').forEach((n) => { n.hidden = n.id !== `view-${view}`; });
  document.querySelectorAll('[data-view]').forEach((n) => n.classList.toggle('active', n.dataset.view === view));
  document.querySelector('.app-header').classList.toggle('on-watchlist', view === 'watchlist');
  if (view === 'watchlist') renderWatchlist();
  if (view === 'profile') leaveProfile = renderProfile($('view-profile'), () => { tabs(); load({ fresh: true }); });
  toTop();
}

// The back button returns from a tab to Home before it leaves the site.
function goTo(next) {
  if (next === view) return setView(next);
  if (next === 'home') {
    setView(next);
    if (history.state?.tab) history.back();
    return undefined;
  }
  if (history.state?.tab) history.replaceState({ tab: next }, '');
  else history.pushState({ tab: next }, '');
  return setView(next);
}

window.addEventListener('popstate', () => {
  const next = history.state?.tab || 'home';
  if (next !== view) setView(next);
});

function updateCount() {
  const count = store.byStatus('queued').length;
  document.querySelectorAll('.queue-count').forEach((n) => { n.textContent = count; n.hidden = !count; });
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
onBrowse(() => goTo('home'));
enableVoice($('mic'), $('search-input'));
onCard(attachPreview);
// Phones open the full view at once; larger screens show the quick popup first.
const phone = window.matchMedia('(pointer: coarse) and (max-width: 700px), (pointer: coarse) and (max-height: 500px)');
onPeek((card) => (phone.matches ? showDetails(card.item, card.service) : openPreview(card)));
onToastView((tab) => { setTab(tab); goTo('watchlist'); });
document.querySelectorAll('[data-view]:not(.view)').forEach((b) => { b.onclick = () => goTo(b.dataset.view); });
$('brand').onclick = (e) => { e.preventDefault(); goTo('home'); };
$('refresh').onclick = () => { load({ fresh: true }); toast('Refreshing'); };
const openSettings = () => { closePreview(); showSettings(() => { tabs(); load({ fresh: true }); }); };
$('settings').onclick = openSettings;
$('dock-search').onclick = (e) => {
  e.stopPropagation();
  // The search box lives in the home header.
  if (view !== 'home') goTo('home');
  $('search').classList.add('open');
  $('search-input').focus();
};
$('fullscreen').onclick = () => {
  const action = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
  action?.catch((e) => console.debug('fullscreen refused', e));
};
const tabs = () => renderPlatformTabs(() => { goTo('home'); load(); });
const tick = () => { $('clock').textContent = new Date().toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); };
tabs();
tick();
setInterval(tick, 15000);
setupSearch();
watchProfile();
enableRemoteKeys();
enableMomentum();
setupShortcuts();
updateCount();
renderCurrent();
// Sign-in is finished first so the redirect code is removed from the address bar early.
startSync();
load();
// A reload keeps the open tab, so back still leads to Home.
if (history.state?.tab) setView(history.state.tab);
