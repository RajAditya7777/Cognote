/** The rules that the pages and the server share for mocks, revision and the study planner. */

/** `count` and `marks` are what a new section starts with. */
export const QUESTION_TYPES = {
  mcq: { label: 'Multiple choice', count: 10, marks: 1 },
  truefalse: { label: 'True or false', count: 5, marks: 1 },
  blank: { label: 'Fill in the blank', count: 5, marks: 1 },
  vshort: { label: 'Very short answer', count: 5, marks: 2 },
  short: { label: 'Short answer', count: 4, marks: 3 },
  long: { label: 'Long answer', count: 2, marks: 5 },
  case: { label: 'Case study', count: 1, marks: 4 },
};
export const isWritten = (type) => ['vshort', 'short', 'long', 'case'].includes(type);

export const PRESETS = [
  { name: 'Mixed paper', minutes: 60, sections: [['mcq', 10, 1], ['vshort', 4, 2], ['short', 3, 3], ['long', 2, 5], ['case', 1, 4]] },
  { name: 'Only multiple choice', minutes: 30, sections: [['mcq', 30, 1]] },
  { name: 'Only written answers', minutes: 60, sections: [['vshort', 5, 2], ['short', 4, 3], ['long', 3, 5]] },
  { name: 'Quick check', minutes: 15, sections: [['mcq', 5, 1], ['blank', 3, 1], ['short', 2, 3]] },
].map((p) => ({ ...p, sections: p.sections.map(([type, count, marks]) => ({ type, count, marks })) }));

export const MAX_SECTIONS = 8;
export const MAX_QUESTIONS = 60;
export const MAX_WRITTEN = 25;
export const MAX_ANSWER = 6000; // characters

export const countOf = (sections) => sections.reduce((sum, s) => sum + s.count, 0);
export const totalOf = (sections) => sections.reduce((sum, s) => sum + s.count * s.marks, 0);

/** What is wrong with a format, or '' when it can be used. */
export function formatProblem(sections) {
  if (!sections.length) return 'Add at least one section';
  if (countOf(sections) > MAX_QUESTIONS) return `A paper can have up to ${MAX_QUESTIONS} questions`;
  if (countOf(sections.filter((s) => isWritten(s.type))) > MAX_WRITTEN) return `A paper can have up to ${MAX_WRITTEN} written answers`;
  return '';
}

/** 3 or 3.5 */
export const showMarks = (n) => String(Math.round(n * 2) / 2);

/** "Mock 1", and "Mock 1, try 2" once it is taken again. */
export const mockName = ({ number, attempt }) => `Mock ${number}${attempt > 1 ? `, try ${attempt}` : ''}`;

/** What the student answers in one question: itself, or each part of a case study. */
export const questionParts = (q) =>
  q.parts ? q.parts.map((part, i) => ({ ...part, type: 'part', key: `${q.id}.${i}` })) : [{ ...q, key: q.id }];

export const DAILY_CARDS = 20;

/** Dates of the student's own calendar are kept as "2027-03-14". */
export const dayOf = (date = new Date()) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
export const addDays = (day, n) => new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
export const LONGEST_PLAN = 120; // days
