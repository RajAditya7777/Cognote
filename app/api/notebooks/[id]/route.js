import { z } from 'zod';
import { requireNotebook, route } from '@/lib/server/api';
import { prisma } from '@/lib/server/prisma';

export const GET = route(async ({ userId, params }) => {
  const notebook = await requireNotebook(userId, params.id);
  const files = await prisma.file.findMany({
    where: { userId, notebookId: notebook.id },
    orderBy: { createdAt: 'desc' },
    select: { id: true, filename: true, createdAt: true, quiz: true, flashcards: true, summary: true },
  });
  return { notebook, files };
});

const body = z.object({ title: z.string().trim().min(1, 'Title is required').max(200) });

export const PATCH = route(
  async ({ userId, params, body: data }) => {
    const { id } = await requireNotebook(userId, params.id);
    return prisma.notebook.update({ where: { id }, data });
  },
  { body },
);

export const DELETE = route(async ({ userId, params }) => {
  const { id } = await requireNotebook(userId, params.id);
  // Sources go too: outside a notebook they would be stored but unreachable.
  await prisma.$transaction([
    prisma.file.deleteMany({ where: { userId, notebookId: id } }),
    prisma.notebook.delete({ where: { id } }),
  ]);
  return { ok: true };
});
