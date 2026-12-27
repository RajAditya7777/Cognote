import { z } from 'zod';
import { QUIZ_SIZES } from '@/lib/limits';
import { makeExamSheet, makeFlashcards, makeMindMap, makeQuiz, summarize } from '@/lib/server/ai';
import { ApiError, loadSources, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { prisma } from '@/lib/server/prisma';
import { limitAiUse, refundAiUse } from '@/lib/server/rate-limit';
import { forgetFlashcards } from '@/lib/server/revision';
import { preferences } from '@/lib/server/tutor';

export const maxDuration = 300;

const body = z.object({
  type: z.enum(['summary', 'flashcards', 'quiz', 'mindmap', 'exam']),
  fileIds: z.array(z.string()).max(50).default([]),
  count: z.number().refine((n) => QUIZ_SIZES.includes(n), 'Choose 5, 10 or 15 questions').default(QUIZ_SIZES[0]), // quiz only
});

export const POST = route(
  async ({ userId, params, body: { type, fileIds, count } }) => {
    const { id, customPrompt: plan } = await requireNotebook(userId, params.id);
    const files = await loadSources(userId, id, fileIds);
    if (!files.length) throw new ApiError(400, 'Add a source first');
    await limitAiUse(userId);
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { customPrompt: true } });
    const input = { files, customPrompt: preferences(user?.customPrompt, plan) };

    // Results are still stored per source; the first chosen source holds them.
    const fileId = fileIds[0] ?? files[0].id;
    let made = 1;
    try {
      if (type === 'summary') {
        const content = await summarize(input);
        await db.summary.upsert({ where: { fileId }, update: { content }, create: { fileId, content } });
      } else if (type === 'mindmap' || type === 'exam') {
        const data = await (type === 'mindmap' ? makeMindMap : makeExamSheet)(input);
        await db.material.upsert({ where: { fileId_type: { fileId, type } }, update: { data }, create: { fileId, type, data } });
      } else {
        const table = type === 'quiz' ? db.quiz : db.flashcard;
        const items =
          type === 'quiz' ? await makeQuiz({ ...input, count }) : await makeFlashcards({ ...input, count: 10 });
        made = items.length;
        if (type === 'flashcards') await forgetFlashcards(fileId);
        await db.$transaction([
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
  { body, data: true },
);
