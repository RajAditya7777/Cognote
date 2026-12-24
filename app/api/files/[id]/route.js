import { requireFile, route } from '@/lib/server/api';
import { prisma } from '@/lib/server/prisma';

export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireFile(userId, params.id);
  await prisma.file.delete({ where: { id } });
  return { ok: true };
});
