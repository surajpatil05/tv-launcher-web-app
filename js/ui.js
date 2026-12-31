// Shared DOM building blocks: cards, rows, dialogs, toast.
import { IMG, serviceByLabel } from './config.js';
import * as store from './store.js';
import { addRecent } from './storage.js';

export const $ = (id) => document.getElementById(id);

export function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter(Boolean));
  return node;
}

export const button = (text, onclick, props = {}) => el('button', { type: 'button', textContent: text, onclick, ...props });

export const external = (href, props = {}, ...children) =>
  el('a', { href, target: '_blank', rel: 'noopener noreferrer', ...props }, ...children);

export function image(path, width, alt = '') {
  if (!path) return el('div', { className: 'placeholder', textContent: alt || 'No image' });
  const show = (e) => e.currentTarget.classList.add('loaded');
  return el('img', { className: 'fade', alt, loading: 'lazy', decoding: 'async', onload: show, onerror: show, src: `${IMG}${width}${path}` });
}

export const services = (item) => (item.providers || []).map(serviceByLabel).filter(Boolean);

export function hrefFor(item, service = services(item)[0]) {
  return service ? service.url(item.title)
    : `https://www.google.com/search?q=${encodeURIComponent(`${item.title} watch online India`)}`;
}

export function badges(item, max = Infinity) {
  const found = services(item);
  const more = found.length > max ? el('span', { className: 'badge', textContent: `+${found.length - max}`, title: found.slice(max).map((s) => s.label).join(', ') }) : null;
  return el('span', { className: 'badges' }, ...(found.length
    ? [...found.slice(0, max).map((s) => el('span', { className: `badge ${s.id}`, textContent: s.label })), more]
    : [el('span', { className: 'badge', textContent: 'Availability unknown' })]));
}

let toastTimer;
let openWatchlist = () => {};
export const onToastView = (fn) => { openWatchlist = fn; };

export function toast(message, tab) {
  const host = $('toast');
  const view = tab && button('View', () => {
    host.hidden = true;
    openWatchlist(tab);
  });
  host.replaceChildren(...[el('span', { textContent: message }), view].filter(Boolean));
  host.hidden = false;
  // A popover sits above open dialogs; a plain fixed element would be hidden behind them.
  if (host.showPopover) {
    host.popover = 'manual';
    if (host.matches(':popover-open')) host.hidePopover();
    host.showPopover();
  }
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (host.popover && host.matches(':popover-open')) host.hidePopover();
    host.hidden = true;
  }, 5000);
}

export function dialog(className, ...children) {
  const node = el('dialog', { className }, button('\u2715', () => node.close(), { className: 'close', ariaLabel: 'Close' }), ...children);
  node.onclose = () => node.remove();
  document.body.append(node);
  node.showModal();
  return node;
}

let openDetails = () => {};
export const onDetails = (fn) => { openDetails = fn; };

export function toggleQueue(item) {
  const status = store.statusOf(item);
  // Watching and watched records are never deleted from here.
  if (status === 'watching' || status === 'watched') return toast(`Already in ${status === 'watched' ? 'Watched' : 'Currently watching'}`, status);
  store.setStatus(item, status ? null : 'queued');
  return status ? toast('Removed from queue') : toast(`Queued ${item.title}`, 'queued');
}

export function toggleWatching(item) {
  const on = store.statusOf(item) === 'watching';
  store.setStatus(item, on ? 'queued' : 'watching');
  toast(on ? 'Moved back to Queued' : 'Currently watching', on ? 'queued' : 'watching');
}

function watched(item) {
  if (store.statusOf(item) === 'watched') {
    store.setStatus(item, 'queued');
    return toast('Moved back to Queued', 'queued');
  }
  store.setStatus(item, 'watched');
  return toast('Marked as watched', 'watched');
}

export function paint(node) {
  const status = store.statusOf(node.item);
  const set = (selector, on, text, label) => {
    const b = node.querySelector(selector);
    b.ariaPressed = String(on);
    b.textContent = text;
    b.title = label;
    b.ariaLabel = `${label}: ${node.item.title}`;
  };
  node.classList.toggle('is-watched', status === 'watched');
  set('.heart', !!status, status ? '\u2665' : '\u2661', status === 'queued' ? 'Remove from queue' : 'Add to queue');
  set('.eye', status === 'watching', '\u25c9', status === 'watching' ? 'Stop watching' : 'Currently watching');
  set('.seen', status === 'watched', '\u2713', status === 'watched' ? 'Mark as not watched' : 'Mark as watched');
}

export const actionButtons = (item) => [
  button('', () => toggleQueue(item), { className: 'icon heart' }),
  button('', () => toggleWatching(item), { className: 'icon eye' }),
  button('', () => watched(item), { className: 'icon seen' }),
];

export const showDetails = (item) => openDetails(item);

export const repaint = () => document.querySelectorAll('.card, .preview').forEach((n) => { if (n.item) paint(n); });

let decorate = () => {};
let peek = () => {};
export const onPeek = (fn) => { peek = fn; };
export const onCard = (fn) => { decorate = fn; };

export function card(item, { actions = [], service } = {}) {
  const open = () => addRecent(item);
  const art = external(hrefFor(item, service), { className: 'art', onclick: open }, image(item.poster, 'w342', item.title));
  const title = external(hrefFor(item, service), { className: 'title', textContent: item.title, onclick: open });
  const meta = [item.mediaType === 'tv' ? 'Series' : 'Movie', item.language?.toUpperCase(), item.date?.slice(0, 4),
    item.rating ? `\u2605 ${item.rating.toFixed(1)}` : ''].filter(Boolean).join(' \u00b7 ');
  const node = el('article', { className: 'card' },
    el('div', { className: 'frame' }, art, badges(item, 2),
      el('div', { className: 'icons' }, ...actionButtons(item),
        button('i', () => openDetails(item), { className: 'icon info', title: 'Details', ariaLabel: `Details: ${item.title}` })),
      button('\u25b6', () => peek(node), { className: 'icon peek', ariaLabel: `Preview trailer: ${item.title}` })),
    title, el('p', { className: 'meta', textContent: meta }), ...actions);
  node.item = item;
  node.service = service;
  paint(node);
  decorate(node);
  return node;
}

// Horizontal strip with arrow buttons; arrows hide at either end.
export function shelf(nodes, className = 'row') {
  const list = el('div', { className }, ...nodes);
  const step = (d) => list.scrollBy({ left: d * list.clientWidth * 0.85, behavior: 'smooth' });
  const prev = button('\u2039', () => step(-1), { className: 'arrow prev', ariaLabel: 'Scroll left', tabIndex: -1 });
  const next = button('\u203a', () => step(1), { className: 'arrow next', ariaLabel: 'Scroll right', tabIndex: -1 });
  const update = () => {
    prev.hidden = list.scrollLeft < 8;
    next.hidden = list.scrollLeft + list.clientWidth >= list.scrollWidth - 8;
  };
  list.addEventListener('scroll', update, { passive: true });
  new ResizeObserver(update).observe(list);
  return el('div', { className: 'shelf' }, prev, list, next);
}

export const section = (title, content, subtitle) => el('section', { className: 'block' },
  el('h2', { textContent: title }),
  ...(subtitle ? [el('p', { className: 'block-sub', textContent: subtitle })] : []),
  content);
