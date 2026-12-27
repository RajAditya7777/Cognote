import { z } from 'zod';
import { route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { RATING_NAMES, rateReview, requireReview } from '@/lib/server/revision';

const body = z.object({ rating: z.enum(RATING_NAMES) });

export const PATCH = route(async ({ userId, params, body: { rating } }) => rateReview(await requireReview(userId, params.id), rating), { body, data: true });

/** Takes a card out of revision. It is kept without a date, so that its flashcard does not bring it back. */
export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireReview(userId, params.id);
  await db.review.update({ where: { id }, data: { due: null } });
  return { ok: true };
}, { data: true });
