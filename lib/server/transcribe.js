import { person } from './context';
import { ApiError, keyError } from './errors';
import { isRefusal, lacking, markRefused, openKey } from './keys';

/** Turns speech into text with Whisper on Groq, using the person's own key. It hears Hindi and mixed speech too. */
export async function transcribe(audio, type) {
  const key = await openKey('groq');
  if (!key) throw lacking('groq');
  const form = new FormData();
  const ending = type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : type.includes('wav') ? 'wav' : 'webm';
  form.set('file', new Blob([audio], { type }), `speech.${ending}`);
  form.set('model', 'whisper-large-v3-turbo');
  form.set('response_format', 'json');
  let res;
  try {
    res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${key}` }, body: form, signal: AbortSignal.timeout(60_000) });
  } catch (error) {
    console.error('Whisper unreachable', person().userId, error.name);
    throw new ApiError(502, 'Could not write down what you said. Please try again, or type it.');
  }
  if (res.ok) return ((await res.json()).text ?? '').trim();
  const detail = await res.text();
  if (isRefusal('groq', res.status, detail)) {
    await markRefused('groq');
    throw keyError('groq', 'refused');
  }
  console.error(`Whisper error ${res.status}`, detail.slice(0, 300));
  if (res.status === 429) throw new ApiError(429, 'Your free speech limit is used up for now. You can type instead.');
  throw new ApiError(502, 'Could not write down what you said. Please try again, or type it.');
}
