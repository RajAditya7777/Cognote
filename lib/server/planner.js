import { z } from 'zod';
import { addDays, daysBetween } from '@/lib/practice';
import { fitEvenly, material, readObject, source, system, unusable } from './ai';
import { ApiError } from './errors';
import { complete } from './models';
import { syllabusTopics } from './mock';
import { keyPassages, searchPassages } from './passages';

const MAX_TOPICS = 30;
const LEVELS = ['easy', 'medium', 'hard'];
const Topic = z.object({
  name: z.string().trim().min(1).max(120),
  level: z.string().toLowerCase().pipe(z.enum(LEVELS)).catch('medium'),
  importance: z.string().toLowerCase().pipe(z.enum(['high', 'medium', 'low'])).catch('medium'),
  focus: z.string().trim().max(240).catch(''),
  passage: z.coerce.number().int().catch(0),
});

const TASK =
  'You help a student plan their revision for an exam. List the topics to study, in the order they are best learned: what others build on comes first.\n' +
  '- If a syllabus is given, it decides the topics: cover every part of it, and nothing outside it. Join small parts that belong together. Without a syllabus, take the topics from the passages.\n' +
  `- 3 to ${MAX_TOPICS} topics. Each can be studied in one sitting. "name" is 1 to 7 words.\n` +
  '- "level": "easy" for facts and simple definitions, "medium" for ideas that need explaining, "hard" for long processes, calculations, derivations or things students often get wrong. Judge honestly; they are not all medium.\n' +
  '- "importance": "high" for what the subject rests on or most of the notes are about, "low" for side topics. At most half may be high.\n' +
  '- "focus": one short sentence on what exactly to be able to do or explain, such as "Draw the cycle and explain each step."\n' +
  '- "passage": the number of the passage that covers it, or 0 if none does.\n' +
  'Skip anything about the document itself: its author, preface, exercises or references.\n' +
  'Reply with JSON: {"topics":[{"name":"...","level":"medium","importance":"high","focus":"...","passage":1}]}';

/** Finds the topics to study, how hard and how important each one is, and the parts of the syllabus the notes say nothing about. */
export async function findTopics({ files, syllabus }) {
  const ids = files.map((f) => f.id);
  const parts = syllabusTopics(syllabus);
  const key = await keyPassages(ids, 60);
  let passages = key;
  const missing = [];
  if (parts.length) {
    // Something on every part of the syllabus, so that what the notes lack can be told apart.
    const found = [];
    for (const part of parts.slice(0, 40)) {
      const hits = await searchPassages(ids, part, 2);
      if (!hits.length) missing.push(part.slice(0, 120));
      found.push(...hits);
    }
    const seen = new Set();
    passages = [...found, ...key].filter((p) => !seen.has(p.id) && seen.add(p.id));
  }
  if (!passages.length) throw new ApiError(400, 'There is no text to plan from in these PDFs.');
  const note = syllabus ? `The exam syllabus:\n"""\n${syllabus}\n"""\n\n` : '';
  const few = fitEvenly(passages, syllabus.length > 3000 ? 1500 : 3000);
  const many = fitEvenly(passages, 16_000);
  for (let attempt = 0; attempt < 2; attempt++) {
    // Each model gets as many passages as it has room for, so the passage numbers must be looked up by text.
    const numbered = new Map(many.map((p, i) => [p.id, i + 1]));
    const own = few.map((p) => ({ ...p, n: numbered.get(p.id) ?? many.push(p) }));
    const reply = readObject(await complete([system(TASK), material(own, note)], {
      json: true, maxTokens: 2800, large: { messages: [system(TASK), material(many.slice(0, numbered.size), note)], maxTokens: 4000 },
    }));
    const names = new Set();
    const topics = (Array.isArray(reply?.topics) ? reply.topics : [])
      .flatMap((t) => Topic.safeParse(t).data ?? [])
      .filter((t) => !names.has(t.name.toLowerCase()) && names.add(t.name.toLowerCase()))
      .slice(0, MAX_TOPICS);
    if (topics.length) return { missing, topics: topics.map(({ passage, ...t }, i) => ({ id: `t${i}`, ...t, source: source(many[passage - 1], passage) ?? null })) };
  }
  throw unusable();
}

const LENGTH = { easy: 25, medium: 40, hard: 50 }; // minutes
const WORTH = { high: 3, medium: 2, low: 1 };
const five = (minutes) => Math.max(10, Math.round(minutes / 5) * 5);

/**
 * Places topics on the days from `today` until the day before the exam (or today, when that is the exam).
 * Returns { days: [{ day, tasks }], left: [topic ids there is no time for], tight }.
 * A task is { id, kind: 'learn' | 'explain' | 'revise' | 'mock', topic?, part?, minutes }.
 */
