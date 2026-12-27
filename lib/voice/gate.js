// Decides which pieces of microphone sound are worth sending. One piece is 40 ms long.
const BEFORE = 10; // kept from just before speech starts, so the first sound is not cut off
const TAIL = 7; // still sent after the voice stops, so words end cleanly
const END = 28; // about 1.1 s of silence means the person has finished
const LONGEST = 2250; // 90 s, in case a noisy room never goes quiet
const WINDOW = 100;
const QUIETEST = 0.01; // softer sound than this never counts as speech

/**
 * Lets speech through and holds silence back. A short pause for thought sends nothing but keeps the
 * question open; only a longer one ends it. The level that counts as speech follows the room's noise.
 */
export function createGate() {
  let noise = 0.003;
  let speaking = false;
  let held = [];
  let loud = 0;
  let quiet = 0;
  let length = 0;
  let lowest = Infinity;

  /** `aiSpeaking` asks for a clearer voice, so the AI does not interrupt itself through the speakers. */
  return function push(sound, level, aiSpeaking) {
    const threshold = Math.max(QUIETEST, noise * 3) * (aiSpeaking ? 2 : 1);
    held.push(sound);

    if (!speaking) {
      if (held.length > BEFORE) held.shift();
      loud = level > threshold ? loud + 1 : 0;
      if (loud < (aiSpeaking ? 6 : 3)) {
        if (!loud && !aiSpeaking) noise += (level - noise) * 0.05;
        return { send: [] };
      }
      speaking = true;
      quiet = 0;
      length = 0;
      lowest = Infinity;
      const send = held;
      held = [];
      return { started: true, send };
    }

    length += 1;
    // Speech is full of tiny dips. If the level never dips, it is noise, and the threshold rises above it.
    lowest = Math.min(lowest, level);
    if (length % WINDOW === 0) {
      noise = lowest;
      lowest = Infinity;
    }
    quiet = level > threshold * 0.55 ? 0 : quiet + 1;
    if (quiet >= END || length >= LONGEST) {
      speaking = false;
      loud = 0;
      held = held.slice(-BEFORE);
      return { ended: true, send: [] };
    }
    if (quiet > TAIL) {
      if (held.length > BEFORE) held.shift();
      return { send: [] };
    }
    const send = held;
    held = [];
    return { send };
  };
}
