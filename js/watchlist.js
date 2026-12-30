import * as store from './store.js';
import { recent } from './storage.js';
import { hasNewEpisode } from './tmdb.js';
import { pickTitles, importFranchise } from './picker.js';
import { $, el, button, card, image } from './ui.js';

const TABS = [['queued', 'Queued'], ['watching', 'Currently watching'], ['watched', 'Watched'], ['lists', 'Lists'], ['recent', 'Recently opened']];
const EMPTY = {
  queued: 'Queue is empty. Tap the heart on a poster.',
  watching: 'Nothing in progress.',
  watched: 'Nothing marked as watched yet.',
  recent: 'Titles you open appear here.',
};
let tab = 'queued';
let openId = null;

export function setTab(next) {
  tab = next;
  openId = null;
}

const grid = (nodes, empty) => (nodes.length ? el('div', { className: 'grid' }, ...nodes) : el('p', { className: 'empty', textContent: empty }));
const action = (text, onclick, props) => button(text, onclick, { className: 'small', ...props });

function addToList(item) {
  if (!store.collections().length) return null;
  const select = el('select', { ariaLabel: `Add ${item.title} to a list` },
    el('option', { value: '', textContent: 'Add to list\u2026' }),
    ...store.collections().map((c) => el('option', { value: c.id, textContent: c.name })));
  select.onchange = () => {
    if (select.value && !store.inCollection(select.value, item)) store.toggleInCollection(select.value, item);
    select.value = '';
  };
  return select;
}

function statusCard(item) {
  const actions = tab === 'queued' ? [
    action(item.upNext ? 'Up next \u2713' : 'Up next', () => store.toggleUpNext(item), { ariaPressed: String(!!item.upNext) }),
    action('Watched', () => store.setStatus(item, 'watched')),
    action('Unqueue', () => store.setStatus(item, null)),
  ] : tab === 'watching' ? [
    action('Watched', () => store.setStatus(item, 'watched')),
    action('Back to queue', () => store.setStatus(item, 'queued')),
  ] : [action('Queue again', () => store.setStatus(item, 'queued'))];
  const node = card(item, { actions: [...actions, addToList(item)] });
  node.classList.toggle('up-next', !!item.upNext && tab === 'queued');
  if (item.mediaType === 'tv') {
    hasNewEpisode(item).then((fresh) => {
      if (fresh) node.querySelector('.frame').append(el('span', { className: 'new-episode', textContent: 'New episode' }));
    }).catch((e) => console.debug('episode check failed', e));
  }
  return node;
}

function cover(items) {
  const shown = items.length > 9 ? items.slice(0, 8) : items;
  const tiles = shown.map((i) => image(i.poster, 'w154', i.title));
  if (items.length > 9) tiles.push(el('div', { className: 'placeholder', textContent: `+${items.length - 8}` }));
  const columns = Math.max(1, Math.ceil(Math.sqrt(tiles.length)));
  return el('div', { className: 'cover', style: `--cols:${columns}` }, ...tiles);
}

function listsView() {
  const open = (id) => { openId = id; renderWatchlist(); };
  const name = el('input', { placeholder: 'New list name', maxLength: 60, required: true, ariaLabel: 'New list name' });
  const form = el('form', { className: 'toolbar' }, name, el('button', { type: 'submit', className: 'btn solid', textContent: 'Create list' }),
    button('Import film series', () => importFranchise(open), { className: 'btn' }));
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!name.value.trim()) return;
    const { id } = store.createCollection(name.value.trim());
    open(id);
    pickTitles(id);
  };
  const tiles = store.collections().map((c) => el('button', { type: 'button', className: 'tile', onclick: () => open(c.id) },
    cover(c.items), el('strong', { textContent: c.name }), el('span', { textContent: `${c.items.length} title(s)` })));
  return el('div', {}, form, grid(tiles, 'No lists yet.'));
}

function listView(list) {
  const name = el('input', { value: list.name, maxLength: 60, ariaLabel: 'List name' });
  name.onchange = () => { if (name.value.trim()) store.renameCollection(list.id, name.value.trim()); };
  const bar = el('div', { className: 'toolbar' },
    button('Back', () => { openId = null; renderWatchlist(); }, { className: 'btn' }),
    name,
    button('Add titles', () => pickTitles(list.id), { className: 'btn solid' }),
    button('Delete list', () => {
      if (!window.confirm(`Delete "${list.name}"?`)) return;
      openId = null;
      store.deleteCollection(list.id);
    }, { className: 'btn' }));
  const cards = list.items.map((item) => card(item, { actions: [action('Remove from list', () => store.toggleInCollection(list.id, item))] }));
  return el('div', {}, bar, grid(cards, 'Empty list. Use Add titles.'));
}

export function renderWatchlist() {
  const count = (id) => {
    if (id === 'lists') return store.collections().length;
    return id === 'recent' ? recent().length : store.byStatus(id).length;
  };
  $('watch-tabs').replaceChildren(...TABS.map(([id, label]) => button(`${label} ${count(id)}`, () => {
    setTab(id);
    renderWatchlist();
  }, { className: `chip${id === tab ? ' active' : ''}` })));
  const list = openId && store.collection(openId);
  let view;
  if (tab === 'lists') view = list ? listView(list) : listsView();
  else if (tab === 'recent') view = grid(recent().map((i) => card(i)), EMPTY.recent);
  else view = grid(store.byStatus(tab).map(statusCard), EMPTY[tab]);
  $('watch-content').replaceChildren(view);
}
