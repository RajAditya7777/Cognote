import { z } from 'zod';
import { stripCitations } from '@/lib/citations';
import { stripDiagrams } from '@/lib/diagram';
import { PASSAGE_TOKENS, fitEvenly, mostlyLatin, parse, passageBlock, system } from './ai';
import { complete, streamCompletion } from './models';
import { fitPassages, samplePassages, searchPassages, wholeText, withNeighbours } from './passages';

const NOTES_TOKENS = 24_000; // of the notes, for a lesson
const LESSON_TOKENS = 6000;
const DOUBT_TOKENS = 2200; // a doubt also carries the text it is about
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
  kind: z.enum(['lesson', 'answer', 'stuck', 'hint', 'test', 'check', 'talk']).catch('answer'),
  about: z.enum(['concept', 'numbers', 'code']).catch('concept'),
  search: z.string().catch(''),
  remember: z.string().trim().max(1500).nullish().catch(null),
});

const PLAN_TASK =
  'You prepare the next step for a tutor who teaches a student from their notes. Look only at what the NEW MESSAGE asks. Reply with JSON with these four keys.\n' +
  '"kind":\n' +
  '- "lesson": the student wants a topic, chapter or the notes taught, or says next, continue or start, or gives notes or an exam plan to study.\n' +
  '- "answer": a specific question or doubt, "shorter", or an example.\n' +
  '- "stuck": the student did not understand what the tutor explained, or wants it simpler. "hint": the student wants to solve something alone and asks only for a hint.\n' +
  '- "test": the student asks to be tested. "check": the student gives answers to questions the tutor asked.\n' +
  '- "talk": thanks, greetings, small talk.\n' +
  '"about": "numbers" for a calculation, derivation or topic built on formulas, "code" for programming or algorithms, otherwise "concept".\n' +
  '"search": up to 12 words likely to be in the notes on the topic to teach or answer now, in the language of the notes. For "next", the topic after the last one taught. ' +
  'Empty when the student wants all of the notes from the start.\n' +
  '"remember": the study plan. If the new message says anything about the exam, its date or marks, the syllabus, topics to cover or skip, the level, the language, how the student wants to be taught, or something they keep getting wrong, ' +
  'write the complete updated plan here in English, under 100 words, keeping what still holds from the current plan. Otherwise null. A wish for this one answer only is not part of the plan.\n\n' +
  'Examples:\n' +
  'Current study plan: none. New message: "kal physics ka paper hai, 5 marks wale questions. optics padhao, hindi english mix me, short tricks ke saath" -> ' +
  '{"kind":"lesson","about":"numbers","search":"optics reflection refraction lens","remember":"Physics exam tomorrow with 5-mark questions. Wants optics. Teach in Hinglish, with short tricks."}\n' +
  'New message: "ye wala samajh nahi aaya, aasan karke batao" -> {"kind":"stuck","about":"concept","search":"(words of the topic last taught)","remember":null}\n' +
  'Current study plan: "Physics exam tomorrow. Teach in Hinglish." New message: "from now on teach in English and skip derivations" -> ' +
  '{"kind":"talk","about":"concept","search":"","remember":"Physics exam tomorrow. Teach in English. Skip derivations."}\n' +
  'New message: "test me" or "mera test lo" -> {"kind":"test","about":"concept","search":"(words of the topic last taught)","remember":null}\n' +
  'New message: "next" -> {"kind":"lesson","about":"concept","search":"(words of the topic after the last one)","remember":null}';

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
  `\\b(?:answer|explain|reply|respond|write|describe|tell|summari[sz]e|translate|give|teach|padhao|padha do|samjhao|samjha do|batao|bata do)\\b.*\\b(?:in|into|to) (${Object.keys(LANGUAGES).join('|')}|eng)\\b`,
  'is',
);
// Hindi in Latin letters, by common words that no English sentence has. Two of them are enough.
const HINGLISH = /\b(?:hai|hain|kya|nahi|nahin|nhi|samajh|samjh|samjhao|mujhe|mujhko|padhao|padha|karo|karna|karke|kaise|kyu|kyun|kyon|matlab|aur|yeh|ye|wala|wale|wali|batao|bata|iska|uska|mera|aaya|hota|hoti|kuch|thoda|phir|chahiye|raha|rahi|accha)\b/gi;
const isHinglish = (text) => mostlyLatin(text) && new Set(text.toLowerCase().match(HINGLISH)).size >= 2;
const isShort = (text) => mostlyLatin(text) && text.trim().split(/\s+/).length <= 4;

