import { z } from 'zod';
import { MAX_ANSWER } from '@/lib/practice';
import { route } from '@/lib/server/api';
import { checkExplanation, presentExplanation, requireExplanation } from '@/lib/server/explain';
import { aiStep } from '@/lib/server/rate-limit';

export const maxDuration = 120;

const body = z.object({ answer: z.string().trim().min(1, 'Write or say something first').max(MAX_ANSWER, 'This is too long to check') });

export const PATCH = route(async ({ userId, params, body: { answer } }) => {
  const explanation = await requireExplanation(userId, params.id);
  return aiStep(userId, async () => presentExplanation(await checkExplanation(explanation, answer)));
}, { body, data: true });
