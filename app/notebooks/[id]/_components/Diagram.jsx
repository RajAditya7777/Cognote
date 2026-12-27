import { useEffect, useId, useRef, useState } from 'react';
import * as Lucide from 'lucide-react';
import { layout } from '@/lib/diagram-layout';

// The names are the ones the AI may use, listed in lib/diagram.js.
export const ICONS = {
  laptop: Lucide.Laptop, desktop: Lucide.Monitor, phone: Lucide.Smartphone, server: Lucide.Server, database: Lucide.Database, cloud: Lucide.Cloud, globe: Lucide.Globe,
  router: Lucide.Router, chip: Lucide.Cpu, code: Lucide.Code, file: Lucide.FileText, folder: Lucide.Folder, mail: Lucide.Mail,
  message: Lucide.MessageCircle, video: Lucide.Video, user: Lucide.User, people: Lucide.Users, lock: Lucide.Lock, key: Lucide.KeyRound,
  shield: Lucide.Shield, gear: Lucide.Settings, clock: Lucide.Clock, check: Lucide.Check, cross: Lucide.X, question: Lucide.CircleQuestionMark,
  warning: Lucide.TriangleAlert, idea: Lucide.Lightbulb, search: Lucide.Search, chart: Lucide.ChartColumn, money: Lucide.Coins,
  bank: Lucide.Landmark, shop: Lucide.Store, factory: Lucide.Factory, truck: Lucide.Truck, home: Lucide.House, book: Lucide.BookOpen,
  law: Lucide.Scale, brain: Lucide.Brain, heart: Lucide.Heart, cell: Lucide.Microscope, atom: Lucide.Atom, flask: Lucide.FlaskConical,
  bolt: Lucide.Zap, fire: Lucide.Flame, water: Lucide.Droplet, leaf: Lucide.Leaf, sun: Lucide.Sun, magnet: Lucide.Magnet,
  package: Lucide.Package, layers: Lucide.Layers, refresh: Lucide.RefreshCw, rocket: Lucide.Rocket, start: Lucide.Play, end: Lucide.Flag,
};

const STEP = 0.16; // seconds between one part appearing and the next
const TRAVEL = 0.9; // seconds a light needs for one arrow

function Words({ lines, x, y, size = 13, step = 16, anchor = 'middle', ...props }) {
  return (
    <text x={x} y={y} fontSize={size} textAnchor={anchor} {...props}>
      {lines.map((line, i) => <tspan key={i} x={x} dy={i ? step : 0}>{line}</tspan>)}
    </text>
  );
}

function Box({ box, order, ids }) {
  const { x, y, w, h, lines, small = [], beside, slab } = box;
  const Icon = ICONS[box.icon];
  const tall = lines.length * 16 + small.length * 15;
  const first = beside || slab || !Icon ? y + (h - tall) / 2 + 12 : y + 56;
  const textX = beside ? x + (slab ? 54 : 42) : slab ? x + 20 : x + w / 2;
  const anchor = beside || slab ? 'start' : 'middle';
  return (
    <g className="diagram-part" style={{ animationDelay: `${order * STEP}s` }}>
      {slab && (
        <g className="diagram-slab">
          <path d={`M${x},${y}l12,-10h${w}l-12,10z`} />
          <path d={`M${x + w},${y}l12,-10v${h}l-12,10z`} />
        </g>
      )}
      <rect x={x} y={y} width={w} height={h} rx={slab ? 3 : 16} fill={`url(#${ids}-fill)`} className="diagram-box" />
      {Icon && (beside
        ? <Icon x={x + (slab ? 20 : 14)} y={y + h / 2 - 9} size={18} strokeWidth={1.6} className="text-lilac" />
        : <><circle cx={x + w / 2} cy={y + 26} r={16} className="diagram-halo" /><Icon x={x + w / 2 - 9} y={y + 17} size={18} strokeWidth={1.6} className="text-lilac" /></>)}
      <Words lines={lines} x={textX} y={first} anchor={anchor} className="fill-white" />
      {small.length > 0 && <Words lines={small} x={textX} y={first + lines.length * 16} size={12} step={15} anchor={anchor} className="fill-white/60" />}
    </g>
  );
}

