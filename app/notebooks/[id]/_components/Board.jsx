import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { layout } from '@/lib/diagram-layout';
import { ink, trace } from '@/lib/voice/ink';
import { createPace } from '@/lib/voice/pace';
import { arrowStrokes, boxStroke, drawingOrder, stroke } from '@/lib/voice/sketch';
import Answer from './Answer';
import { ICONS, describe, lastMentioned } from './Diagram';

const LOOK = 100; // ms between looks at how far the voice has got

const splitter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter() : null;
const letters = (text) => (splitter ? [...splitter.segment(text)].map((s) => s.segment) : [...text]);

/** Handwriting that can appear letter by letter. Screen readers get it in one piece. */
function Written({ text }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{letters(text).map((letter, i) => (letter.trim() ? <span key={i} data-glyph="">{letter}</span> : letter))}</span>
    </>
  );
}

function SketchWords({ lines, x, y, size = 15, step = 16, anchor = 'middle', className }) {
  return lines.map((line, i) => (
    <text key={i} x={x} y={y + i * step} fontSize={size} textAnchor={anchor} className={className}>
      {letters(line).map((letter, j) => <tspan key={j} data-glyph={letter.trim() ? '' : undefined}>{letter}</tspan>)}
    </text>
  ));
}

function SketchBox({ box, seed }) {
  const { x, y, w, h, lines, small = [], beside, slab } = box;
  const Icon = ICONS[box.icon];
  const tall = lines.length * 16 + small.length * 15;
  const first = beside || slab || !Icon ? y + (h - tall) / 2 + 13 : y + 57;
  const textX = beside ? x + (slab ? 54 : 42) : slab ? x + 20 : x + w / 2;
  const anchor = beside || slab ? 'start' : 'middle';
  return (
    <>
      <rect data-wash="" x={x + 1} y={y + 1} width={w - 2} height={h - 2} rx={11} className="board-wash" />
      <path data-ink="" d={boxStroke(box, seed)} className="board-line" />
      {Icon && <g data-icon=""><Icon x={beside ? x + (slab ? 20 : 14) : x + w / 2 - 11} y={beside ? y + h / 2 - 10 : y + 15} size={beside ? 20 : 22} strokeWidth={1.6} className="text-lilac" /></g>}
      <SketchWords lines={lines} x={textX} y={first} anchor={anchor} className="fill-white" />
      {small.length > 0 && <SketchWords lines={small} x={textX} y={first + lines.length * 16} size={13} step={15} anchor={anchor} className="fill-white/60" />}
    </>
  );
}

function SketchLine({ line, seed }) {
  const { d, text, x, y, words, lost, end, room } = line;
  const label = text && !words ? (text.length * 6.3 > room ? `${text.slice(0, Math.floor(room / 6.3) - 1)}…` : text) : '';
  return (
    <>
      {arrowStrokes(d, seed, lost).map((path, i) => <path key={i} data-ink="" d={path} className="board-line board-arrow" />)}
      {lost && [-1, 1].map((way) => <path key={way} data-ink="" d={stroke([[end[0] - 6, end[1] - 6 * way], [end[0] + 6, end[1] + 6 * way]], `${seed}${way}`, 0.6)} className="board-line stroke-[#ff8fa8]!" />)}
      {words && <SketchWords lines={words} x={x} y={y} className="fill-white" />}
      {label && <><rect data-wash="" x={x - label.length * 3.1 - 4} y={y - 9} width={label.length * 6.2 + 8} height={18} className="fill-(--board)" /><SketchWords lines={[label]} x={x} y={y + 5} size={14} className="fill-white/80" /></>}
    </>
  );
}

function Sketch({ diagram, plan, scale, id, drawn, active }) {
  // The wobble is worked out once, not each time a part is added.
  const drawings = useMemo(() => ({
    lines: plan.lines.map((line, i) => <SketchLine key={i} line={line} seed={`${id}${i}`} />),
    boxes: plan.boxes.map((box) => <SketchBox key={box.id} box={box} seed={`${id}${box.id}`} />),
  }), [plan, id]);
  const part = (key) => ({ 'data-part': key, 'data-drawn': drawn.has(key) ? '' : undefined, 'data-active': active === key ? '' : undefined });
  const height = plan.height + 8;
  return (
    <svg width={plan.width * scale} height={height * scale} viewBox={`0 0 ${plan.width} ${height}`} role="img" aria-label={describe(diagram)} fill="none" className="mx-auto block overflow-visible">
      <g transform={plan.shift ? `translate(0 ${plan.shift})` : undefined}>
        {plan.lines.map((_, i) => <g key={i} {...part(`${id}/line-${i}`)}>{drawings.lines[i]}</g>)}
        {plan.boxes.map((box, i) => (
          <g key={box.id} {...part(`${id}/box-${box.id}`)}>
            {plan.rails?.[i] && <path data-wash="" d={`M${plan.rails[i].x},${plan.rails[i].y1}V${plan.rails[i].y2}`} className="stroke-white/20" strokeDasharray="3 7" strokeLinecap="round" />}
            {drawings.boxes[i]}
          </g>
        ))}
      </g>
    </svg>
  );
}

