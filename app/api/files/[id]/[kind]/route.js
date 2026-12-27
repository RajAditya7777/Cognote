import { ApiError, requireFile, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { forgetFlashcards } from '@/lib/server/revision';

const TABLES = { quiz: 'quiz', flashcards: 'flashcard', summary: 'summary', mindmap: 'material', exam: 'material' };

export const DELETE = route(async ({ userId, params }) => {
  const table = Object.hasOwn(TABLES, params.kind) && TABLES[params.kind];
  if (!table) throw new ApiError(404, 'Not found');
  const { id: fileId } = await requireFile(userId, params.id);
  if (params.kind === 'flashcards') await forgetFlashcards(fileId);
  await db[table].deleteMany({ where: { fileId, ...(table === 'material' && { type: params.kind }) } });
  return { ok: true };
}, { data: true });
