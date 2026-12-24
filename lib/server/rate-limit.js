import { prisma } from './prisma';
import { ApiError } from './api';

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
  if (row.count > max) throw new ApiError(429, message);
}

// Groq's free limits are shared by everyone, so one person must not use them all.
const AI_REQUESTS_PER_DAY = 50;

export function limitAiUse(userId) {
  return rateLimit(`ai:${userId}`, AI_REQUESTS_PER_DAY, 86400, `You have used today's ${AI_REQUESTS_PER_DAY} AI requests. Please come back tomorrow.`);
}

export function clientIp(req) {
  return req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
}
