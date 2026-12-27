import { z } from 'zod';
import { fitEvenly, material, readObject, source, system, unusable } from './ai';
import { ApiError } from './errors';
import { db } from './context';
import { markAnswers } from './marking';
import { complete } from './models';
import { fitPassages, keyPassages, searchPassages } from './passages';
import { addReviews } from './revision';

const Topic = z.object({
  topic: z.string().trim().min(1).max(120),
  question: z.string().trim().min(1),
  points: z.array(z.string().trim().min(1)).min(2).transform((list) => list.slice(0, 6)),
  model: z.string().trim().min(1),
  passage: z.coerce.number().int().catch(0),
});

const TASK =
  'A student is going to explain one topic in their own words, with their notes closed. Prepare it from the passages.\n' +
  '- "topic": the topic in 1 to 6 words. "question": one friendly sentence that asks the student to explain it, such as "Explain how a vaccine protects you." Do not give away the answer.\n' +
  '- "points": the 3 to 5 ideas that a full explanation must have, each one short, checkable sentence, from the core idea to the details. Only what the passages support and only what the question asks for.\n' +
  '- "model": a clear explanation in simple words, 60 to 120 words, that makes every point.\n' +
  '- "passage": the number of the passage that explains it best.\n' +
  'Never choose the document itself, its author or its exercises. Write formulas as LaTeX inside $$, with every backslash doubled, chemical ones too: $C_6H_{12}O_6$, and \\\\rightarrow for arrows.\n' +
  'Reply with JSON: {"topic":"...","question":"...","points":["..."],"model":"...","passage":1}';

/** Prepares a topic to explain: the one asked for, or an important one that has not come up yet. */
export async function prepareExplanation({ notebookId, files, topic }) {
  const ids = files.map((f) => f.id);
  const earlier = await db.explanation.findMany({ where: { notebookId }, orderBy: { createdAt: 'desc' }, take: 15, select: { topic: true } });
  let passages = topic ? fitPassages(await searchPassages(ids, topic, 8), 2500) : [];
  if (topic && !passages.length) throw new ApiError(404, 'Your notes do not seem to cover this. Try other words, or another topic.');
  if (!topic) {
    const all = await keyPassages(ids, 40);
    const from = Math.floor(Math.random() * Math.max(1, all.length - 7)); // another part of the notes each time
    passages = fitEvenly(all.slice(from, from + 8), 2500);
  }
  if (!passages.length) throw new ApiError(400, 'There is no text to explain in these PDFs.');
  const note = topic ? `The student wants to explain: ${topic}\n\n`
    : `Choose the most important idea in these passages.${earlier.length ? ` Not one of these: ${earlier.map((e) => e.topic).join('; ')}.` : ''}\n\n`;
  for (let attempt = 0; attempt < 2; attempt++) {
    const made = Topic.safeParse(readObject(await complete([system(TASK), material(passages, note)], { json: true, maxTokens: 1500 }))).data;
    if (!made) continue;
    const { topic: name, question, points, model, passage } = made;
    return db.explanation.create({ data: { notebookId, topic: name, data: { question, points, model, source: source(passages[passage - 1], passage) ?? null } } });
  }
  throw unusable();
}

/** What the page may see: the points and the model answer only after the student has explained. */
export const presentExplanation = ({ id, topic, data, answer, result }) => ({
  id, topic, question: data.question, answer, result, ...(result && { points: data.points, model: data.model, source: data.source }),
});

export async function requireExplanation(userId, id) {
  const found = await db.explanation.findFirst({ where: { id, notebook: { userId } } });
  if (!found) throw new ApiError(404, 'This topic no longer exists');
  return found;
}

export async function checkExplanation(explanation, answer) {
  const { question, points, model, source: from } = explanation.data;
  const [marked] = await markAnswers([{ question, model, answer, points: points.map((text) => ({ text, marks: 1 })) }]);
  const share = marked.points.reduce((sum, p) => sum + { full: 1, half: 0.5, none: 0 }[p], 0) / points.length;
  const result = { percent: Math.round(share * 100), points: marked.points, wrong: marked.wrong, feedback: marked.feedback };
  if (result.percent < 80) {
    await addReviews(explanation.notebookId, [{ key: `explain:${explanation.id}`, origin: 'teachback', front: question, back: model, source: from }]);
  }
  return db.explanation.update({ where: { id: explanation.id }, data: { answer, result } });
}
