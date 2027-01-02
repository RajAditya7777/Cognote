import { useEffect, useRef, useState } from 'react';
import { useKeys } from '@/components/keys/KeysProvider';
import { api } from '@/lib/client-api';

const LOW = 0.15;
const percent = (part) => `${part > 0 && part < 0.01 ? 1 : Math.round(part * 100)}%`;

function soon(seconds) {
  if (seconds < 5400) return `${Math.max(1, Math.round(seconds / 60))} min`;
  return `${Math.round(seconds / 3600)} h`;
}

function Bar({ left }) {
  return <span aria-hidden="true" className="block h-[3px] overflow-hidden rounded-full bg-white/10"><span className={`block h-full origin-left rounded-full transition-transform duration-500 ${left < LOW ? 'bg-amber-200' : 'bg-lilac'}`} style={{ transform: `scaleX(${left})` }} /></span>;
}

/** How much of today's free AI limit is left, in one line. A click shows it for each model. */
export default function UsageMeter({ busy }) {
  const [usage, setUsage] = useState(null);
  const [open, setOpen] = useState(false);
  const { saves } = useKeys();
  const [opened, setOpened] = useState(0);
  const root = useRef(null);

  // Looks again after each answer, after a new key, and when it is opened.
  useEffect(() => {
    if (busy) return;
    let gone = false;
    api('/usage').then((next) => { if (!gone) setUsage(next); }).catch(() => {}); // the old numbers stay
    return () => { gone = true; };
  }, [busy, saves, opened]);

  useEffect(() => {
    if (!open) return;
    const away = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', key); };
  }, [open]);

  if (!usage?.models.length) return null;
  const known = usage.models.filter((m) => m.left !== null);
  const all = known.length ? known.reduce((sum, m) => sum + m.left, 0) / known.length : null;
  const has = (provider) => usage.models.some((m) => m.provider === provider);

  return (
    <div ref={root} className="relative">
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); if (!open) setOpened((n) => n + 1); }} className="-mx-2 flex h-8 cursor-pointer items-center gap-2.5 rounded-full px-2 text-xs text-white/55 outline-none transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">
        {all !== null && <span className="w-12"><Bar left={all} /></span>}
        <span className="tabular-nums">{all === null ? 'AI limit' : `${percent(all)} of AI limit left`}</span>
      </button>
      {open && (
        <div role="group" aria-label="AI limit left today" className="panel-in absolute bottom-full left-1/2 z-30 mb-2 w-[min(19rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-white/10 bg-raised p-4 shadow-xl shadow-black/50 sm:-left-2 sm:translate-x-0">
          <p className="text-[13px] text-white/55">Left today</p>
          <ul className="mt-3 space-y-3.5">
            {usage.models.map((m) => (
              <li key={m.name}>
                <p className="mb-1.5 flex justify-between gap-3 text-[13px]">
                  <span className="text-white/90">{m.name}</span>
                  <span className={`tabular-nums ${m.left !== null && m.left < LOW ? 'text-amber-200' : 'text-white/60'}`}>{m.backIn ? `Back in ${soon(m.backIn)}` : m.left === null ? `${m.requests} request${m.requests === 1 ? '' : 's'} used` : percent(m.left)}</span>
                </p>
                {m.left !== null && <Bar left={m.left} />}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-pretty text-xs leading-relaxed text-white/50">
            When one model runs out, the next takes over.
            {has('groq') && ' Groq fills up again bit by bit.'}
            {has('gemini') && ` Gemini starts fresh in ${soon(usage.geminiResetIn)}, and does not say how much is left.`}
          </p>
        </div>
      )}
    </div>
  );
}
