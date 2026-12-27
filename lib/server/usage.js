import { person } from './context';
import { prisma } from './prisma';

const DAY = 86400;
// What Groq gives each model for free per day. Its answers say how many requests are left, but not how many tokens.
const GROQ_LIMITS = { requestLimit: 100, tokenLimit: 200_000 };

export function secondsUntilMidnightPacific() {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Los_Angeles', timeStyle: 'medium' }).format();
  const [h, m, s] = time.split(':').map(Number);
  return DAY - (h * 3600 + m * 60 + s);
}

/** What is still used now. Groq gives its limit back bit by bit, Gemini all at once at midnight Pacific time. */
function usedNow(provider, row) {
  if (provider === 'gemini') {
    const midnight = Date.now() + (secondsUntilMidnightPacific() - DAY) * 1000;
    return row && +row.updatedAt >= midnight ? { ...row } : { requests: 0, tokens: 0, requestLimit: row?.requestLimit ?? null, tokenLimit: null };
  }
  const limits = { requestLimit: row?.requestLimit ?? GROQ_LIMITS.requestLimit, tokenLimit: row?.tokenLimit ?? GROQ_LIMITS.tokenLimit };
  const share = row ? (Date.now() - row.updatedAt) / 1000 / DAY : 1;
  const after = (used, limit) => Math.max(0, (used ?? 0) - share * limit);
  return { ...limits, requests: after(row?.requests, limits.requestLimit), tokens: after(row?.tokens, limits.tokenLimit) };
}

/**
 * Notes one request to a model: its tokens, and what the provider said about the limits in its headers or its refusal.
 * It is only shown to the person, so a mistake here must never cost them their answer.
 */
export async function noteUse({ id, provider }, { headers, tokens = 0, refusal }) {
  try {
    const model = `${person().userId}:${id}`;
    const now = usedNow(provider, await prisma.modelUsage.findUnique({ where: { model } }));
    now.tokens += tokens;
    if (!refusal) now.requests += 1;
    const [limit, left] = ['limit', 'remaining'].map((name) => Number(headers.get(`x-ratelimit-${name}-requests`) ?? NaN));
    if (limit > 0 && left >= 0) Object.assign(now, { requestLimit: limit, requests: limit - left });
    const perDay = refusal?.match(/tokens per day[^:]*: Limit (\d+), Used (\d+)/i);
    if (perDay) Object.assign(now, { tokenLimit: Number(perDay[1]), tokens: Number(perDay[2]) });
    if (provider === 'gemini' && /PerDay/.test(refusal ?? '')) {
      const most = Number(refusal.match(/"quotaValue"\s*:\s*"(\d+)"/)?.[1]);
      if (most) Object.assign(now, { requestLimit: most, requests: most });
    }
    const data = { requests: now.requests, tokens: now.tokens, requestLimit: now.requestLimit, tokenLimit: now.tokenLimit, updatedAt: new Date() };
    await prisma.modelUsage.upsert({ where: { model }, update: data, create: { model, ...data } });
    // After two days without use, a limit is full again anyway.
    if (Math.random() < 0.01) await prisma.modelUsage.deleteMany({ where: { updatedAt: { lt: new Date(Date.now() - 2 * DAY * 1000) } } });
  } catch (error) {
    console.error('Could not note the AI use', error?.code ?? error?.name);
  }
}

/** What is left of each model's free limit. `left` goes from 0 to 1, and is null while the limit is not known. */
export async function usageOf(userId, models) {
  const ids = models.map((m) => `${userId}:${m.id}`);
  const [rows, resting] = await Promise.all([
    prisma.modelUsage.findMany({ where: { model: { in: ids } } }),
    prisma.modelCooldown.findMany({ where: { model: { in: ids }, until: { gt: new Date(Date.now() + 60_000) } } }), // a short rest is not worth a word
  ]);
  return models.map(({ id, name, provider }) => {
    const model = `${userId}:${id}`;
    const { requests, tokens, requestLimit, tokenLimit } = usedNow(provider, rows.find((r) => r.model === model));
    const part = (used, limit) => (limit ? Math.max(0, 1 - used / limit) : 1);
    const wait = resting.find((r) => r.model === model);
    return {
      name,
      provider,
      requests: Math.round(requests),
      left: wait ? 0 : requestLimit ? Math.min(part(requests, requestLimit), part(tokens, tokenLimit)) : null,
      backIn: wait ? Math.ceil((wait.until - Date.now()) / 1000) : null,
    };
  });
}

/** A new key has its own limits, so what is known about the old one no longer counts. */
export async function forgetUse(userId, models) {
  const where = { model: { in: models.map((m) => `${userId}:${m.id}`) } };
  await Promise.all([prisma.modelUsage.deleteMany({ where }), prisma.modelCooldown.deleteMany({ where })]);
}
