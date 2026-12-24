import { z } from 'zod';
import { answerQuestion } from '@/lib/server/ai';
import { loadSources, requireNotebook, route } from '@/lib/server/api';
import { notebookMessages } from '@/lib/server/messages';
import { prisma } from '@/lib/server/prisma';

export const maxDuration = 90;

const body = z.object({
  message: z.string().trim().min(1, 'Message is required').max(4000, 'Keep messages under 4,000 characters'),
  fileIds: z.array(z.string()).max(50).default([]),
});

export const POST = route(
  async ({ userId, params, body: { message, fileIds } }) => {
    const { id: notebookId } = await requireNotebook(userId, params.id);
    const [files, history, user] = await Promise.all([
      loadSources(userId, notebookId, fileIds),
      notebookMessages(userId, notebookId, 6),
      prisma.user.findUnique({ where: { id: userId }, select: { customPrompt: true } }),
    ]);
    const askedAt = new Date();
    const content = await answerQuestion({ files, history, message, customPrompt: user?.customPrompt });

    // Saved together, so a failed answer never leaves an orphaned question.
    const [, answer] = await prisma.$transaction([
      prisma.message.create({ data: { userId, notebookId, role: 'user', content: message, createdAt: askedAt } }),
      prisma.message.create({ data: { userId, notebookId, role: 'assistant', content } }),
      prisma.notebook.update({ where: { id: notebookId }, data: { updatedAt: new Date() } }),
    ]);
    return { id: answer.id, role: answer.role, content: answer.content };
  },
  { body },
);
