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

// People use their own AI keys, so these only stop runaway scripts from keeping our server busy.
const DAILY = {
  ai: [500, 'You have used today’s 500 AI requests. Please come back tomorrow.'],
  voice: [200, 'You have used today’s 200 voice conversations. You can still type your questions.'], // each opening of the microphone counts
};

/** Gives a request back when the AI failed, so people only pay for answers they get. */
export const refund = (kind, userId) => prisma.rateLimit.updateMany({ where: { key: `${kind}:${userId}`, count: { gt: 0 } }, data: { count: { decrement: 1 } } });

/** Runs work that counts towards today's 'ai' or 'voice' requests, unless it fails. */
export async function counted(kind, userId, work) {
  await rateLimit(`${kind}:${userId}`, DAILY[kind][0], 86400, DAILY[kind][1]);
  try {
    return await work();
  } catch (error) {
    await refund(kind, userId);
    throw error;
  }
}

const LONGEST_WAIT_SECONDS = 90;

/**
 * Runs one step of longer work, such as a few questions of a paper. When the free limit of the AI is back soon,
 * it returns { wait } in seconds instead of failing, and the page asks again after that.
 */
export async function aiStep(userId, work) {
  try {
    return await counted('ai', userId, work);
  } catch (error) {
    if (error instanceof ApiError && error.retryIn <= LONGEST_WAIT_SECONDS) return { wait: Math.ceil(error.retryIn) + 1 };
    throw error;
  }
}

export function clientIp(req) {
  return req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}
