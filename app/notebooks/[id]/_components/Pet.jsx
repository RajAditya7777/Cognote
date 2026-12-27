import { useEffect, useRef, useState } from 'react';
import { hatSeason, nextClicked, nextIdle, say } from './pet-moods';
import './pet.css';

const between = (low, high) => low + Math.random() * (high - low);

function Hat() {
  return (
    <g className="pet-hat">
      <path d="M28 40C31 24 42 13 56 14c12 1 20 9 23 20-7-5-12-6-16-4 3 3 4 6 5 11z" fill="url(#pet-red)" />
      <path d="M56 14c12 1 20 9 23 20-7-5-12-6-16-4-1-6-3-11-7-16z" fill="#a3142c" opacity=".45" />
      <g className="pet-pom"><circle cx="79.5" cy="37" r="6" fill="#fff" /><circle cx="78" cy="35.5" r="3" fill="#fff" opacity=".9" /></g>
      <rect x="23" y="35" width="50" height="11" rx="5.5" fill="#fff" />
      <path d="M28 43.5h40" stroke="#cfc6ee" strokeWidth="2" strokeLinecap="round" opacity=".55" />
    </g>
  );
}

function Drawing({ hat }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="pet-art">
      <defs>
        <radialGradient id="pet-skin" cx=".38" cy=".22" r=".95">
          <stop offset="0" stopColor="#efe8ff" /><stop offset=".42" stopColor="#bfa8ff" /><stop offset="1" stopColor="#7650ee" />
        </radialGradient>
        <linearGradient id="pet-red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff5a68" /><stop offset="1" stopColor="#cf1f3b" /></linearGradient>
      </defs>
      <ellipse className="pet-shadow" cx="48" cy="92.5" rx="25" ry="2.5" fill="#000" opacity=".5" />
      <g className="pet-body">
        <ellipse className="pet-foot" cx="37" cy="89" rx="8" ry="4.5" fill="#6a45e0" />
        <ellipse className="pet-foot pet-foot-right" cx="59" cy="89" rx="8" ry="4.5" fill="#6a45e0" />
        <g className="pet-torso">
          <circle cx="25" cy="44" r="8" fill="#a98cff" /><circle cx="25" cy="44" r="4" fill="#f3b6dc" />
          <circle cx="71" cy="44" r="8" fill="#8f6cf5" /><circle cx="71" cy="44" r="4" fill="#f3b6dc" />
          <path d="M48 33c19 0 31 14 31 32 0 16-10 24-31 24s-31-8-31-24c0-18 12-32 31-32z" fill="url(#pet-skin)" />
          <ellipse cx="48" cy="80" rx="15" ry="8" fill="#fff" opacity=".22" />
          <g className="pet-face">
            <ellipse cx="29" cy="69" rx="5" ry="3" fill="#ff8fc4" opacity=".6" />
            <ellipse cx="67" cy="69" rx="5" ry="3" fill="#ff8fc4" opacity=".6" />
            <g className="pet-eyes-open">
              <ellipse cx="37" cy="61" rx="5" ry="6" fill="#1a1038" /><ellipse cx="59" cy="61" rx="5" ry="6" fill="#1a1038" />
              <circle cx="38.8" cy="58.6" r="1.9" fill="#fff" /><circle cx="60.8" cy="58.6" r="1.9" fill="#fff" />
              <circle cx="35.4" cy="63.6" r=".9" fill="#fff" opacity=".7" /><circle cx="57.4" cy="63.6" r=".9" fill="#fff" opacity=".7" />
            </g>
            <g className="pet-eyes-line" fill="none" stroke="#1a1038" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path className="pet-happy" d="M32 63q5-7 10 0M54 63q5-7 10 0" />
              <path className="pet-shut" d="M32 61q5 5 10 0M54 61q5 5 10 0" />
              <path className="pet-dizzy" d="M33.5 57.5l7 7m0-7l-7 7M55.5 57.5l7 7m0-7l-7 7" />
            </g>
            <path className="pet-smile" d="M43.5 69q4.5 4.5 9 0" fill="none" stroke="#1a1038" strokeWidth="2.2" strokeLinecap="round" />
            <ellipse className="pet-gasp" cx="48" cy="71.5" rx="3.2" ry="3.8" fill="#5b1d55" />
          </g>
          {hat && <Hat />}
          <g className="pet-book">
            <path d="M48 78c-5-4-12-4-18-2v14c6-2 13-2 18 2 5-4 12-4 18-2V76c-6-2-13-2-18 2z" fill="#fff" />
            <path d="M48 78v14M35 80.5c3-.6 6-.3 8.5 1M35 85c3-.6 6-.3 8.5 1M61 80.5c-3-.6-6-.3-8.5 1M61 85c-3-.6-6-.3-8.5 1" fill="none" stroke="#b7a6ea" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <ellipse className="pet-arm pet-arm-left" cx="19" cy="74" rx="5" ry="8" fill="#9d7dfb" />
          <ellipse className="pet-arm pet-arm-right" cx="77" cy="74" rx="5" ry="8" fill="#7c57ee" />
        </g>
      </g>
      <g className="pet-zzz" fill="#d9ccff" fontFamily="inherit" fontWeight="700"><text x="76" y="40" fontSize="11">z</text><text x="82" y="30" fontSize="13">z</text><text x="86" y="18" fontSize="15">z</text></g>
      <g className="pet-hearts" fill="#ff7eb6">
        {[[12, 40], [84, 30], [8, 22]].map(([x, y]) => <path key={x} d={`M${x} ${y}c-2-4-8-3-7 2 .5 3 4 5 7 7 3-2 6.5-4 7-7 1-5-5-6-7-2z`} />)}
      </g>
      <g className="pet-dots" fill="#e7dfff"><circle cx="78" cy="26" r="3" /><circle cx="86" cy="26" r="3" /><circle cx="94" cy="26" r="3" /></g>
    </svg>
  );
}

