import { useState } from 'react';
import { ArrowLeft, Check, Minus, X } from 'lucide-react';
import { questionParts, showMarks } from '@/lib/practice';
import Answer from '../../_components/Answer';
import { Head, Sections, letter } from './Sheet';

const CREDIT = { full: [Check, 'exam-good', 'You said this', 1], half: [Minus, 'exam-half', 'Partly there', 0.5], none: [X, 'exam-bad', 'Missing', 0] };
const tone = (got, of) => (got >= of ? 'exam-good' : got > 0 ? 'exam-half' : 'exam-bad');

/** The options again: the right one ticked, and a wrong choice crossed out. */
function Choices({ part, answer }) {
  const options = part.type === 'mcq' ? part.options.map((text, i) => [String(i), text, letter(i)]) : [['true', 'True'], ['false', 'False']];
  return (
    <ul className="exam-options">
      {options.map(([key, text, mark]) => {
        const right = key === String(part.answer);
        const mine = key === answer;
        return (
          <li key={key} data-right={right || undefined} data-wrong={(mine && !right) || undefined}>
            <span aria-hidden="true" className="exam-bubble">{right ? <Check className="size-3.5" /> : mine ? <X className="size-3.5" /> : mark}</span>
            <span className="rich"><Answer content={text} /></span>
            {(mine || right) && <span className="exam-tag">{mine ? 'Your answer' : 'Right answer'}</span>}
          </li>
        );
      })}
    </ul>
  );
}

/** What the student wrote, and what a teacher has to say about it. */
function Marked({ part, answer, mark }) {
  const [model, setModel] = useState(false);
  if (part.options || part.type === 'truefalse') {
    return (
      <>
        <Choices part={part} answer={answer} />
        {mark.skipped && <p className="exam-soft">You left this one out.</p>}
        {part.why && <div className="exam-why rich"><Answer content={part.why} /></div>}
      </>
    );
  }
  const mine = mark.skipped ? <p className="exam-soft">You left this one out.</p> : <p className="exam-mine">{answer}</p>;
  if (part.type === 'blank') {
    return (
      <>
        {mine}
        {mark.got < part.marks && <p className="exam-right">Right answer: <b>{part.answer}</b></p>}
        {part.why && <div className="exam-why rich"><Answer content={part.why} /></div>}
      </>
    );
  }
  const credits = mark.points ?? part.points.map(() => 'none');
  return (
    <>
      {mine}
      {!mark.skipped && (mark.feedback || mark.wrong) && (
        <div className="exam-teacher">
          <h4>Your teacher says</h4>
          {mark.feedback && <div className="rich"><Answer content={mark.feedback} /></div>}
          {mark.wrong && <div className="exam-mistake rich"><Answer content={mark.wrong} /></div>}
        </div>
      )}
      <h4>A full answer has</h4>
      <ul className="exam-points">
        {part.points.map((point, i) => {
          const [Icon, color, says, share] = CREDIT[credits[i]];
          return (
            <li key={i}>
              <Icon role="img" aria-label={says} className={color} />
              <div className="rich"><Answer content={point.text} /></div>
              <span className="exam-soft">{showMarks(point.marks * share)} / {showMarks(point.marks)}</span>
            </li>
          );
        })}
      </ul>
      <button type="button" aria-expanded={model} onClick={() => setModel(!model)} className="exam-link">{model ? 'Hide the model answer' : 'Show a model answer'}</button>
      {model && <div className="exam-model rich"><Answer content={part.model} /></div>}
    </>
  );
}

/** The marked paper, like one that comes back from the teacher. */
export default function Review({ mock, title, subject, notebookId, toggle, onRetake, onCite }) {
  const { questions, marks, answers } = mock;
  const gotOf = (q) => questionParts(q).reduce((sum, p) => sum + marks[p.key].got, 0);
  const lost = questions.filter((q) => gotOf(q) < q.marks);
  const [only, setOnly] = useState(false); // only the questions that lost marks
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const topics = new Map(); // topic: marks lost
  for (const q of lost) if (q.topic) topics.set(q.topic, (topics.get(q.topic) ?? 0) + q.marks - gotOf(q));
  const weak = [...topics].sort((a, b) => b[1] - a[1]).slice(0, 4);

  const again = async () => {
    setBusy(true);
    try {
      await onRetake();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <>
      <header className="exam-bar">
        <a href={`/notebooks/${notebookId}`} aria-label="Back to the notebook" title="Back to the notebook" className="exam-icon exam-back"><ArrowLeft className="size-[18px]" /></a>
        <p className="exam-name">{title}</p>
        <div className="exam-actions">
          {toggle}
          <button type="button" disabled={busy} onClick={again} className="exam-main">Retake</button>
        </div>
      </header>
      {error && <p role="alert" className="exam-note">{error}</p>}
      <main className="exam-desk">
        <div className="exam-sheet">
          <Head mock={mock} title={title} subject={subject} />
          <div className="exam-score">
            <p>{showMarks(mock.score)}<span> / {showMarks(mock.total)}</span></p>
            <p>{Math.round((mock.score / mock.total) * 100)}%{lost.length ? '' : '. Every mark is yours.'}</p>
          </div>
          {weak.length > 0 && (
            <div className="exam-weak">
              <h3>Work on these first</h3>
              <ul>{weak.map(([topic, n]) => <li key={topic}><span>{topic}</span><span>{showMarks(n)} lost</span></li>)}</ul>
              <p>What you missed is also waiting in Smart revision.</p>
            </div>
          )}
          {lost.length > 0 && lost.length < questions.length && (
            <div role="group" aria-label="Questions to show" className="exam-filter">
              <button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>Whole paper</button>
              <button type="button" aria-pressed={only} onClick={() => setOnly(true)}>Only mistakes ({lost.length})</button>
            </div>
          )}
          <div className={only ? 'exam-only' : undefined}>
            <Sections mock={mock} right={(mine) => `${showMarks(mine.reduce((sum, q) => sum + gotOf(q), 0))} / ${showMarks(mine.reduce((sum, q) => sum + q.marks, 0))}`}>
              {(q, n) => {
                const got = gotOf(q);
                return (
                  <li key={q.id} data-lost={got < q.marks || undefined} className="exam-question">
                    <span className="exam-number">{n}.</span>
                    <div className="exam-body">
                      {q.scene && <div className="exam-scene rich"><Answer content={q.scene} /></div>}
                      {questionParts(q).map((part, i) => (
                        <div key={part.key} className="exam-part">
                          <div className="exam-ask">
                            {q.parts && <span>({letter(i).toLowerCase()})</span>}
                            <div className="rich"><Answer content={part.question} /></div>
                            <span className={`exam-worth ${tone(marks[part.key].got, part.marks)}`}>{showMarks(marks[part.key].got)} / {showMarks(part.marks)}</span>
                          </div>
                          <Marked part={part} answer={answers[part.key] ?? ''} mark={marks[part.key]} />
                        </div>
                      ))}
                      {q.source && <button type="button" onClick={() => onCite(q.source)} className="exam-link">See page {q.source.page} of your notes</button>}
                    </div>
                  </li>
                );
              }}
            </Sections>
          </div>
        </div>
      </main>
    </>
  );
}
