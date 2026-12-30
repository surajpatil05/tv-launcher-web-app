// Muted YouTube preview with an unmute toggle. Only one preview plays at a time.
import { el, button, external } from './ui.js';

const ICONS = { muted: '\ud83d\udd07 Unmute', loud: '\ud83d\udd0a Mute' };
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
  const sound = button(ICONS.muted, (e) => {
    e.stopPropagation();
    muted = !muted;
    frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: muted ? 'mute' : 'unMute', args: [] }),
      'https://www.youtube-nocookie.com');
    sound.textContent = muted ? ICONS.muted : ICONS.loud;
  }, { className: 'sound' });
  return { node: el('div', { className: 'player' }, frame, open), sound };
}

// Lets each surface stop its own video when another one starts.
export const announce = (owner) => document.dispatchEvent(new CustomEvent('playing', { detail: owner }));
export const onOtherPlayer = (owner, stop) => document.addEventListener('playing', (e) => { if (e.detail !== owner) stop(); });
