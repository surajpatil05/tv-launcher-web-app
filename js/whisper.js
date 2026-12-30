// On-device speech to text with Transformers.js. Audio never leaves the browser.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0/dist/transformers.min.js';
const MODEL = 'onnx-community/whisper-base';
const SAMPLE_RATE = 16000;
const MAX_MS = 8000;
const SILENCE_MS = 1500;
const SPEECH_LEVEL = 0.02;

let model = null;

export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder && window.AudioContext);

// The model downloads once and is then served from the browser cache.
export function loadModel(onProgress) {
  model ||= import(LIBRARY).then(({ pipeline }) => pipeline('automatic-speech-recognition', MODEL, {
    dtype: 'q8',
    progress_callback: (p) => {
      if (p.status === 'progress' && p.file.endsWith('.onnx')) onProgress(Math.round(p.progress));
    },
  })).catch((e) => {
    model = null;
    throw e;
  });
  return model;
}

// Records until the speaker pauses, the time limit passes or stop() is called.
export async function record() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const meter = new AudioContext();
  await meter.resume();
  const analyser = meter.createAnalyser();
  meter.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const chunks = [];
  const started = Date.now();
  let lastSpeech = 0;

  const stop = () => { if (recorder.state === 'recording') recorder.stop(); };
  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const level = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length);
    const now = Date.now();
    if (level > SPEECH_LEVEL) lastSpeech = now;
    if (now - started > MAX_MS || (lastSpeech && now - lastSpeech > SILENCE_MS)) stop();
  }, 100);

  const audio = new Promise((resolve, reject) => {
    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = async () => {
      clearInterval(timer);
      stream.getTracks().forEach((track) => track.stop());
      await meter.close();
      const decoder = new AudioContext({ sampleRate: SAMPLE_RATE });
      try {
        const buffer = await decoder.decodeAudioData(await new Blob(chunks, { type: recorder.mimeType }).arrayBuffer());
        resolve(buffer.getChannelData(0));
      } catch (e) {
        reject(e);
      } finally {
        await decoder.close();
      }
    };
  });
  recorder.start();
  return { audio, stop };
}

export async function transcribe(audio) {
  const run = await model;
  const { text = '' } = await run(audio, { language: 'english', task: 'transcribe' });
  // Whisper marks silence with bracketed tags and ends sentences with a full stop.
  return text.replace(/\[[^\]]*\]|\([^)]*\)/g, '').replace(/[.?!]+\s*$/, '').trim();
}
