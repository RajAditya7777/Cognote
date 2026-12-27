import { z } from 'zod';
import { requireNotebook, route } from '@/lib/server/api';
import { dayStart } from '@/lib/server/practice';
import { addQuizMistakes, reviewSession } from '@/lib/server/revision';

export const GET = route(async ({ req, userId, params }) => {
  const { id } = await requireNotebook(userId, params.id);
  return reviewSession(id, dayStart(req), new URL(req.url).searchParams.has('more'));
}, { data: true });

const body = z.object({ quizIds: z.array(z.string()).min(1).max(50) });

/** Quiz questions that went wrong become revision cards. */
export const POST = route(async ({ userId, params, body: { quizIds } }) => {
  const { id } = await requireNotebook(userId, params.id);
  return { added: await addQuizMistakes(id, quizIds) };
}, { body, data: true });
