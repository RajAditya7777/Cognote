import { useRef, useState } from 'react';
import { ChevronDown, Printer } from 'lucide-react';
import Answer from './Answer';
import { IconButton, StudyPanel } from './parts';

/** Prints one element, or saves it as a PDF. See `.paper` in globals.css. */
function print(element) {
  const paper = document.createElement('div');
  paper.className = 'paper';
  paper.append(...element.cloneNode(true).childNodes);
  document.body.append(paper);
  window.addEventListener('afterprint', () => paper.remove(), { once: true });
  window.print();
}

function Section({ title, text, sheet, onCite }) {
  return text && (
    <section className="mt-8 [h2+&]:mt-0">
      <h3 className="mb-3 text-[13px] font-medium text-lilac">{title}</h3>
      <div className="exam-list text-white/85"><Answer content={text} citations={sheet.citations} onCite={onCite} /></div>
    </section>
  );
}

/** One page for the night before: definitions, formulas, mix-ups and likely questions. */
export default function ExamPanel({ sheet, filename, onCite, ...frame }) {
  const page = useRef(null);
  const [open, setOpen] = useState(new Set()); // questions with a visible answer
  const toggle = (i) => setOpen((now) => (now.has(i) ? new Set([...now].filter((x) => x !== i)) : new Set([...now, i])));

  return (
    <StudyPanel
      title="Exam sheet"
      {...frame}
      actions={<IconButton label="Print or save as PDF" onClick={() => print(page.current)}><Printer className="size-4" /></IconButton>}
    >
      <div ref={page} className="panel-in min-h-0 flex-1 overflow-y-auto pb-6 pr-2">
        <h2 className="hidden">{filename.replace(/\.pdf$/i, '')}</h2>
        <Section title="Know these" text={sheet.definitions} sheet={sheet} onCite={onCite} />
        <Section title="Formulas" text={sheet.formulas} sheet={sheet} onCite={onCite} />
        <Section title="Easy to mix up" text={sheet.mixups} sheet={sheet} onCite={onCite} />
        <section className="mt-8">
          <h3 className="mb-1 text-[13px] font-medium text-lilac">Likely questions</h3>
          <p className="paper-hide mb-3 text-[13px] text-white/50">Answer in your head first, then check.</p>
          <ol className="divide-y divide-white/8">
            {sheet.questions.map(({ question, answer }, i) => (
              <li key={i}>
                <button type="button" aria-expanded={open.has(i)} onClick={() => toggle(i)} className="flex w-full cursor-pointer items-start gap-3 py-3.5 text-left text-[15px] leading-relaxed text-white/90 outline-none transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white/70">
                  <span className="min-w-0 flex-1 break-words">{question}</span>
                  <ChevronDown aria-hidden="true" className={`mt-1 size-4 shrink-0 text-white/45 transition-transform duration-200 ${open.has(i) ? 'rotate-180' : ''}`} />
                </button>
                <div className={`paper-show pb-4 text-white/70 ${open.has(i) ? 'panel-in' : 'hidden'}`}><Answer content={answer} citations={sheet.citations} onCite={onCite} /></div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </StudyPanel>
  );
}
