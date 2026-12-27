import { useState } from 'react';

/*
 * Small drawings of the pages where keys come from, with the button to press marked in red.
 * They are drawings rather than screenshots, so no real key or account is ever shown.
 */
const DARK = { page: '#111113', card: '#1c1c1f', line: '#3a3a40', text: '#f2f2f3', dim: '#96969e' };
const LIGHT = { page: '#ffffff', card: '#ffffff', line: '#d9dadf', text: '#1f1f23', dim: '#74757d' };

const Words = ({ x, y, size = 11, fill, bold, mono, end, children }) => (
  <text x={x} y={y} fontSize={size} fill={fill} fontWeight={bold ? 600 : 400} textAnchor={end ? 'end' : undefined} fontFamily={mono ? 'var(--font-geist-mono)' : undefined}>{children}</text>
);

function Button({ at: [x, y, w, h], fill, ink, line, children }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="6" fill={fill} stroke={line} />
      <text x={x + w / 2} y={y + h / 2 + 4} fontSize="11" fontWeight="600" fill={ink} textAnchor="middle">{children}</text>
    </>
  );
}

function Input({ at: [x, y, w, h], skin, mono, children }) {
  return (
    <>
      <rect x={x} y={y} width={w} height={h} rx="5" fill="none" stroke={skin.line} />
      <Words x={x + 10} y={y + h / 2 + 4} fill={skin.text} mono={mono}>{children}</Words>
    </>
  );
}

function Page({ url, skin, children }) {
  return (
    <>
      <rect width="320" height="200" fill={skin.page} />
      <rect width="320" height="24" fill={skin === LIGHT ? '#eeeff2' : '#232327'} />
      {[12, 22, 32].map((x) => <circle key={x} cx={x} cy="12" r="3" fill={skin === LIGHT ? '#c9cad1' : '#4a4a52'} />)}
      <Words x="46" y="16" size={10} fill={skin.dim}>{url}</Words>
      {children}
    </>
  );
}

function Dialog({ at: [x, y, w, h], skin, title, children }) {
  return (
    <>
      <rect y="24" width="320" height="176" fill="#000" opacity={skin === LIGHT ? 0.14 : 0.45} />
      <rect x={x} y={y} width={w} height={h} rx="9" fill={skin.card} stroke={skin.line} />
      <Words x={x + 16} y={y + 23} size={12.5} fill={skin.text} bold>{title}</Words>
      {children}
    </>
  );
}

/** A red circle round `box`, and an arrow that comes to it from `from`. */
function Mark({ box: [x, y, w, h], from: [fx, fy] }) {
  const [cx, cy, rx, ry] = [x + w / 2, y + h / 2, w / 2 + 9, h / 2 + 7];
  const way = Math.atan2(fy - cy, fx - cx);
  const reach = 1 / Math.hypot(Math.cos(way) / rx, Math.sin(way) / ry) + 4;
  const [tx, ty] = [cx + Math.cos(way) * reach, cy + Math.sin(way) * reach];
  const [bx, by] = [(fx + tx) / 2 - (ty - fy) * 0.18, (fy + ty) / 2 + (tx - fx) * 0.18];
  const tip = Math.atan2(ty - by, tx - bx);
  const side = (turn) => `${tx - Math.cos(tip + turn) * 10} ${ty - Math.sin(tip + turn) * 10}`;
  return (
    <g fill="none" stroke="#ff3347" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} pathLength="1" className="demo-circle" />
      <path d={`M${fx} ${fy}Q${bx} ${by} ${tx} ${ty}`} pathLength="1" className="demo-arrow" />
      <path d={`M${side(0.5)}L${tx} ${ty}L${side(-0.5)}`} className="demo-tip" />
    </g>
  );
}

const GROQ = 'console.groq.com/keys';
const GEMINI = 'aistudio.google.com/apikey';
const NEON = 'console.neon.tech';
const ORANGE = '#f55036';

function GroqKeys() {
  return (
    <>
      <Words x="16" y="47" size={14} fill={DARK.text} bold>groq</Words>
      <Words x="304" y="47" fill={ORANGE} end>API Keys</Words>
      <Words x="16" y="84" size={14} fill={DARK.text} bold>API Keys</Words>
      <Button at={[204, 67, 100, 26]} fill={ORANGE} ink="#fff">Create API Key</Button>
      <path d="M16 112H304M16 136H304" stroke={DARK.line} />
      <Words x="16" y="128" size={10} fill={DARK.dim}>Name</Words>
      <Words x="100" y="128" size={10} fill={DARK.dim}>Secret Key</Words>
      <Words x="200" y="128" size={10} fill={DARK.dim}>Created</Words>
    </>
  );
}

