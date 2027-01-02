import { person } from './context';
import { ApiError, keyError } from './errors';
import { isRefusal, lacking, markRefused, openKey } from './keys';
import { prisma } from './prisma';
import { noteUse, secondsUntilMidnightPacific } from './usage';

// Every request uses the person's own keys, never one of ours. A provider without a key is skipped.
const PROVIDERS = {
  groq: 'https://api.groq.com/openai/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
};

const GPT_OSS_120B = { id: 'openai/gpt-oss-120b', name: 'GPT-OSS 120B', provider: 'groq', options: { reasoning_effort: 'low' } };
const QWEN = { id: 'qwen/qwen3.8-27b', name: 'Qwen 3.8', provider: 'groq', options: { reasoning_effort: 'none' } };
const GEMINI = {
  // Chosen for speed: the larger free Flash models often take over 15 seconds or are overloaded.
  id: 'gemini-3.5-flash-lite',
  name: 'Gemini Flash-Lite',
  provider: 'gemini',
  options: { reasoning_effort: 'low' },
  extraTokens: 1000, // its thinking cannot be turned off and counts as output
};
const GPT_OSS_20B = { id: 'openai/gpt-oss-20b', name: 'GPT-OSS 20B', provider: 'groq', options: { reasoning_effort: 'low' } };

// Best first. Every model has its own free limit; the weakest one is the last resort.
export const MODELS = [GPT_OSS_120B, QWEN, GEMINI, GPT_OSS_20B];
// For tiny helper requests, so the better models keep their quota for answers.
const FASTEST_FIRST = [GPT_OSS_20B, QWEN, GPT_OSS_120B, GEMINI];

// For lessons: only Gemini's free limit has room for whole notes and a long answer.
const ROOMIEST_FIRST = [GEMINI, GPT_OSS_120B, QWEN, GPT_OSS_20B];

const FAILURE_REST_SECONDS = 60;

function waitText(seconds) {
  if (seconds < 90) return `${Math.max(1, Math.ceil(seconds))} seconds`;
  if (seconds < 5400) return `${Math.ceil(seconds / 60)} minutes`;
  return `${Math.ceil(seconds / 3600)} hours`;
}

/** How long a model that reported its limit should be left alone. */
function restSeconds(res, detail) {
  const header = Number(res.headers.get('retry-after'));
  if (header) return header;
  // Gemini sends no header, and its daily quota returns at midnight Pacific time.
  if (/quota_exceeded|PerDay/.test(detail)) return secondsUntilMidnightPacific();
  return Number(detail.match(/"retryDelay"\s*:\s*"([\d.]+)s"/)?.[1]) || 60;
}

// Limits belong to a key, so one person's busy model stays free for everyone else.
const cooldownId = (model) => `${person().userId}:${model}`;

async function rest(id, seconds) {
  const model = cooldownId(id);
  const until = new Date(Date.now() + seconds * 1000);
  if (Math.random() < 0.02) await prisma.modelCooldown.deleteMany({ where: { until: { lt: new Date() } } });
  await prisma.modelCooldown.upsert({ where: { model }, update: { until }, create: { model, until } });
}

/**
 * Sends the request to the first model that is free, moving on when one hits its limit or fails.
 * A model that hit its limit is skipped until it is available again. One that is down or too slow
 * is skipped for a minute, so that not every request has to wait for it.
 * `large` is a fuller version of the request, { messages, maxTokens }, for the models that have room for it.
 */
