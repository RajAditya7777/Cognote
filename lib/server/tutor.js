import { z } from 'zod';
import { stripCitations } from '@/lib/citations';
import { stripDiagrams } from '@/lib/diagram';
import { PASSAGE_TOKENS, fitEvenly, mostlyLatin, parse, passageBlock, system } from './ai';
import { complete, streamCompletion } from './models';
import { fitPassages, samplePassages, searchPassages, wholeText, withNeighbours } from './passages';

const NOTES_TOKENS = 24_000; // of the notes, for a lesson
const LESSON_TOKENS = 6000;
const PLAN_WAIT = 5000;

const cut = (text, start, end) => (text.length <= start + end ? text : `${text.slice(0, start)} […] ${end ? text.slice(-end) : ''}`);
const plain = (text) => stripCitations(stripDiagrams(text));

/** Earlier messages. The end of an answer is kept too, because it says what comes next. */
function recent(history, count, { asked, start, end, last }) {
  const from = history.slice(-count);
  return from.map(({ role, content }, i) => ({
    role,
    content: role === 'user' ? cut(content, asked, 0) : cut(plain(content), i === from.length - 1 ? last : start, end),
  }));
}

const Plan = z.object({
  kind: z.enum(['lesson', 'answer', 'test', 'check', 'talk']).catch('answer'),
  search: z.string().catch(''),
  remember: z.string().trim().max(1500).nullish().catch(null),
});

const PLAN_TASK =
  'You prepare the next step for a tutor who teaches a student from their notes. Look only at what the NEW MESSAGE asks. Reply with JSON with these three keys.\n' +
  '"kind":\n' +
  '- "lesson": the student wants a topic, chapter or the notes taught, or says next, continue or start, or gives notes or an exam plan to study.\n' +
  '- "answer": a specific question or doubt, "I did not understand", "simpler", "shorter", or an example.\n' +
  '- "test": the student asks to be tested. "check": the student gives answers to questions the tutor asked.\n' +
  '- "talk": thanks, greetings, small talk.\n' +
  '"search": up to 12 words likely to be in the notes on the topic to teach or answer now, in the language of the notes. For "next", the topic after the last one taught. ' +
  'Empty when the student wants all of the notes from the start.\n' +
  '"remember": the study plan. If the new message says anything about the exam, its date or marks, the syllabus, topics to cover or skip, the level, the language, or how the student wants to be taught, ' +
  'write the complete updated plan here in English, under 100 words, keeping what still holds from the current plan. Otherwise null. A wish for this one answer only is not part of the plan.\n\n' +
  'Examples:\n' +
  'Current study plan: none. New message: "kal physics ka paper hai, 5 marks wale questions. optics padhao, hindi english mix me, short tricks ke saath" -> ' +
  '{"kind":"lesson","search":"optics reflection refraction lens","remember":"Physics exam tomorrow with 5-mark questions. Wants optics. Teach in Hinglish, with short tricks."}\n' +
  'New message: "ye wala samajh nahi aaya, aasan karke batao" -> {"kind":"answer","search":"(words of the topic last taught)","remember":null}\n' +
  'Current study plan: "Physics exam tomorrow. Teach in Hinglish." New message: "from now on teach in English and skip derivations" -> ' +
  '{"kind":"talk","search":"","remember":"Physics exam tomorrow. Teach in English. Skip derivations."}\n' +
  'New message: "test me" or "mera test lo" -> {"kind":"test","search":"(words of the topic last taught)","remember":null}\n' +
  'New message: "next" -> {"kind":"lesson","search":"(words of the topic after the last one)","remember":null}';

