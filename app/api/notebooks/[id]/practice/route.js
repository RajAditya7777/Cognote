import { requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { dayStart } from '@/lib/server/practice';
import { reviewCounts } from '@/lib/server/revision';

/** What the study tools show before one is opened: the plan, the mocks and how much there is to revise. */
export const GET = route(async ({ req, userId, params }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  const [revision, plan, mocks] = await Promise.all([
    reviewCounts(notebookId, dayStart(req)),
    db.studyPlan.findUnique({ where: { notebookId } }),
    db.mock.findMany({ where: { notebookId }, orderBy: { createdAt: 'desc' }, take: 30, select: { id: true, number: true, status: true, score: true, total: true, startedAt: true, createdAt: true, format: true } }),
  ]);
  return {
    revision, plan,
    mocks: mocks.map(({ format, ...mock }) => ({ ...mock, minutes: format.minutes, attempt: format.attempt, sections: format.sections, syllabus: format.syllabus })),
  };
}, { data: true });
