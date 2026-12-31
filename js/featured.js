// Featured carousel: advances every 3 seconds, pauses on hover, focus or hidden tab.
import { IMG } from './config.js';
import { addRecent } from './storage.js';
import { $, el, button, external, services, hrefFor, badges, toast, chevron } from './ui.js';
import { trailersFor } from './tmdb.js';
import { createPlayer, announce, onOtherPlayer } from './player.js';

const INTERVAL = 3000;
let timer;
let playing = null;

function stop() {
  playing?.slide.classList.remove('is-playing');
  playing?.player.node.remove();
  playing?.player.sound.remove();
  playing = null;
}
onOtherPlayer('featured', stop);

async function play(slide, item) {
  const videos = await trailersFor(item).catch((e) => { console.debug('trailer lookup failed', e); return []; });
  if (!videos.length) return toast('No trailer available');
  announce('featured');
  stop();
  const player = createPlayer(videos, item.title);
  playing = { slide, player };
  slide.classList.add('is-playing');
  slide.append(player.node, player.sound);
  return undefined;
}

export function renderFeatured(items) {
  clearInterval(timer);
  stop();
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
      el('div', { className: 'slide-actions' },
        external(hrefFor(item), { className: 'btn solid', onclick: () => addRecent(item),
          textContent: service ? `Watch on ${service.label}` : 'Find where to watch' }),
        button('\u25b6 Play trailer', () => (playing?.slide === slide ? stop() : play(slide, item)), { className: 'btn glass' })));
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
    stop();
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

  const prev = button('', () => go(index - 1), { className: 'hero-arrow prev', ariaLabel: 'Previous' });
  const next = button('', () => go(index + 1), { className: 'hero-arrow next', ariaLabel: 'Next' });
  prev.append(...chevron());
  next.append(...chevron());
  host.replaceChildren(track, dots, el('div', { className: 'hero-nav' }, prev, next));
  mark();

  const still = window.matchMedia('(prefers-reduced-motion: reduce)');
  timer = setInterval(() => {
    const busy = playing || document.querySelector('.preview') || document.hidden || still.matches || !host.offsetParent || document.querySelector('dialog[open]')
      || host.matches(':hover') || host.matches(':focus-within');
    if (!busy) go(index + 1);
  }, INTERVAL);
}
