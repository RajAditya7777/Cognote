import Answer from './Answer';
import { StudyPanel } from './parts';

export default function SummaryPanel({ summary, onClose, onDelete, onRemake }) {
  if (!summary?.content) return null;
  return (
    <StudyPanel title="Summary" onClose={onClose} onDelete={onDelete} onRemake={onRemake}>
      <div className="min-h-0 flex-1 overflow-y-auto pb-6 pr-2 text-white/85"><Answer content={summary.content} /></div>
    </StudyPanel>
  );
}
