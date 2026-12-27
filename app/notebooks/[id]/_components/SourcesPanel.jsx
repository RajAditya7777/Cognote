import { Check, FileText, PanelLeft, Plus, Trash2, X } from 'lucide-react';
import { IconButton, PANEL_BUTTON } from './parts';

/** The notebook's PDFs. With none ticked, answers use all of them. `slim` is the folded version on a computer. */
export default function SourcesPanel({ files, uploading, selectedFileIds, slim, onFold, onClose, onPick, onDeleteFile, onToggleFile }) {
  const chosen = selectedFileIds.length;

  if (slim) {
    return (
      <div className="flex flex-col items-center gap-1 py-2.5">
        <IconButton label="Show sources" onClick={onFold}><PanelLeft className="size-[18px]" /></IconButton>
        <IconButton label="Add a PDF" onClick={onPick} disabled={Boolean(uploading)}><Plus className="size-[18px]" /></IconButton>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col px-4 pb-4">
      <div className="flex h-14 shrink-0 items-center justify-between pl-1.5">
        <h2 className="text-[15px] font-medium text-white">Sources</h2>
        <span className="-mr-1.5 hidden lg:block"><IconButton label="Fold sources" onClick={onFold}><PanelLeft className="size-[18px]" /></IconButton></span>
        <span className="-mr-1.5 lg:hidden"><IconButton label="Close" onClick={onClose} className="size-10"><X className="size-[18px]" /></IconButton></span>
      </div>
      <button type="button" onClick={onPick} disabled={Boolean(uploading)} className={PANEL_BUTTON}><Plus className="size-4" />Add a PDF</button>

      <ul className="-mx-1.5 mt-4 min-h-0 flex-1 overflow-y-auto">
        {uploading && <li role="status" className="animate-pulse truncate px-3 py-2.5 text-sm text-white/60">Reading {uploading}</li>}
        {files.map((file) => {
          const on = selectedFileIds.includes(file.id);
          return (
            <li key={file.id} className="group relative rounded-xl transition-colors hover:bg-white/5">
              <label className="flex cursor-pointer items-center gap-3 py-2.5 pl-3 pr-11">
                <input type="checkbox" checked={on} onChange={() => onToggleFile(file.id)} aria-label={`Use ${file.filename}`} className="peer sr-only" />
                <span className={`grid size-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white/70 ${on ? 'border-white bg-white text-black' : 'border-white/30 text-transparent group-hover:border-white/50'}`}><Check className="size-3" strokeWidth={3} /></span>
                <span className={`truncate text-sm ${chosen && !on ? 'text-white/50' : 'text-white/90'}`} title={file.filename}>{file.filename}</span>
              </label>
              <IconButton label={`Delete ${file.filename}`} danger onClick={() => onDeleteFile(file)} className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"><Trash2 className="size-4" /></IconButton>
            </li>
          );
        })}
        {!files.length && !uploading && (
          <li className="grid h-full min-h-40 place-content-center justify-items-center px-4 text-center">
            <FileText aria-hidden="true" className="size-6 text-white/35" strokeWidth={1.5} />
            <p className="mt-3 text-sm text-white/80">Nothing here yet</p>
            <p className="mt-1 text-[13px] leading-relaxed text-white/50"><span className="touch:hidden">Drop a PDF anywhere on this page.</span><span className="hidden touch:inline">Add a PDF to start.</span></p>
          </li>
        )}
      </ul>

      <div className="space-y-2 px-1.5 pt-3 text-xs leading-relaxed text-white/45">
        {files.length > 0 && <p className="text-white/65">{chosen ? `Answers use ${chosen} of ${files.length}.` : files.length > 1 ? `Answers use all ${files.length}. Tick some to narrow it down.` : 'Answers use this PDF.'}</p>}
        <p>PDFs go to Groq and Google Gemini to create answers. Google may use them to improve its products, so leave out confidential files.</p>
      </div>
    </div>
  );
}
