import { FileText, GraduationCap, HelpCircle, Layers, Network } from 'lucide-react';

/** What can be made from a source. `ready` says what is there already, if anything. */
export const TOOLS = [
  { type: 'mindmap', label: 'Mind map', icon: Network, about: 'See how the topics connect', making: 'Mapping the topics', ready: (f) => f.mindmap && `${f.mindmap.branches.length} branches` },
  { type: 'flashcards', label: 'Flashcards', icon: Layers, about: 'Ten cards to test your memory', making: 'Writing your cards', ready: (f) => f.flashcards?.length && `${f.flashcards.length} cards` },
  { type: 'quiz', label: 'Quiz', icon: HelpCircle, about: 'Questions on the key parts', making: 'Writing your questions', ready: (f) => f.quiz?.length && `${f.quiz.length} questions` },
  { type: 'summary', label: 'Summary', icon: FileText, about: 'The main ideas on one page', making: 'Writing your summary', ready: (f) => f.summary && 'Ready to read' },
  { type: 'exam', label: 'Exam sheet', icon: GraduationCap, about: 'Last-minute revision on one page', making: 'Writing your exam sheet', ready: (f) => f.exam && 'Ready to revise' },
];