/** Works out what the student wants now, with a small model. Without its help, the message is treated as a question. */
async function planReply({ files, history, message, plan, signal }) {
  const talk = recent(history, 4, { asked: 500, start: 200, end: 400, last: 200 }).map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.content}`);
  const sample = files.length ? await samplePassages(files.map((f) => f.id), 2) : [];
  const content =
    `Notes: ${files.map((f) => f.filename).join(', ').slice(0, 400) || 'none'}\n${sample.map((p) => p.content.slice(0, 200)).join('\n')}\n\n` +
    `Current study plan: ${plan || 'none'}\n\nConversation:\n${talk.join('\n') || 'none'}\n\nNew message: ${cut(message, 2000, 0)}`;
  try {
    const text = await complete([system(PLAN_TASK), { role: 'user', content }], {
      json: true, fast: true, maxTokens: 700, signal: AbortSignal.any([AbortSignal.timeout(PLAN_WAIT), ...(signal ? [signal] : [])]),
    });
    return Plan.parse(parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)) ?? {});
  } catch (error) {
    if (signal?.aborted) throw error;
    console.warn('No plan for this message', error.message);
    return Plan.parse({});
  }
}

async function findPassages(fileIds, words) {
  const found = await searchPassages(fileIds, words);
  if (found.length >= 4) return found;
  // Few matches: add extracts from across the sources, so the model has some context.
  const known = new Set(found.map((p) => p.id));
  return [...found, ...(await samplePassages(fileIds, 6)).filter((p) => !known.has(p.id))];
}

/** The notes for a lesson: all of them if they fit, or the parts on the topic with an overview of the rest. */
async function lessonNotes(fileIds, words) {
  const found = await findPassages(fileIds, words);
  let notes = await wholeText(fileIds, NOTES_TOKENS);
  if (!notes) {
    const near = fitPassages(await withNeighbours(words ? found.map((p) => p.id) : [], 2), NOTES_TOKENS * 0.7);
    const known = new Set(near.map((p) => p.id));
    const rest = (await samplePassages(fileIds, 40)).filter((p) => !known.has(p.id));
    notes = [...near, ...fitEvenly(rest, NOTES_TOKENS * (near.length ? 0.3 : 1))];
  }
  const numbered = notes.map((p, i) => ({ ...p, n: i + 1 }));
  // The smaller models get the best matches only, under the same numbers.
  const best = new Set(found.map((p) => p.id));
  const few = numbered.filter((p) => best.has(p.id));
  return { all: numbered, few: words && few.length ? fitPassages(few, PASSAGE_TOKENS - 500) : fitEvenly(numbered, PASSAGE_TOKENS - 500) };
}

// The native name also shows the model which script to write in.
const LANGUAGES = {
  hindi: 'हिन्दी', marathi: 'मराठी', bengali: 'বাংলা', tamil: 'தமிழ்', telugu: 'తెలుగు', gujarati: 'ગુજરાતી',
  punjabi: 'ਪੰਜਾਬੀ', kannada: 'ಕನ್ನಡ', malayalam: 'മലയാളം', urdu: 'اردو', english: 'English', spanish: 'Español',
  french: 'Français', german: 'Deutsch', portuguese: 'Português', arabic: 'العربية', japanese: '日本語', korean: '한국어',
};
const ASKS_FOR_LANGUAGE = new RegExp(
  `\\b(?:answer|explain|reply|respond|write|describe|tell|summari[sz]e|translate|give|teach)\\b.*\\b(?:in|into|to) (${Object.keys(LANGUAGES).join('|')})\\b`,
  'is',
);
const isShort = (text) => mostlyLatin(text) && text.trim().split(/\s+/).length <= 4;

/**
 * Said right after the question: otherwise earlier messages or the sources decide the language.
 * The choice is made here because smaller models mix up a rule that has exceptions.
 */
function languageRule(message, history, plan) {
  const wanted = message.match(ASKS_FOR_LANGUAGE)?.[1];
  if (wanted) {
    const native = LANGUAGES[wanted.toLowerCase()];
    return `(Write the whole answer in ${wanted} (${native}), in the script that ${native} is written in.)`;
  }
  // "Next topic" says nothing about the language, so an earlier message decides.
  const earlier = isShort(message) ? history.findLast((m) => m.role === 'user' && !isShort(m.content))?.content : null;
  const sample = earlier ? `the student's earlier message "${earlier.replace(/\s+/g, ' ').slice(0, 160)}"` : 'this question';
  const usual = mostlyLatin(earlier ?? message)
    ? `Answer in the language of ${sample}. It uses the Latin alphabet, so the answer must too: ` +
      'English for English, romanized Hindi for romanized Hindi.'
    : `Answer in the language and script of ${sample}, not in English.`;
  return `(${plan ? 'If the study plan names a language, use that. Otherwise: ' : ''}${usual} The passages may be in another language; that does not matter.)`;
}

