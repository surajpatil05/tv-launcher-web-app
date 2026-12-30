// Featured carousel: advances every 3 seconds, pauses on hover, focus or hidden tab.
import { IMG } from './config.js';
import { addRecent } from './storage.js';
import { $, el, button, external, services, hrefFor, badges } from './ui.js';

const INTERVAL = 3000;
let timer;

export function renderFeatured(items) {
  clearInterval(timer);
  const host = $('featured');
  host.hidden = !items.length;
  if (!items.length) return host.replaceChildren();

  let index = 0;
  const track = el('div', { className: 'track' }, ...items.map((item) => {
    const service = services(item)[0];
    const slide = el('div', { className: 'slide' },
      el('p', { className: 'eyebrow', textContent: 'FEATURED FOR YOU' }),
      el('h2', { textContent: item.title }),
      badges(item),
      el('p', { className: 'overview', textContent: item.overview }),
      external(hrefFor(item), { className: 'btn solid', onclick: () => addRecent(item),
        textContent: service ? `Watch on ${service.label}` : 'Find where to watch' }));
    slide.style.backgroundImage = `linear-gradient(90deg,rgba(5,7,12,.95),rgba(5,7,12,.2)),url(${IMG}w1280${item.backdrop})`;
    return slide;
  }));

  const dots = el('div', { className: 'dots' }, ...items.map((item, i) =>
    button('', () => go(i), { ariaLabel: `Show ${item.title}` })));

  function mark() {
    [...dots.children].forEach((d, i) => d.classList.toggle('active', i === index));
    [...track.children].forEach((s, i) => { s.inert = i !== index; });
  }
  function go(i) {
    index = (i + items.length) % items.length;
    track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
    mark();
  }

  // Keeps dots in step with swipes.
  let settle;
  track.addEventListener('scroll', () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      index = Math.round(track.scrollLeft / track.clientWidth) || 0;
      mark();
    }, 120);
  }, { passive: true });

  host.replaceChildren(track,
    button('\u2039', () => go(index - 1), { className: 'arrow prev', ariaLabel: 'Previous' }),
    button('\u203a', () => go(index + 1), { className: 'arrow next', ariaLabel: 'Next' }),
    dots);
  mark();

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  timer = setInterval(() => {
    const busy = document.hidden || still.matches || !host.offsetParent || document.querySelector('dialog[open]')
      || host.matches(':hover') || host.matches(':focus-within');
    if (!busy) go(index + 1);
  }, INTERVAL);
}
