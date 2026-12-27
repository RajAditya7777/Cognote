import { z } from 'zod';
import { MAX_SECTIONS, QUESTION_TYPES, formatProblem } from '@/lib/practice';
import { ApiError, loadSources, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { present, startingFormat } from '@/lib/server/mock';

const body = z.object({
  fileIds: z.array(z.string()).max(50).default([]),
  minutes: z.number().int().min(5, 'Give at least 5 minutes').max(300, 'A mock can take up to 5 hours').nullable(),
  syllabus: z.string().trim().max(6000, 'Keep the syllabus under 6,000 characters').default(''),
  sections: z.array(z.object({
    type: z.enum(Object.keys(QUESTION_TYPES)),
    count: z.number().int().min(1, 'Each section needs at least one question').max(50, 'A section can have up to 50 questions'),
    marks: z.number().min(0.5, 'Each question needs at least half a mark').max(20, 'A question can have up to 20 marks').multipleOf(0.5, 'Use whole or half marks'),
  })).max(MAX_SECTIONS, `A paper can have up to ${MAX_SECTIONS} sections`),
});

/** Starts a paper. Its questions are then written a few at a time, see mocks/[id]/write. */
export const POST = route(async ({ userId, params, body: { fileIds, ...format } }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  const problem = formatProblem(format.sections);
  if (problem) throw new ApiError(400, problem);
  const files = await loadSources(userId, notebookId, fileIds);
  if (!files.length) throw new ApiError(400, 'Add a source first');
  const latest = await db.mock.findFirst({ where: { notebookId }, orderBy: { number: 'desc' }, select: { number: true } });
  return present(await db.mock.create({
    data: { notebookId, number: (latest?.number ?? 0) + 1, format: startingFormat({ ...format, fileIds: files.map((f) => f.id) }), questions: [], answers: {}, marks: {} },
  }));
}, { body, data: true });
