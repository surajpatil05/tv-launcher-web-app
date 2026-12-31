// Shared DOM building blocks: cards, rows, dialogs, toast.
import { IMG, serviceByLabel } from './config.js';
import * as store from './store.js';
import { addRecent } from './storage.js';
import { glide } from './glide.js';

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
  const head = el('div', { className: 'dialog-head' });
  const node = el('dialog', { className }, head, ...children);
  head.append(button('\u2715', () => node.close(), { className: 'close', ariaLabel: 'Close' }));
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

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const ICONS = {
  heart: svg('<path d="M12 20.3 4.6 13C2.5 10.9 2.5 7.6 4.5 5.6s5.2-2 7.2 0l.3.3.3-.3c2-2 5.2-2 7.2 0s2 5.300-.1 7.400z"/>'),
  eye: svg('<path d="M2 12s3.5-6.500 10-6.500S22 12 22 12s-3.500 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  seen: svg('<path d="m5 12.500 4.500 4.500L19 7.500"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/>'),
};

const iconButton = (name, text, onclick, props = {}) => {
  const node = button('', onclick, { className: `icon ${name}`, ...props });
  node.innerHTML = `${ICONS[name]}<span>${text}</span>`;
  return node;
};

export function paint(node) {
  const status = store.statusOf(node.item);
  const set = (selector, on, label) => {
    const b = node.querySelector(selector);
    // Cards carry only the heart.
    if (!b) return;
    b.ariaPressed = String(on);
    b.title = label;
    b.ariaLabel = `${label}: ${node.item.title}`;
  };
  node.classList.toggle('is-watched', status === 'watched');
  set('.heart', !!status, status === 'queued' ? 'Remove from queue' : 'Add to queue');
  set('.eye', status === 'watching', status === 'watching' ? 'Stop watching' : 'Currently watching');
  set('.seen', status === 'watched', status === 'watched' ? 'Mark as not watched' : 'Mark as watched');
}

export const actionButtons = (item) => [
  iconButton('heart', 'Watchlist', () => toggleQueue(item)),
  iconButton('eye', 'Watching', () => toggleWatching(item)),
  iconButton('seen', 'Watched', () => watched(item)),
];

export const infoButton = (item, onclick) =>
  iconButton('info', 'Details', onclick, { title: 'Details', ariaLabel: `Details: ${item.title}` });

export const showDetails = (item) => openDetails(item);

export const repaint = () => document.querySelectorAll('.card, .preview, .detail-actions').forEach((n) => { if (n.item) paint(n); });

let decorate = () => {};
let peek = () => {};
export const onPeek = (fn) => { peek = fn; };
export const onCard = (fn) => { decorate = fn; };

export function card(item, { actions = [] , service } = {}) {
  let node;
  const open = () => peek(node);
  const art = button('', open, { className: 'art', ariaLabel: `Open ${item.title}` });
  art.append(image(item.poster, 'w342', item.title));
  const title = button(item.title, open, { className: 'title' });
  const meta = [item.mediaType === 'tv' ? 'Series' : 'Movie', item.language?.toUpperCase(), item.date?.slice(0, 4),
    item.rating ? `\u2605 ${item.rating.toFixed(1)}` : ''].filter(Boolean).join(' \u00b7 ');
  node = el('article', { className: 'card' },
    el('div', { className: 'frame' }, art, badges(item, 2),
      el('div', { className: 'icons' }, actionButtons(item)[0])),
    title, el('p', { className: 'meta', textContent: meta }), ...actions);
  node.item = item;
  node.service = service;
  paint(node);
  decorate(node);
  return node;
}

// Frosted glass chevron for the row and banner arrows. The same outline clips the blur and draws the edge,
// at its natural size, so it stays sharp.
const CHEVRON = 'M41.09 4.96L3.09 69.96A8 8 0 0 0 3.09 78.04L41.09 143.04A8 8 0 0 0 54.91 134.96L19.27 74L54.91 13.04A8 8 0 0 0 41.09 4.96Z';

export function chevron() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  const path = document.createElementNS(ns, 'path');
  svg.setAttribute('viewBox', '0 0 58 148');
  svg.setAttribute('aria-hidden', 'true');
  path.setAttribute('d', CHEVRON);
  svg.append(path);
  const glass = el('span', { className: 'glass' });
  glass.style.clipPath = `path('${CHEVRON}')`;
  return [glass, svg];
}

// Horizontal strip with arrow buttons; arrows hide at either end.
// With loadMore, further cards are fetched as the end of the strip gets close.
export function shelf(nodes, className = 'row', loadMore = null) {
  const list = el('div', { className }, ...nodes);
  const step = (d) => glide(list, d);
  const prev = button('', () => step(-1), { className: 'arrow prev', ariaLabel: 'Scroll left', tabIndex: -1 });
  const next = button('', () => step(1), { className: 'arrow next', ariaLabel: 'Scroll right', tabIndex: -1 });
  prev.append(...chevron());
  next.append(...chevron());
  const update = () => {
    prev.hidden = list.scrollLeft < 8;
    next.hidden = list.scrollLeft + list.clientWidth >= list.scrollWidth - 8;
  };
  let loading = false;
  let done = !loadMore;
  const fill = async () => {
    // Two screens ahead, so cards are usually there before they are reached.
    if (done || loading || list.scrollLeft + list.clientWidth * 3 < list.scrollWidth) return;
    loading = true;
    try {
      const more = await loadMore();
      if (more) list.append(...more);
      else done = true;
      update();
    } catch (e) {
      // The next scroll tries the same page again.
      console.debug('loading more failed', e);
    } finally {
      loading = false;
    }
  };
  list.addEventListener('scroll', () => { update(); fill(); }, { passive: true });
  new ResizeObserver(update).observe(list);
  return el('div', { className: 'shelf' }, prev, list, next);
}

export const section = (title, content, subtitle) => el('section', { className: 'block' },
  el('h2', { textContent: title }),
  ...(subtitle ? [el('p', { className: 'block-sub', textContent: subtitle })] : []),
  content);
