// On-device speech recognition with tinyasr (WebAssembly). Adapted from the tinyasr web demo (Apache 2.0).
let engine;
let model = 0;
let session = 0;
let words = [];

const bytes = () => new Uint8Array(engine.memory.buffer);

function read(pointer) {
  if (!pointer) return '';
  const memory = bytes();
  let end = pointer;
  while (memory[end]) end++;
  return new TextDecoder().decode(memory.slice(pointer, end));
}

function write(data) {
  const pointer = engine.tinyasr_alloc(data.length);
  bytes().set(data, pointer);
  return [pointer, data.length];
}

const release = ([pointer, length]) => engine.tinyasr_dealloc(pointer, length);

// Runs a call that reports failure through an error buffer.
function checked(call) {
  const error = [engine.tinyasr_alloc(512), 512];
  bytes()[error[0]] = 0;
  const result = call(...error);
  const message = read(error[0]);
  release(error);
  if (!result) throw new Error(message || 'speech recognition could not start');
  return result;
}

const join = (list) => list.reduce((text, w) => text + (text && !w.join ? ' ' : '') + w.text, '');

function report(json) {
  let tail = [];
  let ended = false;
  for (const event of JSON.parse(json)) {
    if (event.type === 'commit') words.push(...event.words);
    if (event.type === 'replace') words = event.words;
    if (event.type === 'partial') tail = [...(event.open || []), ...(event.tail || [])];
    if (event.type === 'eou' && event.p > 0.5) ended = true;
  }
  postMessage({ type: 'text', text: join([...words, ...tail]), ended });
}

function load({ wasm, vad, asr }) {
  const module = new WebAssembly.Module(wasm);
  engine = new WebAssembly.Instance(module, { env: { now: () => performance.now() / 1000 } }).exports;
  const speech = write(new Uint8Array(asr));
  const silence = write(new Uint8Array(vad));
  model = checked((error, size) => engine.tinyasr_load(...speech, ...silence, error, size));
  release(speech);
  release(silence);
}

function start(language) {
  const code = write(new TextEncoder().encode(`${language}\0`));
  words = [];
  session = checked((error, size) =>
    engine.tinyasr_session_new(model, code[0], engine.tinyasr_clock(), 1, 0, error, size));
  release(code);
}

function push(samples) {
  const pointer = engine.tinyasr_alloc(samples.length * 4);
  new Float32Array(engine.memory.buffer, pointer, samples.length).set(samples);
  report(read(engine.tinyasr_session_push(session, pointer, samples.length)));
  engine.tinyasr_dealloc(pointer, samples.length * 4);
}

function stop() {
  if (session) {
    report(read(engine.tinyasr_session_finish(session)));
    engine.tinyasr_session_free(session);
    session = 0;
  }
  postMessage({ type: 'done' });
}

onmessage = ({ data }) => {
  try {
    if (data.type === 'load') {
      load(data);
      postMessage({ type: 'ready' });
    } else if (data.type === 'start') start(data.language);
    else if (data.type === 'audio') { if (session) push(data.samples); }
    else if (data.type === 'stop') stop();
  } catch (e) {
    postMessage({ type: 'error', message: String(e?.message || e) });
  }
};