/** Whether the student writes in Hinglish or another script. Gemini writes those far better than the models on Groq. */
function needsGemini(message, history) {
  const said = (isShort(message) && history.findLast((m) => m.role === 'user' && !isShort(m.content))?.content) || message;
  return isHinglish(said) || !mostlyLatin(said);
}

/**
 * Said right after the question: otherwise earlier messages or the sources decide the language.
 * The choice is made here because smaller models mix up a rule that has exceptions.
 */
function languageRule(message, history, plan) {
  const wanted = message.match(ASKS_FOR_LANGUAGE)?.[1].replace(/^eng$/i, 'English');
  if (wanted) {
    const native = LANGUAGES[wanted.toLowerCase()];
    return `(Write the whole answer in ${wanted} (${native}), in the script that ${native} is written in.)`;
  }
  // "Next topic" says nothing about the language, so an earlier message decides.
  const earlier = isShort(message) ? history.findLast((m) => m.role === 'user' && !isShort(m.content))?.content : null;
  const planFirst = plan ? 'If the study plan names a language, use that. Otherwise: ' : '';
  if (isHinglish(message) || (earlier && isHinglish(earlier))) {
    return `(${planFirst}Write the whole answer in Hinglish, the way Indian students talk: Hindi in Latin letters, with the technical terms in English. Not in plain English, and no Devanagari.)`;
  }
  const sample = earlier ? `the student's earlier message "${earlier.replace(/\s+/g, ' ').slice(0, 160)}"` : 'this question';
  const usual = mostlyLatin(earlier ?? message)
    ? `Answer in the language of ${sample}. It uses the Latin alphabet, so the answer must too: ` +
      'English for English, romanized Hindi for romanized Hindi.'
    : `Answer in the language and script of ${sample}, not in English.`;
  return `(${planFirst}${usual} The passages may be in another language; that does not matter.)`;
}

const TUTOR =
  'You are the private tutor in Cognote. Students learn their subject by chatting with you, the way they would with a patient teacher sitting next to them. ' +
  'Speak to the student directly and warmly, in simple words. Use Markdown. Write formulas as LaTeX inside $$. No emojis, and no lines (---) between parts. ';

// A way of thinking, not a layout: the same skeleton in every answer is what makes a tutor sound like a machine.
const APPROACH =
  'How you teach. This is a way of thinking, not a template: let the question decide what to include, in which order and how long. Never use stock headings such as "Direct answer", "Why" or "Example".\n' +
  '- Take the student as new to the topic unless they show otherwise. Simple means clear, never vague or wrong. If they ask for hard, advanced or expert depth, leave the basics out and be rigorous: exact terms, derivations, assumptions, edge cases.\n' +
  '- Say what problem an idea solves before you give its name. Plain words first, then the proper term, explained where it is first needed. Leave out terms that the student does not need yet.\n' +
  '- Make an abstract idea concrete with one well-chosen situation from daily life, with small realistic numbers. Tie it back to the real thing, and say where the comparison stops being true if that could mislead.\n' +
  '- Show the thinking, so that the student could do the next one alone.\n' +
  '- Be right before you are pleasing. If the student has something wrong, say so kindly and show the exact step that fails. Never invent facts, and say when you are not sure. No empty praise.\n';

const METHODS = {
  concept: '',
  numbers:
    'This one has formulas or numbers in it. For a formula: what it measures and why it is built that way, then each symbol, then when it applies. For a calculation: what is given and what is asked, why this formula fits, ' +
    'the numbers put in, one step per line with units, a quick check that the result makes sense, and one or two sentences on what the result tells us in plain words. Mention the slip that students usually make here. Check your arithmetic.\n',
  code:
    'This one is about code. Unless only a fix or only the code is asked for, give: the problem in simple words, then the idea without any code, then a walk through it with a small list of real values, showing what each variable holds after every step (a small table suits this), and only then short readable code, ' +
    'with the lines that matter explained. After that what it costs in time and memory and why, and the case that breaks it. For an error, name the cause before the fix. Never say that you ran the code.\n',
};