const TUTOR =
  'You are the private tutor in Cognote. Students learn their subject by chatting with you, the way they would with a patient teacher sitting next to them. ' +
  'Speak to the student directly and warmly, in simple words. Explain why, not only what. Explain every technical term the first time. ' +
  'Use Markdown. Write formulas as LaTeX inside $$. No emojis, and no lines (---) between parts. ';

const LESSON =
  'Now teach. Teach ONE topic completely in this message, so that the student understands it without opening the notes and could answer an exam question on it.\n' +
  '- Never give a summary or a list of points instead. A summary reminds someone who already knows; you are teaching someone who does not.\n' +
  '- Start with the idea in plain words and an everyday comparison. Then build it up step by step under short ## headings, in connected sentences, with each step following from the last.\n' +
  '- Cover everything the notes say on this topic: each definition, type, step, formula and example. Say what each symbol means, and work through a calculation with numbers if there is a formula.\n' +
  '- Use a table for a comparison, and a list only for real steps or types.\n' +
  '- Close with a heading for the exam: how to write this for the marks, and the mistake students usually make. Then ask one or two quick questions to check understanding, without giving the answers.\n' +
  '- Last line: name the next topic in the notes and invite the student to say "next". If this was the last one, say so and offer a test. Never make up a topic.\n' +
  'If the student wants the whole of the notes or a chapter taught and it has not been planned yet, first give the order of topics as a numbered list, a few words each, with the ones that matter most for the exam marked. ' +
  'Then teach the first topic fully in the same message. For "next", teach the topic after the last one taught; do not repeat the list.\n' +
  "The student's study plan and way of learning come before these rules.\n";

const ANSWER =
  'Answer what the student asks, as a teacher would: the direct answer first, then the reason, and an example if it helps. ' +
  'Match the length to the question: a small doubt needs a few sentences, a big question a full explanation. ' +
  'If something was not understood, explain it in a new way, with a simpler comparison, instead of repeating yourself.\n';

const TEST =
  'The student wants to be tested. Write exactly 3 numbered questions on what was last taught, from easy to hard, each with its marks in brackets. They must be answerable from the passages or the last lesson. ' +
  'Then ask the student to answer them in one message. Write nothing else: no recap, no hints, no answers, no citations.\n';

const CHECK =
  'The student has answered questions you asked. Mark the answers strictly and honestly, like an examiner.\n' +
  '- Take the questions from your last message, and only the words the student wrote in the new message as the answers. Match them by number, or by content if there are no numbers.\n' +
  '- For each question write a short part: quote what the student wrote, then say if it is right, partly right or wrong, why, and the full correct answer.\n' +
  '- Compare every number, name and term with the passages. A wrong number is a wrong answer. An answer to something else, or a missing one, gets no marks. Never credit something the student did not write.\n' +
  '- End with the total marks, and what to revise if anything was wrong. Be kind, but never call a wrong answer right.\n';

const TALK = 'Reply to the student in one or two friendly sentences. Do not teach or repeat anything now. If the student told you how to study from now on, confirm it. You may offer to go on with the next topic.\n';

