// Voice search. Uses the browser's speech service, or on-device Whisper where that is unavailable.
import { toast } from './ui.js';
import { canRecord, cancelTranscription, loadModel, record, transcribe } from './whisper.js';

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
    let silence;
    let killer;
    // Some browsers never end on their own, so the session is closed after a pause.
    const finish = () => {
      recognition.stop();
      killer ||= setTimeout(() => recognition.abort(), 1500);
    };
    const limit = setTimeout(finish, 8000);
    recognition.onresult = (e) => {
      fill([...e.results].map((r) => r[0].transcript).join(''));
      clearTimeout(silence);
      silence = setTimeout(finish, 1200);
    };
    recognition.onerror = (e) => {
      console.warn('speech recognition failed', e.error);
      if (e.error === 'not-allowed') return blocked();
      if (e.error === 'no-speech') return toast('No speech heard');
      if (e.error === 'aborted') return undefined;
      if (!canRecord()) return toast('Voice search is not available in this browser');
      useNative = false;
      return toast('Switched to on-device voice. Tap the mic again.');
    };
    recognition.onend = () => {
      [silence, killer, limit].forEach(clearTimeout);
      stop = null;
      listening(false);
    };
    recognition.start();
    stop = finish;
    listening(true);
  }

  async function onDevice() {
    busy = true;
    try {
      // Recording starts at once while the model loads alongside it.
      const session = await record();
      stop = session.stop;
      listening(true);
      input.placeholder = 'Listening\u2026';
      const ready = loadModel((percent) => { input.placeholder = `Downloading voice model ${percent}%`; });
      ready.catch(() => {});
      const audio = await session.audio;
      stop = null;
      listening(false);
      mic.classList.add('loading');
      await ready;
      input.placeholder = 'Recognising\u2026';
      const text = await transcribe(audio);
      if (text) fill(text);
      else toast('No speech heard');
    } catch (e) {
      console.warn('on-device voice search failed', e);
      if (e.name === 'NotAllowedError') blocked();
      else if (e.message !== 'cancelled') toast('Voice search failed. Check your connection and try again.');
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
    if (busy) return cancelTranscription();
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
