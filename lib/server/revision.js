import { Rating, createEmptyCard, fsrs, generatorParameters } from 'ts-fsrs';
import { DAILY_CARDS, addDays } from '@/lib/practice';
import { ApiError } from './errors';
import { db } from './context';

const DAY = 86_400_000;
// Whole days only: a card that was forgotten comes back within the same session, which the page takes care of.
const scheduler = fsrs(generatorParameters({ enable_short_term: false, enable_fuzz: false, maximum_interval: 365 }));
const RATINGS = { again: Rating.Again, hard: Rating.Hard, good: Rating.Good, easy: Rating.Easy };
export const RATING_NAMES = Object.keys(RATINGS);

const KNOWN = 21; // days of memory after which a card counts as learned

/** Adds cards, or brings back the ones that are there already because their question went wrong again. */
export async function addReviews(notebookId, cards) {
  if (!cards.length) return;
  const now = new Date();
  await db.review.createMany({
    data: cards.map(({ source, ...card }) => ({ ...card, notebookId, due: now, ...(source && { source, fileId: source.fileId }) })),
    skipDuplicates: true,
  });
  await db.review.updateMany({ where: { notebookId, key: { in: cards.map((c) => c.key) }, due: { gt: now } }, data: { due: now } });
}

/** Every flashcard of the notebook is also a revision card, whenever it was made. */
async function takeInFlashcards(notebookId) {
  const [cards, known] = await Promise.all([
    db.flashcard.findMany({ where: { file: { notebookId } }, select: { id: true, front: true, back: true, fileId: true } }),
    db.review.findMany({ where: { notebookId, origin: 'flashcard' }, select: { key: true } }),
  ]);
  const have = new Set(known.map((r) => r.key));
  const fresh = cards.filter((c) => !have.has(`card:${c.id}`));
  if (!fresh.length) return;
  await db.review.createMany({
    data: fresh.map(({ id, ...card }) => ({ ...card, key: `card:${id}`, origin: 'flashcard', notebookId, due: new Date() })),
    skipDuplicates: true,
  });
}

/** Flashcards that were replaced or deleted leave revision too, unless the student has already begun to learn them. */
export const forgetFlashcards = (fileId) => db.review.deleteMany({ where: { fileId, origin: 'flashcard', lastReview: null } });

const cardOf = (review) => {
  const { due, last_review: last, ...memory } = review.memory ?? createEmptyCard(review.createdAt);
  return { ...memory, due: new Date(due), ...(last && { last_review: new Date(last) }) };
};

/** When the card is seen again after each rating. Never later than the day before the exam. */
function outcomes(review, now, exam) {
  const all = scheduler.repeat(cardOf(review), now);
  const lastDay = exam ? Date.parse(addDays(exam, -1)) + DAY / 2 : Infinity;
  return Object.fromEntries(Object.entries(RATINGS).map(([name, rating]) => {
    const { card } = all[rating];
    const due = lastDay > now.getTime() + DAY / 2 ? new Date(Math.min(card.due.getTime(), Math.max(lastDay, now.getTime() + DAY))) : card.due;
    return [name, { card, due, days: Math.max(1, Math.round((due - now) / DAY)) }];
  }));
}

const examOf = async (notebookId) => (await db.studyPlan.findUnique({ where: { notebookId }, select: { exam: true } }))?.exam;

/** How much there is to revise in the day that began at `since`. */
export async function reviewCounts(notebookId, since) {
  await takeInFlashcards(notebookId);
  const end = new Date(since.getTime() + DAY);
  const [due, done, total, tomorrow] = await Promise.all([
    db.review.count({ where: { notebookId, due: { lt: end } } }),
    db.review.count({ where: { notebookId, lastReview: { gte: since } } }),
    db.review.count({ where: { notebookId, due: { not: null } } }),
    db.review.count({ where: { notebookId, due: { gte: end, lt: new Date(end.getTime() + DAY) } } }),
  ]);
  const today = Math.min(due, Math.max(0, DAILY_CARDS - done));
  return { today, waiting: due - today, done, total, tomorrow };
}

/** The cards for a session: those that are due first, then new ones. `more` goes on after the day's share. */
export async function reviewSession(notebookId, since, more) {
  const counts = await reviewCounts(notebookId, since);
  const size = more ? Math.min(DAILY_CARDS, counts.today + counts.waiting) : counts.today;
  const end = new Date(since.getTime() + DAY);
  const where = { notebookId, due: { lt: end } };
  const [old, exam] = await Promise.all([
    size ? db.review.findMany({ where: { ...where, lastReview: { not: null } }, orderBy: { due: 'asc' }, take: size }) : [],
    examOf(notebookId),
  ]);
  // Mistakes come before cards that were never seen.
  const fresh = old.length < size ? await db.review.findMany({ where: { ...where, lastReview: null }, orderBy: [{ origin: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }], take: size - old.length }) : [];
  const learned = await db.$queryRaw`SELECT count(*)::int AS n FROM "Review" WHERE "notebookId" = ${notebookId} AND "due" IS NOT NULL AND ("memory"->>'stability')::float >= ${KNOWN}`;
  const now = new Date();
  return {
    ...counts,
    learned: learned[0].n,
    cards: [...old, ...fresh].map((r) => ({
      id: r.id, front: r.front, back: r.back, source: r.source, origin: r.origin, seen: Boolean(r.lastReview),
      days: Object.fromEntries(Object.entries(outcomes(r, now, exam)).map(([name, o]) => [name, o.days])),
    })),
  };
}

export async function requireReview(userId, id) {
  const review = await db.review.findFirst({ where: { id, notebook: { userId } } });
  if (!review) throw new ApiError(404, 'This card no longer exists');
  return review;
}

export async function rateReview(review, rating) {
  const now = new Date();
  const { card, due } = outcomes(review, now, await examOf(review.notebookId))[rating];
  await db.review.update({ where: { id: review.id }, data: { memory: JSON.parse(JSON.stringify(card)), due, lastReview: now } });
  return { due };
}

/** Quiz questions that were answered wrongly. */
export async function addQuizMistakes(notebookId, ids) {
  const wrong = await db.quiz.findMany({ where: { id: { in: ids }, file: { notebookId } } });
  await addReviews(notebookId, wrong.map((q) => {
    const why = q.explanations?.[q.options.indexOf(q.answer)];
    return { key: `quiz:${q.id}`, origin: 'quiz', front: q.question, back: [`**${q.answer}**`, why].filter(Boolean).join('\n\n'), fileId: q.fileId };
  }));
  return wrong.length;
}
