import { z } from 'zod';
import { fitEvenly, material, readObject, source, system } from './ai';
import { db } from './context';
import { complete } from './models';
import { extractTerms, keyPassages } from './passages';
import { aiStep } from './rate-limit';

const SHOWN = 8;
const Topic = z.object({ name: z.string().trim().min(1).max(80), passage: z.coerce.number().int().catch(0) });

const TASK =
  'List topics from these passages that a student could explain out loud in one or two minutes, in the order the notes teach them.\n' +
  '- 6 to 12 topics, fewer if the notes are short. "name" is 1 to 6 words, specific and in the words of the notes, such as "How vaccines work" and not "Introduction".\n' +
  '- "passage": the number of the passage that explains it best.\n' +
  'Skip anything about the document itself: its author, preface, exercises or references.\n' +
  'Reply with JSON: {"topics":[{"name":"...","passage":1}]}';

/** Finds the topics of the PDFs that have none yet, and keeps them, so that this is done once per PDF. */
async function findTopics(files) {
  const passages = fitEvenly(await keyPassages(files.map((f) => f.id), Math.max(16, files.length)), 3000);
  if (!passages.length) return [];
  const reply = readObject(await complete([system(TASK), material(passages)], { json: true, maxTokens: 1200, fast: true }));
  const topics = (Array.isArray(reply?.topics) ? reply.topics : []).flatMap((item) => {
    const topic = Topic.safeParse(item).data;
    const from = topic && source(passages[topic.passage - 1], topic.passage);
    return from ? [{ name: topic.name, fileId: from.fileId, page: from.page }] : [];
  });
  const read = new Set(passages.map((p) => p.fileId)); // with many PDFs, some may have had no room
  if (topics.length) {
    await db.material.createMany({
      data: files.filter((f) => read.has(f.id)).map(({ id }) => ({ fileId: id, type: 'topics', data: topics.filter((t) => t.fileId === id) })),
      skipDuplicates: true,
    });
  }
  return topics;
}

/** Topics to explain, as { topics: [{ name, studied }] }, or { wait }, see aiStep(). The ones the student went through in the chat or ticked in the plan come first. */
export async function suggestTopics({ userId, notebookId, files }) {
  const ids = files.map((f) => f.id);
  const [plan, answers] = await Promise.all([
    db.studyPlan.findUnique({ where: { notebookId }, select: { data: true } }),
    db.message.findMany({ where: { notebookId, role: 'assistant' }, orderBy: { createdAt: 'desc' }, take: 60, select: { content: true, citations: true } }),
  ]);
  const learnt = new Set();
  let topics = [];
  if (plan) {
    const { days, done } = plan.data;
    for (const task of days.flatMap((d) => d.tasks)) if (task.kind === 'learn' && done.includes(task.id)) learnt.add(task.topic);
    topics = plan.data.topics.filter((t) => ids.includes(t.source?.fileId)).map((t) => ({ id: t.id, name: t.name, fileId: t.source.fileId, page: t.source.page }));
  }
  if (!topics.length) {
    const kept = await db.material.findMany({ where: { fileId: { in: ids }, type: 'topics' }, select: { fileId: true, data: true } });
    const have = new Set(kept.map((m) => m.fileId));
    const fresh = files.filter((f) => !have.has(f.id));
    const found = fresh.length ? await aiStep(userId, () => findTopics(fresh)) : [];
    if (found.wait) return found;
    topics = [...kept.flatMap((m) => m.data), ...found];
  }

  // Studied means that an answer used the page the topic is on, and most words of its name.
  const read = answers.map(({ content, citations }) => ({ terms: new Set(extractTerms(content)), pages: new Set((citations ?? []).map((c) => `${c.fileId}:${c.page}`)) }));
  const seen = new Set();
  const list = topics
    .filter(({ name }) => !seen.has(name.toLowerCase()) && seen.add(name.toLowerCase()))
    .map(({ id, name, fileId, page }) => {
      const terms = extractTerms(name);
      return { name, studied: learnt.has(id) || read.some((m) => m.pages.has(`${fileId}:${page}`) && terms.filter((t) => m.terms.has(t)).length > terms.length * 0.6) };
    })
    .sort((a, b) => b.studied - a.studied)
    .slice(0, SHOWN);
  return { topics: list };
}
