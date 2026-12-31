// Short synthesized tones for remote and keyboard navigation. No audio files.
// Browsers keep audio locked until a key press or click, so the context is made on first use.
import { settings } from './storage.js';

// [from Hz, to Hz, seconds, wave, volume]
const TONES = {
  move: [520, 390, 0.05, 'sine', 0.14],
  select: [330, 660, 0.09, 'triangle', 0.18],
  back: [440, 220, 0.11, 'triangle', 0.16],
  edge: [140, 90, 0.12, 'sine', 0.3],
};
// A held key repeats faster than tones can be told apart.
const GAP_MS = 70;

let context = null;
let last = 0;

export function playSound(name) {
  if (!settings().sounds) return;
  const now = performance.now();
  if (now - last < GAP_MS) return;
  last = now;
  try {
    context ??= new AudioContext();
    if (context.state === 'suspended') context.resume();
    const [from, to, length, type, volume] = TONES[name];
    const start = context.currentTime;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = type;
    tone.frequency.setValueAtTime(from, start);
    tone.frequency.exponentialRampToValueAtTime(to, start + length);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length);
    tone.connect(gain).connect(context.destination);
    tone.start(start);
    tone.stop(start + length + 0.02);
  } catch (e) {
    console.debug('sound failed', e);
  }
}
