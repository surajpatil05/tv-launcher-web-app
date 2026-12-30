// Upcoming trailers: one muted preview plays at a time; tapping opens YouTube.
import { settings } from './storage.js';
import { el, external, shelf, section } from './ui.js';
import { announce, onOtherPlayer } from './player.js';

let observer;
let halt = () => {};
onOtherPlayer('trailers', () => halt());

const thumb = (id) => el('img', { src: `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`, alt: '', loading: 'lazy' });

function player(id) {
  const v = encodeURIComponent(id);
  const frame = el('iframe', {
    src: `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&mute=1&controls=0&loop=1&playlist=${v}&playsinline=1&rel=0`,
    allow: 'autoplay; encrypted-media',
    tabIndex: -1,
    title: 'Trailer preview',
  });
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  return frame;
}

export function renderTrailers(host, items) {
  observer?.disconnect();
  if (!items.length) return host.replaceChildren();
  let playing = null;
  let visible = false;

  const play = (tile) => {
    if (playing === tile) return;
    playing?.querySelector('iframe')?.remove();
    playing = tile;
    if (tile && settings().autoplay && !document.querySelector('.preview, .is-playing')) {
      tile.querySelector('.screen').append(player(tile.video));
      announce('trailers');
    }
  };

  halt = () => play(null);

  const tiles = items.map((item) => {
    const screen = el('div', { className: 'screen' }, thumb(item.video));
    const date = item.date ? new Date(`${item.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const tile = external(`https://www.youtube.com/watch?v=${encodeURIComponent(item.video)}`,
      { className: 'trailer', ariaLabel: `Watch trailer: ${item.title}` },
      screen, el('strong', { textContent: item.title }), el('span', { textContent: date }));
    tile.video = item.video;
    tile.onmouseenter = () => play(tile);
    tile.onfocus = () => play(tile);
    return tile;
  });

  const strip = shelf(tiles, 'row trailers');
  host.replaceChildren(section('Upcoming trailers', strip));

  strip.querySelector('.row').addEventListener('scroll', (e) => {
    const left = e.target.getBoundingClientRect().left;
    const first = tiles.find((t) => t.getBoundingClientRect().left >= left - 20);
    if (visible && first) play(first);
  }, { passive: true });

  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    play(visible ? tiles[0] : null);
  }, { threshold: 0.6 });
  observer.observe(strip);
}
