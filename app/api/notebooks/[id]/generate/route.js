import { z } from 'zod';
import { QUIZ_SIZES } from '@/lib/limits';
import { makeFlashcards, makeQuiz, summarize } from '@/lib/server/ai';
import { ApiError, loadSources, requireNotebook, route } from '@/lib/server/api';
import { prisma } from '@/lib/server/prisma';
import { limitAiUse, refundAiUse } from '@/lib/server/rate-limit';

export const maxDuration = 300;

const body = z.object({
  type: z.enum(['summary', 'flashcards', 'quiz']),
  fileIds: z.array(z.string()).max(50).default([]),
  count: z.number().refine((n) => QUIZ_SIZES.includes(n), 'Choose 5, 10 or 15 questions').default(QUIZ_SIZES[0]), // quiz only
});

export const POST = route(
  async ({ userId, params, body: { type, fileIds, count } }) => {
    const { id } = await requireNotebook(userId, params.id);
    const files = await loadSources(userId, id, fileIds);
    if (!files.length) throw new ApiError(400, 'Add a source first');
    await limitAiUse(userId);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { customPrompt: true } });
    const input = { files, customPrompt: user?.customPrompt };

    // Results are still stored per source; the first chosen source holds them.
    const fileId = fileIds[0] ?? files[0].id;
    let made = 1;
    try {
      if (type === 'summary') {
        const content = await summarize(input);
        await prisma.summary.upsert({ where: { fileId }, update: { content }, create: { fileId, content } });
      } else {
        const table = type === 'quiz' ? prisma.quiz : prisma.flashcard;
        const items =
          type === 'quiz' ? await makeQuiz({ ...input, count }) : await makeFlashcards({ ...input, count: 10 });
        made = items.length;
        await prisma.$transaction([
          table.deleteMany({ where: { fileId } }),
          table.createMany({ data: items.map((item) => ({ ...item, fileId })) }),
        ]);
      }
    } catch (error) {
      await refundAiUse(userId);
      throw error;
    }
    return { type, fileId, made };
  },
  { body },
);
