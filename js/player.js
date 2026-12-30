// Muted YouTube preview with an unmute toggle. Only one preview plays at a time.
import { el, button, external } from './ui.js';

const speaker = (detail) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/>${detail}</svg>`;
const STATES = {
  muted: { icon: speaker('<path d="m17 9 5 6M22 9l-5 6"/>'), label: 'Unmute trailer' },
  loud: { icon: speaker('<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'), label: 'Mute trailer' },
};
export const watchUrl = (id) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

export function createPlayer(videoId, title) {
  const v = encodeURIComponent(videoId);
  const frame = el('iframe', {
    src: `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&mute=1&controls=0&loop=1&playlist=${v}&playsinline=1&rel=0&enablejsapi=1`,
    allow: 'autoplay; encrypted-media',
    tabIndex: -1,
    title: 'Trailer preview',
  });
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  // The link covers the iframe, so tapping the video opens YouTube.
  const open = external(watchUrl(videoId), { className: 'video-link', ariaLabel: `Watch trailer on YouTube: ${title}` });
  let muted = true;
  const sound = button('', (e) => {
    e.stopPropagation();
    muted = !muted;
    frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: muted ? 'mute' : 'unMute', args: [] }),
      'https://www.youtube-nocookie.com');
    show();
  }, { className: 'sound' });
  function show() {
    const { icon, label } = STATES[muted ? 'muted' : 'loud'];
    sound.innerHTML = icon;
    sound.ariaLabel = label;
    sound.title = label;
  }
  show();
  return { node: el('div', { className: 'player' }, frame, open), sound };
}

// Lets each surface stop its own video when another one starts.
export const announce = (owner) => document.dispatchEvent(new CustomEvent('playing', { detail: owner }));
export const onOtherPlayer = (owner, stop) => document.addEventListener('playing', (e) => { if (e.detail !== owner) stop(); });
