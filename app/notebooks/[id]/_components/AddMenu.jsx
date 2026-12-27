import { Fragment, useEffect, useRef, useState } from 'react';
import { Bookmark, Files, Paperclip, Plus, Rabbit, SlidersHorizontal } from 'lucide-react';
import { QUIZ_SIZES } from '@/lib/limits';
import { PRACTICE, TOOLS } from './tools';

const ROW = 'flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-left text-[15px] text-white/90 outline-none transition-colors hover:bg-white/7 focus-visible:bg-white/7 disabled:cursor-default disabled:text-white/35 disabled:hover:bg-transparent';
const NEEDED = 747; // pixels the open menu takes

function Row({ icon: Icon, label, detail, ...props }) {
  return (
    <button type="button" className={ROW} {...props}>
      <Icon aria-hidden="true" className="size-[18px] shrink-0 text-white/55" strokeWidth={1.7} />
      <span className="flex-1">{label}</span>
      {detail && <span className="text-[13px] text-white/45">{detail}</span>}
    </button>
  );
}

/** Everything besides asking: adding PDFs, choosing sources, study material and the answer style. */
export default function AddMenu({ files, file, uploading, generating, onPick, onSources, onStudy, onNotes, practice, onPractice, onStyle, petAway, onPet }) {
  const [place, setPlace] = useState(null); // where it opens, or null while closed
  const [sizing, setSizing] = useState(false); // choosing the quiz size
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!place) return;
    const outside = (e) => { if (!root.current.contains(e.target)) setPlace(null); };
    const escape = (e) => {
      if (e.key !== 'Escape') return;
      setPlace(null);
      button.current.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [place]);

  const toggle = () => {
    if (place) return setPlace(null);
    const { top, bottom } = button.current.getBoundingClientRect();
    const below = window.innerHeight - bottom - 20;
    const above = top - 72; // keeps clear of the page header
    const up = below < NEEDED && above > below;
    setSizing(false);
    setPlace({ up, height: up ? above : below });
  };

  const run = (action) => () => {
    setPlace(null);
    action();
  };

  const locked = !file || Boolean(generating);
  const questions = file?.quiz?.length;
  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-label="Add and create"
        aria-expanded={Boolean(place)}
        onClick={toggle}
        className="grid size-9 cursor-pointer place-items-center rounded-full border border-white/12 text-white/80 outline-none transition-colors touch:size-10 hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"
      >
        <Plus className={`size-[18px] transition-transform duration-200 ${place ? 'rotate-45' : ''}`} />
      </button>
      {place && (
        <div
          style={{ maxHeight: place.height }}
          className={`absolute -left-1 z-30 w-[17.5rem] overflow-y-auto rounded-2xl border border-white/10 bg-raised p-1.5 shadow-2xl shadow-black/60 ${place.up ? 'bottom-full mb-2.5' : 'top-full mt-2.5'}`}
        >
          <Row icon={Paperclip} label="Add a PDF" disabled={Boolean(uploading)} onClick={run(onPick)} />
          {files.length > 0 && <Row icon={Files} label="Sources" detail={files.length} onClick={run(onSources)} />}
          <hr className="mx-3 my-1.5 border-white/8" />
          {PRACTICE.map(({ type, label, icon }) => <Row key={type} icon={icon} label={label} detail={type === 'revision' && practice.revision.today ? practice.revision.today : undefined} disabled={!file} onClick={run(() => onPractice(type))} />)}
          <hr className="mx-3 my-1.5 border-white/8" />
          {files.length > 1 && file && <p className="truncate px-3 pb-1 pt-1.5 text-xs text-white/45" title={file.filename}>From {file.filename}</p>}
          {TOOLS.map(({ type, label, icon, ready }) => {
            const done = (file && ready(file)) || '';
            const quiz = type === 'quiz';
            return (
              <Fragment key={type}>
                <Row icon={icon} label={label} detail={done && (/^\d/.test(done) ? done : 'Ready')} aria-expanded={quiz ? sizing : undefined} disabled={done ? false : locked} onClick={quiz ? () => setSizing(!sizing) : run(() => onStudy(type))} />
                {quiz && sizing && (
                  <div className="pb-2 pl-[2.6rem] pr-3">
                    {questions > 0 && <button type="button" onClick={run(() => onStudy('quiz'))} className="mb-3 h-9 w-full cursor-pointer rounded-full bg-white text-sm font-medium text-black hover:bg-white/85">Open your quiz</button>}
                    <p id="quiz-size" className="text-[13px] text-white/50">{questions ? 'Or make a new one' : 'How many questions?'}</p>
                    <div role="group" aria-labelledby="quiz-size" className="mt-2 grid grid-cols-3 gap-1.5">
                      {QUIZ_SIZES.map((size) => (
                        <button key={size} type="button" disabled={locked} aria-label={`Make ${size} questions`} onClick={run(() => onStudy('quiz', size))} className="h-9 cursor-pointer rounded-full border border-white/12 text-sm text-white/85 outline-none transition-colors hover:bg-white/8 focus-visible:border-white/70 disabled:cursor-default disabled:opacity-40">{size}</button>
                      ))}
                    </div>
                  </div>
                )}
              </Fragment>
            );
          })}
          <Row icon={Bookmark} label="Notes" onClick={run(onNotes)} />
          <hr className="mx-3 my-1.5 border-white/8" />
          <Row icon={SlidersHorizontal} label="Study plan and style" onClick={run(onStyle)} />
          <Row icon={Rabbit} label={petAway ? 'Bring Cogi back' : 'Hide Cogi'} onClick={run(onPet)} />
        </div>
      )}
    </div>
  );
}
