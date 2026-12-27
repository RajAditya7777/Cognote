import { z } from 'zod';
import { requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { NOTE_FIELDS } from '@/lib/server/notes';

export const GET = route(async ({ userId, params }) => {
  const notebook = await requireNotebook(userId, params.id);
  const where = { userId, notebookId: notebook.id };
  const [files, notes] = await Promise.all([
    db.file.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      select: { id: true, filename: true, createdAt: true, quiz: true, flashcards: true, summary: true, materials: { select: { type: true, data: true } } },
    }),
    db.note.findMany({ where, orderBy: { createdAt: 'desc' }, select: NOTE_FIELDS }),
  ]);
  return {
    notebook,
    // Mind maps and exam sheets become file.mindmap and file.exam.
    files: files.map(({ materials, ...file }) => ({ ...file, ...Object.fromEntries(materials.map((m) => [m.type, m.data])) })),
    notes,
  };
}, { data: true });

const body = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200).optional(),
  customPrompt: z.string().trim().max(2000, 'Keep the study plan under 2,000 characters').optional(), // the study plan
});

export const PATCH = route(
  async ({ userId, params, body: data }) => {
    const { id } = await requireNotebook(userId, params.id);
    return db.notebook.update({ where: { id }, data });
  },
  { body, data: true },
);

export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireNotebook(userId, params.id);
  // Sources go too: outside a notebook they would be stored but unreachable.
  await db.$transaction([
    db.file.deleteMany({ where: { userId, notebookId: id } }),
    db.notebook.delete({ where: { id } }),
  ]);
  return { ok: true };
}, { data: true });
