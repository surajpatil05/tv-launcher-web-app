// Upcoming trailers: one muted preview plays at a time; tapping opens YouTube.
import { settings } from './storage.js';
import { el, external, shelf, section } from './ui.js';
import { createPlayer, announce, onOtherPlayer } from './player.js';

let observer;
let halt = () => {};
onOtherPlayer('trailers', () => halt());

const thumb = (id) => el('img', { src: `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`, alt: '', loading: 'lazy' });

export function renderTrailers(host, items) {
  observer?.disconnect();
  if (!items.length) return host.replaceChildren();
  let playing = null;
  let visible = false;

  const play = (tile) => {
    if (playing === tile) return;
    playing?.querySelectorAll('.player, .sound').forEach((n) => n.remove());
    playing = tile;
    if (tile && settings().autoplay && !document.querySelector('.preview, .is-playing')) {
      const player = createPlayer(tile.video, tile.name, { link: false });
      // The overlay link stays above the video so a tap still opens YouTube.
      tile.querySelector('.open').before(player.node);
      tile.querySelector('.screen').append(player.sound);
      announce('trailers');
    }
  };

  halt = () => play(null);

  const tiles = items.map((item) => {
    const screen = el('div', { className: 'screen' }, thumb(item.video));
    const date = item.date ? new Date(`${item.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const url = `https://www.youtube.com/watch?v=${encodeURIComponent(item.video)}`;
    screen.append(external(url, { className: 'open', ariaLabel: `Watch trailer: ${item.title}` }));
    const tile = el('div', { className: 'trailer' }, screen,
      external(url, { className: 'title', textContent: item.title }), el('span', { textContent: date }));
    tile.name = item.title;
    tile.video = item.video;
    tile.onmouseenter = () => play(tile);
    tile.onfocusin = () => play(tile);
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
