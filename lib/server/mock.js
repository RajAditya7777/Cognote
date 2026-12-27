import { z } from 'zod';
import { countOf, questionParts } from '@/lib/practice';
import { fitEvenly, material, readObject, shuffled, source, system } from './ai';
import { ApiError } from './errors';
import { db } from './context';
import { markAnswers, shareMarks } from './marking';
import { complete } from './models';
import { extractTerms, fitPassages, keyPassages, searchPassages } from './passages';
import { addReviews } from './revision';

const PASSAGE_TOKENS = 2500;
// Questions written in one request, so that each fits the free limits.
const AT_ONCE = { mcq: 5, truefalse: 8, blank: 8, vshort: 5, short: 4, long: 2, case: 1 };
const MAX_MISSES = 4; // rounds without a usable question before a section is cut short

const text = z.string().trim().min(1);
const base = { topic: z.string().trim().max(80).catch(''), passage: z.coerce.number().int().catch(0) };
// Some models repeat the marks in the text.
const Point = z.object({ text: text.transform((t) => t.replace(/\s*[([]\s*[\d.½]+\s*marks?\s*[)\]]\.?$/i, '')), marks: z.coerce.number().catch(1) });
const SHAPES = {
  mcq: z.object({ ...base, question: text, options: z.array(text).length(4), answerIndex: z.number().int().min(0).max(3), why: z.string().default('') })
    .refine((q) => new Set(q.options).size === 4),
  truefalse: z.object({ ...base, question: text, answer: z.boolean(), why: z.string().default('') }),
  blank: z.object({ ...base, question: text.refine((q) => /_{2,}/.test(q)), answer: text, accept: z.array(z.string()).catch([]), why: z.string().default('') }),
  written: z.object({ ...base, question: text, points: z.array(Point).min(1), answer: text }),
  case: z.object({ ...base, scene: text, parts: z.array(z.object({ question: text, points: z.array(Point).min(1), answer: text })).min(1) }),
};

const COMMON =
  '- Ask about the ideas that matter most in the passages: central concepts, causes, processes, differences and results. Never about the document itself, its author, headings, page numbers or exercises.\n' +
  '- Each question must make sense on its own, without "according to the passage". The passages must support the answer.\n' +
  '- "topic" is the topic in 1 to 4 words. "passage" is the number of the passage that supports the answer best.\n' +
  '- Write formulas as LaTeX inside $$, with every backslash doubled, chemical ones too: $C_6H_{12}O_6$, and \\\\rightarrow for arrows. No line breaks inside the JSON text.\n';

const WHY = '"why" explains the answer in one or two short sentences.';
const pointsRule = (marks) => `"points" lists what a full answer must say, for ${marks} marks in total: each point is one checkable idea in one sentence, taken from the passages, with its marks. Use ${Math.min(6, Math.max(1, Math.floor(marks)))} to ${Math.min(7, Math.max(2, Math.round(marks * 1.4)))} points and never ask for more than the question does. "answer" is a model answer a good student could write that makes every point.`;

const TASKS = {
  mcq: (n) => `Write exactly ${n} multiple-choice questions, each with 4 different options and one correct answer. Test understanding, not bare recall. Wrong options must be believable mistakes of similar length. No "all of the above". ${WHY}\n` +
    '{"questions":[{"topic":"...","question":"...","options":["","","",""],"answerIndex":0,"why":"...","passage":1}]} answerIndex counts from 0.',
  truefalse: (n) => `Write exactly ${n} statements that are clearly true or clearly false, about half of each. A false one must be a mistake students really make, not a trick of wording. ${WHY}\n` +
    '{"questions":[{"topic":"...","question":"a statement","answer":true,"why":"...","passage":1}]}',
  blank: (n) => `Write exactly ${n} fill-in-the-blank sentences. Each has one blank, written ____, for a key term of 1 to 3 words that only one idea fits. "accept" lists other correct ways to write it. ${WHY}\n` +
    '{"questions":[{"topic":"...","question":"... ____ ...","answer":"...","accept":["..."],"why":"...","passage":1}]}',
  vshort: (n, marks) => `Write exactly ${n} very short answer questions worth ${marks} marks each, answered in one or two sentences: define, name and say why, state one difference. ${pointsRule(marks)}\n${WRITTEN}`,
  short: (n, marks) => `Write exactly ${n} short answer questions worth ${marks} marks each, answered in one paragraph: explain how or why, compare, give the steps. ${pointsRule(marks)}\n${WRITTEN}`,
  long: (n, marks) => `Write exactly ${n} long answer questions worth ${marks} marks each, answered in several paragraphs: explain a whole process, compare in depth, derive or discuss with examples. ${pointsRule(marks)}\n${WRITTEN}`,
  case: (n, marks) => {
    const parts = Math.min(4, Math.max(1, Math.floor(marks / 2)));
    return `Write one case study worth ${marks} marks. "scene" is a realistic situation from everyday life or work, 80 to 130 words, with people, facts and numbers, where the ideas in the passages apply. Do not explain the ideas in it. Its facts must fit together and lead to one clear answer for each question; read it again and check each answer against them. ` +
      `Then ask exactly ${parts} question${parts > 1 ? 's' : ''} that can only be answered by applying the ideas to this situation. For each part, ${pointsRule(marks / parts)}\n` +
      '{"questions":[{"topic":"...","scene":"...","parts":[{"question":"...","points":[{"text":"...","marks":1}],"answer":"..."}],"passage":1}]}';
  },
};
const WRITTEN = '{"questions":[{"topic":"...","question":"...","points":[{"text":"...","marks":1}],"answer":"...","passage":1}]}';

