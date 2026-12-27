import { useState } from 'react';
import { Bookmark, PanelRight } from 'lucide-react';
import { QUIZ_SIZES } from '@/lib/limits';
import { IconButton } from './parts';
import { TOOLS } from './tools';

/** What can be made from the sources, and what was made from the other ones. */
export default function StudyTools({ files, file, notes, generating, slim, onFold, onStudy, onNotes }) {
  const [sizing, setSizing] = useState(false); // choosing the quiz size

  if (slim) {
    return (
      <div className="flex flex-col items-center gap-1 py-2.5">
        <IconButton label="Show study tools" onClick={onFold}><PanelRight className="size-[18px]" /></IconButton>
        {TOOLS.map(({ type, label, icon: Icon, ready }) => (
          <IconButton key={type} label={label} disabled={!file || (Boolean(generating) && !ready(file))} onClick={() => (type === 'quiz' ? (setSizing(true), onFold()) : onStudy(type, file))}><Icon className="size-[18px]" strokeWidth={1.7} /></IconButton>
        ))}
        <IconButton label="Notes" onClick={onNotes}><Bookmark className="size-[18px]" strokeWidth={1.7} /></IconButton>
      </div>
    );
  }

  const others = files.filter((f) => f !== file).flatMap((f) => TOOLS.filter((t) => t.ready(f)).map((tool) => ({ f, tool })));
  return (
    <div className="flex h-full flex-col px-4 pb-4">
      <div className="flex h-14 shrink-0 items-center justify-between pl-1.5">
        <h2 className="text-[15px] font-medium text-white">Study</h2>
        <IconButton label="Fold study tools" onClick={onFold} className="-mr-1.5"><PanelRight className="size-[18px]" /></IconButton>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {files.length > 1 && file && <p className="mb-2.5 truncate px-1.5 text-xs text-white/45" title={file.filename}>From {file.filename}</p>}
        <ul className="space-y-2">
          {TOOLS.map(({ type, label, icon: Icon, about, ready }) => {
            const done = (file && ready(file)) || null; // never 0, which would be drawn
            const busy = generating === type;
            const open = type === 'quiz' && sizing && Boolean(file);
            return (
              <li key={type} className={`rounded-2xl bg-white/[0.045] transition-colors ${file ? 'hover:bg-white/[0.075]' : ''}`}>
                <button
                  type="button"
                  aria-expanded={type === 'quiz' ? open : undefined}
                  disabled={!file || busy || (Boolean(generating) && !done)}
                  onClick={() => (type === 'quiz' ? setSizing(!sizing) : onStudy(type, file))}
                  className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl p-4 text-left outline-none focus-visible:outline-2 focus-visible:outline-white/70 disabled:cursor-default"
                >
                  <Icon aria-hidden="true" className={`size-5 shrink-0 ${file ? 'text-lilac' : 'text-white/30'}`} strokeWidth={1.6} />
                  <span className="min-w-0">
                    <span className={`block text-[15px] ${file ? 'text-white' : 'text-white/50'}`}>{label}</span>
                    <span role={busy ? 'status' : undefined} className={`mt-0.5 block truncate text-[13px] text-white/50 ${busy ? 'animate-pulse' : ''}`}>{busy ? 'Writing it now' : done || about}</span>
                  </span>
                </button>
                {open && (
                  <div className="px-4 pb-4">
                    {done && <button type="button" onClick={() => onStudy('quiz', file)} className="mb-3 h-9 w-full cursor-pointer rounded-full bg-white text-sm font-medium text-black hover:bg-white/85">Open your quiz</button>}
                    <p id="study-size" className="text-[13px] text-white/50">{done ? 'Or make a new one' : 'How many questions?'}</p>
                    <div role="group" aria-labelledby="study-size" className="mt-2 grid grid-cols-3 gap-1.5">
                      {QUIZ_SIZES.map((size) => (
                        <button key={size} type="button" disabled={Boolean(generating)} aria-label={`Make ${size} questions`} onClick={() => onStudy('quiz', file, size)} className="h-9 cursor-pointer rounded-full border border-white/12 text-sm text-white/85 outline-none transition-colors hover:bg-white/8 focus-visible:border-white/70 disabled:cursor-default disabled:opacity-40">{size}</button>
                      ))}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={onNotes} className="mt-4 flex w-full cursor-pointer items-center gap-3.5 rounded-2xl border border-white/8 p-4 text-left outline-none transition-colors hover:bg-white/[0.045] focus-visible:outline-2 focus-visible:outline-white/70">
          <Bookmark aria-hidden="true" className="size-5 shrink-0 text-lilac" strokeWidth={1.6} />
          <span className="min-w-0">
            <span className="block text-[15px] text-white">Notes</span>
            <span className="mt-0.5 block truncate text-[13px] text-white/50">{notes.length ? `${notes.length} saved` : 'Keep answers and write your own'}</span>
          </span>
        </button>
        {others.length > 0 && (
          <>
            <h3 className="mb-1 mt-6 px-1.5 text-xs text-white/45">From your other PDFs</h3>
            <ul>
              {others.map(({ f, tool: { type, label, icon: Icon, ready } }) => (
                <li key={`${f.id}-${type}`}>
                  <button type="button" onClick={() => onStudy(type, f)} className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 text-left outline-none transition-colors hover:bg-white/5 focus-visible:bg-white/5">
                    <Icon aria-hidden="true" className="size-4 shrink-0 text-white/50" strokeWidth={1.7} />
                    <span className="min-w-0 flex-1"><span className="block text-sm text-white/85">{label}<span className="text-white/45">, {String(ready(f)).toLowerCase()}</span></span><span className="block truncate text-xs text-white/45">{f.filename}</span></span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {!file && <p className="px-1.5 pt-3 text-xs leading-relaxed text-white/45">Add a PDF, then make any of these from it.</p>}
    </div>
  );
}
