import { prisma } from './prisma';
import { ApiError } from './errors';

/** Counts one hit against `key`; throws 429 once `max` is passed within the window. */
export async function rateLimit(key, max, windowSeconds, message = 'Too many attempts. Please try again later.') {
  const now = new Date();
  const resetAt = new Date(now.getTime() + windowSeconds * 1000);
  // A single statement, so parallel requests cannot slip past the limit.
  const [row] = await prisma.$queryRaw`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${key}, 1, ${resetAt})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= ${now} THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= ${now} THEN ${resetAt} ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  // Now and then, clear out counters that have run out.
  if (Math.random() < 0.01) await prisma.rateLimit.deleteMany({ where: { resetAt: { lt: now } } });
  if (row.count > max) throw new ApiError(429, message);
}

// People use their own AI keys, so this only stops runaway scripts from keeping our server busy.
const AI_REQUESTS_PER_DAY = 500;

export function limitAiUse(userId) {
  return rateLimit(`ai:${userId}`, AI_REQUESTS_PER_DAY, 86400, `You have used today's ${AI_REQUESTS_PER_DAY} AI requests. Please come back tomorrow.`);
}

/** Gives a request back when the AI failed, so people only pay for answers they get. */
export async function refundAiUse(userId) {
  await prisma.rateLimit.updateMany({ where: { key: `ai:${userId}`, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}

const LONGEST_WAIT_SECONDS = 90;

/**
 * Runs one step of longer work, such as a few questions of a paper. When the free limit of the AI is back soon,
 * it returns { wait } in seconds instead of failing, and the page asks again after that.
 */
export async function aiStep(userId, work) {
  await limitAiUse(userId);
  try {
    return await work();
  } catch (error) {
    await refundAiUse(userId);
    if (error instanceof ApiError && error.retryIn <= LONGEST_WAIT_SECONDS) return { wait: Math.ceil(error.retryIn) + 1 };
    throw error;
  }
}

// Each opening of the microphone counts, however short.
const VOICE_CHATS_PER_DAY = 200;

export function limitVoice(userId) {
  return rateLimit(`voice:${userId}`, VOICE_CHATS_PER_DAY, 86400, `You have used today's ${VOICE_CHATS_PER_DAY} voice conversations. You can still type your questions.`);
}

export async function refundVoice(userId) {
  await prisma.rateLimit.updateMany({ where: { key: `voice:${userId}`, count: { gt: 0 } }, data: { count: { decrement: 1 } } });
}

export function clientIp(req) {
  return req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}
