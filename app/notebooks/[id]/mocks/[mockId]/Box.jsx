import { useEffect, useRef, useState } from 'react';
import { showMarks } from '@/lib/practice';

/** A box in the middle, with the paper blurred behind it. */
export function Box({ title, children, onClose }) {
  const box = useRef(null);
  useEffect(() => {
    const before = document.activeElement;
    box.current.focus();
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div className="exam-cover" onKeyDown={(e) => { if (e.key === 'Escape') onClose?.(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="exam-box">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/** What a student reads before the exam. The clock starts with the button. */
export function Before({ mock, title, onStart }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { minutes } = mock.format;
  const start = async () => {
    setBusy(true);
    try {
      await onStart();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Box title={title}>
      <dl className="exam-facts">
        <div><dt>Time</dt><dd>{minutes ? `${minutes} min` : 'No limit'}</dd></div>
        <div><dt>Questions</dt><dd>{mock.written}</dd></div>
        <div><dt>Marks</dt><dd>{showMarks(mock.total)}</dd></div>
      </dl>
      <h3>Before you start</h3>
      <ol className="exam-rules">
        <li>Put your notes and phone away. No cheating, this one is for you.</li>
        <li>Answer in your own words. Every point you make counts.</li>
        <li>{minutes ? 'The clock keeps running, even if you close this tab.' : 'Take the time you need.'} Your answers are saved as you write.</li>
        {minutes && <li>When time is up, your paper is handed in by itself. You can also submit it earlier.</li>}
      </ol>
      {mock.format.short && <p>Your notes had no more to ask, so this paper is a little shorter than you wanted.</p>}
      {error && <p role="alert" className="exam-bad">{error}</p>}
      <div className="exam-buttons"><button type="button" disabled={busy} onClick={start} className="exam-main">Start the exam</button></div>
    </Box>
  );
}
