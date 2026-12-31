// On-device speech to text. Audio never leaves the browser.
const SAMPLE_RATE = 16000;
const MAX_MS = 8000;
const NO_SPEECH_MS = 5000;
const SILENCE_MS = 1200;
const MIN_LEVEL = 0.008;
const TIMEOUT_MS = 120000;

let worker = null;
let nextId = 0;
const pending = new Map();
let onProgress = () => {};

export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext && window.Worker);

// Stops the model at once. The next call starts a fresh worker.
export function cancelTranscription(reason = 'cancelled') {
  worker?.terminate();
  worker = null;
  pending.forEach(({ reject }) => reject(new Error(reason)));
  pending.clear();
}

function ask(audio) {
  if (!worker) {
    worker = new Worker(new URL('./whisper.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.progress !== undefined) return onProgress(data.progress);
      const job = pending.get(data.id);
      pending.delete(data.id);
      if (data.error) job?.reject(new Error(data.error));
      else job?.resolve(data.text);
      return undefined;
    };
    worker.onerror = (e) => cancelTranscription(e.message || 'Voice model could not start');
  }
  const id = ++nextId;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => cancelTranscription('timed out'), TIMEOUT_MS);
    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); },
    });
    worker.postMessage({ id, audio }, audio ? [audio.buffer] : []);
  });
}

export function loadModel(progress) {
  onProgress = progress;
  return ask(null);
}

// Decides when the speaker has finished, relative to the background noise of the room.
export function createEndDetector(started) {
  let floor = Infinity;
  let peak = 0;
  let voiced = 0;
  let last = started;
  return (level, now) => {
    floor = Math.min(floor === Infinity ? level : floor * 1.01, level);
    peak = Math.max(peak, level);
    if (level > Math.max(MIN_LEVEL, Math.min(floor, 0.02) * 3, peak * 0.15)) {
      voiced += 1;
      last = now;
    }
    if (now - started > MAX_MS) return true;
    return voiced >= 2 ? now - last > SILENCE_MS : now - started > NO_SPEECH_MS;
  };
}

export async function record() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const release = () => stream.getTracks().forEach((track) => track.stop());
  try {
    const recorder = new MediaRecorder(stream);
    const meter = new AudioContext();
    await meter.resume();
    const analyser = meter.createAnalyser();
    meter.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const chunks = [];
    const finished = createEndDetector(Date.now());

    const stop = () => { if (recorder.state === 'recording') recorder.stop(); };
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
      if (finished(level, Date.now())) stop();
    }, 100);

    const audio = new Promise((resolve, reject) => {
      recorder.ondataavailable = (e) => chunks.push(e.data);
      recorder.onstop = async () => {
        clearInterval(timer);
        release();
        await meter.close();
        const decoder = new AudioContext({ sampleRate: SAMPLE_RATE });
        try {
          const buffer = await decoder.decodeAudioData(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer());
          resolve(buffer.getChannelData(0).slice());
        } catch (e) {
          reject(e);
        } finally {
          await decoder.close();
        }
      };
    });
    recorder.start();
    return { audio, stop };
  } catch (e) {
    release();
    throw e;
  }
}

export async function transcribe(audio) {
  const text = await ask(audio);
  // Whisper marks silence with bracketed tags and ends sentences with a full stop.
  return text.replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[.?!]+\s*$/, '').trim();
}
