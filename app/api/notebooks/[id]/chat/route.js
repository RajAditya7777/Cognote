import { z } from 'zod';
import { normalizeCitations } from '@/lib/citations';
import { loadSources, requireNotebook, route } from '@/lib/server/api';
import { db } from '@/lib/server/context';
import { notebookMessages } from '@/lib/server/messages';
import { prisma } from '@/lib/server/prisma';
import { limitAiUse, refundAiUse } from '@/lib/server/rate-limit';
import { replyAsTutor } from '@/lib/server/tutor';

export const maxDuration = 300;

const WORTH_KEEPING = 600; // characters
const CUT_NOTE = '\n\n*The answer stopped here. Say “continue” for the rest.*';

const body = z.object({
  message: z.string().trim().min(1, 'Message is required').max(4000, 'Keep messages under 4,000 characters'),
  fileIds: z.array(z.string()).max(50).default([]),
});

/** Replies with one JSON object per line: { text } pieces, then { message } or { error }. */
export const POST = route(
  async ({ userId, params, body: { message, fileIds } }) => {
    const { id: notebookId, customPrompt: plan } = await requireNotebook(userId, params.id);
    const [files, history, user] = await Promise.all([
      loadSources(userId, notebookId, fileIds),
      notebookMessages(userId, notebookId, 24),
      prisma.user.findUnique({ where: { id: userId }, select: { customPrompt: true } }),
    ]);
    await limitAiUse(userId);

    const askedAt = new Date();
    const abort = new AbortController();
    const { passages, stream, plan: newPlan } = await replyAsTutor({
      files, history, message, customPrompt: user?.customPrompt, plan, signal: abort.signal,
    }).catch(async (error) => {
      await refundAiUse(userId);
      throw error;
    });

    const encoder = new TextEncoder();
    const output = new ReadableStream({
      async start(controller) {
        const send = (data) => controller.enqueue(encoder.encode(`${JSON.stringify(data)}\n`));
        try {
          let content = '';
          try {
            for await (const text of stream) {
              content += text;
              send({ text });
            }
          } catch (error) {
            // Most of a lesson is worth keeping, and the tutor can go on from where it stopped.
            if (abort.signal.aborted || content.length < WORTH_KEEPING) throw error;
            console.warn('Answer cut short', error.message);
            content += CUT_NOTE;
          }
          if (!content.trim()) throw new Error('Empty answer');
          content = normalizeCitations(content);
          const cited = new Set([...content.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
          const citations = passages
            .map((p, i) => ({ n: i + 1, chunkId: p.id, fileId: p.fileId, filename: p.filename, page: p.page }))
            .filter((c) => cited.has(c.n));

          // Saved together, so a failed answer never leaves an orphaned question.
          const [, answer] = await db.$transaction([
            db.message.create({ data: { userId, notebookId, role: 'user', content: message, createdAt: askedAt } }),
            db.message.create({ data: { userId, notebookId, role: 'assistant', content, citations, createdAt: new Date() } }),
            db.notebook.update({ where: { id: notebookId }, data: { updatedAt: new Date(), ...(newPlan && { customPrompt: newPlan }) } }),
          ]);
          send({ message: { id: answer.id, role: answer.role, content, citations, ...(newPlan && { plan: newPlan }) } });
          controller.close();
        } catch (error) {
          if (abort.signal.aborted) return; // the reader left
          console.error('Chat stream failed', error);
          await refundAiUse(userId).catch(console.error);
          send({ error: 'The answer was interrupted. Please try again.' });
          controller.close();
        }
      },
      cancel() {
        abort.abort();
      },
    });
    return new Response(output, {
      headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  },
  { body, data: true },
);