function Line({ line, order, ids, index, count }) {
  const { d, text, x, y, words, lost, end, room } = line;
  // The lights take turns, so the eye follows the order in which things happen.
  const total = count * TRAVEL + 1.2;
  const [from, to] = [(index * TRAVEL) / total, ((index + 1) * TRAVEL) / total];
  const times = `0;${from};${to};1`;
  const label = text && !words ? (text.length * 6.4 > room ? `${text.slice(0, Math.floor(room / 6.4) - 1)}…` : text) : '';
  return (
    <g className="diagram-part" style={{ animationDelay: `${order * STEP}s` }}>
      <path d={d} className="diagram-line" strokeDasharray={lost ? '5 5' : undefined} markerEnd={lost ? undefined : `url(#${ids}-arrow)`} />
      {words && <Words lines={words} x={x} y={y} className="fill-white/90" />}
      {label && (
        <g>
          <rect x={x - label.length * 3.2 - 6} y={y - 9} width={label.length * 6.4 + 12} height={18} rx={9} className="fill-[#0d0a22]" />
          <text x={x} y={y + 4} fontSize={11.5} textAnchor="middle" className="fill-white/75">{label}</text>
        </g>
      )}
      {lost && <path d={`M${end[0] - 5},${end[1] - 5}l10,10m0,-10l-10,10`} className="stroke-[#ff8fa8] stroke-2" />}
      <circle r={3.5} opacity={0} className={`motion-reduce:hidden ${lost ? 'fill-[#ff8fa8]' : 'fill-white'}`} filter={`url(#${ids}-glow)`}>
        <animateMotion path={d} dur={`${total}s`} keyPoints="0;0;1;1" keyTimes={times} calcMode="linear" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;1;0;0" keyTimes={times} calcMode="discrete" dur={`${total}s`} repeatCount="indefinite" />
      </circle>
    </g>
  );
}

/** The part named last in what has been said so far. Of two that end together, the longer name wins. */
export function lastMentioned(names, spoken) {
  const said = spoken.toLowerCase();
  let best = { end: 0, name: '' };
  for (const name of names) {
    const at = name.length > 1 ? said.lastIndexOf(name.toLowerCase()) : -1;
    const end = at + name.length;
    if (at >= 0 && (end > best.end || (end === best.end && name.length > best.name.length))) best = { end, name };
  }
  return best.name;
}

function Drawing({ diagram }) {
  const ids = useId();
  const frame = useRef(null);
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  const plan = width > 0 && layout(diagram, width);
  const isExchange = diagram.kind === 'exchange';

  return (
    <div ref={frame} className="-m-3 min-h-24 overflow-x-auto overflow-y-hidden p-3">
      {plan && (
        <svg width={plan.width} height={plan.height} role="img" aria-label={describe(diagram)} className="block overflow-visible" fill="none">
          <defs>
            <linearGradient id={`${ids}-fill`} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#2a1c66" /><stop offset="1" stopColor="#120d2f" /></linearGradient>
            <marker id={`${ids}-arrow`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M1.5 1.5L8 5L1.5 8.5" className="stroke-lilac" strokeWidth="1.6" /></marker>
            <filter id={`${ids}-glow`} x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          <g transform={plan.shift ? `translate(0 ${plan.shift})` : undefined}>
            {plan.rails?.map((rail, i) => <path key={i} d={`M${rail.x},${rail.y1}V${rail.y2}`} className="stroke-lilac/25" strokeDasharray="2 5" />)}
            {plan.lines.map((line, i) => <Line key={i} line={line} index={i} count={plan.lines.length} order={isExchange ? plan.boxes.length + i : i + 1} ids={ids} />)}
            {/* The lowest slab goes first, so each one stands in front of the one below it. */}
            {(diagram.kind === 'layers' ? [...plan.boxes].reverse() : plan.boxes).map((box, i) => <Box key={box.id} box={box} order={i} ids={ids} />)}
          </g>
        </svg>
      )}
    </div>
  );
}

/** The drawing in words, for screen readers. */
export function describe({ kind, title, nodes = [], links, actors, messages }) {
  const name = (id) => nodes.find((n) => n.id === id)?.label;
  if (kind === 'exchange') return `${title}. ${actors.map((a) => a.name).join(', ')}. ${messages.map((m) => `${m.from} to ${m.to}: ${m.text}${m.lost ? ' (lost)' : ''}`).join('. ')}`;
  if (links) return `${title}. ${links.map((l) => `${name(l.from)} to ${name(l.to)}${l.text ? `: ${l.text}` : ''}`).join('. ')}`;
  return `${title}. ${nodes.map((n) => (n.detail ? `${n.label}: ${n.detail}` : n.label)).join(kind === 'cycle' ? ', then ' : '. ')}`;
}

/** Only answers saved by the first version of voice mode still have tables. */
function Compare({ columns, rows }) {
  return (
    <div className="overflow-x-auto">
      <table className="!table w-full min-w-[20rem] text-left">
        <thead><tr><th><span className="sr-only">Difference</span></th>{columns.map((column, i) => <th key={i} className="font-medium text-lilac">{column}</th>)}</tr></thead>
        <tbody>
          {rows.map(({ name, values }, i) => (
            <tr key={i} className="align-top"><th scope="row" className="border-t border-line font-normal text-white/60">{name}</th>{values.map((value, j) => <td key={j}>{value}</td>)}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Draws a diagram checked by `readDiagram`. */
export default function Diagram({ diagram }) {
  return (
    <figure className="rounded-2xl border border-white/8 bg-[radial-gradient(90%_120%_at_50%_0%,rgb(74_40_230/0.16),transparent)] p-4 sm:p-5">
      {diagram.title && <figcaption className="mb-4 text-center text-[13px] text-white/65">{diagram.title}</figcaption>}
      {diagram.kind === 'compare' ? <Compare {...diagram} /> : <Drawing diagram={diagram} />}
    </figure>
  );
}
