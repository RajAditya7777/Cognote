import { ApiError, requireFile, route } from '@/lib/server/api';
import { prisma } from '@/lib/server/prisma';

const tables = new Map([
  ['quiz', prisma.quiz],
  ['flashcards', prisma.flashcard],
  ['summary', prisma.summary],
]);

export const DELETE = route(async ({ userId, params }) => {
  const table = tables.get(params.kind);
  if (!table) throw new ApiError(404, 'Not found');
  const { id: fileId } = await requireFile(userId, params.id);
  await table.deleteMany({ where: { fileId } });
  return { ok: true };
});
