import { ApiError } from './api';
import { prisma } from './prisma';

const PROVIDERS = {
  groq: {
    url: process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1',
    key: process.env.GROQ_API_KEY,
  },
  // Optional: skipped when there is no key.
  gemini: {
    url: process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai',
    key: process.env.GEMINI_API_KEY,
  },
};

const GPT_OSS_120B = { id: 'openai/gpt-oss-120b', provider: 'groq', options: { reasoning_effort: 'low' } };
const QWEN = { id: 'qwen/qwen3.8-27b', provider: 'groq', options: { reasoning_effort: 'none' } };
const GEMINI = {
  // Chosen for speed: the larger free Flash models often take over 15 seconds or are overloaded.
  id: 'gemini-3.5-flash-lite',
  provider: 'gemini',
  options: { reasoning_effort: 'low' },
  extraTokens: 1000, // its thinking cannot be turned off and counts as output
};
const GPT_OSS_20B = { id: 'openai/gpt-oss-20b', provider: 'groq', options: { reasoning_effort: 'low' } };

// Best first. Every model has its own free limit; the weakest one is the last resort.
const MODELS = [GPT_OSS_120B, QWEN, GEMINI, GPT_OSS_20B];
// For tiny helper requests, so the better models keep their quota for answers.
const FASTEST_FIRST = [GPT_OSS_20B, QWEN, GPT_OSS_120B, GEMINI];

const FAILURE_REST_SECONDS = 60;

function waitText(seconds) {
  if (seconds < 90) return `${Math.max(1, Math.ceil(seconds))} seconds`;
  if (seconds < 5400) return `${Math.ceil(seconds / 60)} minutes`;
  return `${Math.ceil(seconds / 3600)} hours`;
}

function secondsUntilMidnightPacific() {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', timeStyle: 'medium' }).format();
  const [h, m, s] = time.split(':').map(Number);
  return 86400 - (h * 3600 + m * 60 + s);
}

/** How long a model that reported its limit should be left alone. */
function restSeconds(res, detail) {
  const header = Number(res.headers.get('retry-after'));
  if (header) return header;
  // Gemini sends no header, and its daily quota returns at midnight Pacific time.
  if (/quota_exceeded|PerDay/.test(detail)) return secondsUntilMidnightPacific();
  return Number(detail.match(/"retryDelay"\s*:\s*"([\d.]+)s"/)?.[1]) || 60;
}

async function rest(model, seconds) {
  const until = new Date(Date.now() + seconds * 1000);
  await prisma.modelCooldown.upsert({ where: { model }, update: { until }, create: { model, until } });
}

/**
 * Sends the request to the first model that is free, moving on when one hits its limit or fails.
 * A model that hit its limit is skipped until it is available again. One that is down or too slow
 * is skipped for a minute, so that not every request has to wait for it.
 */
async function request({ maxTokens, json, ...body }, { signal, fast = false } = {}) {
  const models = (fast ? FASTEST_FIRST : MODELS).filter((m) => PROVIDERS[m.provider].key);
  if (!models.length) throw new ApiError(503, 'AI is not set up yet: GROQ_API_KEY is missing');

  const cooldowns = await prisma.modelCooldown.findMany({
    where: { model: { in: models.map((m) => m.id) }, until: { gt: new Date() } },
  });
  const resting = new Set(cooldowns.map((c) => c.model));
  const waits = cooldowns.map((c) => (c.until - Date.now()) / 1000);
  const rejected = new Set(); // providers that refused our key
  let failed = false;

  for (const { id, provider, options, extraTokens = 0 } of models) {
    if (resting.has(id) || rejected.has(provider)) continue;
    const { url, key } = PROVIDERS[provider];
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(new Error('Too slow')), fast ? 10000 : body.stream ? 15000 : 40000);
    let res;
    let detail;
    try {
      res = await fetch(`${url}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          ...options,
          model: id,
          max_completion_tokens: maxTokens + extraTokens,
          ...(json && { response_format: { type: 'json_object' } }),
        }),
        signal: AbortSignal.any([patience.signal, AbortSignal.timeout(90000), ...(signal ? [signal] : [])]),
      });
      if (res.ok) return res;
      detail = await res.text();
    } catch (error) {
      if (signal?.aborted) throw error;
      console.error(`${id} unreachable`, error);
      await rest(id, FAILURE_REST_SECONDS);
      failed = true;
      continue;
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) {
      const seconds = restSeconds(res, detail);
      waits.push(seconds);
      await rest(id, seconds);
      console.warn(`${id} limit reached, resting ${Math.ceil(seconds)}s`);
    } else if (res.status === 401 || res.status === 403 || detail.includes('API_KEY_INVALID')) {
      rejected.add(provider);
      console.error(`${provider} rejected its API key`);
    } else {
      console.error(`${id} error ${res.status}`, detail);
      if (res.status >= 500) await rest(id, FAILURE_REST_SECONDS);
      failed = true;
    }
  }
  if (rejected.has('groq')) throw new ApiError(503, 'AI is not set up correctly: the Groq key was rejected');
  if (failed || !waits.length) throw new ApiError(502, 'The AI service is having trouble. Please try again.');
  const retryIn = Math.min(...waits);
  throw Object.assign(new ApiError(429, `The AI is busy right now. Try again in ${waitText(retryIn)}.`), { retryIn });
}

export async function complete(messages, { maxTokens = 2500, json = false, fast = false, signal } = {}) {
  const res = await request({ messages, maxTokens, json }, { fast, signal });
  const text = (await res.json()).choices?.[0]?.message?.content;
  if (!text) throw new ApiError(502, 'The AI returned an empty answer. Please try again.');
  return text;
}

/** Resolves once a model has accepted the request, then yields the answer piece by piece. */
export async function streamCompletion(messages, { maxTokens = 2000, signal } = {}) {
  const res = await request({ messages, maxTokens, stream: true }, { signal });
  return readEvents(res.body);
}

async function* readEvents(body) {
  let buffer = '';
  for await (const part of body.pipeThrough(new TextDecoderStream())) {
    buffer += part;
    const lines = buffer.split('\n');
    buffer = lines.pop();
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      const event = JSON.parse(data);
      if (event.error) throw new Error(`AI stream error: ${JSON.stringify(event.error)}`);
      const text = event.choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
  throw new Error('AI stream ended early');
}
