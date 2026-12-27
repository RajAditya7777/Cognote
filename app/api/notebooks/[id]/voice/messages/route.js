import { z } from 'zod';
import { requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';

const body = z.object({
  question: z.string().trim().min(1).max(4000),
  answer: z.string().trim().min(1).max(12000),
  cited: z.array(z.object({ n: z.number().int().min(1).max(999), chunkId: z.string() })).max(30).default([]),
});

/** Keeps one spoken question and its notes in the chat. */
export const POST = route(
  async ({ userId, params, body: { question, answer, cited } }) => {
    const { id: notebookId } = await requireNotebook(userId, params.id);
    const chunks = await db.chunk.findMany({
      where: { id: { in: cited.map((c) => c.chunkId) }, file: { userId, notebookId } },
      select: { id: true, fileId: true, page: true, file: { select: { filename: true } } },
    });
    const byId = new Map(chunks.map((c) => [c.id, c]));
    const citations = cited.flatMap(({ n, chunkId }) => {
      const chunk = byId.get(chunkId);
      return chunk ? [{ n, chunkId, fileId: chunk.fileId, filename: chunk.file.filename, page: chunk.page }] : [];
    });

    const now = Date.now();
    const select = { id: true, role: true, content: true, citations: true };
    const [asked, answered] = await db.$transaction([
      db.message.create({ data: { userId, notebookId, role: 'user', content: question, createdAt: new Date(now - 1) }, select }),
      db.message.create({ data: { userId, notebookId, role: 'assistant', content: answer, citations, createdAt: new Date(now) }, select }),
      db.notebook.update({ where: { id: notebookId }, data: { updatedAt: new Date() } }),
    ]);
    return [asked, answered];
  },
  { body, data: true },
);
