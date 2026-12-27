import { route } from '@/lib/server/api';
import { markMore, present, requireMock } from '@/lib/server/mock';
import { aiStep } from '@/lib/server/rate-limit';

export const maxDuration = 300;

/** Marks the next few answers. The page calls this until the paper is marked. */
export const POST = route(async ({ userId, params }) => {
  const mock = await requireMock(userId, params.id);
  if (mock.status !== 'marking') return present(mock);
  const next = await aiStep(userId, () => markMore(mock));
  return next.wait ? { ...present(mock), wait: next.wait } : present(next);
}, { data: true });
