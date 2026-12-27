import DoubtPanel from './DoubtPanel';
import ExamPanel from './ExamPanel';
import ExplainPanel from './ExplainPanel';
import FlashcardPanel from './FlashcardPanel';
import MindMapPanel from './MindMapPanel';
import MockPanel from './MockPanel';
import NotesPanel from './NotesPanel';
import PlannerPanel from './PlannerPanel';
import QuizPanel from './QuizPanel';
import RevisionPanel from './RevisionPanel';
import SummaryPanel from './SummaryPanel';
import { StudyPanel } from './parts';
import { TOOLS } from './tools';

/** Study material that is open, or being made. */
export default function SidePanel({ panel, notebookId, files, fileIds, notes, noteActions, practice, writer, onPractice, onPlan, onOpen, onDeleteMock, onMistakes, onDeleteDoubt, onBusy, generating, onClose, onDelete, onGenerate, onCite, onAsk }) {
  if (panel.type === 'notes') return <NotesPanel notes={notes} {...noteActions} onCite={onCite} onClose={onClose} />;
  const common = { notebookId, fileIds, sourceCount: fileIds.length || files.length, onCite, onClose, onChanged: onPractice };
  if (panel.type === 'doubt') return <DoubtPanel key={panel.key} quote={panel.quote} messageId={panel.messageId} onNew={() => onOpen('doubt')} onBusy={onBusy} onDelete={onDeleteDoubt} {...common} />;
  if (panel.type === 'planner') return <PlannerPanel plan={practice.plan} onPlan={onPlan} onAsk={onAsk} onOpen={onOpen} {...common} />;
  if (panel.type === 'revision') return <RevisionPanel onMakeCards={() => onOpen('flashcards')} {...common} />;
  if (panel.type === 'explain') return <ExplainPanel key={panel.topic} topic={panel.topic} {...common} />;
  if (panel.type === 'mock') return <MockPanel mocks={practice.mocks} syllabus={practice.plan?.syllabus} writer={writer} onDelete={onDeleteMock} {...common} />;
  if (panel.making) {
    const { label: title, making: text } = TOOLS.find((t) => t.type === panel.type);
    return (
      <StudyPanel title={title} onClose={onClose}>
        <div role="status" className="grid flex-1 place-content-center justify-items-center gap-5 pb-16 text-center">
          <span aria-hidden="true" className="making-bar" />
          <p className="text-[15px] text-white/65">{text}</p>
        </div>
      </StudyPanel>
    );
  }

  const file = files.find((f) => f.id === panel.fileId);
  if (!file) return null;
  const props = {
    onClose,
    onDelete: () => onDelete(panel.type, file.id),
    onRemake: generating || panel.type === 'quiz' ? undefined : () => onGenerate(panel.type),
  };
  if (panel.type === 'quiz') return <QuizPanel key={file.quiz[0]?.id} questions={file.quiz} onMistakes={onMistakes} {...props} />;
  if (panel.type === 'flashcards') return <FlashcardPanel key={file.flashcards[0]?.id} flashcards={file.flashcards} {...props} />;
  if (panel.type === 'mindmap') return file.mindmap && <MindMapPanel key={`${file.id}-${file.mindmap.title}`} map={file.mindmap} onCite={onCite} onAsk={onAsk} {...props} />;
  if (panel.type === 'exam') return file.exam && <ExamPanel key={file.exam.questions[0].question} sheet={file.exam} filename={file.filename} onCite={onCite} {...props} />;
  return <SummaryPanel summary={file.summary} {...props} />;
}
