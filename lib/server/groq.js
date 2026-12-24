import { ApiError } from './api';
import { prisma } from './prisma';

// In order of preference. Groq gives each model its own free limits.
const MODELS = [
  { id: 'openai/gpt-oss-120b', options: { reasoning_effort: 'low' } },
  { id: 'qwen/qwen3.8-27b', options: { reasoning_effort: 'none' } },
  { id: 'openai/gpt-oss-20b', options: { reasoning_effort: 'low' } },
];
const FASTEST_FIRST = [MODELS[2], MODELS[1], MODELS[0]];

function waitText(seconds) {
  if (seconds < 90) return `${Math.max(1, Math.ceil(seconds))} seconds`;
  if (seconds < 5400) return `${Math.ceil(seconds / 60)} minutes`;
  return `${Math.ceil(seconds / 3600)} hours`;
}

async function rest(model, seconds) {
  const until = new Date(Date.now() + seconds * 1000);
  await prisma.modelCooldown.upsert({ where: { model }, update: { until }, create: { model, until } });
}

/**
 * Sends the request to the first model that is free, moving on when one hits its limit or fails.
 * A model that hit its limit is skipped until Groq says it is available again.
 */
async function request(body, { signal, fast = false } = {}) {
  if (!process.env.GROQ_API_KEY) throw new ApiError(503, 'AI is not set up yet: GROQ_API_KEY is missing');
  const url = `${process.env.GROQ_BASE_URL || 'https://api.groq.com/openai/v1'}/chat/completions`;
  const resting = new Map(
    (await prisma.modelCooldown.findMany({ where: { until: { gt: new Date() } } })).map((c) => [c.model, c.until]),
  );
  const waits = [...resting.values()].map((until) => (until - Date.now()) / 1000);
  let failed = false;

  for (const model of fast ? FASTEST_FIRST : MODELS) {
    if (resting.has(model.id)) continue;
    let res;
    try {
      res = await fetch(url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${process.env.GROQ_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, ...model.options, model: model.id }),
        signal: AbortSignal.any([AbortSignal.timeout(25000), ...(signal ? [signal] : [])]),
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      console.error(`Groq ${model.id} unreachable`, error);
      failed = true;
      continue;
    }
    if (res.ok) return res;

    const detail = await res.text();
    if (res.status === 401) {
      console.error('Groq rejected GROQ_API_KEY');
      throw new ApiError(503, 'AI is not set up correctly: the Groq key was rejected');
    }
    if (res.status === 429) {
      const seconds = Number(res.headers.get('retry-after')) || 60;
      waits.push(seconds);
      await rest(model.id, seconds);
      console.warn(`Groq ${model.id} limit reached, resting ${Math.ceil(seconds)}s`);
    } else {
      console.error(`Groq ${model.id} error ${res.status}`, detail);
      failed = true;
    }
  }
  if (failed || !waits.length) throw new ApiError(502, 'The AI service is having trouble. Please try again.');
  throw new ApiError(429, `The free AI limit was reached. Try again in ${waitText(Math.min(...waits))}.`);
}

export async function complete(messages, { maxTokens = 2500, json = false, fast = false, signal } = {}) {
  const body = {
    messages,
    max_completion_tokens: maxTokens,
    ...(json && { response_format: { type: 'json_object' } }),
  };
  const text = (await (await request(body, { fast, signal })).json()).choices?.[0]?.message?.content;
  if (!text) throw new ApiError(502, 'The AI returned an empty answer. Please try again.');
  return text;
}

/** Resolves once a model has accepted the request, then yields the answer piece by piece. */
export async function streamCompletion(messages, { maxTokens = 2000, signal } = {}) {
  const res = await request({ messages, max_completion_tokens: maxTokens, stream: true }, { signal });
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
      if (event.error) throw new Error(`Groq stream error: ${JSON.stringify(event.error)}`);
      const text = event.choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
  throw new Error('Groq stream ended early');
}
