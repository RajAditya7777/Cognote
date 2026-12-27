import { z } from 'zod';
import { LONGEST_PLAN, daysBetween } from '@/lib/practice';
import { ApiError, loadSources, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { findTopics, replan, schedule } from '@/lib/server/planner';
import { examDay, isPast, today } from '@/lib/server/practice';
import { aiStep } from '@/lib/server/rate-limit';

export const maxDuration = 120;

const minutes = z.number().int().min(15, 'Plan at least 15 minutes a day').max(720, 'Plan up to 12 hours a day');
const plan = z.object({
  fileIds: z.array(z.string()).max(50).default([]),
  exam: examDay,
  today,
  minutes,
  syllabus: z.string().trim().max(6000, 'Keep the syllabus under 6,000 characters').default(''),
});

/** Makes a new plan, in place of the old one. */
export const PUT = route(async ({ userId, params, body }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  if (isPast(body.exam, body.today)) throw new ApiError(400, 'This day is over. Choose the day of your exam.');
  if (daysBetween(body.today, body.exam) > LONGEST_PLAN) throw new ApiError(400, `Choose a day within the next ${LONGEST_PLAN} days`);
  const files = await loadSources(userId, notebookId, body.fileIds);
  if (!files.length) throw new ApiError(400, 'Add a source first');
  const { topics, missing, wait } = await aiStep(userId, () => findTopics({ files, syllabus: body.syllabus }));
  if (wait) return { wait };
  const { exam, syllabus } = body;
  const data = { topics, missing, done: [], ...schedule({ topics, today: body.today, exam, minutes: body.minutes }) };
  const row = { exam, syllabus, minutes: body.minutes, data };
  return db.studyPlan.upsert({ where: { notebookId }, update: row, create: { notebookId, ...row } });
}, { body: plan, data: true });

const change = z.union([
  z.object({ task: z.string().max(60), done: z.boolean() }),
  z.object({ replan: z.literal(true), today }),
]);

/** Ticks a task, or spreads what is left over the days that remain. */
export const PATCH = route(async ({ userId, params, body }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  // In one transaction with a lock, because tasks may be ticked quickly one after another.
  return db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS ok FROM "StudyPlan" WHERE "notebookId" = ${notebookId} FOR UPDATE`;
    const current = await tx.studyPlan.findUnique({ where: { notebookId } });
    if (!current) throw new ApiError(404, 'This plan no longer exists');
    let { data } = current;
    if (body.replan) {
      if (isPast(current.exam, body.today)) throw new ApiError(400, 'The exam is over. Make a new plan for the next one.');
      data = replan({ data, today: body.today, exam: current.exam, minutes: current.minutes });
    } else {
      if (!data.days.some((d) => d.tasks.some((t) => t.id === body.task))) throw new ApiError(404, 'This task is no longer in the plan');
      const others = data.done.filter((id) => id !== body.task);
      data = { ...data, done: body.done ? [...others, body.task] : others };
    }
    return tx.studyPlan.update({ where: { notebookId }, data: { data } });
  });
}, { body: change, data: true });

export const DELETE = route(async ({ userId, params }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  await db.studyPlan.deleteMany({ where: { notebookId } });
  return { ok: true };
}, { data: true });
