import { CalendarDays, FileText, GraduationCap, HelpCircle, Highlighter, Layers, MessageCircle, Network, RotateCcw, Timer } from 'lucide-react';
import { dayOf, daysBetween, mockName, showMarks } from '@/lib/practice';

/** What can be made from a source. `ready` says what is there already, if anything. */
export const TOOLS = [
  { type: 'mindmap', label: 'Mind map', icon: Network, about: 'See how the topics connect', making: 'Mapping the topics', ready: (f) => f.mindmap && `${f.mindmap.branches.length} branches` },
  { type: 'flashcards', label: 'Flashcards', icon: Layers, about: 'Ten cards to test your memory', making: 'Writing your cards', ready: (f) => f.flashcards?.length && `${f.flashcards.length} cards` },
  { type: 'quiz', label: 'Quiz', icon: HelpCircle, about: 'Questions on the key parts', making: 'Writing your questions', ready: (f) => f.quiz?.length && `${f.quiz.length} questions` },
  { type: 'summary', label: 'Summary', icon: FileText, about: 'The main ideas on one page', making: 'Writing your summary', ready: (f) => f.summary && 'Ready to read' },
  { type: 'exam', label: 'Exam sheet', icon: GraduationCap, about: 'Last-minute revision on one page', making: 'Writing your exam sheet', ready: (f) => f.exam && 'Ready to revise' },
];

const inDays = (n) => (n <= 0 ? 'Exam today' : n === 1 ? 'Exam tomorrow' : `Exam in ${n} days`);

function planState({ plan }) {
  if (!plan) return null;
  const today = dayOf();
  const left = daysBetween(today, plan.exam);
  if (left < 0) return 'Plan your next exam';
  const open = plan.data.days.find((d) => d.day === today)?.tasks.filter((t) => !plan.data.done.includes(t.id)).length ?? 0;
  return `${inDays(left)}, ${open ? `${open} to do today` : 'nothing left today'}`;
}

function mockState({ mocks }) {
  const [last] = mocks;
  if (!last) return null;
  if (last.status === 'marked') return `${mockName(last)}: ${showMarks(last.score)} out of ${showMarks(last.total)}`;
  return `${mockName(last)} ${{ writing: 'is being written', ready: last.startedAt ? 'is still open' : 'is ready', marking: 'is being marked' }[last.status]}`;
}

/** Help with what is being read, and ways to get ready for an exam. `state` says where the student is, if they have begun. */
export const PRACTICE = [
  { type: 'doubt', label: 'Ask a doubt', icon: Highlighter, about: 'Stuck on a line? Ask here', state: () => null },
  { type: 'planner', label: 'Study planner', icon: CalendarDays, about: 'What to study on each day', state: planState },
  { type: 'revision', label: 'Smart revision', icon: RotateCcw, about: 'Your mistakes and what is fading', state: ({ revision: r }) => (r.today ? `${r.today} to revise today` : r.total ? 'Nothing left for today' : null) },
  { type: 'explain', label: 'Explain it back', icon: MessageCircle, about: 'Say it in your own words', state: () => null },
  { type: 'mock', label: 'Exam simulator', icon: Timer, about: 'A mock in the format of your exam', state: mockState },
];
