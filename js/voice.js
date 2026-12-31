// Voice search through the browser's speech service (Google's in Chrome).
import { toast } from './ui.js';

const ERRORS = {
  'not-allowed': 'Allow microphone access for this site to use voice search',
  'no-speech': 'No speech heard',
  network: 'Voice search could not reach the speech service',
};

export function enableVoice(mic, input) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return;
  mic.hidden = false;
  let stop = null;

  const listening = (on) => {
    mic.classList.toggle('listening', on);
    mic.ariaPressed = String(on);
  };

  function start() {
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
      input.value = [...e.results].map((r) => r[0].transcript).join('');
      input.dispatchEvent(new Event('input'));
      clearTimeout(silence);
      silence = setTimeout(finish, 1200);
    };
    recognition.onerror = (e) => {
      console.warn('speech recognition failed', e.error);
      if (e.error !== 'aborted') toast(ERRORS[e.error] || 'Voice search failed. Try again.');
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

  mic.onclick = () => {
    if (stop) return stop();
    // Brave exposes the API but has no speech service behind it.
    if (navigator.brave) return toast('Brave blocks voice search. Use Chrome, Edge or Safari, or type.');
    input.value = '';
    input.focus();
    try {
      return start();
    } catch (e) {
      console.warn('voice start failed', e);
      return toast('Voice search failed. Try again.');
    }
  };
}
