// Runs the speech model off the main thread so the page stays usable.
const LIBRARY = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.4.0/dist/transformers.min.js';
const MODEL = 'onnx-community/whisper-base';

let model = null;

function load() {
  model ||= import(LIBRARY).then(({ pipeline }) => pipeline('automatic-speech-recognition', MODEL, {
    dtype: 'q8',
    progress_callback: (p) => {
      if (p.status === 'progress' && p.file.endsWith('.onnx')) self.postMessage({ progress: Math.round(p.progress) });
    },
  })).catch((e) => {
    model = null;
    throw e;
  });
  return model;
}

self.onmessage = async ({ data: { id, audio } }) => {
  try {
    const run = await load();
    const { text = '' } = audio ? await run(audio, { language: 'english', task: 'transcribe' }) : {};
    self.postMessage({ id, text });
  } catch (e) {
    self.postMessage({ id, error: String(e?.message || e) });
  }
};
