// Netflix-style expanded card: trailer, platform button and library actions.
import { trailersFor } from './tmdb.js';
import { settings, addRecent } from './storage.js';
import { el, button, external, services, hrefFor, actionButtons, infoButton, paint, showDetails } from './ui.js';
import { createPlayer, announce, onOtherPlayer } from './player.js';

const DELAY = 550;
let panel = null;
let anchor = null;
let pending = null;
let ticket = 0;

export function closePreview() {
  clearTimeout(pending);
  ticket += 1;
  panel?.remove();
  panel = null;
}

function place(node, anchor) {
  const a = anchor.getBoundingClientRect();
  const width = Math.min(380, window.innerWidth - 16);
  node.style.width = `${width}px`;
  const height = node.offsetHeight;
  const left = Math.min(Math.max(8, a.left + a.width / 2 - width / 2), window.innerWidth - width - 8);
  const top = Math.min(Math.max(8, a.top + a.height / 2 - height / 2), Math.max(8, window.innerHeight - height - 8));
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
}

export async function openPreview(card) {
  closePreview();
  anchor = card;
  const mine = ticket;
  const { item } = card;
  // The platform of the row the card came from is listed first.
  const platforms = [...new Set([card.service, ...services(item)].filter(Boolean))];
  const screen = el('div', { className: 'screen' });
  if (item.backdrop) screen.style.backgroundImage = `url(https://image.tmdb.org/t/p/w780${item.backdrop})`;
  const controls = el('div', { className: 'preview-actions' }, ...actionButtons(item),
    infoButton(item, () => { closePreview(); showDetails(item); }));
  const node = el('div', { className: 'preview' },
    screen,
    el('div', { className: 'preview-body' },
      el('strong', { textContent: item.title }),
      ...(platforms.length ? platforms : [null]).map((s) => external(hrefFor(item, s), { className: 'btn solid', onclick: () => addRecent(item),
        textContent: s ? `Watch on ${s.label}` : 'Find where to watch' })),
      controls),
    button('\u2715', closePreview, { className: 'icon dismiss', ariaLabel: 'Close preview' }));
  node.item = item;
  node.onpointerleave = (e) => { if (e.pointerType === 'mouse') closePreview(); };
  panel = node;
  document.body.append(node);
  paint(node);
  place(node, card);

  const videos = await trailersFor(item).catch((e) => { console.debug('trailer lookup failed', e); return []; });
  if (mine !== ticket) return;
  if (!videos.length) {
    screen.append(el('p', { className: 'no-trailer', textContent: 'No trailer available' }));
    return;
  }
  if (!settings().autoplay) {
    screen.append(button('\u25b6 Play trailer', (e) => { e.currentTarget.remove(); start(videos); }, { className: 'btn solid center' }));
    return;
  }
  start(videos);

  function start(ids) {
    const player = createPlayer(ids, item.title);
    screen.append(player.node, player.sound);
    announce('preview');
  }
}

// Mouse hover or keyboard focus opens the preview; a tap or click on the card opens it at once.
export function attachPreview(card) {
  const later = () => { anchor = card; clearTimeout(pending); pending = setTimeout(() => openPreview(card), DELAY); };
  card.onpointerenter = (e) => { if (e.pointerType === 'mouse') later(); };
  card.onpointerleave = (e) => { if (e.pointerType === 'mouse') clearTimeout(pending); };
  const art = card.querySelector('.art');
  art.addEventListener('focus', () => { if (art.matches(':focus-visible')) later(); });
  art.addEventListener('blur', () => clearTimeout(pending));
}

onOtherPlayer('preview', closePreview);
// A press outside the popup dismisses it.
document.addEventListener('pointerdown', (e) => { if (panel && !panel.contains(e.target)) closePreview(); });
// Only scrolls that move the card count; the auto-advancing carousel must not close it.
window.addEventListener('scroll', (e) => {
  if (anchor && (e.target === document || e.target.contains?.(anchor))) closePreview();
}, { capture: true, passive: true });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePreview(); });
