const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';
const REGION = 'IN';
const STORAGE_KEY = 'tvLauncherLibraryV1';

const SERVICES = [
  { id: 'netflix', label: 'Netflix', match: /^netflix$/i, home: 'https://www.netflix.com/browse', url: q => `https://www.netflix.com/search?q=${encodeURIComponent(q)}` },
  { id: 'prime', label: 'Prime Video', match: /amazon prime video|prime video/i, home: 'https://www.primevideo.com/', url: q => `https://www.primevideo.com/search/?phrase=${encodeURIComponent(q)}` },
  { id: 'hotstar', label: 'JioHotstar', match: /hotstar/i, home: 'https://www.hotstar.com/in/home', url: q => `https://www.hotstar.com/in/explore?search_query=${encodeURIComponent(q)}` },
];

const $ = id => document.getElementById(id);
let activeProvider = 'all';
let activeView = 'home';
let activeWatchTab = 'queued';
let selectedCollection = null;
let data = [];
let searchResults = [];
let library = readLibrary();

function readLibrary() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { items: saved.items || {}, collections: saved.collections || [] };
  } catch { return { items: {}, collections: [] }; }
}
function saveLibrary() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(library)); }
  catch { setStatus('Your browser storage is full or unavailable. Export or remove some saved items.', true); }
}
function itemKey(item) { return `${item.mediaType || item.type || 'movie'}:${item.id}`; }
function getKey() { try { return localStorage.getItem('tmdbKey') || ''; } catch { return ''; } }
function setKey(value) { try { localStorage.setItem('tmdbKey', value); } catch { setStatus('Could not save the API credential in this browser.', true); } }
function setStatus(message, error = false) { $('status').textContent = message || ''; $('status').classList.toggle('error', error); }

