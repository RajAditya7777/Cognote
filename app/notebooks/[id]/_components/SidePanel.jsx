import ExamPanel from './ExamPanel';
import FlashcardPanel from './FlashcardPanel';
import MindMapPanel from './MindMapPanel';
import NotesPanel from './NotesPanel';
import QuizPanel from './QuizPanel';
import SummaryPanel from './SummaryPanel';
import { StudyPanel } from './parts';
import { TOOLS } from './tools';

/** Study material that is open, or being made. */
export default function SidePanel({ panel, files, notes, noteActions, generating, onClose, onDelete, onGenerate, onCite, onAsk }) {
  if (panel.type === 'notes') return <NotesPanel notes={notes} {...noteActions} onCite={onCite} onClose={onClose} />;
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
  if (panel.type === 'quiz') return <QuizPanel key={file.quiz[0]?.id} questions={file.quiz} {...props} />;
  if (panel.type === 'flashcards') return <FlashcardPanel key={file.flashcards[0]?.id} flashcards={file.flashcards} {...props} />;
  if (panel.type === 'mindmap') return file.mindmap && <MindMapPanel key={`${file.id}-${file.mindmap.title}`} map={file.mindmap} onCite={onCite} onAsk={onAsk} {...props} />;
  if (panel.type === 'exam') return file.exam && <ExamPanel key={file.exam.questions[0].question} sheet={file.exam} filename={file.filename} onCite={onCite} {...props} />;
  return <SummaryPanel summary={file.summary} {...props} />;
}
