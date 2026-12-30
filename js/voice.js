// Voice search. Uses the browser's speech service, or on-device Whisper where that is unavailable.
import { toast } from './ui.js';
import { canRecord, loadModel, record, transcribe } from './whisper.js';

export function enableVoice(mic, input) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  // Brave exposes the API but has no speech service behind it.
  let useNative = !!Recognition && !navigator.brave;
  if (!useNative && !canRecord()) return;
  mic.hidden = false;
  let stop = null;
  let busy = false;

  const fill = (text) => {
    input.value = text;
    input.dispatchEvent(new Event('input'));
  };
  const listening = (on) => {
    mic.classList.toggle('listening', on);
    mic.ariaPressed = String(on);
  };
  const blocked = () => toast('Allow microphone access for this site to use voice search');

  function native() {
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.onresult = (e) => fill([...e.results].map((r) => r[0].transcript).join(''));
    recognition.onerror = (e) => {
      console.warn('speech recognition failed', e.error);
      if (e.error === 'not-allowed') return blocked();
      if (e.error === 'no-speech' || e.error === 'aborted') return toast('No speech heard');
      if (!canRecord()) return toast('Voice search is not available in this browser');
      useNative = false;
      return toast('Switched to on-device voice. Tap the mic again.');
    };
    recognition.onend = () => { stop = null; listening(false); };
    recognition.start();
    stop = () => recognition.stop();
    listening(true);
  }

  async function onDevice() {
    busy = true;
    mic.classList.add('loading');
    try {
      await loadModel((percent) => { input.placeholder = `Downloading voice model ${percent}%`; });
      mic.classList.remove('loading');
      const session = await record();
      stop = session.stop;
      listening(true);
      input.placeholder = 'Listening. Tap the mic to stop.';
      const audio = await session.audio;
      stop = null;
      listening(false);
      input.placeholder = 'Recognising\u2026';
      const text = await transcribe(audio);
      if (text) fill(text);
      else toast('No speech heard');
    } catch (e) {
      console.warn('on-device voice search failed', e);
      if (e.name === 'NotAllowedError') blocked();
      else toast('Voice search failed. Check your connection and try again.');
    } finally {
      busy = false;
      stop = null;
      listening(false);
      mic.classList.remove('loading');
      input.placeholder = 'Search movies and series';
    }
  }

  mic.onclick = () => {
    if (stop) return stop();
    if (busy) return undefined;
    input.value = '';
    input.focus();
    if (!useNative) return onDevice();
    try {
      return native();
    } catch (e) {
      console.warn('voice start failed', e);
      return undefined;
    }
  };
}
