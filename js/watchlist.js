import * as store from './store.js';
import { recent } from './storage.js';
import { hasNewEpisode } from './tmdb.js';
import { pickTitles, importFranchise } from './picker.js';
import { $, el, button, card, image, shelf, section } from './ui.js';

const TABS = [
  ['queued', 'Queued', '\u2665'],
  ['watching', 'Watching', '\u25c9'],
  ['watched', 'Watched', '\u2713'],
  ['lists', 'Lists', '\u25a6'],
  ['recent', 'Recent', '\u21ba'],
];
const EMPTY = {
  queued: ['Your queue is empty', 'Tap the heart on any poster to save it.'],
  watching: ['Nothing in progress', 'Mark a title as Currently watching to see it here.'],
  watched: ['Nothing watched yet', 'Titles you mark as watched collect here.'],
  lists: ['No lists yet', 'Group a film series or make your own collection.'],
  recent: ['Nothing opened yet', 'Titles you open appear here.'],
};
let tab = 'queued';
let openId = null;
let browse = () => {};

export const onBrowse = (fn) => { browse = fn; };

export function setTab(next) {
  tab = next;
  openId = null;
}

function emptyState(id) {
  const [title, hint] = EMPTY[id];
  const icon = TABS.find(([t]) => t === id)[2];
  return el('div', { className: 'empty-state' },
    el('span', { className: 'empty-icon', textContent: icon }),
    el('strong', { textContent: title }),
    el('p', { textContent: hint }),
    id === 'lists' ? null : button('Browse titles', () => browse(), { className: 'btn solid' }));
}

const grid = (nodes, id) => (nodes.length ? el('div', { className: 'grid' }, ...nodes) : emptyState(id));
const action = (text, onclick, props) => button(text, onclick, { className: 'small', ...props });

function addToList(item) {
  if (!store.collections().length) return null;
  const select = el('select', { ariaLabel: `Add ${item.title} to a list` },
    el('option', { value: '', textContent: '+ Add to list' }),
    ...store.collections().map((c) => el('option', { value: c.id, textContent: c.name })));
  select.onchange = () => {
    if (select.value && !store.inCollection(select.value, item)) store.toggleInCollection(select.value, item);
    select.value = '';
  };
  return select;
}

const row = (...buttons) => el('div', { className: 'card-row' }, ...buttons);

function statusCard(item) {
  const watchedButton = () => action('\u2713 Watched', () => store.setStatus(item, 'watched'), { className: 'small primary' });
  const actions = tab === 'queued' ? [
    watchedButton(),
    row(action(item.upNext ? '\u2605 Up next' : '\u2606 Up next', () => store.toggleUpNext(item), { ariaPressed: String(!!item.upNext) }),
      action('Unqueue', () => store.setStatus(item, null))),
  ] : tab === 'watching' ? [
    watchedButton(),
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

function queuedView() {
  const items = store.byStatus('queued');
  const next = items.filter((i) => i.upNext);
  const rest = items.filter((i) => !i.upNext);
  if (!next.length) return grid(rest.map(statusCard), 'queued');
  return el('div', {},
    section('Up next', shelf(next.map(statusCard))),
    rest.length ? section('Also queued', grid(rest.map(statusCard), 'queued')) : null);
}

function cover(items) {
  if (!items.length) return el('div', { className: 'cover' }, el('div', { className: 'placeholder', textContent: 'Empty list' }));
  const shown = items.length > 9 ? items.slice(0, 8) : items;
  const tiles = shown.map((i) => image(i.poster, 'w154', i.title));
  if (items.length > 9) tiles.push(el('div', { className: 'placeholder', textContent: `+${items.length - 8}` }));
  const columns = Math.max(1, Math.ceil(Math.sqrt(tiles.length)));
  return el('div', { className: 'cover', style: `--cols:${columns}` }, ...tiles);
}

function listsView() {
  const open = (id) => { openId = id; renderWatchlist(); };
  const name = el('input', { placeholder: 'New list name', maxLength: 60, required: true, ariaLabel: 'New list name' });
  const form = el('form', { className: 'panel' }, name, el('button', { type: 'submit', className: 'btn solid', textContent: 'Create list' }),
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
  return el('div', {}, form, grid(tiles, 'lists'));
}

function listView(list) {
  const name = el('input', { value: list.name, maxLength: 60, ariaLabel: 'List name' });
  name.onchange = () => { if (name.value.trim()) store.renameCollection(list.id, name.value.trim()); };
  const bar = el('div', { className: 'panel' },
    button('Back', () => { openId = null; renderWatchlist(); }, { className: 'btn' }),
    name,
    button('Add titles', () => pickTitles(list.id), { className: 'btn solid' }),
    button('Delete list', () => {
      if (!window.confirm(`Delete "${list.name}"?`)) return;
      openId = null;
      store.deleteCollection(list.id);
    }, { className: 'btn danger' }));
  const cards = list.items.map((item) => card(item, { actions: [action('Remove from list', () => store.toggleInCollection(list.id, item))] }));
  return el('div', {}, bar, cards.length ? el('div', { className: 'grid' }, ...cards)
    : el('p', { className: 'empty', textContent: 'Empty list. Use Add titles.' }));
}

export function renderWatchlist() {
  const count = (id) => {
    if (id === 'lists') return store.collections().length;
    return id === 'recent' ? recent().length : store.byStatus(id).length;
  };
  $('watch-tabs').replaceChildren(...TABS.map(([id, label, icon]) => el('button', {
    type: 'button',
    className: `segment${id === tab ? ' active' : ''}`,
    ariaPressed: String(id === tab),
    onclick: () => { setTab(id); renderWatchlist(); },
  }, el('span', { textContent: icon }), el('span', { textContent: label }), el('b', { textContent: String(count(id)) }))));
  $('watch-summary').textContent = `${count('queued')} queued \u00b7 ${count('watched')} watched \u00b7 ${count('lists')} list(s)`;
  const list = openId && store.collection(openId);
  let view;
  if (tab === 'lists') view = list ? listView(list) : listsView();
  else if (tab === 'queued') view = queuedView();
  else if (tab === 'recent') view = grid(recent().map((i) => card(i)), 'recent');
  else view = grid(store.byStatus(tab).map(statusCard), tab);
  $('watch-content').replaceChildren(view);
}
