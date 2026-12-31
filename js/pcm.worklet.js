// Converts microphone audio to 16 kHz mono in 40 ms pieces. Adapted from tinyasr (Apache 2.0).
class Pcm extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.time = 0;
    this.lastRaw = 0;
    this.lastSmooth = 0;
    this.out = [];
  }

  process(inputs) {
    const channel = inputs[0][0];
    if (!channel) return true;
    const n = channel.length;
    const smooth = new Float32Array(n);
    // A three sample average limits aliasing before the rate is reduced.
    for (let i = 0; i < n; i++) {
      const before = i > 0 ? channel[i - 1] : this.lastRaw;
      const after = i + 1 < n ? channel[i + 1] : channel[i];
      smooth[i] = this.ratio >= 2 ? (before + channel[i] + after) / 3 : channel[i];
    }
    let t = this.time;
    while (t < n - 1) {
      const k = Math.floor(t);
      const a = k < 0 ? this.lastSmooth : smooth[k];
      this.out.push(a + (smooth[k + 1] - a) * (t - k));
      t += this.ratio;
    }
    this.time = t - n;
    this.lastRaw = channel[n - 1];
    this.lastSmooth = smooth[n - 1];
    if (this.out.length >= 640) {
      const piece = Float32Array.from(this.out);
      this.out = [];
      this.port.postMessage(piece, [piece.buffer]);
    }
    return true;
  }
}

registerProcessor('pcm', Pcm);