async function request({ messages, maxTokens, json, ...body }, { signal, fast = false, large } = {}) {
  const keys = { groq: await openKey('groq'), gemini: await openKey('gemini') };
  const models = (large ? ROOMIEST_FIRST : fast ? FASTEST_FIRST : MODELS).filter((m) => keys[m.provider]);
  if (!models.length) throw lacking(person().keys.gemini && !person().keys.groq ? 'gemini' : 'groq');

  const cooldowns = await prisma.modelCooldown.findMany({
    where: { model: { in: models.map((m) => cooldownId(m.id)) }, until: { gt: new Date() } },
  });
  const resting = new Set(cooldowns.map((c) => c.model));
  const waits = cooldowns.map((c) => (c.until - Date.now()) / 1000);
  const rejected = new Set(); // providers that refused our key

  for (const model of models) {
    const { id, provider, options, extraTokens = 0 } = model;
    if (resting.has(cooldownId(id)) || rejected.has(provider)) continue;
    const size = (provider === 'gemini' && large) || { messages, maxTokens };
    const patience = new AbortController();
    const timer = setTimeout(() => patience.abort(new Error('Too slow')), fast ? 10000 : body.stream ? 15000 : 40000);
    let res;
    let detail;
    try {
      res = await fetch(`${PROVIDERS[provider]}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${keys[provider]}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...body,
          ...options,
          model: id,
          messages: size.messages,
          max_completion_tokens: size.maxTokens + extraTokens,
          ...(body.stream && { stream_options: { include_usage: true } }),
          ...(json && { response_format: { type: 'json_object' } }),
        }),
        signal: AbortSignal.any([patience.signal, AbortSignal.timeout(90000), ...(signal ? [signal] : [])]),
      });
      if (res.ok) return { res, model };
      detail = await res.text();
    } catch (error) {
      if (signal?.aborted) throw error;
      console.error(`${id} unreachable`, error.message);
      await rest(id, FAILURE_REST_SECONDS);
      continue;
    } finally {
      clearTimeout(timer);
    }

    if (res.status === 429) {
      const seconds = restSeconds(res, detail);
      waits.push(seconds);
      await rest(id, seconds);
      await noteUse(model, { headers: res.headers, refusal: detail });
      console.warn(`${id} limit reached, resting ${Math.ceil(seconds)}s`);
    } else if (isRefusal(provider, res.status, detail)) {
      rejected.add(provider);
      await markRefused(provider);
    } else {
      console.error(`${id} error ${res.status}`, detail.slice(0, 300)); // may repeat what the student wrote
      if (res.status >= 500) await rest(id, FAILURE_REST_SECONDS);
    }
  }
  if (rejected.size === new Set(models.map((m) => m.provider)).size) throw keyError([...rejected][0], 'refused');
  // With one model down and the others at their limit, waiting for those is what helps.
  if (!waits.length) throw new ApiError(502, 'The AI service is having trouble. Please try again.');
  const retryIn = Math.min(...waits);
  throw Object.assign(new ApiError(429, `Your free AI limit is used up for now. Try again in ${waitText(retryIn)}.`), { retryIn });
}

export async function complete(messages, { maxTokens = 2500, json = false, fast = false, signal, large } = {}) {
  const { res, model } = await request({ messages, maxTokens, json }, { fast, signal, large });
  const answer = await res.json();
  await noteUse(model, { headers: res.headers, tokens: answer.usage?.total_tokens });
  const text = answer.choices?.[0]?.message?.content;
  if (!text) throw new ApiError(502, 'The AI returned an empty answer. Please try again.');
  return text;
}

/** Resolves once a model has accepted the request, then yields the answer piece by piece. */
export async function streamCompletion(messages, { maxTokens = 2000, signal, large } = {}) {
  const { res, model } = await request({ messages, maxTokens, stream: true }, { signal, large });
  return readEvents(res, model);
}

/** The answer stopped before its end. */
export class CutShort extends Error {}

async function* readEvents(res, model) {
  let buffer = '';
  let reason;
  let tokens;
  try {
    for await (const part of res.body.pipeThrough(new TextDecoderStream())) {
      buffer += part;
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') break;
        const event = JSON.parse(data);
        if (event.error) throw new Error(`AI stream error: ${JSON.stringify(event.error).slice(0, 300)}`);
        const text = event.choices?.[0]?.delta?.content;
        if (text) yield text;
        tokens = event.usage?.total_tokens ?? tokens;
        reason = event.choices?.[0]?.finish_reason ?? reason;
      }
    }
  } finally {
    // Also when the reader left before the end.
    await noteUse(model, { headers: res.headers, tokens });
  }
  if (reason !== 'stop') throw new CutShort(`AI stream ended early: ${reason ?? 'no reason given'}`);
}
