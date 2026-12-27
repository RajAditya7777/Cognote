const RATE = 24000; // what Gemini speaks in

/** Plays pieces of speech back to back, can stop at once, and knows how much of it has been heard. */
export function createPlayer(context, onQuiet) {
  const playing = new Set();
  let nextAt = 0;
  let total = 0; // seconds received since the last stop
  const meter = context.createAnalyser();
  meter.fftSize = 512;
  meter.smoothingTimeConstant = 0;
  meter.connect(context.destination);
  const wave = new Float32Array(meter.fftSize);

  return {
    get total() {
      return total;
    },
    get heard() {
      return playing.size ? Math.max(0, total - Math.max(0, nextAt - context.currentTime)) : total;
    },
    /** How loud the voice is right now, from 0 to about 0.3. */
    get level() {
      if (!playing.size) return 0;
      meter.getFloatTimeDomainData(wave);
      return Math.sqrt(wave.reduce((sum, v) => sum + v * v, 0) / wave.length);
    },
    get speaking() {
      return playing.size > 0;
    },
    play(base64) {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
      if (!samples.length) return;
      const buffer = context.createBuffer(1, samples.length, RATE);
      const channel = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i += 1) channel[i] = samples[i] / 32768;

      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(meter);
      // A small head start hides uneven arrival over the network.
      if (nextAt < context.currentTime) nextAt = context.currentTime + 0.08;
      source.start(nextAt);
      nextAt += buffer.duration;
      total += buffer.duration;
      playing.add(source);
      source.onended = () => {
        if (playing.delete(source) && !playing.size) onQuiet();
      };
    },
    stop() {
      const sources = [...playing];
      playing.clear();
      nextAt = 0;
      total = 0;
      sources.forEach((source) => source.stop());
    },
  };
}