function GeminiKeys() {
  return (
    <>
      <rect y="24" width="78" height="176" fill="#f4f4f6" />
      <Words x="10" y="44" size={9.5} fill={LIGHT.text} bold>AI Studio</Words>
      <rect x="6" y="54" width="66" height="19" rx="5" fill="#e3e4e8" />
      <Words x="13" y="67" size={9.5} fill={LIGHT.text} bold>API Keys</Words>
      <Words x="13" y="87" size={9.5} fill={LIGHT.dim}>Projects</Words>
      <Words x="13" y="105" size={9.5} fill={LIGHT.dim}>Usage</Words>
      <Words x="92" y="59" size={13} fill={LIGHT.text} bold>API Keys</Words>
      <Button at={[210, 42, 98, 26]} fill="#eeeff2" ink={LIGHT.text}>Create API key</Button>
      <rect x="92" y="88" width="216" height="24" rx="6" fill="none" stroke={LIGHT.line} />
      <Words x="102" y="104" size={10} fill={LIGHT.dim}>Key</Words>
      <Words x="180" y="104" size={10} fill={LIGHT.dim}>Project</Words>
      <Words x="254" y="104" size={10} fill={LIGHT.dim}>Created</Words>
    </>
  );
}

function NeonProject({ children }) {
  return (
    <Page url={NEON} skin={DARK}>
      <Words x="16" y="49" fill={DARK.dim}>Cognote / <tspan fill={DARK.text}>production</tspan></Words>
      <Button at={[238, 34, 66, 24]} fill={DARK.card} ink={DARK.text} line={DARK.line}>Connect</Button>
      <path d="M0 68H320" stroke={DARK.line} />
      <Words x="16" y="96" size={14} fill={DARK.text} bold>Project dashboard</Words>
      <rect x="16" y="110" width="138" height="66" rx="7" fill={DARK.card} />
      <rect x="166" y="110" width="138" height="66" rx="7" fill={DARK.card} />
      {children}
    </Page>
  );
}

function NeonConnect({ shown, children }) {
  return (
    <Page url={NEON} skin={DARK}>
      <Dialog at={[14, 34, 292, 156]} skin={DARK} title="Connect to your branch">
        <Words x="30" y="80" size={10.5} fill={DARK.text}>Connection string</Words>
        <rect x="30" y="88" width="260" height="88" rx="6" fill="#28282c" stroke={DARK.line} />
        <Words x="40" y="106" size={10} fill={DARK.text} mono>postgresql://neondb_owner:</Words>
        <Words x="40" y="121" size={10} fill={shown ? '#ffd166' : DARK.text} mono>{shown ? 'fake_password' : '*************'}<tspan fill={DARK.text}>@ep-demo-pooler</tspan></Words>
        <Words x="40" y="136" size={10} fill={DARK.text} mono>.aws.neon.tech/neondb</Words>
        <path d="M30 148H290" stroke={DARK.line} />
        <Words x="44" y="166" size={10.5} fill={DARK.text}>Copy snippet</Words>
        <Words x="136" y="166" size={10.5} fill={DARK.text}>{shown ? 'Hide password' : 'Show password'}</Words>
      </Dialog>
      {children}
    </Page>
  );
}

