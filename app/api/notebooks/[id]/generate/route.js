import { z } from 'zod';
import { QUIZ_SIZES } from '@/lib/limits';
import { makeExamSheet, makeFlashcards, makeMindMap, makeQuiz, summarize } from '@/lib/server/ai';
import { ApiError, loadSources, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { counted } from '@/lib/server/rate-limit';
import { forgetFlashcards } from '@/lib/server/revision';
import { preferences } from '@/lib/server/tutor';

export const maxDuration = 300;

const body = z.object({
  type: z.enum(['summary', 'flashcards', 'quiz', 'mindmap', 'exam']),
  fileIds: z.array(z.string()).max(50).default([]),
  count: z.number().refine((n) => QUIZ_SIZES.includes(n), 'Choose 5, 10 or 15 questions').default(QUIZ_SIZES[0]), // quiz only
});

export const POST = route(
  async ({ userId, params, customPrompt, body: { type, fileIds, count } }) => {
    const { id, customPrompt: plan } = await requireNotebook(userId, params.id);
    const files = await loadSources(userId, id, fileIds);
    if (!files.length) throw new ApiError(400, 'Add a source first');
    const input = { files, customPrompt: preferences(customPrompt, plan) };

    // Results are still stored per source; the first chosen source holds them.
    const fileId = fileIds[0] ?? files[0].id;
    const made = await counted('ai', userId, async () => {
      if (type === 'summary') {
        const content = await summarize(input);
        await db.summary.upsert({ where: { fileId }, update: { content }, create: { fileId, content } });
        return 1;
      }
      if (type === 'mindmap' || type === 'exam') {
        const data = await (type === 'mindmap' ? makeMindMap : makeExamSheet)(input);
        await db.material.upsert({ where: { fileId_type: { fileId, type } }, update: { data }, create: { fileId, type, data } });
        return 1;
      }
      const quiz = type === 'quiz';
      const items = quiz ? await makeQuiz({ ...input, count }) : await makeFlashcards({ ...input, count: 10 });
      if (!quiz) await forgetFlashcards(fileId);
      const table = quiz ? db.quiz : db.flashcard;
      await db.$transaction([
        table.deleteMany({ where: { fileId } }),
        table.createMany({ data: items.map((item) => ({ ...item, fileId })) }),
      ]);
      return items.length;
    });
    return { type, fileId, made };
  },
  { body, data: true },
);
