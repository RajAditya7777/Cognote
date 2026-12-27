import { z } from 'zod';
import { MAX_ANSWER } from '@/lib/practice';
import { ApiError, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { present, requireMock } from '@/lib/server/mock';

export const GET = route(async ({ userId, params }) => present(await requireMock(userId, params.id)), { data: true });

const body = z.object({
  start: z.literal(true).optional(),
  finish: z.literal(true).optional(),
  answers: z.record(z.string().max(12), z.string().max(MAX_ANSWER, 'One of your answers is too long')).refine((a) => Object.keys(a).length <= 260).optional(),
});

/** Starts the clock, saves answers, or hands the paper in. */
export const PATCH = route(async ({ userId, params, body: { start, finish, answers } }) => {
  const mock = await requireMock(userId, params.id);
  if (mock.status !== 'ready') throw new ApiError(409, 'This paper can no longer be changed');
  const data = {
    ...(start && !mock.startedAt && { startedAt: new Date() }),
    ...(answers && { answers }),
    ...(finish && { status: 'marking' }),
  };
  return present(await db.mock.update({ where: { id: mock.id }, data }));
}, { body, data: true });

export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireMock(userId, params.id);
  await db.mock.delete({ where: { id } });
  return { ok: true };
}, { data: true });
