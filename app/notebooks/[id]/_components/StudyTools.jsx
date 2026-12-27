import { useState } from 'react';
import { Bookmark, PanelRight } from 'lucide-react';
import { QUIZ_SIZES } from '@/lib/limits';
import { IconButton } from './parts';
import { PRACTICE, TOOLS } from './tools';

const ROW = 'flex w-full cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2.5 text-left outline-none transition-colors enabled:hover:bg-white/5 focus-visible:bg-white/5 disabled:cursor-default';

/** Ways to get ready for the exam, what can be made from the sources, and what was made from the other ones. */
export default function StudyTools({ files, file, notes, practice, generating, slim, onFold, onStudy, onNotes, onPractice }) {
  const [sizing, setSizing] = useState(false); // choosing the quiz size

  if (slim) {
    return (
      <div className="flex flex-col items-center gap-1 py-2.5">
        <IconButton label="Show study tools" onClick={onFold}><PanelRight className="size-[18px]" /></IconButton>
        {PRACTICE.map(({ type, label, icon: Icon }) => <IconButton key={type} label={label} disabled={!file} onClick={() => onPractice(type)}><Icon className="size-[18px]" strokeWidth={1.7} /></IconButton>)}
        <hr className="my-1 w-5 border-white/10" />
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
        <ul className="space-y-2">
          {PRACTICE.map(({ type, label, icon: Icon, about, state }) => (
            <li key={type}>
              <button type="button" disabled={!file} onClick={() => onPractice(type)} className="flex w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-white/[0.045] p-4 text-left outline-none transition-colors enabled:hover:bg-white/[0.075] focus-visible:outline-2 focus-visible:outline-white/70 disabled:cursor-default">
                <Icon aria-hidden="true" className={`size-5 shrink-0 ${file ? 'text-lilac' : 'text-white/30'}`} strokeWidth={1.6} />
                <span className="min-w-0">
                  <span className={`block text-[15px] ${file ? 'text-white' : 'text-white/50'}`}>{label}</span>
                  <span className="mt-0.5 block truncate text-[13px] text-white/50">{(file && state(practice)) || about}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <h3 className="mb-1 mt-6 truncate px-1.5 text-xs text-white/45" title={file?.filename}>{files.length > 1 && file ? `From ${file.filename}` : 'From your PDF'}</h3>
        <ul>
          {TOOLS.map(({ type, label, icon: Icon, about, ready }) => {
            const done = (file && ready(file)) || null; // never 0, which would be drawn
            const busy = generating === type;
            const open = type === 'quiz' && sizing && Boolean(file);
            return (
              <li key={type}>
                <button type="button" title={about} aria-expanded={type === 'quiz' ? open : undefined} disabled={!file || busy || (Boolean(generating) && !done)} onClick={() => (type === 'quiz' ? setSizing(!sizing) : onStudy(type, file))} className={ROW}>
                  <Icon aria-hidden="true" className={`size-[18px] shrink-0 ${file ? 'text-white/60' : 'text-white/25'}`} strokeWidth={1.6} />
                  <span className={`flex-1 text-sm ${file ? 'text-white/90' : 'text-white/45'}`}>{label}</span>
                  <span role={busy ? 'status' : undefined} className={`text-[13px] text-white/45 ${busy ? 'animate-pulse' : ''}`}>{busy ? 'Writing it now' : done && (/^\d/.test(done) ? done : 'Ready')}</span>
                </button>
                {open && (
                  <div className="px-2.5 pb-3 pt-1">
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
          <li className="mt-1.5 border-t border-white/8 pt-1.5">
            <button type="button" onClick={onNotes} className={ROW}>
              <Bookmark aria-hidden="true" className="size-[18px] shrink-0 text-white/60" strokeWidth={1.6} />
              <span className="flex-1 text-sm text-white/90">Notes</span>
              <span className="text-[13px] text-white/45">{notes.length ? `${notes.length} saved` : ''}</span>
            </button>
          </li>
        </ul>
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
      {!file && <p className="px-1.5 pt-3 text-xs leading-relaxed text-white/45">Add a PDF to begin.</p>}
    </div>
  );
}
