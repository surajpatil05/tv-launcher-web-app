// Muted YouTube preview built on the official IFrame Player API. Only one preview plays at a time.
import { el, button, external } from './ui.js';

const speaker = (detail) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/>${detail}</svg>`;
const STATES = {
  muted: { icon: speaker('<path d="m17 9 5 6M22 9l-5 6"/>'), label: 'Unmute trailer' },
  loud: { icon: speaker('<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>'), label: 'Mute trailer' },
};
const START_TIMEOUT = 8000;

export const watchUrl = (id) => `https://www.youtube.com/watch?v=${encodeURIComponent(id)}`;

let api = null;

function loadApi() {
  api ||= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = el('script', { src: 'https://www.youtube.com/iframe_api' });
    script.onerror = () => {
      script.remove();
      api = null;
      reject(new Error('YouTube is blocked in this browser.'));
    };
    document.head.append(script);
    return undefined;
  });
  return api;
}

// videos: one id or a ranked list; the next id is tried when YouTube refuses to embed one.
export function createPlayer(videos, title, { link = true } = {}) {
  const queue = [videos].flat();
  const mount = el('div');
  const status = el('p', { className: 'player-status', hidden: true });
  const open = link ? external(watchUrl(queue[0]), { className: 'video-link', ariaLabel: `Watch trailer on YouTube: ${title}` }) : null;
  const node = el('div', { className: 'player' }, mount, open, status);
  let player = null;
  let muted = true;
  let started = false;
  let index = 0;
  let watchdog;

  const sound = button('', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!player?.mute) return;
    muted = !muted;
    if (muted) player.mute();
    else player.unMute();
    show();
  }, { className: 'sound', hidden: true });

  function show() {
    const { icon, label } = STATES[muted ? 'muted' : 'loud'];
    sound.innerHTML = icon;
    sound.ariaLabel = label;
    sound.title = label;
  }

  function fail(message, detail) {
    console.warn('trailer not playing:', message, detail ?? '');
    clearTimeout(watchdog);
    status.textContent = message;
    status.hidden = false;
  }

  function watch() {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => {
      if (node.isConnected && !started) fail('Trailer did not start. Tap to open it on YouTube.');
    }, START_TIMEOUT);
  }

  function start(YT) {
    if (!node.isConnected) return;
    watch();
    player = new YT.Player(mount, {
      host: 'https://www.youtube-nocookie.com',
      videoId: queue[0],
      playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, origin: window.location.origin },
      events: {
        onReady: ({ target }) => {
          target.getIframe().title = 'Trailer preview';
          target.mute();
          target.playVideo();
        },
        onStateChange: ({ data, target }) => {
          if (data === YT.PlayerState.PLAYING) {
            started = true;
            clearTimeout(watchdog);
            status.hidden = true;
            sound.hidden = false;
          }
          if (data === YT.PlayerState.ENDED) target.playVideo();
        },
        onError: ({ data, target }) => {
          index += 1;
          if (index >= queue.length) return fail('This trailer cannot play here. Tap to open it on YouTube.', data);
          console.debug('trailer refused, trying the next one', data);
          if (open) open.href = watchUrl(queue[index]);
          watch();
          return target.loadVideoById(queue[index]);
        },
        // The browser needs a real tap inside the video, so the covering link steps aside.
        onAutoplayBlocked: () => {
          node.classList.add('needs-tap');
          fail('Autoplay is blocked. Tap the video to play.');
        },
      },
    });
  }

  show();
  loadApi().then(start).catch((e) => fail(e.message, e));
  return { node, sound };
}

// Lets each surface stop its own video when another one starts.
export const announce = (owner) => document.dispatchEvent(new CustomEvent('playing', { detail: owner }));
export const onOtherPlayer = (owner, stop) => document.addEventListener('playing', (e) => { if (e.detail !== owner) stop(); });
