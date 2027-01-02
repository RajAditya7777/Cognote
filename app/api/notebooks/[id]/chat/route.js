import { z } from 'zod';
import { answerResponse } from '@/lib/server/answer-stream';
import { loadSources, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { notebookMessages } from '@/lib/server/messages';
import { counted } from '@/lib/server/rate-limit';
import { replyAsTutor } from '@/lib/server/tutor';

export const maxDuration = 300;

const body = z.object({
  message: z.string().trim().min(1, 'Message is required').max(4000, 'Keep messages under 4,000 characters'),
  fileIds: z.array(z.string()).max(50).default([]),
});

export const POST = route(
  async ({ userId, params, customPrompt, body: { message, fileIds } }) => {
    const { id: notebookId, customPrompt: plan } = await requireNotebook(userId, params.id);
    const [files, history] = await Promise.all([
      loadSources(userId, notebookId, fileIds),
      notebookMessages(userId, notebookId, 24),
    ]);
    const askedAt = new Date();
    const abort = new AbortController();
    const { passages, stream, plan: newPlan } = await counted('ai', userId, () => replyAsTutor({ files, history, message, customPrompt, plan, signal: abort.signal }));

    return answerResponse({
      userId, passages, stream, abort,
      save: async ({ content, citations }) => {
        // Saved together, so a failed answer never leaves an orphaned question.
        const [, answer] = await db.$transaction([
          db.message.create({ data: { userId, notebookId, role: 'user', content: message, createdAt: askedAt } }),
          db.message.create({ data: { userId, notebookId, role: 'assistant', content, citations, createdAt: new Date() } }),
          db.notebook.update({ where: { id: notebookId }, data: { updatedAt: new Date(), ...(newPlan && { customPrompt: newPlan }) } }),
        ]);
        return { id: answer.id, role: answer.role, content, citations, ...(newPlan && { plan: newPlan }) };
      },
    });
  },
  { body, data: true },
);
