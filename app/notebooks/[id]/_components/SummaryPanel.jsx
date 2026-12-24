import Answer from './Answer';
import { StudyPanel } from './parts';

export default function SummaryPanel({ summary, onClose, onDelete }) {
  if (!summary?.content) return null;
  return (
    <StudyPanel title="Summary" onClose={onClose} onDelete={onDelete}>
      <div className="min-h-0 flex-1 overflow-y-auto pb-6 pr-2 text-white/85"><Answer content={summary.content} /></div>
    </StudyPanel>
  );
}
