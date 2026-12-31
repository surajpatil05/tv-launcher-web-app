// Coasting page scroll for mouse wheels (Lenis, MIT, vendored). Touch screens keep native momentum.
import Lenis from '../vendor/lenis/lenis.mjs';

let lenis = null;

export function enableMomentum() {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  lenis = new Lenis({
    autoRaf: true,
    lerp: 0.08,
    // Overlays scroll on their own.
    prevent: (node) => node.matches?.('dialog, .preview, .suggestions'),
    // Sideways swipes stay native for the rows, and ctrl+wheel still zooms.
    virtualScroll: ({ deltaX, deltaY, event }) => !event.ctrlKey && Math.abs(deltaY) > Math.abs(deltaX),
  });
  console.debug('momentum scrolling on');
}

// Jumps to the top and drops any scroll still in flight.
export function toTop() {
  if (lenis) lenis.scrollTo(0, { immediate: true, force: true });
  else window.scrollTo(0, 0);
}
