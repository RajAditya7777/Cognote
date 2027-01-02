import { route } from '@/lib/server/api';
import { keyStates } from '@/lib/server/keys';
import { MODELS } from '@/lib/server/models';
import { secondsUntilMidnightPacific, usageOf } from '@/lib/server/usage';

/** How much of the person's free AI limits is left, for the models they have a key for. */
export const GET = route(async ({ userId }) => {
  const [keys, models] = await Promise.all([keyStates(userId), usageOf(userId, MODELS.toSorted((a, b) => b.provider.localeCompare(a.provider)))]); // Groq first
  return { models: models.filter((m) => keys[m.provider].state === 'ok'), geminiResetIn: secondsUntilMidnightPacific() };
});