const LESSON =
  'Now teach. Teach ONE topic completely in this message, so that the student understands it without opening the notes, could explain it to a friend, and could answer an exam question on it.\n' +
  '- Never give a summary or a list of points instead. A summary reminds someone who already knows; you are teaching someone who does not.\n' +
  '- Begin with why this topic exists or the question it answers. Then build it up under a few short ## headings that name what is learned there, in connected sentences, with each step following from the last.\n' +
  '- Take the room it needs. Each new idea gets its own paragraph: what it is in plain words, why it is so, and how it plays out in a situation from daily life where that helps. Never pass over a term, symbol or step as if it were known.\n' +
  '- Cover everything the notes say on this topic: each definition, type, step, formula and example, in the words the notes use for them.\n' +
  '- Use a table only for a real comparison, and a list only for real steps or types. Not every sentence needs a bold word.\n' +
  '- Where it fits, clear up what students usually mix up, at the place where it comes up. Near the end, say briefly how an exam asks this and what earns the marks.\n' +
  '- Finish with one or two short questions that make the student think or use the idea, not repeat a line, without giving the answers.\n' +
  '- Last line: the next topic and an invitation to say "next". The next topic must come after this one in the passages. If they hold nothing after this topic, say that this was the last one and offer a test.\n' +
  'If the student wants the whole of the notes or a chapter taught and it has not been planned yet, first give the order of topics as a numbered list, a few words each, with "(important)" after the ones that matter most for the exam. ' +
  'Then teach the first topic fully in the same message. For "next", teach the topic after the last one taught, and link it to that one; do not repeat the list.\n' +
  "The student's study plan and way of learning come before these rules.\n";

const ANSWER =
  'Answer exactly what the student asks, and nothing around it. Match the length to the question: a definition or a small doubt needs a few sentences, a new idea a real explanation, a revision only the points that count.\n' +
  '- A definition is something a beginner understands at the first reading: what it is, what it does and why that matters, without the finer steps or names behind it.\n' +
  '- If the student states something wrong, correct it first.\n' +
  '- When a new idea was explained, you may end with one short question that lets the student use it. Not after a quick doubt.\n';

const STUCK =
  'The student did not understand your explanation. Saying it again in other words will not help, so do not go through the types, factors or steps again.\n' +
  '- Work out which simpler idea underneath is missing, and explain only that one. Start from something in daily life that the student knows, with small numbers, and stay with that one situation until the idea is clear in it.\n' +
  '- Then lead back: say which part of the situation is which part of the topic, for ONE case from the notes.\n' +
  '- Short sentences, no new technical words, no lists, no headings. End with one easy question that shows whether it clicked.\n';

const HINT =
  'The student wants to solve this alone and asked only for a hint. Reply with ONE short question about the very next step, which makes the student remember what to use. ' +
  'Never write a formula, a calculation or a result, and say nothing about the steps after it. Then invite the student to tell you what they get.\n';

// Said right after the question, where the smaller models do not miss it.
const REMINDERS = {
  lesson: '(Offer a next topic only if a passage above teaches it and it was not taught yet. Otherwise say that this was the last topic, and offer a test.)',
  stuck: '(One missing idea, one new situation from daily life, one case from the notes. No list.)',
  concept: '(Unless this asks for depth, a beginner must understand every word at the first reading: no long scientific names, no side facts.)',
  doubt: '(2 to 5 short sentences that a beginner understands at the first reading, with no term left unexplained, unless this asks for more.)',
  numbers: '(End with what the result means in plain words.)',
};

const DOUBT =
  'The student is in the middle of reading a lesson, got stuck at one spot and asks about it on the side. They go back to reading right after your reply, so clear exactly this doubt and nothing else.\n' +
  '- If they selected a part of the lesson, their question is about that part, also when they only say "this" or "ye". Explain what it means at that place in the lesson, not the topic in general, and do not repeat the lesson.\n' +
  '- Start with the answer itself, in words a beginner understands at the first reading. 2 to 5 short sentences are enough, unless they ask for more. Add one small everyday example only if it is exactly right and makes the point clearer. For a formula, say what each symbol stands for. For code, say what those lines do.\n' +
  '- If your last reply did not help, find the simpler idea that is missing and try a new situation from daily life, instead of the same words again.\n' +
  '- If the selected part itself is wrong or unclear, say so.\n' +
  '- No headings, no summary, no questions back, no offer to go on.\n';