/**
 * Cogi, who lives on top of the question box. It looks at the mouse, naps, hops and says small things at random.
 * `thinking` is while an answer is on its way, `typing` while a question is being written, and `calm` once there is a chat to read.
 */
export default function Pet({ thinking, typing, calm }) {
  const [act, setAct] = useState({ mood: 'wave', id: 0 }); // `mood` is null while it just sits there
  const [words, setWords] = useState(null);
  const [place, setPlace] = useState({ x: 0, time: 0, left: false });
  const [hat] = useState(() => hatSeason());
  const root = useRef(null);
  const now = useRef({ mood: 'wave', x: 0, clicks: [], trick: null, spoke: 0, waiting: false });
  const timers = useRef({});

  const perform = (mood, time) => {
    clearTimeout(timers.current.act);
    now.current.mood = mood;
    setAct(({ id }) => ({ mood, id: id + 1 }));
    timers.current.act = setTimeout(() => { now.current.mood = null; setAct(({ id }) => ({ mood: null, id })); }, time);
  };
  const speak = (kind, aloud = false) => {
    clearTimeout(timers.current.words);
    const text = say(kind);
    now.current.spoke = Date.now();
    setWords({ text, aloud });
    timers.current.words = setTimeout(() => setWords(null), 1800 + text.length * 45);
  };

  const latest = useRef(null);
  useEffect(() => { latest.current = { perform, speak, thinking, typing, calm }; });

  // Its own life: something new after a pause that is never the same length.
  useEffect(() => {
    const all = timers.current;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let last = 'wave';
    const live = () => {
      const { perform: go, speak: talk, thinking: busy, typing: writing, calm: quiet } = latest.current;
      let rest = 0;
      if (!document.hidden && !busy && !writing && !now.current.mood && !still) {
        const { mood, time } = nextIdle(last, quiet);
        last = mood;
        rest = time;
        if (mood === 'walk') {
          const from = now.current.x;
          const x = Math.abs(from) > 40 && Math.random() < 0.6 ? 0 : -Math.round(between(0, 90));
          const walking = Math.max(500, Math.abs(x - from) * 26);
          rest = walking;
          now.current.x = x;
          setPlace({ x, time: walking, left: x < from });
        }
        go(mood, rest);
        if (!quiet && mood !== 'sleep' && mood !== 'read' && Date.now() - now.current.spoke > 40000 && Math.random() < 0.4) talk(mood === 'wave' ? 'hello' : 'alone');
      }
      all.live = setTimeout(live, rest + between(2500, 11000));
    };
    all.hello = setTimeout(() => {
      latest.current.perform('wave', 2200);
      if (!latest.current.calm) latest.current.speak('hello');
    }, 900);
    all.live = setTimeout(live, between(6000, 10000));
    return () => Object.values(all).forEach(clearTimeout);
  }, []);

  // It is glad when an answer is finished.
  useEffect(() => {
    if (thinking) {
      now.current.waiting = true;
      return;
    }
    if (!now.current.waiting) return;
    now.current.waiting = false;
    const cheer = setTimeout(() => latest.current.perform('hop', 1300), 100);
    return () => clearTimeout(cheer);
  }, [thinking]);

  // The eyes follow the mouse.
  useEffect(() => {
    let frame = 0;
    const follow = (e) => {
      if (frame || e.pointerType === 'touch') return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const box = root.current?.getBoundingClientRect();
        if (!box) return;
        const [dx, dy] = [e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height * 0.6];
        const far = Math.max(90, Math.hypot(dx, dy));
        root.current.style.setProperty('--look-x', `${((dx / far) * 3.4).toFixed(2)}px`);
        root.current.style.setProperty('--look-y', `${((dy / far) * 2.6).toFixed(2)}px`);
      });
    };
    window.addEventListener('pointermove', follow, { passive: true });
    return () => { window.removeEventListener('pointermove', follow); cancelAnimationFrame(frame); };
  }, []);

  const click = () => {
    const state = now.current;
    const time = Date.now();
    state.clicks = [...state.clicks.filter((at) => time - at < 2200), time];
    if (state.clicks.length >= 6) {
      state.clicks = [];
      perform('dizzy', 2800);
      speak('dizzy', true);
    } else if (state.mood === 'sleep') {
      perform('startle', 900);
      speak('woken', true);
    } else if (state.mood !== 'dizzy') {
      const next = nextClicked(state.trick);
      state.trick = next.mood;
      perform(next.mood, next.time);
      speak('clicked', true);
    }
  };

  const mood = act.mood ?? (thinking ? 'think' : typing ? 'watch' : 'rest');
  return (
    <div className="pet" data-calm={calm || undefined} style={{ transform: `translateX(${calm ? 0 : place.x}px)`, transitionDuration: `${place.time}ms` }}>
      {words && <span key={words.text} role={words.aloud ? 'status' : undefined} aria-hidden={words.aloud ? undefined : true} className="pet-words">{words.text}</span>}
      {/* Pressing it must not take the cursor out of the question box. */}
      <button ref={root} type="button" aria-label="Cogi, your study buddy" data-mood={mood} data-left={(mood === 'walk' && place.left) || undefined} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={click} className="pet-button">
        <span key={act.id} className="block"><Drawing hat={hat} /></span>
      </button>
    </div>
  );
}