const asked = (q) => q.question ?? q.scene;

function similar(a, b) {
  const [x, y] = [a, b].map((t) => new Set(extractTerms(t)));
  const shared = [...x].filter((term) => y.has(term)).length;
  return shared / (x.size + y.size - shared || 1) > 0.6;
}

/** The parts of a pasted syllabus: its lines, or the items between commas when it is one line. */
export function syllabusTopics(syllabus) {
  const lines = syllabus.split(/[\n;•]+/).map((l) => l.trim()).filter((l) => l.length > 2);
  return lines.length > 1 ? lines : syllabus.split(',').map((l) => l.trim()).filter((l) => l.length > 2);
}

/** The passages one round of questions is about. Every round takes another part of the syllabus or the notes. */
async function roundPassages({ fileIds, syllabus, round, rounds, number }) {
  const topics = syllabusTopics(syllabus);
  if (topics.length) {
    const size = Math.ceil(topics.length / rounds);
    const mine = Array.from({ length: size }, (_, i) => topics[(round * size + i) % topics.length]);
    const found = await searchPassages(fileIds, mine.join(' ').slice(0, 600), 8);
    if (found.length >= 2) {
      return { passages: fitPassages(found, PASSAGE_TOKENS), note: `Ask only about these parts of the exam syllabus: ${[...new Set(mine)].join('; ').slice(0, 600)}\n\n` };
    }
  }
  const all = await keyPassages(fileIds, Math.min(96, Math.max(12, rounds * 8)));
  const note = topics.length ? `Stay within the exam syllabus: ${topics.join('; ').slice(0, 800)}\n\n` : '';
  if (fitPassages(all, PASSAGE_TOKENS).length === all.length) return { passages: all, note };
  const size = all.length / rounds;
  const at = (round + number - 1) % rounds; // a new mock pairs the parts with other question types
  const part = all.slice(Math.floor(at * size), Math.max(Math.floor(at * size) + 1, Math.floor((at + 1) * size)));
  return { passages: fitEvenly(part, PASSAGE_TOKENS), note };
}

/** Turns what the AI wrote into a question as it is stored. */
function finish(raw, { type, marks }, passages) {
  // The model does not always say which passage it used.
  const words = extractTerms(JSON.stringify(raw));
  const best = () => passages.map((p) => { const mine = new Set(extractTerms(p.content)); return [words.filter((w) => mine.has(w)).length, p]; }).sort((a, b) => b[0] - a[0])[0][1];
  const common = { type, marks, topic: raw.topic, source: source(passages[raw.passage - 1] ?? best(), 1) };
  if (type === 'mcq') {
    const order = shuffled([0, 1, 2, 3]); // models tend to put the right answer in the same place
    return { ...common, question: raw.question, options: order.map((i) => raw.options[i]), answer: order.indexOf(raw.answerIndex), why: raw.why };
  }
  if (type === 'truefalse') return { ...common, question: raw.question, answer: raw.answer, why: raw.why };
  if (type === 'blank') return { ...common, question: raw.question.replace(/_{2,}/, '____'), answer: raw.answer, accept: raw.accept, why: raw.why };
  if (type === 'case') {
    const parts = shareMarks(raw.parts.map((p) => ({ ...p, marks: 1 })), marks);
    return { ...common, scene: raw.scene, parts: parts.map((p) => ({ question: p.question, marks: p.marks, points: shareMarks(p.points, p.marks), model: p.answer })) };
  }
  return { ...common, question: raw.question, points: shareMarks(raw.points, marks), model: raw.answer };
}