function Source({ citation, onCite }) {
  const label = `${citation.filename}, page ${citation.page}`;
  return <button type="button" onClick={() => onCite(citation)} title={label} aria-label={`Open source ${citation.n}: ${label}`} className="relative ml-1.5 inline-grid h-5 min-w-5 cursor-pointer place-items-center rounded bg-white/10 px-1 align-middle font-sans text-xs text-lilac hover:bg-white/20 touch:after:absolute touch:after:-inset-2.5 touch:after:content-['']">{citation.n}</button>;
}

/** Everything drawn for one question. While `live`, it is drawn in step with the voice. */
function Lesson({ turn, live, getHearing, onCite }) {
  const { id, question, notes, diagrams, citations } = turn;
  const root = useRef(null);
  const column = useRef(null);
  const pen = useRef(null);
  const [{ width, wide }, setSize] = useState({ width: 0, wide: false });
  const [drawn, setDrawn] = useState(() => new Set());
  const [active, setActive] = useState('');
  const title = notes?.title || diagrams[0]?.title || 'Key points';

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: Math.floor(entry.contentRect.width) - 8, wide: root.current.clientWidth >= 1024 }));
    observer.observe(column.current);
    return () => observer.disconnect();
  }, []);

  const scale = width > 1000 ? 1.4 : width > 560 ? 1.2 : 1;
  const plans = useMemo(() => (width ? diagrams.map((diagram) => layout(diagram, Math.min(width / scale, 760))) : []), [diagrams, width, scale]);

  /** Everything to draw, in order. */
  const parts = useMemo(() => [
    { key: 'title', name: '', group: 'title' },
    ...plans.flatMap((plan, d) => drawingOrder(diagrams[d], plan).map((p) => ({ key: `${d}/${p.key}`, name: p.name, group: d + 1 }))),
    ...(notes?.points ?? []).map((point, i) => ({ key: `point-${i}`, name: point.text, group: 'point' })),
  ], [plans, diagrams, notes]);

  const movePen = useCallback((x, y) => {
    const box = root.current.getBoundingClientRect();
    pen.current.style.transform = `translate(${x - box.left}px, ${y - box.top}px)`;
    pen.current.dataset.on = '';
  }, []);

  const state = useRef({ drawn: new Set(), pointed: '', pace: null, stop: null });
  const ready = width > 0;

  useEffect(() => {
    if (!live || !ready) return;
    const now = state.current;
    now.pace ??= createPace();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const find = (key) => root.current.querySelector(`[data-part="${CSS.escape(key)}"]`);

    const follow = (element) => {
      const board = element.closest('[data-board]');
      const [view, box] = [board.getBoundingClientRect(), element.getBoundingClientRect()];
      const [above, below] = [box.top - view.top - 70, box.bottom - view.bottom + 200];
      const by = above < 0 ? above : below > 0 ? Math.min(below, above) : 0;
      if (by) board.scrollBy({ top: by, behavior: still ? 'auto' : 'smooth' });
    };

    const look = () => {
      if (now.stop) return; // the pen is busy
      const hearing = getHearing();
      // Once the talk has moved on, the drawing it left behind is completed.
      const mine = hearing?.id === id ? hearing : { text: '', seconds: 0, done: Boolean(hearing) };
      const due = now.pace(parts, now.drawn, mine, wide);

      if (due.length) {
        const [{ key }] = due;
        const element = find(key);
        now.drawn = new Set(now.drawn).add(key);
        now.pointed = key;
        setDrawn(now.drawn);
        setActive(key);
        if (!element) return;
        if (key !== 'title') follow(element);
        if (!still) now.stop = ink(element, { hurry: 1 + (due.length - 1) * 0.35, onMove: movePen, onDone: () => { now.stop = null; } });
        return;
      }
      if (mine.done) {
        delete pen.current.dataset.on;
        setActive('');
        return;
      }
      // Nothing new to draw: point at whatever is being talked about.
      const there = parts.filter((p) => typeof p.group === 'number' && now.drawn.has(p.key));
      const name = lastMentioned(there.map((p) => p.name || ''), mine.text);
      const key = name && there.findLast((p) => p.name === name).key;
      if (!key || key === now.pointed) return;
      now.pointed = key;
      setActive(key);
      follow(find(key));
      if (!still) now.stop = trace(find(key), { onMove: movePen, onDone: () => { now.stop = null; } });
    };
    const timer = setInterval(look, LOOK);
    return () => {
      clearInterval(timer);
      now.stop?.();
      now.stop = null;
    };
  }, [live, ready, wide, parts, id, getHearing, movePen]);

  const shown = live ? drawn : { has: () => true };
  const byNumber = new Map(citations.map((c) => [c.n, c]));
  const part = (key) => ({ 'data-part': key, 'data-drawn': shown.has(key) ? '' : undefined });

  return (
    <article ref={root} className={`relative px-6 pb-10 pt-6 @3xl:px-12 ${live ? 'min-h-full' : ''}`}>
      {question && <p className="mb-2 max-w-2xl font-sans text-sm leading-relaxed text-white/45">{question}</p>}
      <h3 {...part('title')} className="w-fit text-balance text-[1.9rem] font-bold leading-tight text-white @3xl:text-[2.5rem]">
        <Written text={title} />
        <svg aria-hidden="true" viewBox="0 0 200 8" preserveAspectRatio="none" fill="none" className="mt-0.5 h-2 w-full overflow-visible"><path data-ink="" d={stroke([[1, 5], [100, 3], [199, 4]], title, 1.2, 34)} className="board-line board-arrow" vectorEffect="non-scaling-stroke" /></svg>
      </h3>
      <div className={`mt-7 grid gap-x-12 gap-y-9 ${diagrams.length && notes ? '@5xl:grid-cols-[minmax(0,1fr)_21rem]' : ''}`}>
        <div ref={column} className={`min-w-0 space-y-10 ${diagrams.length ? '' : 'h-0'}`}>
          {plans.map((plan, d) => (
            <div key={d} className="overflow-x-auto overflow-y-hidden px-1 py-1">
              {(notes || d > 0) && diagrams[d].title && <p className="mb-3 text-center text-lg text-lilac/80">{diagrams[d].title}</p>}
              <Sketch diagram={diagrams[d]} plan={plan} scale={scale} id={String(d)} drawn={shown} active={live ? active : ''} />
            </div>
          ))}
        </div>
        {notes && (
          <ul className={`self-start space-y-4 @5xl:sticky @5xl:top-4 text-[1.3rem] leading-snug text-white/90 ${diagrams.length ? '' : 'max-w-3xl @3xl:text-[1.6rem]'}`}>
            {notes.points.map((point, i) => (
              <li key={i} {...part(`point-${i}`)} className="flex gap-3">
                <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" className="mt-[0.35em] size-3.5 shrink-0"><path data-ink="" d={stroke([[1, 8], [14, 8]], `a${i}`, 0.8, 7)} className="board-line board-arrow" /><path data-ink="" d={stroke([[9, 3], [14, 8], [9, 13]], `b${i}`, 0.5, 5)} className="board-line board-arrow" /></svg>
                <span className="min-w-0">
                  {/[$\\]/.test(point.text) ? <span data-wash="" className="block"><Answer content={point.text} /></span> : <Written text={point.text} />}
                  {byNumber.has(point.source) && <Source citation={byNumber.get(point.source)} onCite={onCite} />}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <span ref={pen} aria-hidden="true" className="board-pen"><Pencil /></span>
    </article>
  );
}

/** The whiteboard: one lesson for each question, the newest at the bottom. */
export default function Board({ turns, getHearing, onCite, children }) {
  const board = useRef(null);
  const last = turns[turns.length - 1]?.id;

  // A new lesson starts on a clean part of the board. Older ones are above it.
  useEffect(() => {
    if (last) board.current.scrollTo({ top: board.current.lastElementChild.offsetTop - 40, behavior: 'smooth' });
  }, [last]);

  return (
    <div ref={board} data-board="" className="board absolute inset-0 overflow-y-auto overflow-x-hidden overscroll-contain pb-40 pt-14">
      {turns.length ? turns.map((turn) => <Lesson key={turn.id} turn={turn} live={turn.id === last} getHearing={getHearing} onCite={onCite} />) : children}
    </div>
  );
}
