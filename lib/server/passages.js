import { db } from './context';

const TARGET = 900; // characters per passage

/** Splits a source into passages that never cross a page, so each one has a page number. */
export function splitIntoPassages(text) {
  const passages = [];
  text.split('\f').forEach((page, index) => {
    let start = 0;
    while (start < page.length) {
      let end = Math.min(page.length, start + TARGET);
      if (end < page.length) {
        // Prefer to stop after a sentence or line, then after any space.
        const slice = page.slice(start, end);
        const sentence = Math.max(...['. ', '? ', '! ', '। ', '\n'].map((mark) => slice.lastIndexOf(mark)));
        const cut = sentence > TARGET / 2 ? sentence : slice.lastIndexOf(' ');
        if (cut > TARGET / 2) end = start + cut + 1;
        // Never split a character that is stored as two code units.
        else if (/[\uD800-\uDBFF]/.test(page[end - 1])) end -= 1;
      }
      const content = page.slice(start, end);
      if (content.trim()) {
        passages.push({ position: passages.length, page: index + 1, start, content, terms: extractTerms(content) });
      }
      start = end;
    }
  });
  return passages;
}

const STOPWORDS = new Set(
  ('a an and are as at be been but by can could did do does for from had has have he her his how i if in into is it its me my ' +
    'no not of on or our she should so than that the their them then there these they this those to was we were what when ' +
    'where which who whom why will with would you your about tell explain please ' +
    'का की के को में से है हैं था थी थे और या एक यह वह ये वे पर ने भी तो ही कि जो क्या कैसे कौन कब कहाँ क्यों हो कर इस उस').split(' '),
);

/** Unique, normalized words. Light stemming lets "cells" find "cell". */
export function extractTerms(text) {
  const words = text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  const terms = words.filter((w) => !STOPWORDS.has(w) && (w.length > 1 || /\p{N}/u.test(w))).map(stem);
  return [...new Set(terms)];
}

/** How much two texts share, from 0 to 1. */
export function likeness(a, b) {
  const [x, y] = [a, b].map((text) => new Set(extractTerms(text)));
  const shared = [...x].filter((term) => y.has(term)).length;
  return shared / (x.size + y.size - shared || 1);
}

function stem(word) {
  if (!/^[a-z]{4,}$/.test(word)) return word;
  return word
    .replace(/ies$/, 'y')
    .replace(/([^s])s$/, '$1')
    .replace(/(.{3,})(ing|ed)$/, '$1')
    .replace(/(.{3,})e$/, '$1');
}

/** The passages that best match the question. Rare words count for more than common ones. */
export async function searchPassages(fileIds, query, limit = 8) {
  const terms = extractTerms(query).slice(0, 40);
  if (!terms.length || !fileIds.length) return [];
  return db.$queryRaw`
    WITH scoped AS (SELECT "id", "terms" FROM "Chunk" WHERE "fileId" = ANY(${fileIds})),
    hits AS (SELECT s."id", q.term FROM scoped s JOIN unnest(${terms}::text[]) AS q(term) ON q.term = ANY(s."terms")),
    weights AS (SELECT term, ln(1 + (SELECT count(*) FROM scoped)::float / count(*)) AS weight FROM hits GROUP BY term),
    best AS (
      SELECT h."id", sum(w.weight) AS score FROM hits h JOIN weights w USING (term)
      GROUP BY h."id" ORDER BY score DESC, h."id" LIMIT ${limit}
    )
    SELECT c."id", c."fileId", c."page", c."content", f."filename"
    FROM best b JOIN "Chunk" c ON c."id" = b."id" JOIN "File" f ON f."id" = c."fileId"
    ORDER BY b.score DESC, c."id"`;
}

/** All text of the sources in reading order, or null when it is longer than `budget` tokens. */
export async function wholeText(fileIds, budget) {
  const [{ length }] = await db.$queryRaw`SELECT coalesce(sum(length("content")), 0)::int AS length FROM "Chunk" WHERE "fileId" = ANY(${fileIds})`;
  if (length > budget * 4) return null;
  const passages = await db.$queryRaw`
    SELECT c."id", c."fileId", c."page", c."content", f."filename" FROM "Chunk" c JOIN "File" f ON f."id" = c."fileId"
    WHERE c."fileId" = ANY(${fileIds}) ORDER BY f."createdAt", c."fileId", c."position"`;
  return fitPassages(passages, budget).length === passages.length ? passages : null;
}

