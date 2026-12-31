// Voice search that runs inside the page, for browsers without a speech service.
// The model is downloaded on first use and kept in the Cache API.
const SOURCE = 'https://raw.githubusercontent.com/dkaraush/tinyasr/c2e03f26442ab2e4b9e14c3919a85eede2f86d84/models/';
const MODEL = `${SOURCE}en-ru-uk.tzf.gz`;
const VAD = `${SOURCE}silero_vad.onnx.gz`;
const CACHE = 'tv-voice-v1';

let worker;
let loading;
let listener = () => {};

export const downloaded = async () => !!(await (await caches.open(CACHE)).match(MODEL));

async function cached(url) {
  const cache = await caches.open(CACHE);
  let response = await cache.match(url);
  if (!response) {
    response = await fetch(url);
    if (!response.ok) throw new Error(`voice model download failed: ${response.status}`);
    await cache.put(url, response.clone());
  }
  return response;
}

async function unzip(url) {
  const response = await cached(url);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

async function engine() {
  const file = async (name) => {
    const response = await fetch(new URL(`../vendor/tinyasr/${name}`, import.meta.url));
    if (!response.ok) throw new Error(`voice engine missing: ${response.status}`);
    return response.arrayBuffer();
  };
  // The relaxed SIMD build is faster where the browser supports it.
  const relaxed = await file('tinyasr-relaxed.wasm');
  return WebAssembly.validate(relaxed) ? relaxed : file('tinyasr.wasm');
}

export function prepare() {
  loading ||= (async () => {
    const [wasm, vad, asr] = await Promise.all([engine(), unzip(VAD), unzip(MODEL)]);
    worker = new Worker(new URL('./asr.worker.js', import.meta.url));
    await new Promise((resolve, reject) => {
      worker.onerror = (e) => reject(new Error(e.message));
      worker.onmessage = ({ data }) => (data.type === 'ready' ? resolve() : reject(new Error(data.message)));
      worker.postMessage({ type: 'load', wasm, vad, asr }, [wasm, vad, asr]);
    });
    worker.onmessage = ({ data }) => listener(data);
  })().catch((e) => {
    loading = null;
    worker?.terminate();
    throw e;
  });
  return loading;
}

// Starts listening and resolves with a function that stops it.
export async function listen({ onText, onEnd }) {
  await prepare();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  let context;
  let closed = false;
  let silence;
  let last = '';

  const close = () => {
    if (closed) return;
    closed = true;
    clearTimeout(silence);
    clearTimeout(limit);
    stream.getTracks().forEach((t) => t.stop());
    context?.close();
  };
  const finish = () => {
    if (closed) return;
    close();
    worker.postMessage({ type: 'stop' });
  };
  const limit = setTimeout(finish, 8000);

  listener = (data) => {
    if (data.type === 'text') {
      if (data.text && data.text !== last) {
        last = data.text;
        onText(data.text);
        clearTimeout(silence);
        silence = setTimeout(finish, 1500);
      }
      if (data.ended && data.text) finish();
    }
    if (data.type === 'done') onEnd(last);
    if (data.type === 'error') {
      close();
      onEnd(last, new Error(data.message));
    }
  };

  try {
    context = new AudioContext();
    await context.audioWorklet.addModule(new URL('./pcm.worklet.js', import.meta.url));
    worker.postMessage({ type: 'start', language: 'en' });
    const node = new AudioWorkletNode(context, 'pcm');
    node.port.onmessage = ({ data }) => {
      if (!closed) worker.postMessage({ type: 'audio', samples: data }, [data.buffer]);
    };
    context.createMediaStreamSource(stream).connect(node);
    await context.resume();
  } catch (e) {
    close();
    throw e;
  }
  return finish;
}
