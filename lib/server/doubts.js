import { stripCitations } from '@/lib/citations';
import { stripDiagrams } from '@/lib/diagram';
import { ApiError } from './errors';
import { db } from './context';
import { extractTerms } from './passages';

export const DOUBT_FIELDS = { id: true, quote: true, turns: true, updatedAt: true };
const AROUND = 1800; // characters

export async function requireDoubt(userId, id) {
  const doubt = await db.doubt.findFirst({ where: { id, notebook: { userId } } });
  if (!doubt) throw new ApiError(404, 'This doubt no longer exists');
  return doubt;
}

/** The part of an answer that the student selected something from. The selection has lost its Markdown, so shared words find it. */
export async function textAround(userId, messageId, quote) {
  const message = messageId && await db.message.findFirst({ where: { id: messageId, userId }, select: { content: true } });
  if (!message) return '';
  const parts = stripCitations(stripDiagrams(message.content)).split(/\n{2,}/);
  const wanted = new Set(extractTerms(quote));
  const scores = parts.map((part) => extractTerms(part).filter((term) => wanted.has(term)).length);
  let from = scores.indexOf(Math.max(...scores));
  let to = from + 1;
  let length = parts[from].length;
  // Grows upwards first, because what a sentence refers to comes before it.
  while (from > 0 || to < parts.length) {
    const next = from > 0 && (to - from) % 3 !== 0 ? from - 1 : to < parts.length ? to : from - 1;
    length += parts[next].length;
    if (length > AROUND) break;
    if (next < from) from = next;
    else to = next + 1;
  }
  return parts.slice(from, to).join('\n\n').slice(0, AROUND * 1.5);
}
