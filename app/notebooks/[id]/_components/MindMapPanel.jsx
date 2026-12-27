import { useLayoutEffect, useRef, useState } from 'react';
import { BookOpen, MessageCircle } from 'lucide-react';
import { PANEL_BUTTON, StudyPanel } from './parts';

/** The line from a box to the one that belongs to it. Branches sit beside the subject when there is room, or below it. */
function link(from, to) {
  const y = to.y + to.h / 2;
  const right = from.x + from.w;
  if (to.x > right) {
    const start = from.y + from.h / 2;
    const half = (to.x - right) / 2;
    return `M${right} ${start}C${right + half} ${start} ${to.x - half} ${y} ${to.x} ${y}`;
  }
  const x = from.x + 10;
  return `M${x} ${from.y + from.h}V${y - 10}Q${x} ${y} ${x + 10} ${y}H${to.x}`;
}

function Box({ id, on, onPick, className, children }) {
  return (
    <button
      type="button"
      data-box={id}
      aria-pressed={on}
      onClick={() => onPick(id)}
      className={`cursor-pointer text-pretty break-words rounded-xl border px-3 py-2 text-left text-[13px] leading-snug outline-none transition-colors focus-visible:outline-2 focus-visible:outline-white/70 @3xl:text-sm ${on ? 'border-lilac bg-[#2f2468] text-white' : className}`}
    >
      {children}
    </button>
  );
}

/** Topics and how they belong together. Picking one explains it, and leads to its page or to the chat. */
export default function MindMapPanel({ map, onCite, onAsk, ...frame }) {
  const canvas = useRef(null);
  const [lines, setLines] = useState([]);
  const [picked, setPicked] = useState(null); // '' for the subject, '0' for a branch, '0-1' for a topic

  // The browser lays out the boxes; the lines follow them.
  useLayoutEffect(() => {
    const root = canvas.current;
    const draw = () => {
      const boxes = new Map([...root.querySelectorAll('[data-box]')].map((el) => [el.dataset.box, { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight }]));
      setLines([...boxes].flatMap(([id, box]) => (id ? [{ id, path: link(boxes.get(id.includes('-') ? id.split('-')[0] : ''), box) }] : [])));
    };
    const observer = new ResizeObserver(draw);
    observer.observe(root);
    return () => observer.disconnect();
  }, [map]);

  const [b, t] = (picked || '').split('-');
  const branch = map.branches[b];
  const topic = t ? branch?.topics[t] : branch;
  const lit = (id) => picked && (picked === id || picked.startsWith(`${id}-`) || id.startsWith(`${picked}-`));
  const ask = () => onAsk(t ? `Explain “${topic.label}” simply, and how it belongs to “${branch.label}”.` : `Explain “${topic.label}” simply, with its main parts.`);

  return (
    <StudyPanel title="Mind map" wide {...frame}>
      <div className="@container min-h-0 flex-1 overflow-y-auto pr-1">
        <div ref={canvas} className="panel-in relative flex flex-col gap-5 pb-6 @3xl:min-h-full @3xl:flex-row @3xl:items-center @3xl:justify-center @3xl:gap-20">
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0 size-full overflow-visible" fill="none">
            {lines.map(({ id, path }) => <path key={id} d={path} strokeWidth="1.5" className={`transition-[stroke] duration-300 ${lit(id) ? 'stroke-lilac' : 'stroke-lilac/30'}`} />)}
          </svg>
          <Box id="" on={picked === ''} onPick={setPicked} className="w-fit max-w-full border-lilac/40 bg-[#1f1845] font-medium text-white hover:border-lilac/80 @3xl:max-w-48 @3xl:shrink-0">
            <span className="text-[15px] @3xl:text-base">{map.title}</span>
          </Box>
          <ul className="flex min-w-0 flex-1 flex-col gap-5 @3xl:flex-none @3xl:gap-6">
            {map.branches.map((item, i) => (
              <li key={i} className="flex items-center gap-7 pl-7 @3xl:gap-20 @3xl:pl-0">
                <Box id={`${i}`} on={picked === `${i}`} onPick={setPicked} className="w-[38%] shrink-0 border-white/10 bg-raised text-white hover:border-white/30 @3xl:w-52">{item.label}</Box>
                <ul className="flex min-w-0 flex-1 flex-col items-start gap-1.5 @3xl:w-60 @3xl:flex-none">
                  {item.topics.map((child, j) => (
                    <li key={j} className="flex max-w-full"><Box id={`${i}-${j}`} on={picked === `${i}-${j}`} onPick={setPicked} className="border-transparent bg-white/[0.045] text-white/80 hover:bg-white/9 hover:text-white">{child.label}</Box></li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div aria-live="polite" className="shrink-0 border-t border-white/8 pt-4">
        {topic ? (
          <div key={picked} className="panel-in">
            <h3 className="text-[15px] font-medium text-white">{topic.label}</h3>
            {topic.about && <p className="mt-1.5 max-h-32 overflow-y-auto text-sm leading-relaxed text-white/70">{topic.about}</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={ask} className={`${PANEL_BUTTON} flex-1 px-4`}><MessageCircle className="size-4" />Explain in chat</button>
              {topic.source && <button type="button" onClick={() => onCite(topic.source)} title={topic.source.filename} className={`${PANEL_BUTTON} px-4`}><BookOpen className="size-4" />Page {topic.source.page}</button>}
            </div>
          </div>
        ) : <p className="pb-1 text-sm text-white/50">Pick a topic to see what it means.</p>}
      </div>
    </StudyPanel>
  );
}
