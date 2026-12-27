import { route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { requireDoubt } from '@/lib/server/doubts';

export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireDoubt(userId, params.id);
  await db.doubt.delete({ where: { id } });
  return { ok: true };
}, { data: true });
