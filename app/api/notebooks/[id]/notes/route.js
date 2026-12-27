import { z } from 'zod';
import { ApiError, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { NOTE_FIELDS, noteText } from '@/lib/server/notes';

const body = z.union([z.object({ messageId: z.string().min(1) }), z.object({ content: noteText })]);

/** Saves an answer from the chat, or a note the person wrote. */
export const POST = route(
  async ({ userId, params, body: { messageId, content } }) => {
    const { id: notebookId } = await requireNotebook(userId, params.id);
    if (!messageId) return db.note.create({ data: { userId, notebookId, content }, select: NOTE_FIELDS });

    const answer = await db.message.findFirst({ where: { id: messageId, userId, notebookId, role: 'assistant' } });
    if (!answer) throw new ApiError(404, 'This answer no longer exists');
    const question = await db.message.findFirst({
      where: { userId, notebookId, role: 'user', createdAt: { lt: answer.createdAt } },
      orderBy: { createdAt: 'desc' },
      select: { content: true },
    });
    return db.note.upsert({
      where: { messageId },
      update: {}, // already saved
      create: {
        userId, notebookId, messageId,
        title: question?.content.slice(0, 300),
        content: answer.content,
        citations: answer.citations ?? undefined,
      },
      select: NOTE_FIELDS,
    });
  },
  { body, data: true },
);