const SCENES = {
  groq: [
    <Page key="1" url={GROQ} skin={DARK}><GroqKeys /><Mark box={[204, 67, 100, 26]} from={[176, 172]} /></Page>,
    <Page key="2" url={GROQ} skin={DARK}>
      <GroqKeys />
      <Dialog at={[44, 44, 232, 138]} skin={DARK} title="Create API Key">
        <Words x="60" y="90" size={10.5} fill={DARK.dim}>Display Name</Words>
        <Input at={[60, 97, 200, 26]} skin={DARK}>Cognote</Input>
        <Button at={[194, 140, 66, 26]} fill={ORANGE} ink="#fff">Submit</Button>
      </Dialog>
      <Mark box={[194, 140, 66, 26]} from={[92, 162]} />
    </Page>,
    <Page key="3" url={GROQ} skin={DARK}>
      <GroqKeys />
      <Dialog at={[44, 44, 232, 138]} skin={DARK} title="Your new key">
        <Input at={[60, 82, 200, 28]} skin={DARK} mono>gsk_fake1234…</Input>
        <Button at={[194, 134, 66, 26]} fill={ORANGE} ink="#fff">Copy</Button>
      </Dialog>
      <Mark box={[194, 134, 66, 26]} from={[92, 158]} />
    </Page>,
  ],
  gemini: [
    <Page key="1" url={GEMINI} skin={LIGHT}><GeminiKeys /><Mark box={[210, 42, 98, 26]} from={[186, 160]} /></Page>,
    <Page key="2" url={GEMINI} skin={LIGHT}>
      <GeminiKeys />
      <Dialog at={[44, 36, 232, 154]} skin={LIGHT} title="Create a new key">
        <Words x="60" y="76" size={10} fill={LIGHT.dim}>Name your key</Words>
        <Input at={[60, 81, 200, 23]} skin={LIGHT}>Cognote</Input>
        <Words x="60" y="119" size={10} fill={LIGHT.dim}>Choose an imported project</Words>
        <Input at={[60, 124, 200, 23]} skin={LIGHT}>Default Gemini Project</Input>
        <Button at={[188, 156, 72, 24]} fill="#eeeff2" ink={LIGHT.text}>Create key</Button>
      </Dialog>
      <Mark box={[188, 156, 72, 24]} from={[84, 172]} />
    </Page>,
    <Page key="3" url={GEMINI} skin={LIGHT}>
      <GeminiKeys />
      <Dialog at={[44, 40, 232, 144]} skin={LIGHT} title="API key details">
        <Words x="60" y="86" size={10} fill={LIGHT.dim}>API Key</Words>
        <Words x="60" y="101" fill={LIGHT.text}>AQ.fake••••••••••••</Words>
        <Words x="60" y="121" size={10} fill={LIGHT.dim}>Name</Words>
        <Words x="60" y="136" fill={LIGHT.text}>Cognote</Words>
        <Button at={[196, 148, 64, 24]} fill="#eeeff2" ink={LIGHT.text}>Copy key</Button>
      </Dialog>
      <Mark box={[196, 148, 64, 24]} from={[92, 164]} />
    </Page>,
  ],
  database: [
    <Page key="1" url={NEON} skin={DARK}>
      <Dialog at={[44, 44, 232, 138]} skin={DARK} title="Create project">
        <Words x="60" y="90" size={10.5} fill={DARK.dim}>Project name</Words>
        <Input at={[60, 97, 200, 26]} skin={DARK}>Cognote</Input>
        <Button at={[194, 140, 66, 26]} fill="#f2f2f3" ink="#111113">Create</Button>
      </Dialog>
      <Mark box={[194, 140, 66, 26]} from={[92, 162]} />
    </Page>,
    <NeonProject key="2"><Mark box={[238, 34, 66, 24]} from={[196, 142]} /></NeonProject>,
    <NeonConnect key="3"><Mark box={[135, 156, 82, 13]} from={[266, 118]} /></NeonConnect>,
    <NeonConnect key="4" shown><Mark box={[43, 156, 68, 13]} from={[178, 194]} /></NeonConnect>,
  ],
};

const STEP = 'h-9 cursor-pointer rounded-lg px-3.5 text-sm outline-none transition-colors focus-visible:outline-2 focus-visible:outline-lilac';

/** Shows how to get a key, one picture and one sentence at a time. */
export default function KeyDemo({ kind, steps }) {
  const [at, setAt] = useState(0);
  const last = at === steps.length - 1;
  return (
    <div>
      <svg key={at} viewBox="0 0 320 200" aria-hidden="true" className="demo block w-full rounded-[10px]">{SCENES[kind][at]}</svg>
      <p aria-live="polite" className="mt-3 min-h-[2.9rem] text-pretty text-white/85">{steps[at]}</p>
      <div className="mt-2 flex items-center justify-between">
        <span className="text-white/50">Step {at + 1} of {steps.length}</span>
        <span className="flex gap-1.5">
          {at > 0 && <button type="button" onClick={() => setAt(at - 1)} className={`${STEP} text-white/65 hover:text-white`}>Back</button>}
          <button type="button" onClick={() => setAt(last ? 0 : at + 1)} className={`${STEP} bg-[#2a2163] text-white hover:bg-[#362b7c]`}>{last ? 'Watch again' : 'Next'}</button>
        </span>
      </div>
    </div>
  );
}
