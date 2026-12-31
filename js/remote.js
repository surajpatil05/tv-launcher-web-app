// Arrow keys move focus like a TV remote.
import { playSound } from './sound.js';

const TYPING = ['INPUT', 'SELECT', 'TEXTAREA'];
// Escape on keyboards; the other names are what some TV browsers send for the remote's Back key.
const BACK_KEYS = ['Escape', 'BrowserBack', 'GoBack'];

// Up or down with nothing to focus still scrolls the page, so it is only an edge once scrolling stops.
function atEnd(dx, dy, scope) {
  if (dx || scope !== document) return true;
  const root = document.documentElement;
  return dy < 0 ? root.scrollTop <= 0 : root.scrollTop + root.clientHeight >= root.scrollHeight - 2;
}

export function enableRemoteKeys() {
  // Some TV browsers turn Back into history navigation with no key event. Stay silent for touch users.
  let usedArrows = false;
  window.addEventListener('popstate', () => { if (usedArrows) playSound('back'); });

  // Capture phase, so the tone is chosen before a handler moves focus or closes a dialog.
  document.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    if (BACK_KEYS.includes(e.key)) playSound('back');
    else if (e.key === 'Enter' && document.activeElement?.matches('button, a[href]')) playSound('select');
  }, true);

  // Taps and mouse clicks. Keyboard activation reports detail 0 and is already handled above.
  document.addEventListener('click', (e) => {
    const target = e.detail > 0 && e.target.closest('button, a[href]');
    if (target) playSound(target.matches('.close') ? 'back' : 'select');
  }, true);

  document.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const current = document.activeElement;
    if (!step || TYPING.includes(current.tagName)) return;
    usedArrows = true;
    // A TV remote starts with nothing focused, so begin at the first thing on screen.
    if (current === document.body) {
      e.preventDefault();
      (document.querySelector('.slide:not([inert]) .btn') || document.querySelector('.tab'))?.focus();
      playSound('move');
      return;
    }
    const from = current.getBoundingClientRect();
    const [dx, dy] = step;
    let best = null;
    let bestScore = Infinity;
    const scope = document.querySelector('dialog[open], .shortcuts.open') || document;
    scope.querySelectorAll('a[href], button:not([tabindex="-1"])').forEach((n) => {
      if (n === current || !n.offsetParent || n.closest('[inert]')) return;
      const r = n.getBoundingClientRect();
      const x = r.left + r.width / 2 - (from.left + from.width / 2);
      const y = r.top + r.height / 2 - (from.top + from.height / 2);
      const forward = dx ? x * dx : y * dy;
      const side = Math.abs(dx ? y : x);
      if (forward <= 1 || (dx && side > from.height / 2)) return;
      const score = forward + side * (dx ? 1 : 0.3);
      if (score < bestScore) { best = n; bestScore = score; }
    });
    if (best) {
      e.preventDefault();
      best.focus({ preventScroll: true });
      playSound('move');
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      best.scrollIntoView({ behavior, block: 'nearest', inline: 'nearest' });
    } else if (scope === document && (dx === 1 || dy === 1)) {
      // Nothing further that way: the shortcuts button is the last stop.
      e.preventDefault();
      const fab = document.querySelector('.fab');
      playSound(fab && fab !== current ? 'move' : 'edge');
      fab?.focus({ preventScroll: true });
    } else if (atEnd(dx, dy, scope)) {
      playSound('edge');
    }
  });
}
