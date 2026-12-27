import { useState } from 'react';
import { Maximize2, Minimize2, RefreshCw, Trash2, X } from 'lucide-react';

export const EASE = [0.2, 0.7, 0.2, 1];
export const PANEL_BUTTON = 'flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-white/12 text-sm text-white/90 outline-none transition-colors hover:bg-white/7 focus-visible:outline-2 focus-visible:outline-white/70 disabled:cursor-default disabled:opacity-50';

export function IconButton({ label, danger = false, className = '', children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-white/55 transition duration-200 focus-visible:outline-2 focus-visible:outline-lilac disabled:cursor-not-allowed disabled:opacity-40 ${danger ? 'hover:bg-red-500/12 hover:text-red-300' : 'hover:bg-white/8 hover:text-white'} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** The frame around whatever is open beside the chat. It can fill the whole window. */
export function StudyPanel({ title, actions, wide = false, onClose, onDelete, onRemake, children }) {
  const [full, setFull] = useState(false);
  return (
    <section aria-label={title} className={`flex flex-col px-5 pb-5 ${full ? 'study-full fixed inset-0 z-50 bg-ink' : 'absolute inset-0'}`}>
      <div className="flex h-14 shrink-0 items-center justify-between">
        <h2 className="text-[17px] font-medium text-white">{title}</h2>
        <div className="-mr-2 flex">
          {actions}
          {onRemake && <IconButton label={`Make new ${title.toLowerCase()}`} onClick={onRemake}><RefreshCw className="size-4" /></IconButton>}
          {onDelete && <IconButton label={`Delete ${title.toLowerCase()}`} danger onClick={onDelete}><Trash2 className="size-4" /></IconButton>}
          <span className="hidden lg:block">
            <IconButton label={full ? 'Make smaller' : 'Fill the window'} onClick={() => setFull(!full)}>
              {full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </IconButton>
          </span>
          <IconButton label="Close" onClick={onClose}><X className="size-[18px]" /></IconButton>
        </div>
      </div>
      <div className={`mx-auto flex min-h-0 w-full flex-1 flex-col pt-4 touch-flat:pt-1 ${full ? (wide ? 'max-w-6xl' : 'max-w-2xl') : ''}`}>{children}</div>
    </section>
  );
}
