import { citedNumbers, normalizeCitations } from '@/lib/citations';
import { refundAiUse } from './rate-limit';

const WORTH_KEEPING = 600; // characters
const CUT_NOTE = '\n\n*The answer stopped here. Say “continue” for the rest.*';

/**
 * Sends an answer while it is being written, as one JSON object per line: { text } pieces, then { message } or { error }.
 * `save` gets the whole answer with its citations and returns the message.
 */
export function answerResponse({ userId, passages, stream, abort, save }) {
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
        content = normalizeCitations(content, passages.length);
        const cited = citedNumbers(content);
        const citations = passages
          .map((p, i) => ({ n: i + 1, chunkId: p.id, fileId: p.fileId, filename: p.filename, page: p.page }))
          .filter((c) => cited.has(c.n));
        send({ message: await save({ content, citations }) });
        controller.close();
      } catch (error) {
        if (abort.signal.aborted) return; // the reader left
        console.error('Answer stream failed', error);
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
}
