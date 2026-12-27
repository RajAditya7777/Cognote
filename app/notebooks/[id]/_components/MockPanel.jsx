import { useRef, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '@/lib/client-api';
import { countOf, mockName, showMarks, totalOf } from '@/lib/practice';
import MockSetup from './MockSetup';
import { IconButton, StudyPanel } from './parts';

const PILL = 'inline-flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-full px-4 text-sm outline-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac';
const LIGHT = `${PILL} bg-white font-medium text-black hover:bg-white/85`;
const LINED = `${PILL} border border-white/12 text-white/80 hover:bg-white/7 hover:text-white`;

/** One paper: being written, waiting to be taken, or marked. The exam and the review open in their own tab. */
function Paper({ mock, href, writer, onDelete }) {
  const { status } = mock;
  const mine = writer.id === mock.id ? writer : {};
  const tab = { target: '_blank', rel: 'noreferrer' };
  const wanted = mine.now?.wanted ?? countOf(mock.sections);
  const written = mine.now?.written ?? 0;
  return (
    <li className="rounded-2xl bg-white/[0.045] p-4">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h4 className="text-[15px] text-white">{mockName(mock)}</h4>
          <p className="mt-0.5 text-balance text-[13px] text-white/50">{countOf(mock.sections)} questions, {showMarks(mock.total || totalOf(mock.sections))} marks{mock.minutes ? `, ${mock.minutes} min` : ''}</p>
        </div>
        {status === 'ready' && <a href={href} {...tab} className={LIGHT}>{mock.startedAt ? 'Continue' : 'Start'}</a>}
        {status === 'marking' && <a href={href} {...tab} className={LINED}>See the marks</a>}
        {status === 'marked' && <p className="shrink-0 text-lg tabular-nums text-white">{showMarks(mock.score)}<span className="text-white/40"> / {showMarks(mock.total)}</span></p>}
        <IconButton label={`Delete ${mockName(mock)}`} danger onClick={() => onDelete(mock)} className="-mr-2"><Trash2 className="size-[15px]" /></IconButton>
      </div>
      {status === 'writing' && (mine.error ? (
        <div className="mt-3 flex items-center justify-between gap-4">
          <p role="alert" className="text-pretty text-[13px] leading-relaxed text-red-300">{mine.error}</p>
          <button type="button" onClick={writer.again} className={LINED}>Go on</button>
        </div>
      ) : (
        <div role="status" className="mt-3.5">
          <span aria-hidden="true" className="block h-[3px] overflow-hidden rounded-full bg-white/10"><span className="block h-full origin-left rounded-full bg-lilac transition-transform duration-700" style={{ transform: `scaleX(${Math.max(0.03, written / wanted)})` }} /></span>
          <p className="mt-2 text-[13px] text-white/55">{mine.now?.wait ? 'Your free AI limit needs a short break. It goes on by itself.' : writer.id && !mine.id ? 'Waiting for the paper before it' : `Writing your paper, ${written} of ${wanted}`}</p>
        </div>
      ))}
      {status === 'marked' && (
        <div className="mt-3.5 flex gap-2">
          <a href={href} {...tab} className={`${LINED} flex-1`}>Review</a>
          <a href={`${href}#retake`} {...tab} className={`${LINED} flex-1`}>Retake</a>
        </div>
      )}
    </li>
  );
}

/** The exam simulator: the details of a new paper on top, and every paper made so far under it. */
export default function MockPanel({ notebookId, mocks, writer, syllabus, fileIds, sourceCount, onChanged, onDelete, onClose }) {
  const papers = useRef(null);
  const [made, setMade] = useState(0); // the form starts fresh after each paper

  const create = async (format) => {
    await api(`/notebooks/${notebookId}/mocks`, { method: 'POST', body: { ...format, fileIds } });
    await onChanged();
    setMade(made + 1);
    papers.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  return (
    <StudyPanel title="Exam simulator" onClose={onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto pr-1">
        <MockSetup key={made} last={mocks[0]} syllabus={syllabus} sourceCount={sourceCount} onCreate={create} />
        <section ref={papers} aria-label="Mock papers" className="mt-6 scroll-mt-1 border-t border-white/8 pb-4 pt-5">
          <h3 className="mb-3 flex justify-between text-sm text-white/70">Mock papers<span className="tabular-nums text-white/50">{mocks.length}</span></h3>
          {mocks.length ? (
            <ul className="space-y-2">{mocks.map((m) => <Paper key={m.id} mock={m} href={`/notebooks/${notebookId}/mocks/${m.id}`} writer={writer} onDelete={onDelete} />)}</ul>
          ) : <p className="text-pretty text-sm leading-relaxed text-white/45">No papers yet. Fill in the details above and your first one shows up here.</p>}
        </section>
      </div>
    </StudyPanel>
  );
}
