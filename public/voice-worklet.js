// Turns the microphone into 40 ms pieces of 16 kHz, 16-bit sound, each with its loudness. Runs off the main thread.
const RATE = 16000;
const SIZE = RATE * 0.04;

class VoiceInput extends AudioWorkletProcessor {
  constructor() {
    super();
    this.step = sampleRate / RATE;
    this.position = 0;
    this.sum = 0;
    this.count = 0;
    this.reset();
  }

  reset() {
    this.samples = new Int16Array(SIZE);
    this.size = 0;
    this.energy = 0;
  }

  process([[channel]]) {
    for (const value of channel ?? []) {
      // Averages the samples that fall into one step, which is enough for speech.
      this.sum += value;
      this.count += 1;
      this.position += 1;
      if (this.position < this.step) continue;
      this.position -= this.step;
      const sample = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = 0;
      this.count = 0;
      this.samples[this.size++] = sample * 32767;
      this.energy += sample * sample;
      if (this.size === SIZE) {
        this.port.postMessage({ sound: this.samples.buffer, level: Math.sqrt(this.energy / SIZE) }, [this.samples.buffer]);
        this.reset();
      }
    }
    return true;
  }
}

registerProcessor('voice-input', VoiceInput);
