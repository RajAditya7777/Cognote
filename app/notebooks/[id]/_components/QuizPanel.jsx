'use client';

import { useState } from 'react';
import { Check, Flag, X } from 'lucide-react';
import { IconButton, StudyPanel } from './parts';

const GHOST = 'h-11 cursor-pointer rounded-full px-5 text-sm text-white/80 transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac disabled:invisible';
const without = (set, item) => new Set([...set].filter((x) => x !== item));

export default function QuizPanel({ questions, onMistakes, onClose, onDelete }) {
  const [at, setAt] = useState(0);
  const [picks, setPicks] = useState({}); // question number: option number
  const [marked, setMarked] = useState(new Set());
  const [hint, setHint] = useState(false);
  const [finished, setFinished] = useState(false);
  const total = questions.length;
  const question = questions[at];
  if (!question) return null;

  const go = (next) => {
    setHint(false);
    setAt(next);
    setFinished(false);
  };
  const right = (i) => questions[i].options[picks[i]] === questions[i].answer;

  const finish = () => {
    setFinished(true);
    const wrong = questions.filter((q, i) => i in picks && !right(i)).map((q) => q.id);
    if (wrong.length) onMistakes(wrong);
  };

  if (finished) {
    const score = questions.filter((_, i) => i in picks && right(i)).length;
    const skipped = total - Object.keys(picks).length;
    return (
      <StudyPanel title="Quiz" onClose={onClose} onDelete={onDelete}>
        <div className="panel-in min-h-0 flex-1 overflow-y-auto">
          <p className="mt-6 text-6xl font-medium tracking-[-0.04em] text-white">{score}<span className="text-white/35"> / {total}</span></p>
          <p className="mt-3 text-white/65">
            {score === total ? 'Every answer right.' : `${total - score - skipped} wrong${skipped ? `, ${skipped} skipped` : ''}. Open a question to see why.${total - score - skipped ? ' What you got wrong comes back in revision.' : ''}`}
          </p>
          <ol className="mt-8 divide-y divide-line">
            {questions.map((q, i) => (
              <li key={q.id ?? i}>
                <button type="button" onClick={() => go(i)} className="flex w-full cursor-pointer items-start gap-3 py-3.5 text-left text-sm leading-relaxed text-white/80 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">
                  {i in picks && right(i) ? <Check aria-label="Right" className="mt-0.5 size-4 shrink-0 text-emerald-300" /> : <X aria-label={i in picks ? 'Wrong' : 'Skipped'} className={`mt-0.5 size-4 shrink-0 ${i in picks ? 'text-red-300' : 'text-white/40'}`} />}
                  <span className="min-w-0 flex-1 break-words">{q.question}</span>
                  {marked.has(i) && <Flag aria-label="Marked for review" className="mt-1 size-3.5 shrink-0 fill-current text-amber-300" />}
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div className="flex shrink-0 justify-end pt-4">
          <button type="button" onClick={() => { setPicks({}); setMarked(new Set()); go(0); }} className="btn-light h-11 px-6 text-sm">Try again</button>
        </div>
      </StudyPanel>
    );
  }

  const answered = at in picks;
  const isMarked = marked.has(at);
  return (
    <StudyPanel
      title="Quiz"
      onClose={onClose}
      onDelete={onDelete}
      actions={
        <IconButton label="Mark for review" aria-pressed={isMarked} onClick={() => setMarked(isMarked ? without(marked, at) : new Set([...marked, at]))}>
          <Flag className={`size-4 ${isMarked ? 'fill-current text-amber-300' : ''}`} />
        </IconButton>
      }
    >
      <div role="progressbar" aria-label="Quiz progress" aria-valuemin={1} aria-valuemax={total} aria-valuenow={at + 1} className="flex shrink-0 gap-1.5">
        {questions.map((q, i) => <span key={q.id ?? i} className={`h-[3px] flex-1 rounded-full transition-colors duration-500 ${i <= at ? 'bg-lilac' : 'bg-white/12'}`} />)}
      </div>
      <div key={at} className="panel-in min-h-0 flex-1 overflow-y-auto pb-4 pt-7">
        <h3 className="text-pretty break-words text-xl font-medium leading-snug tracking-[-0.01em] text-white">{question.question}</h3>
        <div className="mt-6 space-y-2.5">
          {question.options.map((option, i) => {
            const correct = option === question.answer;
            const mine = picks[at] === i;
            const shown = answered && (mine || correct);
            const tone = !answered
              ? 'cursor-pointer border-line hover:border-lilac/50 hover:bg-white/4'
              : correct ? 'border-emerald-300/50 bg-emerald-300/6' : mine ? 'border-red-300/50 bg-red-300/6' : 'border-transparent opacity-50';
            return (
              <div key={i} className={`rounded-2xl border transition duration-300 ${tone}`}>
                <button type="button" disabled={answered} onClick={() => { setPicks({ ...picks, [at]: i }); setHint(false); }} className="flex w-full items-start gap-3 rounded-2xl px-4 py-3.5 text-left text-[15px] leading-relaxed text-white/90 focus-visible:outline-2 focus-visible:outline-lilac enabled:cursor-pointer">
                  <span className="w-4 shrink-0 text-white/50">{String.fromCharCode(65 + i)}</span>
                  <span className="min-w-0 flex-1 break-words">{option}</span>
                  {shown && (correct ? <Check aria-label="Right answer" className="mt-1 size-4 shrink-0 text-emerald-300" /> : <X aria-label="Your answer, wrong" className="mt-1 size-4 shrink-0 text-red-300" />)}
                </button>
                {shown && question.explanations?.[i] && <p className="panel-in px-4 pb-4 pl-11 text-sm leading-relaxed text-white/65">{question.explanations[i]}</p>}
              </div>
            );
          })}
        </div>
        {question.hint && !answered && (
          <div className="mt-5 text-sm">
            {hint
              ? <p className="panel-in leading-relaxed text-white/70">{question.hint}</p>
              : <button type="button" onClick={() => setHint(true)} className="cursor-pointer text-lilac touch:-my-3 touch:py-3 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">Show a hint</button>}
          </div>
        )}
      </div>
      <div className="flex shrink-0 items-center justify-between pt-4">
        <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className={GHOST}>Back</button>
        <button type="button" onClick={() => (at === total - 1 ? finish() : go(at + 1))} className="btn-light h-11 px-6 text-sm">
          {at === total - 1 ? 'See result' : answered ? 'Next' : 'Skip'}
        </button>
      </div>
    </StudyPanel>
  );
}
