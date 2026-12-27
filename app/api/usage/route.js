import { route } from '@/lib/server/api';
import { keyStates } from '@/lib/server/keys';
import { MODELS } from '@/lib/server/models';
import { secondsUntilMidnightPacific, usageOf } from '@/lib/server/usage';

/** How much of the person's free AI limits is left, for the models they have a key for. */
export const GET = route(async ({ userId }) => {
  const keys = await keyStates(userId);
  return { models: await usageOf(userId, ['groq', 'gemini'].flatMap((kind) => (keys[kind].state === 'ok' ? MODELS.filter((m) => m.provider === kind) : []))), geminiResetIn: secondsUntilMidnightPacific() };
});
