import { ArrowUpRight, FileText, HelpCircle, Layers, Plus, RefreshCw, Trash2 } from 'lucide-react';
import FlashcardPanel from './FlashcardPanel';
import QuizPanel from './QuizPanel';
import SummaryPanel from './SummaryPanel';
import { IconButton } from './parts';

const TOOLS = [
  { type: 'flashcards', label: 'Flashcards', icon: Layers, about: 'Ten cards to test your memory' },
  { type: 'quiz', label: 'Quiz', icon: HelpCircle, about: 'Five questions, each explained' },
  { type: 'summary', label: 'Summary', icon: FileText, about: 'The main ideas on one page' },
];

function ago(value) {
  const minutes = Math.floor((Date.now() - new Date(value)) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  return minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago`;
}

/** What this source already has of one kind, or null. */
function saved(type, file) {
  if (type === 'summary') return file?.summary && { when: file.summary.updatedAt, detail: 'Ready' };
  const list = file?.[type];
  return list?.length ? { when: list[0].createdAt, detail: `${list.length} ${type === 'quiz' ? 'questions' : 'cards'}` } : null;
}

export default function SidebarRight({ files, selectedFileIds, generating, panel, onGenerate, onOpen, onClose, onDelete }) {
  // Results are stored per source: show the first selected one, or the newest.
  const file = files.find((f) => f.id === selectedFileIds[0]) ?? files[0];
  const opened = panel && files.find((f) => f.id === panel.fileId);

  if (opened) {
    const props = { onClose, onDelete: () => onDelete(panel.type, panel.fileId) };
    if (panel.type === 'quiz') return <QuizPanel key={opened.quiz[0]?.id} questions={opened.quiz} {...props} />;
    if (panel.type === 'flashcards') return <FlashcardPanel key={opened.flashcards[0]?.id} flashcards={opened.flashcards} {...props} />;
    return <SummaryPanel summary={opened.summary} {...props} />;
  }

  return (
    <>
      <div className="flex h-12 shrink-0 items-center px-5"><h2 className="text-sm text-white/60">Study</h2></div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-2">
        {TOOLS.map(({ type, label, icon: Icon, about }) => {
          const result = saved(type, file);
          const busy = generating === type;
          return (
            <li key={type} className="group relative rounded-2xl transition-colors duration-300 hover:bg-white/4">
              <button
                type="button"
                onClick={() => (result ? onOpen(type, file.id) : onGenerate(type))}
                disabled={busy || !file || (Boolean(generating) && !result)}
                className="flex w-full cursor-pointer items-center gap-4 rounded-2xl py-3.5 pl-3 pr-12 text-left outline-none transition-opacity duration-500 focus-visible:outline-2 focus-visible:outline-lilac disabled:cursor-not-allowed"
              >
                <span className={`relative grid size-9 shrink-0 place-items-center rounded-full ${busy ? 'ring-light is-lit' : ''}`}>
                  <Icon strokeWidth={1.6} className={`size-[19px] transition-colors duration-300 ${file ? 'text-lilac' : 'text-white/40'}`} />
                </span>
                <span className="min-w-0">
                  <span className={`block text-[15px] ${file ? 'text-white' : 'text-white/55'}`}>{label}</span>
                  <span role={busy ? 'status' : undefined} className="mt-0.5 block truncate text-[13px] text-white/55">
                    {busy ? 'Creating…' : result ? `${result.detail}, ${ago(result.when)}` : about}
                  </span>
                </span>
              </button>
              {!busy && file && (
                <span className="absolute right-2 top-1/2 flex -translate-y-1/2">
                  {result ? (
                    <span className="flex bg-[#0b0a18] opacity-0 transition-opacity duration-300 focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:bg-transparent [@media(hover:none)]:opacity-100 rounded-full">
                      <IconButton label={`Make new ${label.toLowerCase()}`} onClick={() => onGenerate(type)} disabled={Boolean(generating)}><RefreshCw className="size-4" /></IconButton>
                      <IconButton label={`Delete ${label.toLowerCase()}`} danger onClick={() => onDelete(type, file.id)}><Trash2 className="size-4" /></IconButton>
                    </span>
                  ) : (
                    <Plus aria-hidden="true" className="pointer-events-none mr-2.5 size-4 text-white/40 transition duration-300 group-hover:text-white" />
                  )}
                </span>
              )}
              {result && !busy && <ArrowUpRight aria-hidden="true" className="pointer-events-none absolute right-4.5 top-1/2 size-4 -translate-y-1/2 text-white/40 transition-opacity duration-300 group-focus-within:opacity-0 group-hover:opacity-0 [@media(hover:none)]:hidden" />}
            </li>
          );
        })}
      </ul>
      {!file && <p className="text-balance px-5 pb-6 text-[13px] leading-relaxed text-white/55">Add a PDF first, then create any of these from it.</p>}
    </>
  );
}