export function schedule({ topics, today, exam, minutes }) {
  const count = Math.max(1, daysBetween(today, exam));
  // The time at the end goes to a mock and revision, once there is enough of it.
  const closing = count >= 10 ? 2 : count >= 3 ? 1 : 0;
  const learning = count - closing;
  const review = Math.min(15, five(minutes * 0.15)); // each day after the first
  const room = (i) => Math.max(15, minutes - (i > 0 ? review : 0));
  const total = Array.from({ length: learning }, (_, i) => room(i)).reduce((a, b) => a + b, 0) - (learning - 1) * 5; // topics never fill the days exactly

  let chosen = topics.map((t) => ({ ...t, minutes: LENGTH[t.level] }));
  const need = (list) => list.reduce((sum, t) => sum + t.minutes, 0);
  const tight = need(chosen) > total;
  if (tight) {
    // Less time for each topic, and then the most important ones first. Among equals, the quicker ones.
    chosen = chosen.map((t) => ({ ...t, minutes: five(t.minutes * Math.max(0.6, total / need(chosen))) }));
    const ranked = [...chosen].sort((a, b) => WORTH[b.importance] - WORTH[a.importance] || a.minutes - b.minutes);
    const kept = new Set();
    let used = 0;
    for (const t of ranked) {
      // What is left of the time can still go to a shorter look at the next topic.
      if (used + t.minutes > total && kept.size) t.minutes = Math.floor((total - used) / 5) * 5;
      if (t.minutes < 15 && used + 15 > total) continue;
      kept.add(t.id);
      used += t.minutes;
    }
    chosen = chosen.filter((t) => kept.has(t.id));
  }
  const left = topics.filter((t) => !chosen.some((c) => c.id === t.id)).map((t) => t.id);

  const days = Array.from({ length: count }, (_, i) => ({ day: addDays(today, i), tasks: [] }));
  const free = Array.from({ length: learning }, (_, i) => room(i));
  const add = (i, task) => {
    days[i].tasks.push({ id: `${days[i].day}-${days[i].tasks.length}`, ...task });
    if (i < learning) free[i] -= task.minutes;
  };
  // With time to spare, the topics are spread out instead of filling the first days.
  const pace = need(chosen) / learning;
  let done = 0;
  let at = 0;
  for (const t of chosen) {
    at = Math.min(learning - 1, Math.max(at, Math.floor((done + 0.01) / Math.max(pace, 1))));
    while (at < learning - 1 && free[at] < Math.min(15, t.minutes)) at++;
    let rest = t.minutes;
    const pieces = [];
    while (rest > 0) {
      const last = at === learning - 1;
      const now = last || rest - free[at] <= 10 ? rest : Math.min(rest, Math.max(15, Math.floor(free[at] / 5) * 5));
      const task = { kind: 'learn', topic: t.id, minutes: now };
      add(at, task);
      pieces.push(days[at].tasks.at(-1));
      rest -= now;
      if (rest > 0) at++;
    }
    if (pieces.length > 1) pieces.forEach((task, i) => { task.part = [i + 1, pieces.length]; });
    done += t.minutes;
  }

  // Practice in the time that is left: explain what was learned the day before, hardest first.
  for (let i = 1; i < learning; i++) {
    const before = days.slice(0, i).flatMap((d) => d.tasks).filter((t) => t.kind === 'learn');
    const explained = new Set(days.flatMap((d) => d.tasks).filter((t) => t.kind === 'explain').map((t) => t.topic));
    const candidates = [...new Set(before.map((t) => t.topic))].filter((id) => !explained.has(id)).map((id) => topics.find((t) => t.id === id));
    const next = candidates.sort((a, b) => LEVELS.indexOf(b.level) - LEVELS.indexOf(a.level))[0];
    if (next && free[i] >= 10) add(i, { kind: 'explain', topic: next.id, minutes: 10 });
    add(i, { kind: 'revise', minutes: review });
  }
  // A mock at the halfway point of a long plan shows what is still weak while there is time.
  if (learning >= 8) {
    const half = Math.floor(learning * 0.6);
    if (free[half] >= 20) add(half, { kind: 'mock', minutes: Math.min(60, five(free[half])) });
  }
  for (let i = learning; i < count; i++) {
    add(i, { kind: 'mock', minutes: five(minutes * 0.6) });
    add(i, { kind: 'revise', minutes: five(minutes * 0.4) });
  }
  if (!closing && count > 1 && free[count - 1] >= 15) add(count - 1, { kind: 'mock', minutes: 15 });
  return { days, left, tight };
}

/** Spreads what is not finished over the days that remain. What was done stays where it was. */
export function replan({ data, today, exam, minutes }) {
  const done = new Set(data.done);
  const open = new Set(data.days.flatMap((d) => d.tasks).filter((t) => t.kind === 'learn' && !done.has(t.id)).map((t) => t.topic));
  const topics = data.topics.filter((t) => open.has(t.id) || data.left.includes(t.id));
  const past = data.days.map((d) => ({ ...d, tasks: d.tasks.filter((t) => done.has(t.id)) })).filter((d) => d.tasks.length);
  const next = schedule({ topics, today, exam, minutes });
  // Finished today, or ahead of time.
  const finished = past.filter((d) => d.day >= today).flatMap((d) => d.tasks);
  const version = (data.version ?? 0) + 1; // keeps the ids of new tasks apart from the old ones
  const days = next.days.map((d, i) => ({ ...d, tasks: [...(i === 0 ? finished : []), ...d.tasks.map((t) => ({ ...t, id: `${t.id}-v${version}` }))] }));
  return { ...data, ...next, version, days: [...past.filter((d) => d.day < today), ...days] };
}