const roundsFor = (sections) => sections.reduce((sum, s) => sum + Math.ceil(s.count / AT_ONCE[s.type]), 0);

/** Saves a step, unless another tab has saved one in the meantime. Returns the mock as it is now. */
async function save(mock, data) {
  await db.mock.updateMany({ where: { id: mock.id, updatedAt: mock.updatedAt }, data });
  return db.mock.findUniqueOrThrow({ where: { id: mock.id } });
}

/** Writes the next few questions of a paper. */
export async function writeMore(mock) {
  const { questions } = mock;
  const format = structuredClone(mock.format);
  const counts = format.sections.map((_, i) => questions.filter((q) => q.section === i).length);
  const at = format.sections.findIndex((s, i) => counts[i] < s.count);
  if (at < 0) return ready(mock, format);

  const files = await db.file.findMany({ where: { id: { in: format.fileIds }, notebookId: mock.notebookId }, select: { id: true } });
  if (!files.length) throw new ApiError(404, 'The PDFs of this paper were deleted. Please make a new one.');
  const section = format.sections[at];
  const wanted = Math.min(AT_ONCE[section.type], section.count - counts[at]);
  const { passages, note } = await roundPassages({ ...format, fileIds: files.map((f) => f.id), number: mock.number });
  if (!passages.length) throw new ApiError(400, 'There is no text to make questions from in these PDFs.');

  const earlier = await db.mock.findMany({ where: { notebookId: mock.notebookId, id: { not: mock.id } }, orderBy: { createdAt: 'desc' }, take: 6, select: { questions: true } });
  const known = [...new Set([...questions, ...earlier.flatMap((m) => m.questions)].map(asked))]; // a retake has the questions of its first try
  // The ones closest to these passages are the ones most likely to be asked again.
  const words = new Set(passages.flatMap((p) => extractTerms(p.content)));
  const near = known.map((q) => [extractTerms(q).filter((t) => words.has(t)).length, q]).sort((a, b) => b[0] - a[0]).slice(0, 25);
  const avoid = near.length ? `These questions have been asked already. Ask about other ideas or from another side:\n${near.map(([, q]) => `- ${q.slice(0, 130)}`).join('\n')}\n\n` : '';

  const task = `You are an experienced teacher writing an exam paper from a student's notes. ${TASKS[section.type](wanted, section.marks).replace('\n{', () => `\n${COMMON}Reply with JSON: {`)}`;
  const reply = readObject(await complete([system(task), material(passages, note + avoid)], { json: true, maxTokens: 3000 }));
  const shape = SHAPES[section.type] ?? SHAPES.written;
  const fresh = [];
  for (const item of Array.isArray(reply?.questions) ? reply.questions : []) {
    const raw = shape.safeParse(item).data;
    if (!raw || fresh.length === wanted) continue;
    if ([...known, ...fresh.map(asked)].some((q) => similar(q, asked(raw)))) continue;
    fresh.push({ id: `${at}-${counts[at] + fresh.length}`, section: at, ...finish(raw, section, passages) });
  }
  format.round += 1;
  format.misses = fresh.length ? 0 : format.misses + 1;
  if (format.misses >= MAX_MISSES) {
    // The notes have no more to ask. The paper goes on with what there is.
    format.short = true;
    format.sections[at].count = counts[at];
    format.misses = 0;
  }
  const all = [...questions, ...fresh];
  const done = format.sections.every((s, i) => all.filter((q) => q.section === i).length >= s.count);
  return done ? ready({ ...mock, questions: all }, format) : save(mock, { questions: all, format });
}

function ready(mock, format) {
  if (!mock.questions.length) throw new ApiError(422, 'These notes are too short for a paper. Add more notes and try again.');
  return save(mock, { status: 'ready', format, questions: mock.questions, total: mock.questions.reduce((sum, q) => sum + q.marks, 0) });
}

const plain = (t) => t.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim().replace(/^(the|an|a) /, '');

/** Marks what needs no judgement. Returns null for an answer a teacher has to read. */
function quickMark(part, answer) {
  const right = { got: part.marks };
  const wrong = { got: 0 };
  if (!answer) return { got: 0, skipped: true };
  if (part.type === 'mcq') return Number(answer) === part.answer ? right : wrong;
  if (part.type === 'truefalse') return answer === String(part.answer) ? right : wrong;
  if (part.type === 'blank' && [part.answer, ...part.accept].some((a) => plain(a) === plain(answer))) return right;
  return null;
}

const partsOf = (mock) => mock.questions.flatMap((q) => questionParts(q).map((part) => ({ ...part, scene: q.scene })));
const LONGEST_BATCH = 6000; // characters of answers marked in one request

/** Marks the next few answers, and closes the paper after the last one. */
export async function markMore(mock) {
  const marks = { ...mock.marks };
  const parts = partsOf(mock);
  for (const part of parts) {
    const quick = !marks[part.key] && quickMark(part, mock.answers[part.key]?.trim());
    if (quick) marks[part.key] = quick;
  }
  const open = parts.filter((part) => !marks[part.key]);
  const batch = [];
  for (const part of open) {
    const length = batch.reduce((sum, p) => sum + mock.answers[p.key].length, 0);
    if (batch.length && (batch.length === 4 || length + mock.answers[part.key].length > LONGEST_BATCH)) break;
    batch.push(part);
  }
  if (batch.length) {
    const results = await markAnswers(batch.map((part) => ({
      question: part.scene ? `${part.scene}\n${part.question}` : part.question,
      points: part.points ?? [{ text: `The blank is "${part.answer}" or a word with the same meaning here. A small spelling mistake is fine.`, marks: part.marks }],
      model: part.model,
      answer: mock.answers[part.key].trim(),
    })));
    batch.forEach((part, i) => { marks[part.key] = part.points ? results[i] : { got: results[i].got >= part.marks ? part.marks : 0 }; });
  }
  if (open.length > batch.length) return save(mock, { marks });

  const score = parts.reduce((sum, part) => sum + marks[part.key].got, 0);
  await addReviews(mock.notebookId, parts.filter((part) => marks[part.key].got < part.marks * 0.8).map((part) => reviewOf(mock, part)));
  return save(mock, { marks, score, status: 'marked' });
}

function reviewOf(mock, part) {
  const answer = { mcq: () => part.options[part.answer], truefalse: () => (part.answer ? 'True' : 'False'), blank: () => part.answer }[part.type]?.();
  return {
    key: `mock:${mock.format.first ?? mock.id}:${part.key}`, // the same card for every try
    origin: 'mock',
    front: [part.scene, part.type === 'truefalse' ? `True or false? ${part.question}` : part.question].filter(Boolean).join('\n\n'),
    back: answer === undefined ? part.model : [`**${answer}**`, part.why].filter(Boolean).join('\n\n'),
    source: part.source ?? mock.questions.find((q) => part.key.startsWith(`${q.id}.`))?.source,
  };
}

/** A mock as the page gets it. The answers stay here until the paper has been marked. */
export function present(mock) {
  const { questions, marks, format, ...rest } = mock;
  const { fileIds, round, misses, ...shown } = format;
  const common = { ...rest, format: shown, now: new Date(), written: questions.length, wanted: countOf(format.sections), marked: Object.keys(marks).length, parts: partsOf(mock).length };
  // Nobody sees the questions before the clock runs.
  if (mock.status === 'writing' || (mock.status === 'ready' && !mock.startedAt)) return common;
  if (mock.status === 'marked') return { ...common, questions, marks };
  const hide = ({ id, type, section, marks: worth, question, options, scene, parts }) => ({
    id, type, section, marks: worth, question, options, scene, parts: parts?.map((p) => ({ question: p.question, marks: p.marks })),
  });
  return { ...common, questions: questions.map(hide) };
}

export async function requireMock(userId, id) {
  const mock = await db.mock.findFirst({ where: { id, notebook: { userId } } });
  if (!mock) throw new ApiError(404, 'This mock no longer exists');
  return mock;
}

/** The same paper once more. One that is still open is given back, so that two clicks do not make two. */
export async function retake(mock) {
  if (mock.status !== 'marked') return mock;
  const tries = await db.mock.findMany({ where: { notebookId: mock.notebookId, number: mock.number }, orderBy: { createdAt: 'desc' } });
  const open = tries.find((t) => t.status !== 'marked');
  if (open) return open;
  const attempt = Math.max(...tries.map((t) => t.format.attempt ?? 1)) + 1;
  const { notebookId, number, questions, total } = mock;
  return db.mock.create({ data: { notebookId, number, questions, total, status: 'ready', answers: {}, marks: {}, format: { ...mock.format, attempt, first: mock.format.first ?? mock.id } } });
}

export const startingFormat = ({ sections, minutes, syllabus, fileIds }) => ({
  sections, minutes, syllabus, fileIds, round: 0, rounds: roundsFor(sections), misses: 0,
});