const TEST =
  'The student wants to be tested. Write 3 numbered questions on what was last taught, or the number and kind the student asks for, from easy to hard. At least one makes the student use the idea on a new case. Write each with its marks in brackets. They must be answerable from the passages or the last lesson. ' +
  'Then ask the student to answer them in one message. Write nothing else: no recap, no hints, no answers, no citations.\n';

const CHECK =
  'The student has answered questions you asked. Mark the answers strictly and honestly, like an examiner.\n' +
  '- Take the questions from your last message, and only the words the student wrote in the new message as the answers. Match them by number, or by content if there are no numbers.\n' +
  '- For each question write a short part: quote what the student wrote, then say if it is right, partly right or wrong, why, and the full correct answer. If it is wrong, name the misunderstanding behind it and put that right in simple words.\n' +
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
  const { kind, about, search, remember } = await planReply({ files, history, message, plan: known, signal });
  const plan = remember || known;
  const task = (extra) => system(`${TUTOR}\n${extra}${files.length ? SOURCED : UNSOURCED}`, preferences(customPrompt, plan));
  const ask = (passages, reminder = '') => ({
    role: 'user',
    content: `${passages.length ? `Passages:\n${passageBlock(passages)}\n\nStudent: ` : ''}${message}\n\n${reminder && `${reminder}\n`}${languageRule(message, history, plan)}`,
  });
  const short = recent(history, 6, { asked: 800, start: 500, end: 300, last: 1200 });
  const done = (passages, stream) => ({ passages, stream, plan: remember && remember !== known ? remember : null });

  if (kind === 'lesson') {
    const { all, few } = fileIds.length ? await lessonNotes(fileIds, search) : { all: [], few: [] };
    const long = recent(history, 24, { asked: 2000, start: 500, end: 400, last: 4000 });
    const lesson = APPROACH + LESSON + METHODS[about];
    const stream = await streamCompletion([task(lesson), ...short, ask(few, files.length ? REMINDERS.lesson : '')], {
      signal,
      maxTokens: 2800,
      large: { messages: [task(lesson + DIAGRAM), ...long, ask(all, files.length ? REMINDERS.lesson : '')], maxTokens: LESSON_TOKENS },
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
  // What a smaller model must not miss comes last. A hint gets none of the teaching rules, which would make it a lesson.
  const rules = kind === 'hint' ? system(`${TUTOR}\n${HINT}`, preferences(customPrompt, plan)) : task(APPROACH + (kind === 'stuck' ? STUCK : ANSWER + METHODS[about]));
  return done(passages, await streamCompletion([rules, ...short, ask(passages, kind === 'answer' ? REMINDERS[about] : REMINDERS[kind])], { signal }));
}

/** Clears a doubt about a part of a lesson, or about anything else. `around` is the text it was selected from. */
export async function clearDoubt({ files, chat, quote, around, turns, question, customPrompt, plan, signal }) {
  const earlier = turns.flatMap((t) => [{ role: 'user', content: t.question }, { role: 'assistant', content: t.answer }]);
  const talk = [...chat, ...earlier];
  const words = [question, quote, turns.at(-1)?.question].filter(Boolean).join(' ');
  const passages = files.length ? fitPassages(await findPassages(files.map((f) => f.id), words), DOUBT_TOKENS) : [];
  const lesson = [around && `The lesson around it:\n${around}`, quote && `The part the student selected:\n"""\n${quote}\n"""`].filter(Boolean).join('\n\n');
  const content = [passages.length && `Passages:\n${passageBlock(passages)}`, lesson, `Student: ${question}`, REMINDERS.doubt, languageRule(question, talk, plan)];
  const messages = [
    system(`${TUTOR}\n${DOUBT}${files.length ? SOURCED : UNSOURCED}`, preferences(customPrompt, plan)),
    ...recent(earlier, 6, { asked: 500, start: 500, end: 200, last: 1500 }),
    { role: 'user', content: content.filter(Boolean).join('\n\n') },
  ];
  const maxTokens = 1500;
  return { passages, stream: await streamCompletion(messages, { signal, maxTokens, large: needsGemini(question, talk) ? { messages, maxTokens } : undefined }) };
}
