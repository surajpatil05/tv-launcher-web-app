// Eased horizontal paging for arrow clicks. Touch and trackpad scrolling stay native.
const DURATION = 600;
const running = new WeakMap();
// Fast start and a long slow tail, so the row seems to coast.
const ease = (t) => (t === 1 ? 1 : 1 - 2 ** (-8 * t));

// Lands on the start of a tile so a page never begins with a cut-off poster.
function pageTarget(list, direction, from) {
  const origin = list.getBoundingClientRect().left + parseFloat(getComputedStyle(list).paddingLeft) - list.scrollLeft;
  const starts = [...list.children].map((n) => n.getBoundingClientRect().left - origin);
  const goal = from + direction * list.clientWidth * 0.85;
  const fits = starts.filter((x) => (direction > 0 ? x > from + 1 && x <= goal : x < from - 1 && x >= goal));
  const target = fits.length ? (direction > 0 ? Math.max(...fits) : Math.min(...fits)) : goal;
  return Math.max(0, Math.min(target, list.scrollWidth - list.clientWidth));
}

export function glide(list, direction) {
  const previous = running.get(list);
  // Quick repeat clicks stack on the page already being glided to.
  const target = pageTarget(list, direction, previous ? previous.target : list.scrollLeft);
  previous?.stop();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    list.scrollLeft = target;
    return;
  }
  const start = list.scrollLeft;
  const began = performance.now();
  const input = ['wheel', 'pointerdown', 'touchstart'];
  let frame;
  const stop = () => {
    cancelAnimationFrame(frame);
    input.forEach((type) => list.removeEventListener(type, stop));
    running.delete(list);
  };
  const tick = (now) => {
    const t = Math.min(1, Math.max(0, (now - began) / DURATION));
    list.scrollLeft = start + (target - start) * ease(t);
    if (t < 1) frame = requestAnimationFrame(tick);
    else stop();
  };
  // A manual scroll takes over at once.
  input.forEach((type) => list.addEventListener(type, stop, { passive: true }));
  running.set(list, { target, stop });
  frame = requestAnimationFrame(tick);
}
