import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus, Trash2 } from 'lucide-react';
import { EASE, IconButton } from './parts';

/** The notebook's PDFs. With none ticked, answers use all of them. */
export default function SidebarLeft({ className = 'flex', files, uploading, onPick, onDeleteFile, selectedFileIds, onToggleFile }) {
  const chosen = selectedFileIds.length;
  return (
    <aside aria-label="Sources" className={`w-full shrink-0 flex-col lg:w-72 ${className}`}>
      <div className="flex h-12 items-center justify-between pl-5 pr-3">
        <h2 className="text-sm text-white/60">Sources</h2>
        <IconButton label="Add a PDF" onClick={onPick} disabled={Boolean(uploading)}><Plus className="size-[18px]" /></IconButton>
      </div>

      <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-4">
        <AnimatePresence initial={false}>
          {uploading && (
            <motion.li key="uploading" role="status" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.45, ease: EASE }}>
              <div className="flex items-center gap-3 px-3 py-2.5">
                <span className="ring-light is-lit relative size-[18px] shrink-0 rounded-full" />
                <span className="min-w-0 truncate text-sm text-white/70">Reading {uploading}</span>
              </div>
            </motion.li>
          )}
          {files.map((file) => {
            const on = selectedFileIds.includes(file.id);
            return (
              <motion.li key={file.id} layout="position" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -16 }} transition={{ duration: 0.45, ease: EASE }} className="group relative rounded-xl transition-colors hover:bg-white/4">
                <label className="flex cursor-pointer items-center gap-3 py-2.5 pl-3 pr-11">
                  <input type="checkbox" checked={on} onChange={() => onToggleFile(file.id)} aria-label={`Use ${file.filename}`} className="peer sr-only" />
                  <span className={`grid size-[18px] shrink-0 place-items-center rounded-full border transition-colors duration-300 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-lilac ${on ? 'border-lilac bg-lilac text-void' : 'border-white/25 text-transparent group-hover:border-white/45'}`}>
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                  <span className={`truncate text-sm transition-colors duration-300 ${chosen && !on ? 'text-white/50' : 'text-white/90'}`} title={file.filename}>{file.filename}</span>
                </label>
                <IconButton label={`Delete ${file.filename}`} danger onClick={() => onDeleteFile(file)} className="absolute right-1 top-1/2 -translate-y-1/2 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                  <Trash2 className="size-4" />
                </IconButton>
              </motion.li>
            );
          })}
        </AnimatePresence>
        {!files.length && !uploading && <li className="px-3 py-2 text-sm leading-relaxed text-white/55">Your PDFs will be listed here.</li>}
      </ul>

      {files.length > 0 && (
        <div className="space-y-2 px-5 pb-5 text-xs leading-relaxed text-white/55">
          <p className="text-white/70">{chosen ? `Using ${chosen} of ${files.length}` : files.length === 1 ? 'Using this source' : `Using all ${files.length}. Tick some to narrow it down.`}</p>
          <p>Sources go to Groq and Google Gemini to create answers. Google may use them to improve its products, so leave out confidential files.</p>
        </div>
      )}
    </aside>
  );
}
