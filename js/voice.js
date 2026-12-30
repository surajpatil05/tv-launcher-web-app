// Voice search through the Web Speech API. Not every browser provides a working service.
import { toast } from './ui.js';

export function enableVoice(mic, input) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Recognition) return;
  mic.hidden = false;
  let active = null;

  mic.onclick = () => {
    if (active) return active.stop();
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = true;
    recognition.onresult = (e) => {
      input.value = [...e.results].map((r) => r[0].transcript).join('');
      input.dispatchEvent(new Event('input'));
    };
    recognition.onerror = (e) => {
      console.debug('voice search failed', e.error);
      toast(e.error === 'not-allowed' ? 'Microphone permission is blocked'
        : 'Voice search is not available in this browser. Use your keyboard mic.');
    };
    recognition.onend = () => {
      active = null;
      mic.classList.remove('listening');
      mic.ariaPressed = 'false';
    };
    input.focus();
    try {
      recognition.start();
      active = recognition;
      mic.classList.add('listening');
      mic.ariaPressed = 'true';
    } catch (e) {
      console.debug('voice start failed', e);
    }
    return undefined;
  };
}
