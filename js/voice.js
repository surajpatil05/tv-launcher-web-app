// Voice search through the browser's speech service (Google's in Chrome).
// Brave has no such service, so there it runs on the device.
import { toast } from './ui.js';

const ERRORS = {
  'not-allowed': 'Allow microphone access for this site to use voice search',
  'no-speech': 'No speech heard',
  network: 'Voice search could not reach the speech service',
};

function dictationHint() {
  const agent = navigator.userAgent;
  if (/Android|iPhone|iPad/.test(agent)) return 'Tap the mic on your keyboard and speak';
  if (/Windows/.test(agent)) return 'Press Windows + H and speak';
  return 'Turn on your system dictation and speak';
}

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

  let busy = false;

  async function startOnDevice() {
    if (busy) return;
    busy = true;
    try {
      const asr = await import('./asr.js');
      if (!(await asr.downloaded())) {
        toast('Downloading the voice model (about 35 MB, only once)');
        await asr.prepare();
        return toast('Voice search is ready. Press the mic again');
      }
      input.value = '';
      input.focus();
      stop = await asr.listen({
        onText: (text) => {
          input.value = text.replace(/[.,!?]+$/, '');
          input.dispatchEvent(new Event('input'));
        },
        onEnd: (text, error) => {
          stop = null;
          listening(false);
          if (error) console.warn('on-device voice search failed', error);
          if (!text) toast(error ? dictationHint() : ERRORS['no-speech']);
        },
      });
      listening(true);
    } catch (e) {
      console.warn('on-device voice search failed', e);
      input.focus();
      toast(e.name === 'NotAllowedError' ? ERRORS['not-allowed'] : dictationHint());
    } finally {
      busy = false;
    }
  }

  mic.onclick = () => {
    if (stop) return stop();
    // Brave exposes the API but has no speech service behind it.
    if (navigator.brave) return startOnDevice();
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
