import { z } from 'zod';
import { MAX_QUOTE } from '@/lib/limits';
import { answerResponse } from '@/lib/server/answer-stream';
import { ApiError, loadSources, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { DOUBT_FIELDS, requireDoubt, textAround } from '@/lib/server/doubts';
import { notebookMessages } from '@/lib/server/messages';
import { prisma } from '@/lib/server/prisma';
import { limitAiUse, refundAiUse } from '@/lib/server/rate-limit';
import { clearDoubt } from '@/lib/server/tutor';

export const maxDuration = 120;

const MAX_TURNS = 40;

export const GET = route(async ({ userId, params }) => {
  const { id: notebookId } = await requireNotebook(userId, params.id);
  return db.doubt.findMany({ where: { notebookId }, orderBy: { updatedAt: 'desc' }, take: 50, select: DOUBT_FIELDS });
}, { data: true });

const body = z.object({
  question: z.string().trim().min(1, 'Write your doubt first').max(2000, 'Keep a doubt under 2,000 characters'),
  doubtId: z.string().optional(), // to go on with an earlier one
  quote: z.string().trim().max(MAX_QUOTE, 'Select a shorter part').default(''),
  messageId: z.string().max(100).optional(), // the answer the quote is from
  fileIds: z.array(z.string()).max(50).default([]),
});

/** Clears a doubt without touching the chat. Replies like the chat does, and the message is the whole doubt. */
export const POST = route(async ({ userId, params, body: { question, doubtId, fileIds, ...asked } }) => {
  const { id: notebookId, customPrompt: plan } = await requireNotebook(userId, params.id);
  const known = doubtId ? await requireDoubt(userId, doubtId) : null;
  if (known && known.notebookId !== notebookId) throw new ApiError(404, 'This doubt no longer exists');
  if (known?.turns.length >= MAX_TURNS) throw new ApiError(400, 'This doubt has become long. Please start a new one.');
  const { quote, messageId } = known ?? asked;
  const turns = known?.turns ?? [];
  const [files, chat, user, around] = await Promise.all([
    loadSources(userId, notebookId, fileIds),
    notebookMessages(userId, notebookId, 6),
    prisma.user.findUnique({ where: { id: userId }, select: { customPrompt: true } }),
    textAround(userId, messageId, quote),
  ]);
  await limitAiUse(userId);

  const abort = new AbortController();
  const { passages, stream } = await clearDoubt({
    files, chat, quote, around, turns, question, customPrompt: user?.customPrompt, plan, signal: abort.signal,
  }).catch(async (error) => {
    await refundAiUse(userId);
    throw error;
  });
  return answerResponse({
    userId, passages, stream, abort,
    save: ({ content, citations }) => {
      const next = [...turns, { question, answer: content, citations }];
      return known
        ? db.doubt.update({ where: { id: known.id }, data: { turns: next }, select: DOUBT_FIELDS })
        : db.doubt.create({ data: { notebookId, quote, messageId, turns: next }, select: DOUBT_FIELDS });
    },
  });
}, { body, data: true });