/** The given passages with the ones just before and after them, in reading order. */
export async function withNeighbours(ids, reach) {
  if (!ids.length) return [];
  return db.$queryRaw`
    SELECT DISTINCT c."id", c."fileId", c."page", c."content", f."filename", f."createdAt", c."position"
    FROM "Chunk" hit JOIN "Chunk" c ON c."fileId" = hit."fileId" AND abs(c."position" - hit."position") <= ${reach}::int
    JOIN "File" f ON f."id" = c."fileId"
    WHERE hit."id" = ANY(${ids}) ORDER BY f."createdAt", c."fileId", c."position"`;
}

/** Passages spread evenly over every source, for overviews and study material. */
export async function samplePassages(fileIds, total = 16) {
  if (!fileIds.length) return [];
  const each = Math.max(1, Math.floor(total / fileIds.length));
  return db.$queryRaw`
    WITH numbered AS (
      SELECT c."id", c."fileId", c."position", c."page", c."content", f."filename", f."createdAt",
        ntile(${each}::int) OVER (PARTITION BY c."fileId" ORDER BY c."position") AS bucket
      FROM "Chunk" c JOIN "File" f ON f."id" = c."fileId" WHERE c."fileId" = ANY(${fileIds})
    ), picked AS (
      SELECT DISTINCT ON ("fileId", bucket) * FROM numbered ORDER BY "fileId", bucket, "position"
    )
    SELECT "id", "fileId", "page", "content", "filename" FROM picked ORDER BY "createdAt", "fileId", "position"
    LIMIT ${total}`;
}

/**
 * The passages that say most about the main subject, in reading order. The source is cut into equal
 * stretches and each gives its passage with the most recurring words, so cover pages, reference lists
 * and side remarks lose to the text that explains the topic.
 */
export async function keyPassages(fileIds, total) {
  if (!fileIds.length) return [];
  const each = Math.max(1, Math.floor(total / fileIds.length));
  return db.$queryRaw`
    WITH chunks AS (
      SELECT c.*, f."filename", f."createdAt", count(*) OVER (PARTITION BY c."fileId") AS size,
        ntile(${each}::int) OVER (PARTITION BY c."fileId" ORDER BY c."position") AS bucket
      FROM "Chunk" c JOIN "File" f ON f."id" = c."fileId" WHERE c."fileId" = ANY(${fileIds})
    ), words AS (SELECT "id", "fileId", size, unnest("terms") AS term FROM chunks),
    common AS (
      -- Words on nearly every passage are page headers or filler, not a topic.
      SELECT "fileId", term, ln(count(*)) AS weight FROM words GROUP BY "fileId", term, size
      HAVING count(*) > 1 AND count(*) <= greatest(2, size * 0.6)
    ), scored AS (
      SELECT w."id", sum(k.weight) AS score FROM words w JOIN common k USING ("fileId", term) GROUP BY w."id"
    ), picked AS (
      SELECT DISTINCT ON (c."fileId", c.bucket) c.* FROM chunks c LEFT JOIN scored s USING ("id")
      ORDER BY c."fileId", c.bucket, coalesce(s.score, 0) DESC, c."position"
    )
    SELECT "id", "fileId", "page", "content", "filename" FROM picked ORDER BY "createdAt", "fileId", "position"
    LIMIT ${total}`;
}

// Rough count: about 4 characters per token in English, about 2 in scripts such as Devanagari.
const tokens = (text) => {
  const ascii = text.match(/[\x00-\x7F]/g)?.length ?? 0;
  return ascii / 4 + (text.length - ascii) / 2;
};

/** Keeps passages, in order, until the token budget is used up. */
export function fitPassages(passages, budget) {
  const kept = [];
  let used = 0;
  for (const passage of passages) {
    used += tokens(passage.content) + 15;
    if (kept.length && used > budget) break;
    kept.push(passage);
  }
  return kept;
}