async function tmdb(path, params = {}) {
  const key = getKey();
  if (!key) throw new Error('Add your TMDB API credential using the API key button.');
  const url = new URL(API + path);
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v); });
  const headers = {};
  if (key.length > 40) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set('api_key', key);
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(response.status === 401 ? 'TMDB rejected the key. Check your credential.' : `TMDB error ${response.status}.`);
  return response.json();
}
function el(tag, props = {}) { return Object.assign(document.createElement(tag), props); }
function normalise(raw, mediaType, providers = []) {
  return {
    id: raw.id,
    mediaType,
    title: raw.title || raw.name || 'Untitled',
    poster: raw.poster_path || null,
    backdrop: raw.backdrop_path || null,
    overview: raw.overview || '',
    date: raw.release_date || raw.first_air_date || '',
    rating: raw.vote_average || null,
    providers,
  };
}
function providerNames(results = []) {
  const list = results.flatMap(group => group.provider_name ? [group.provider_name] : []);
  return [...new Set(list)];
}
function servicesFor(names = []) {
  return SERVICES.filter(service => names.some(name => service.match.test(name)));
}
function providerBadges(item) {
  const wrap = el('div', { className: 'provider-badges' });
  const matches = servicesFor(item.providers || []);
  (matches.length ? matches : []).forEach(service => wrap.append(el('span', { className: `provider-badge ${service.id}`, textContent: service.label })));
  if (!matches.length) wrap.append(el('span', { className: 'provider-badge unavailable', textContent: 'Check availability' }));
  return wrap;
}
function openOnProvider(service, title) {
  window.open(service.url(title), '_blank', 'noopener,noreferrer');
}
function openTitle(item) {
  const service = servicesFor(item.providers || [])[0];
  if (service) openOnProvider(service, item.title);
  else window.open('https://www.google.com/search?q=' + encodeURIComponent(item.title + ' streaming India'), '_blank', 'noopener,noreferrer');
}
function setView(view) {
  activeView = view;
  document.querySelectorAll('.view').forEach(node => node.hidden = node.id !== `view-${view}`);
  document.querySelectorAll('.nav-tab').forEach(node => node.classList.toggle('active', node.dataset.view === view));
  if (view === 'watchlist') renderWatchlist();
  if (view === 'search') $('search-input').focus();
}
function updateCounts() {
  const queued = Object.values(library.items).filter(item => item.status !== 'watched').length;
  const watched = Object.values(library.items).filter(item => item.status === 'watched').length;
  $('queue-count').textContent = queued;
  $('queued-count').textContent = queued;
  $('watched-count').textContent = watched;
  $('lists-count').textContent = library.collections.length;
}
function toggleQueue(item) {
  const key = itemKey(item);
  if (library.items[key]) delete library.items[key];
  else library.items[key] = { ...item, status: 'queued', upNext: false, addedAt: Date.now() };
  saveLibrary(); updateCounts();
  if (activeView === 'watchlist') renderWatchlist();
  renderVisibleCards();
}
function setWatched(key, watched) {
  const item = library.items[key];
  if (!item) return;
  item.status = watched ? 'watched' : 'queued';
  item.upNext = false;
  item.watchedAt = watched ? Date.now() : null;
  saveLibrary(); renderWatchlist(); updateCounts(); renderVisibleCards();
}
function toggleUpNext(key) {
  const item = library.items[key];
  if (!item || item.status === 'watched') return;
  item.upNext = !item.upNext;
  saveLibrary(); renderWatchlist();
}
function addToCollection(item, collectionId) {
  const collection = library.collections.find(c => c.id === collectionId);
  if (!collection || !item) return;
  const key = itemKey(item);
  if (!collection.items.some(entry => itemKey(entry) === key)) collection.items.push({ ...item });
  saveLibrary(); renderWatchlist(); updateCounts();
}
function renderCard(item, options = {}) {
  const key = itemKey(item);
  const card = el('article', { className: 'poster-card' });
  card.dataset.itemKey = key;
  const art = el('div', { className: 'poster-art' });
  if (item.poster) art.append(el('img', { src: IMG + 'w342' + item.poster, alt: item.title + ' poster', loading: 'lazy' }));
  else art.append(el('div', { className: 'poster-placeholder', textContent: 'No poster' }));
  art.append(providerBadges(item));
  const heart = el('button', { className: 'heart-button' + (library.items[key] ? ' saved' : ''), type: 'button', textContent: library.items[key] ? '♥' : '♡', title: library.items[key] ? 'Remove from watchlist' : 'Add to watchlist', 'aria-label': library.items[key] ? 'Remove from watchlist' : 'Add to watchlist' });
  heart.onclick = () => toggleQueue(item);
  art.append(heart);
  const title = el('button', { className: 'poster-title', type: 'button', textContent: item.title });
  title.onclick = () => openTitle(item);
  const meta = el('p', { className: 'poster-meta', textContent: `${item.mediaType === 'tv' ? 'TV show' : 'Movie'}${item.date ? ' · ' + item.date.slice(0, 4) : ''}${item.rating ? ' · ★ ' + item.rating.toFixed(1) : ''}` });
  card.append(art, title, meta);
  if (options.collectionPicker && library.collections.length) {
    const select = el('select', { className: 'collection-select', 'aria-label': 'Add to collection' });
    select.append(el('option', { value: '', textContent: 'Add to collection…' }));
    library.collections.forEach(collection => select.append(el('option', { value: collection.id, textContent: collection.name })));
    select.onchange = () => { if (select.value) addToCollection(item, select.value); select.value = ''; };
    card.append(select);
  }
  if (options.watchActions && library.items[key]) {
    const actions = el('div', { className: 'card-actions' });
    const watched = el('button', { className: 'small-button', type: 'button', textContent: library.items[key].status === 'watched' ? 'Move to queued' : 'Mark watched' });
    watched.onclick = () => setWatched(key, library.items[key].status !== 'watched');
    actions.append(watched);
    if (library.items[key].status !== 'watched') {
      const next = el('button', { className: 'small-button secondary', type: 'button', textContent: library.items[key].upNext ? 'Remove Up Next' : 'Up Next' });
      next.onclick = () => toggleUpNext(key);
      actions.append(next);
    }
    const remove = el('button', { className: 'text-button', type: 'button', textContent: 'Unqueue' });
    remove.onclick = () => toggleQueue(item);
    actions.append(remove);
    card.append(actions);
  }
  return card;
}
function renderVisibleCards() {
  document.querySelectorAll('.poster-card').forEach(card => {
    const saved = !!library.items[card.dataset.itemKey];
    const heart = card.querySelector('.heart-button');
    if (heart) { heart.classList.toggle('saved', saved); heart.textContent = saved ? '♥' : '♡'; heart.title = saved ? 'Remove from watchlist' : 'Add to watchlist'; }
  });
}
function renderTabs() {
  const tabs = [{ id: 'all', label: 'All platforms' }, ...SERVICES.map(s => ({ id: s.id, label: s.label }))];
  $('provider-tabs').replaceChildren(...tabs.map(tab => {
    const button = el('button', { className: 'filter-tab' + (activeProvider === tab.id ? ' active' : ''), type: 'button', textContent: tab.label });
    button.onclick = () => { activeProvider = tab.id; renderHome(); };
    return button;
  }));
}
async function providerId(service, type) {
  const { results = [] } = await tmdb(`/watch/providers/${type}`, { watch_region: REGION });
  return results.find(provider => service.match.test(provider.provider_name))?.provider_id;
}
async function loadRow(service, type) {
  const id = await providerId(service, type);
  if (!id) return null;
  const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  const today = new Date().toLocaleDateString('en-CA');
  const { results = [] } = await tmdb(`/discover/${type}`, {
    watch_region: REGION, with_watch_providers: id, with_watch_monetization_types: 'flatrate',
    sort_by: `${dateField}.desc`, [`${dateField}.lte`]: today, 'vote_count.gte': 5,
  });
  return { service, type, label: `Latest ${type === 'movie' ? 'movies' : 'shows'} on ${service.label}`, items: results.map(raw => normalise(raw, type, [service.label])) };
}
function renderHero(rows) {
  const hero = $('hero');
  const row = rows.find(r => r.items.some(item => item.backdrop));
  if (!row) { hero.hidden = true; return; }
  const item = row.items.find(entry => entry.backdrop);
  hero.hidden = false;
  hero.style.backgroundImage = `linear-gradient(90deg, rgba(8,10,15,.96), rgba(8,10,15,.30)), url(${IMG}w1280${item.backdrop})`;
  const content = el('div', { className: 'hero-content' });
  content.append(el('p', { className: 'eyebrow', textContent: 'FEATURED' }), el('h2', { textContent: item.title }), el('p', { textContent: item.overview }));
  const open = el('button', { className: 'primary-button', type: 'button', textContent: 'Find where to watch' });
  open.onclick = () => openTitle(item);
  content.append(open);
  hero.replaceChildren(content);
}
function renderHome() {
  renderTabs();
  const rows = data.filter(row => activeProvider === 'all' || row.service.id === activeProvider);
  renderHero(rows);
  $('rows').replaceChildren(...rows.map(row => {
    const section = el('section', { className: 'content-section' });
    section.append(el('h2', { textContent: row.label }));
    const list = el('div', { className: 'poster-row' });
    row.items.forEach(item => list.append(renderCard(item)));
    section.append(list);
    return section;
  }));
}
async function load() {
  if (!getKey()) {
    $('setup').hidden = false;
    setStatus('Add your TMDB API credential to load movies and shows.');
    $('rows').replaceChildren();
    return;
  }
  $('setup').hidden = true;
  setStatus('Loading streaming catalogue…');
  try {
    const jobs = SERVICES.flatMap(service => [loadRow(service, 'movie'), loadRow(service, 'tv')]);
    const settled = await Promise.allSettled(jobs);
    data = settled.filter(result => result.status === 'fulfilled' && result.value?.items.length).map(result => result.value);
    const failure = settled.find(result => result.status === 'rejected');
    setStatus(failure ? failure.reason.message + ' Some rows may be missing.' : data.length ? '' : 'No titles found for the selected providers.');
    renderHome();
  } catch (error) { setStatus(error.message, true); }
}
async function searchCatalog(query) {
  setStatus('Searching TMDB…');
  $('search-results').replaceChildren();
  try {
    const { results = [] } = await tmdb('/search/multi', { query, include_adult: false, page: 1, region: REGION });
    const candidates = results.filter(raw => ['movie', 'tv'].includes(raw.media_type) && (raw.poster_path || raw.backdrop_path)).slice(0, 24);
    searchResults = await Promise.all(candidates.map(async raw => {
      const item = normalise(raw, raw.media_type);
      try {
        const { results: providerResults = [] } = await tmdb(`/${item.mediaType}/${item.id}/watch/providers`);
        item.providers = providerNames(providerResults[REGION]?.flatrate || []);
      } catch { /* Search results remain useful without provider data. */ }
      return item;
    }));
    $('search-results').replaceChildren(...searchResults.map(item => renderCard(item, { collectionPicker: true })));
    setStatus(searchResults.length ? '' : 'No matching movies or shows found.');
  } catch (error) { setStatus(error.message, true); }
}
function renderWatchlist() {
  updateCounts();
  document.querySelectorAll('.watch-tab').forEach(button => button.classList.toggle('active', button.dataset.watchTab === activeWatchTab));
  const host = $('watch-content');
  host.replaceChildren();
  if (activeWatchTab === 'queued' || activeWatchTab === 'watched') {
    const items = Object.entries(library.items).filter(([, item]) => activeWatchTab === 'watched' ? item.status === 'watched' : item.status !== 'watched');
    if (!items.length) { host.append(el('div', { className: 'empty-state', textContent: activeWatchTab === 'queued' ? 'Your queue is empty. Use the heart on any title to save it here.' : 'Titles you mark as watched will appear here.' })); return; }
    const upNext = items.filter(([, item]) => item.upNext);
    const rest = items.filter(([, item]) => !item.upNext);
    if (activeWatchTab === 'queued' && upNext.length) {
      const heading = el('h2', { textContent: 'Up Next' });
      const grid = el('div', { className: 'poster-grid' });
      upNext.forEach(([key, item]) => grid.append(renderCard(item, { watchActions: true, collectionPicker: true })));
      host.append(heading, grid);
    }
    const heading = el('h2', { textContent: activeWatchTab === 'queued' ? 'Your queue' : 'Completed' });
    const grid = el('div', { className: 'poster-grid' });
    rest.forEach(([key, item]) => grid.append(renderCard(item, { watchActions: true, collectionPicker: true })));
    if (rest.length) host.append(heading, grid);
  } else {
    renderCollections(host);
  }
}
function renderCollections(host) {
  const form = el('form', { className: 'collection-form' });
  const input = el('input', { type: 'text', placeholder: 'Collection name (e.g. The Matrix films)', maxLength: 60, required: true, 'aria-label': 'New collection name' });
  const create = el('button', { className: 'primary-button', type: 'submit', textContent: 'Create collection' });
  form.append(input, create);
  form.onsubmit = event => {
    event.preventDefault();
    const name = input.value.trim();
    if (!name) return;
    library.collections.push({ id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), name, items: [], createdAt: Date.now() });
    saveLibrary(); renderWatchlist(); updateCounts();
  };
  host.append(form);
  if (selectedCollection) {
    const collection = library.collections.find(item => item.id === selectedCollection);
    if (collection) {
      const header = el('div', { className: 'collection-detail-header' });
      const back = el('button', { className: 'text-button', type: 'button', textContent: '← All collections' });
      back.onclick = () => { selectedCollection = null; renderWatchlist(); };
      const rename = el('button', { className: 'text-button', type: 'button', textContent: 'Rename' });
      rename.onclick = () => {
        const name = prompt('Rename collection', collection.name);
        if (name?.trim()) { collection.name = name.trim().slice(0, 60); saveLibrary(); renderWatchlist(); }
      };
      const remove = el('button', { className: 'text-button danger', type: 'button', textContent: 'Delete collection' });
      remove.onclick = () => { if (confirm(`Delete "${collection.name}"? Saved titles will remain in your watchlist.`)) { library.collections = library.collections.filter(item => item.id !== collection.id); selectedCollection = null; saveLibrary(); renderWatchlist(); updateCounts(); } };
      header.append(back, rename, remove, el('h2', { textContent: collection.name }));
      const grid = el('div', { className: 'poster-grid' });
      collection.items.forEach(item => {
        const card = renderCard(item);
        const removeItem = el('button', { className: 'text-button', type: 'button', textContent: 'Remove from list' });
        removeItem.onclick = () => { collection.items = collection.items.filter(value => itemKey(value) !== itemKey(item)); saveLibrary(); renderWatchlist(); };
        card.append(removeItem); grid.append(card);
      });
      if (!collection.items.length) host.append(header, el('div', { className: 'empty-state', textContent: 'This collection is empty. Add titles from Search or your queued items.' }));
      else host.append(header, grid);
      const addFromQueue = el('p', { className: 'helper-text', textContent: 'Tip: use the “Add to collection” selector on a title in Search or Queued.' });
      host.append(addFromQueue);
      return;
    }
    selectedCollection = null;
  }
  if (!library.collections.length) host.append(el('div', { className: 'empty-state', textContent: 'Create a collection for franchises, trilogies, directors, or any theme you like.' }));
  const grid = el('div', { className: 'collection-grid' });
  library.collections.forEach(collection => {
    const card = el('button', { className: 'collection-card', type: 'button' });
    const collage = el('div', { className: 'collection-collage' });
    const posters = collection.items.slice(0, 4);
    if (!posters.length) collage.append(el('div', { className: 'poster-placeholder', textContent: 'Empty collection' }));
    else posters.forEach(item => collage.append(item.poster ? el('img', { src: IMG + 'w185' + item.poster, alt: '' }) : el('div', { className: 'poster-placeholder' })));
    card.append(collage, el('strong', { textContent: collection.name }), el('span', { textContent: `${collection.items.length} titles` }));
    card.onclick = () => { selectedCollection = collection.id; renderWatchlist(); };
    grid.append(card);
  });
  host.append(grid);
}
document.querySelectorAll('.nav-tab').forEach(button => button.addEventListener('click', () => setView(button.dataset.view)));
$('brand-home').onclick = event => { event.preventDefault(); setView('home'); };
document.querySelectorAll('.watch-tab').forEach(button => button.addEventListener('click', () => { activeWatchTab = button.dataset.watchTab; selectedCollection = null; renderWatchlist(); }));
$('search-form').onsubmit = event => { event.preventDefault(); const query = $('search-input').value.trim(); if (query) searchCatalog(query); };
$('setup').onsubmit = event => { event.preventDefault(); setKey($('key').value.trim()); $('key').value = ''; load(); };
$('refresh').onclick = load;
$('settings').onclick = () => { $('setup').hidden = !$('setup').hidden; };
document.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key) || ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
  const current = document.activeElement;
  const from = current.getBoundingClientRect();
  const [dx, dy] = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  let best = null, bestScore = Infinity;
  document.querySelectorAll('a[href], button').forEach(node => {
    if (node === current || !node.offsetParent) return;
    const to = node.getBoundingClientRect();
    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = to.top + to.height / 2 - (from.top + from.height / 2);
    const forward = dx ? x * dx : y * dy;
    const sideways = Math.abs(dx ? y : x);
    if (forward <= 1 || (dx && sideways > from.height / 2)) return;
    const score = forward + sideways * (dx ? 1 : .3);
    if (score < bestScore) { best = node; bestScore = score; }
  });
  if (best) { event.preventDefault(); best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
});
updateCounts();
load();