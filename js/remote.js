// Arrow keys move focus like a TV remote.
export function enableRemoteKeys() {
  document.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    const current = document.activeElement;
    if (!step || ['INPUT', 'SELECT', 'TEXTAREA'].includes(current.tagName)) return;
    // A TV remote starts with nothing focused, so begin at the first thing on screen.
    if (current === document.body) {
      e.preventDefault();
      (document.querySelector('.slide:not([inert]) .btn') || document.querySelector('.tab'))?.focus();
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
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      best.scrollIntoView({ behavior, block: 'nearest', inline: 'nearest' });
    } else if (scope === document && (dx === 1 || dy === 1)) {
      // Nothing further that way: the shortcuts button is the last stop.
      e.preventDefault();
      document.querySelector('.fab')?.focus({ preventScroll: true });
    }
  });
}
