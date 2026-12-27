import { route } from '@/lib/server/api';
import { writeMore, present, requireMock } from '@/lib/server/mock';
import { aiStep } from '@/lib/server/rate-limit';

export const maxDuration = 300;

/** Writes the next few questions. The page calls this until the paper is ready. */
export const POST = route(async ({ userId, params }) => {
  const mock = await requireMock(userId, params.id);
  if (mock.status !== 'writing') return present(mock);
  const next = await aiStep(userId, () => writeMore(mock));
  return next.wait ? { ...present(mock), wait: next.wait } : present(next);
}, { data: true });