const DIAGRAM =
  'When a process, structure or exchange is easier to see, put one diagram where it helps, as a code block of JSON marked "diagram", in one of these forms:\n' +
  '```diagram\n{"kind":"flow","title":"...","nodes":[{"id":"1","label":"..."},{"id":"2","label":"..."}],"links":[{"from":"1","to":"2","text":"..."}]}\n```\n' +
  '```diagram\n{"kind":"exchange","title":"...","actors":[{"name":"Client"},{"name":"Server"}],"messages":[{"from":"Client","to":"Server","text":"SYN"}]}\n```\n' +
  'kind may also be "cycle", "tree" or "layers", written like "flow"; cycle and layers need no links. Use 3 to 9 parts and labels of 1 to 3 words. Never draw with text characters.\n';

const SOURCED =
  'The numbered passages are the student\'s notes. Build on them, and cite the passage after a point that comes from it, like [1] or [2][3], about once a paragraph. ' +
  'Cite only passages that support the point. Where the notes are thin or do not cover something, fill the gap from general knowledge, say so in a few words, and do not cite that part.\n';
const UNSOURCED = 'The student has not added any notes yet, so teach from general knowledge, and mention once that adding a PDF lets you teach from it.\n';

/** The answer style of the account together with the study plan of the notebook. */
export const preferences = (style, plan) => [style, plan && `The student's study plan for this notebook:\n${plan}`].filter(Boolean).join('\n\n');

/**
 * Starts the reply. Returns the passages offered to the model in the order of their numbers, a stream of text,
 * and the study plan if this message changed it.
 */
export async function replyAsTutor({ files, history, message, customPrompt, plan: known, signal }) {
  const fileIds = files.map((f) => f.id);
  const { kind, search, remember } = await planReply({ files, history, message, plan: known, signal });
  const plan = remember || known;
  const task = (extra) => system(`${TUTOR}\n${extra}${files.length ? SOURCED : UNSOURCED}`, preferences(customPrompt, plan));
  const ask = (passages) => ({
    role: 'user',
    content: `${passages.length ? `Passages:\n${passageBlock(passages)}\n\nStudent: ` : ''}${message}\n\n${languageRule(message, history, plan)}`,
  });
  const short = recent(history, 6, { asked: 800, start: 500, end: 300, last: 1200 });
  const done = (passages, stream) => ({ passages, stream, plan: remember && remember !== known ? remember : null });

  if (kind === 'lesson') {
    const { all, few } = fileIds.length ? await lessonNotes(fileIds, search) : { all: [], few: [] };
    const long = recent(history, 24, { asked: 2000, start: 500, end: 400, last: 4000 });
    const stream = await streamCompletion([task(LESSON), ...short, ask(few)], {
      signal,
      maxTokens: 2800,
      large: { messages: [task(LESSON + DIAGRAM), ...long, ask(all)], maxTokens: LESSON_TOKENS },
    });
    return done(all, stream);
  }
  if (kind === 'talk') return done([], await streamCompletion([system(`${TUTOR}\n${TALK}`, preferences('', plan)), ...short, ask([])], { signal, maxTokens: 500 }));
  if (kind === 'test' || kind === 'check') {
    // A mistake in marking teaches the student something wrong, so this goes to the model that reads the most.
    const { all, few } = fileIds.length ? await lessonNotes(fileIds, `${search} ${message}`) : { all: [], few: [] };
    const rules = task(kind === 'test' ? TEST : CHECK);
    const talked = recent(history, 6, { asked: 800, start: 800, end: 400, last: 5000 });
    const large = { messages: [rules, ...talked, ask(all)], maxTokens: 3000 };
    return done(all, await streamCompletion([rules, ...talked, ask(few)], { signal, maxTokens: 1800, large }));
  }
  const passages = fileIds.length ? fitPassages(await findPassages(fileIds, `${message} ${search}`), PASSAGE_TOKENS) : [];
  return done(passages, await streamCompletion([task(ANSWER), ...short, ask(passages)], { signal }));
}
