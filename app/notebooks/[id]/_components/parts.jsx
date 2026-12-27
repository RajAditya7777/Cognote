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
export function StudyPanel({ title, actions, wide = false, startFull = false, onClose, onDelete, onRemake, children }) {
  const [full, setFull] = useState(startFull);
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

export const MAIN_BUTTON = 'h-11 shrink-0 cursor-pointer rounded-full bg-white px-6 text-sm font-medium text-black outline-none transition-colors hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac disabled:cursor-default disabled:bg-white/12 disabled:text-white/40';
export const QUIET_BUTTON = 'h-11 shrink-0 cursor-pointer rounded-full px-5 text-sm text-white/75 outline-none transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac disabled:invisible';
export const INPUT = 'w-full rounded-xl border border-white/10 bg-raised px-3.5 text-base text-white outline-none transition-colors placeholder:text-white/40 focus:border-lilac/60 lg:text-sm';

/** Shown while something takes a few seconds. */
export function Working({ children, detail }) {
  return (
    <div role="status" className="grid flex-1 place-content-center justify-items-center gap-5 pb-16 text-center">
      <span aria-hidden="true" className="making-bar" />
      <p className="text-[15px] text-white/65">{children}</p>
      {detail && <p className="-mt-3 max-w-[17rem] text-pretty text-[13px] leading-relaxed text-white/45">{detail}</p>}
    </div>
  );
}

/** Buttons of which one is chosen. */
export function Choice({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)} className={`h-9 cursor-pointer rounded-full border px-3.5 text-sm outline-none transition-colors focus-visible:outline-2 focus-visible:outline-lilac ${key === value ? 'border-lilac/60 bg-lilac/12 text-white' : 'border-white/12 text-white/70 hover:bg-white/7 hover:text-white'}`}>{text}</button>
      ))}
    </div>
  );
}

/** An optional syllabus, folded away until it is wanted. */
export function SyllabusField({ value, onChange, hint }) {
  const [open, setOpen] = useState(Boolean(value));
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="w-fit cursor-pointer text-sm text-lilac outline-none hover:text-white focus-visible:outline-2 focus-visible:outline-lilac touch:-my-2 touch:py-2">Add your syllabus</button>;
  return (
    <label className="block">
      <span className="mb-2 block text-sm text-white/70">Syllabus</span>
      <textarea value={value} rows={4} maxLength={6000} onChange={(e) => onChange(e.target.value)} placeholder="Paste it here, one topic per line" className={`${INPUT} block max-h-60 resize-none py-3 leading-relaxed [field-sizing:content]`} />
      <span className="mt-1.5 block text-[13px] text-white/45">{hint}</span>
    </label>
  );
}
