import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MAX_ANSWER, questionParts, showMarks } from '@/lib/practice';
import Answer from '../../_components/Answer';
import { Box } from './Box';
import { Head, Sections, letter } from './Sheet';

const SAVE_AFTER = 1200;
const LINES = { vshort: 3, short: 6, long: 14, part: 4 }; // ruled lines to write on

function clock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const [h, m] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60)];
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
}

/** Time left, counted by the server's clock, because the one on the device may be wrong. */
function useTimeLeft(mock, onOver) {
  const [ahead] = useState(() => Date.parse(mock.now) - Date.now());
  const end = mock.format.minutes ? Date.parse(mock.startedAt) + mock.format.minutes * 60_000 - ahead : null;
  const [left, setLeft] = useState(null);
  const over = useEffectEvent(onOver);
  useEffect(() => {
    if (!end) return;
    const tick = () => {
      setLeft(end - Date.now());
      if (Date.now() < end) return;
      clearInterval(timer);
      over();
    };
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [end]);
  return left;
}

function Options({ part, label, value, onChange }) {
  const options = part.type === 'mcq' ? part.options.map((text, i) => [String(i), text, letter(i)]) : [['true', 'True'], ['false', 'False']];
  return (
    <div role="radiogroup" aria-label={label} className={part.type === 'mcq' ? 'exam-options' : 'exam-options exam-pair'}>
      {options.map(([key, text, mark]) => (
        // A second click takes the choice back.
        <button key={key} type="button" role="radio" aria-checked={value === key} onClick={() => onChange(value === key ? '' : key)}>
          <span aria-hidden="true" className="exam-bubble">{mark}</span>
          <span className="rich"><Answer content={text} /></span>
        </button>
      ))}
    </div>
  );
}

function Field({ part, label, value, onChange }) {
  if (['mcq', 'truefalse'].includes(part.type)) return <Options part={part} label={label} value={value} onChange={onChange} />;
  if (part.type === 'blank') return <input value={value} maxLength={200} onChange={(e) => onChange(e.target.value)} aria-label={label} placeholder="Your answer" autoComplete="off" spellCheck={false} className="exam-line" />;
  return <textarea value={value} rows={LINES[part.type]} style={{ '--rows': LINES[part.type] }} maxLength={MAX_ANSWER} onChange={(e) => onChange(e.target.value)} aria-label={label} className="exam-lines" />;
}

/** The exam: the whole paper on one page, with the clock on top. */
export default function Exam({ mock, title, subject, toggle, onSave, onFinish }) {
  const { questions } = mock;
  const [answers, setAnswers] = useState(mock.answers);
  const [asking, setAsking] = useState(false); // whether the submit box is open
  const [over, setOver] = useState(false);
  const [failed, setFailed] = useState(0); // times the paper could not be handed in after the time was up
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lifting, setLifting] = useState(true); // the blur of the instructions goes away
  const unsaved = useRef(null); // answers the server does not have yet
  const timer = useRef(null);
  const closed = useRef(false); // handed in, so there is nothing more to save

  const save = async () => {
    clearTimeout(timer.current);
    const now = unsaved.current;
    if (!now || closed.current) return;
    unsaved.current = null;
    try {
      await onSave(now);
      setError('');
    } catch {
      if (closed.current) return;
      unsaved.current ??= now;
      timer.current = setTimeout(save, 5000);
      setError('Your last answer is not saved yet. Trying again.');
    }
  };
  const write = (key, value) => {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    unsaved.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(save, SAVE_AFTER);
  };
  const flush = useEffectEvent(() => { save(); });
  useEffect(() => {
    const hidden = () => { if (document.hidden) flush(); };
    document.addEventListener('visibilitychange', hidden);
    return () => { document.removeEventListener('visibilitychange', hidden); clearTimeout(timer.current); };
  }, []);

  const finish = async (late) => {
    if (closed.current) return;
    clearTimeout(timer.current);
    closed.current = true;
    setBusy(true);
    setError('');
    try {
      await onFinish(answers, late);
    } catch (e) {
      closed.current = false;
      unsaved.current = answers;
      setBusy(false);
      setError(e.message);
      if (late) setFailed((n) => n + 1);
      else timer.current = setTimeout(save, 5000);
    }
  };
  const again = useEffectEvent(() => { finish(true); });
  useEffect(() => {
    if (!failed) return;
    const wait = setTimeout(() => again(), 5000);
    return () => clearTimeout(wait);
  }, [failed]);
  const left = useTimeLeft(mock, () => { setOver(true); setAsking(false); finish(true); });

  const isDone = (q) => questionParts(q).every((p) => answers[p.key]?.trim());
  const open = questions.map((q, i) => [q, i + 1]).filter(([q]) => !isDone(q));
  const goTo = (q) => {
    setAsking(false);
    // After the box has gone and given the focus back.
    setTimeout(() => document.getElementById(`q-${q.id}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 50);
  };

  return (
    <>
      <header className="exam-bar">
        <p className="exam-name">{title}</p>
        <p className="exam-count">{questions.length - open.length} of {questions.length} answered</p>
        <div className="exam-actions">
          {left !== null && <span role="timer" aria-label="Time left" data-low={left < 300_000 || undefined} className="exam-clock">{clock(left)}</span>}
          {toggle}
          <button type="button" onClick={() => setAsking(true)} className="exam-main">Submit</button>
        </div>
      </header>
      {error && !asking && !over && <p role="alert" className="exam-note">{error}</p>}
      <main className="exam-desk" inert={asking || over || undefined}>
        <div className="exam-sheet">
          <Head mock={mock} title={title} subject={subject} />
          <Sections mock={mock}>
            {(q, n) => (
              <li key={q.id} id={`q-${q.id}`} className="exam-question">
                <span className="exam-number">{n}.</span>
                <div className="exam-body">
                  {q.scene && <div className="exam-scene rich"><Answer content={q.scene} /></div>}
                  {questionParts(q).map((part, i) => (
                    <div key={part.key} className="exam-part">
                      <div className="exam-ask">
                        {q.parts && <span>({letter(i).toLowerCase()})</span>}
                        <div className="rich"><Answer content={part.question} /></div>
                        <span className="exam-worth">[{showMarks(part.marks)}]</span>
                      </div>
                      <Field part={part} label={q.parts ? `Answer to question ${n}, part ${letter(i).toLowerCase()}` : `Answer to question ${n}`} value={answers[part.key] ?? ''} onChange={(v) => write(part.key, v)} />
                    </div>
                  ))}
                </div>
              </li>
            )}
          </Sections>
          <p className="exam-end">End of the paper</p>
        </div>
      </main>
      {lifting && <div aria-hidden="true" onAnimationEnd={() => setLifting(false)} className="exam-lift" />}
      {over && <Box title="Time is up"><p role="status">{error || 'Handing in your paper.'}</p></Box>}
      {asking && !over && (
        <Box title="Submit your paper?" onClose={() => setAsking(false)}>
          {open.length ? (
            <>
              <p>{open.length === 1 ? 'One question is' : `${open.length} questions are`} not finished:</p>
              <div className="exam-open">{open.map(([q, n]) => <button key={q.id} type="button" onClick={() => goTo(q)} aria-label={`Go to question ${n}`}>{n}</button>)}</div>
            </>
          ) : <p>Everything is answered. You cannot change it after this.</p>}
          {error && <p role="alert" className="exam-bad">{error}</p>}
          <div className="exam-buttons">
            <button type="button" onClick={() => setAsking(false)} className="exam-quiet">Keep writing</button>
            <button type="button" disabled={busy} onClick={() => finish(false)} className="exam-main">Submit</button>
          </div>
        </Box>
      )}
    </>
  );
}
