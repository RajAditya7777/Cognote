import { QUESTION_TYPES, showMarks } from '@/lib/practice';

export const letter = (i) => String.fromCharCode(65 + i);
export const worth = (n) => `${showMarks(n)} mark${n === 1 ? '' : 's'}`;

/** The top of the paper. */
export function Head({ mock, title, subject }) {
  const { minutes } = mock.format;
  return (
    <div className="exam-head">
      <h1>{title}</h1>
      <p>{subject}</p>
      <div><span>Time: {minutes ? `${minutes} minutes` : 'no limit'}</span><span>Marks: {showMarks(mock.total)}</span></div>
    </div>
  );
}

/** The sections with their questions, numbered from the first to the last. `right` is what stands at the end of a section's line. */
export function Sections({ mock, right, children }) {
  return mock.format.sections.map((s, i) => {
    const mine = mock.questions.map((q, n) => [q, n + 1]).filter(([q]) => q.section === i);
    return mine.length > 0 && (
      <section key={i} className="exam-section">
        <h2><span>Section {letter(i)}</span><span>{QUESTION_TYPES[s.type].label}</span><span>{right ? right(mine.map(([q]) => q)) : `${mine.length} × ${showMarks(s.marks)} = ${showMarks(mine.length * s.marks)}`}</span></h2>
        <ol>{mine.map(([q, n]) => children(q, n))}</ol>
      </section>
    );
  });
}

/** Stands in for the questions, which stay on the server until the exam begins. */
export function Blank() {
  return (
    <div aria-hidden="true" className="exam-blank">
      {[92, 74, 88, 60, 81, 95, 70, 86].map((width, i) => <div key={i}><span style={{ width: `${width}%` }} /><span style={{ width: `${width / 2}%` }} /><span style={{ width: `${width / 1.6}%` }} /></div>)}
    </div>
  );
}
