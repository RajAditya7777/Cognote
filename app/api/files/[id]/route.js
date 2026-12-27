import { requireFile, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';

export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireFile(userId, params.id);
  await db.file.delete({ where: { id } });
  return { ok: true };
}, { data: true });
