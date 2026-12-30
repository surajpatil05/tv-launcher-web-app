const API = 'https://api.themoviedb.org/3';
const IMG = 'https://image.tmdb.org/t/p/';
const REGION = 'IN';

// match: finds the TMDB provider by name. url: where a tap goes.
const SERVICES = [
  { id: 'netflix', label: 'Netflix', match: /^netflix$/i,
    home: 'https://www.netflix.com/browse',
    url: (q) => `https://www.netflix.com/search?q=${encodeURIComponent(q)}` },
  { id: 'prime', label: 'Prime Video', match: /^amazon prime video$/i,
    home: 'https://www.primevideo.com/',
    url: (q) => `https://www.primevideo.com/search/?phrase=${encodeURIComponent(q)}` },
  { id: 'hotstar', label: 'JioHotstar', match: /hotstar/i,
    home: 'https://www.hotstar.com/in/home',
    url: (q) => `https://www.hotstar.com/in/explore?search_query=${encodeURIComponent(q)}` },
];

const $ = (id) => document.getElementById(id);
let active = 'all';
let data = [];

function getKey() {
  try { return localStorage.getItem('tmdbKey') || ''; } catch { return ''; }
}

function setKey(value) {
  try { localStorage.setItem('tmdbKey', value); } catch (e) { console.debug('storage blocked', e); }
}

async function tmdb(path, params = {}) {
  const key = getKey();
  const url = new URL(API + path);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  const headers = {};
  if (key.length > 40) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set('api_key', key);
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(res.status === 401 ? 'TMDB rejected the key.' : `TMDB error ${res.status}.`);
  }
  return res.json();
}

async function providerId(service, type) {
  const { results } = await tmdb(`/watch/providers/${type}`, { watch_region: REGION });
  return results.find((p) => service.match.test(p.provider_name))?.provider_id;
}

async function loadRow(service, type) {
  const id = await providerId(service, type);
  if (!id) return null;
  const dateField = type === 'movie' ? 'primary_release_date' : 'first_air_date';
  const today = new Date().toLocaleDateString('en-CA');
  const { results } = await tmdb(`/discover/${type}`, {
    watch_region: REGION,
    with_watch_providers: id,
    with_watch_monetization_types: 'flatrate',
    sort_by: `${dateField}.desc`,
    [`${dateField}.lte`]: today,
    'vote_count.gte': 5,
  });
  return {
    service,
    type,
    label: `Latest ${type === 'movie' ? 'movies' : 'shows'} on ${service.label}`,
    items: results.map((r) => ({
      title: r.title || r.name,
      poster: r.poster_path,
      backdrop: r.backdrop_path,
      overview: r.overview,
    })),
  };
}

function el(tag, props = {}) {
  return Object.assign(document.createElement(tag), props);
}

function link(service, title, className) {
  return el('a', {
    className,
    href: service.url(title),
    target: '_blank',
    rel: 'noopener noreferrer',
  });
}

function renderTabs() {
  const tabs = [{ id: 'all', label: 'Home' }, ...SERVICES];
  $('tabs').replaceChildren(...tabs.map((t) => {
    const b = el('button', { type: 'button', textContent: t.label });
    if (t.id === active) b.className = 'active';
    b.onclick = () => { active = t.id; render(); $('tabs').querySelector('.active').focus(); };
    return b;
  }));
}

function renderHero(rows) {
  const hero = $('hero');
  const row = rows.find((r) => r.items.some((i) => i.backdrop));
  hero.hidden = !row;
  if (!row) return;
  const item = row.items.find((i) => i.backdrop);
  hero.style.backgroundImage =
    `linear-gradient(90deg, rgba(11,13,18,.92), rgba(11,13,18,.25)), url(${IMG}w1280${item.backdrop})`;
  const play = link(row.service, item.title, 'btn');
  play.textContent = `Open on ${row.service.label}`;
  hero.replaceChildren(
    el('h1', { textContent: item.title }),
    el('p', { textContent: item.overview }),
    play,
  );
}

function renderRow(row) {
  const list = el('div', { className: 'row' });
  list.append(...row.items.map((item) => {
    const card = link(row.service, item.title, 'card');
    const art = item.poster
      ? el('img', { src: `${IMG}w342${item.poster}`, alt: '', loading: 'lazy' })
      : el('div', { className: 'noimg' });
    card.append(art, el('span', { textContent: item.title }));
    return card;
  }));
  const section = el('section');
  section.append(el('h2', { textContent: row.label }), list);
  return section;
}

function render() {
  renderTabs();
  const rows = data.filter((r) => active === 'all' || r.service.id === active);
  renderHero(rows);
  $('rows').replaceChildren(...rows.map(renderRow));
}

async function load() {
  renderTabs();
  if (!getKey()) {
    $('setup').hidden = false;
    $('status').textContent = 'Add your TMDB key to load titles. Service links:';
    $('rows').replaceChildren(...SERVICES.map((s) => el('a', {
      className: 'btn', href: s.home, target: '_blank', rel: 'noopener noreferrer',
      textContent: s.label, style: 'margin-right:12px',
    })));
    return;
  }
  $('setup').hidden = true;
  $('status').textContent = 'Loading...';
  const jobs = SERVICES.flatMap((s) => [loadRow(s, 'movie'), loadRow(s, 'tv')]);
  const settled = await Promise.allSettled(jobs);
  data = settled.filter((r) => r.status === 'fulfilled' && r.value?.items.length).map((r) => r.value);
  const failed = settled.find((r) => r.status === 'rejected');
  if (failed) console.debug('row failed', failed.reason);
  $('status').textContent = failed
    ? `${failed.reason.message} Press Refresh or check the API key.`
    : data.length ? '' : 'No titles found.';
  render();
}

// Arrow keys move focus like a TV remote.
function moveFocus(event) {
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
  const current = document.activeElement;
  if (!step || current.tagName === 'INPUT') return;
  const from = current.getBoundingClientRect();
  const [dx, dy] = step;
  let best = null;
  let bestScore = Infinity;
  document.querySelectorAll('a[href], button').forEach((node) => {
    if (node === current || !node.offsetParent) return;
    const to = node.getBoundingClientRect();
    const x = to.left + to.width / 2 - (from.left + from.width / 2);
    const y = to.top + to.height / 2 - (from.top + from.height / 2);
    const forward = dx ? x * dx : y * dy;
    const sideways = Math.abs(dx ? y : x);
    if (forward <= 1 || (dx && sideways > from.height / 2)) return;
    const score = forward + sideways * (dx ? 1 : 0.3) + (dy && forward < 30 ? 1000 : 0);
    if (score < bestScore) { best = node; bestScore = score; }
  });
  if (best) {
    event.preventDefault();
    best.focus();
    best.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
}

$('setup').onsubmit = (e) => {
  e.preventDefault();
  setKey($('key').value.trim());
  $('key').value = '';
  load();
};
$('refresh').onclick = load;
$('settings').onclick = () => { $('setup').hidden = !$('setup').hidden; };
document.addEventListener('keydown', moveFocus);
load();
