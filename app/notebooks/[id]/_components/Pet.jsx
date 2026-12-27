import { useEffect, useRef, useState } from 'react';
import { FOODS, nextClicked, nextHovered, nextIdle, say } from './pet-moods';
import './pet.css';

const FARTHEST = 44; // pixels it may stray to the left
const between = (low, high) => low + Math.random() * (high - low);

function Cap() {
  return (
    <g className="pet-hat">
      <path d="M27.5 42C26 27 35 18.5 47 18s21.5 7.5 21.5 22.5C55 37.5 40 38 27.5 42z" fill="#4527c4" />
      <path d="M47 18c12-.5 21.5 7.5 21.5 22.5-3.5-.8-7-1.3-10.5-1.5C58 30 54 22 47 18z" fill="#331a9c" />
      <path d="M47 18c-7 4-10.5 11.5-10.5 21.5" fill="none" stroke="#6a4be8" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="43.5" y="15.8" width="7" height="3.6" rx="1.8" fill="#c4b0ff" />
      <path d="M44 38.5c12-3.5 29-2.5 39.5 4 2.8 1.8 1.2 5.2-2 4.6C69 44.5 55 44 41 46.5c-6 1-8.5-.5-8-3 .6-2.5 5-3.5 11-5z" fill="#c4b0ff" />
      <path d="M41 46.5c14-2.5 28-2 40.5.6 1.6.3 2.8-.4 3.2-1.5C72 41.5 55 41 33.2 44.6c.6 1.9 3.2 2.7 7.8 1.9z" fill="#9d7dfb" />
      <circle cx="47" cy="29.5" r="4.3" fill="none" stroke="#fff" strokeWidth="1.7" /><circle cx="50" cy="27" r="1.5" fill="#fff" />
    </g>
  );
}

const FOOD = {
  cookie: <><circle cx="48" cy="80" r="9.5" fill="#d99a55" /><circle cx="48" cy="80" r="9.5" fill="none" stroke="#b97a39" strokeWidth="1.4" /><g fill="#5b3216"><circle cx="44" cy="76.5" r="1.7" /><circle cx="51" cy="77" r="1.5" /><circle cx="46.5" cy="83" r="1.6" /><circle cx="52.5" cy="83" r="1.5" /></g></>,
  apple: <><path d="M48 74c-3-3-10-2-10 5 0 6 5 11 10 9 5 2 10-3 10-9 0-7-7-8-10-5z" fill="#f0485c" /><path d="M48 74c0-3 1-4.500 2.500-5.500" fill="none" stroke="#7b4a2a" strokeWidth="1.8" strokeLinecap="round" /><path d="M50 71c2-3 5-3 6.500-2.500-1 2.500-3.500 4-6.500 2.500z" fill="#6fcf7c" /></>,
  cupcake: <><path d="M40 80h16l-2 9.500H42z" fill="#e8b36b" /><path d="M44.500 80.500l1 8.500M51.500 80.500l-1 8.500" stroke="#c98f45" strokeWidth="1.200" /><path d="M38.500 80.500c-1-4 2.500-5 3.500-5 0-4 4-6.500 6-6.500s6 2.500 6 6.500c1 0 4.500 1 3.500 5z" fill="#ffc2e2" /><circle cx="48" cy="68.500" r="2.200" fill="#f0485c" /></>,
};

function Drawing({ food }) {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="pet-art">
      <defs>
        <radialGradient id="pet-skin" cx=".38" cy=".22" r=".95">
          <stop offset="0" stopColor="#efe8ff" /><stop offset=".42" stopColor="#bfa8ff" /><stop offset="1" stopColor="#7650ee" />
        </radialGradient>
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
          <Cap />
          <g className="pet-book">
            <path d="M48 78c-5-4-12-4-18-2v14c6-2 13-2 18 2 5-4 12-4 18-2V76c-6-2-13-2-18 2z" fill="#fff" />
            <path d="M48 78v14M35 80.5c3-.6 6-.3 8.5 1M35 85c3-.6 6-.3 8.5 1M61 80.5c-3-.6-6-.3-8.5 1M61 85c-3-.6-6-.3-8.5 1" fill="none" stroke="#b7a6ea" strokeWidth="1.4" strokeLinecap="round" />
          </g>
          <g className="pet-food">{FOOD[food]}</g>
          <ellipse className="pet-arm pet-arm-left" cx="19" cy="74" rx="5" ry="8" fill="#9d7dfb" />
          <ellipse className="pet-arm pet-arm-right" cx="77" cy="74" rx="5" ry="8" fill="#7c57ee" />
        </g>
      </g>
      <g className="pet-zzz" fill="#d9ccff" fontFamily="inherit" fontWeight="700"><text x="76" y="40" fontSize="11">z</text><text x="82" y="30" fontSize="13">z</text><text x="86" y="18" fontSize="15">z</text></g>
      <g className="pet-hearts" fill="#ff7eb6">
        {[[12, 40], [84, 30], [8, 22]].map(([x, y]) => <path key={x} d={`M${x} ${y}c-2-4-8-3-7 2 .5 3 4 5 7 7 3-2 6.5-4 7-7 1-5-5-6-7-2z`} />)}
      </g>
      <g className="pet-notes" fill="none" stroke="#d9ccff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M82 34v-11l7-2v11" /><path d="M8 34v-10l5 2" />
      </g>
      <g className="pet-crumbs" fill="#e8b36b"><circle cx="38" cy="86" r="1.500" /><circle cx="48" cy="87" r="1.300" /><circle cx="57" cy="86" r="1.500" /></g>
      <g className="pet-dots" fill="#e7dfff"><circle cx="78" cy="26" r="3" /><circle cx="86" cy="26" r="3" /><circle cx="94" cy="26" r="3" /></g>
    </svg>
  );
}

/**
 * Cogi, who lives on top of the question box. It stays at the right end, looks at the mouse, takes a few steps and comes back, naps, and says small things at random.
 * It greets whoever clicks it and can be fed. Waking it up gives it a fright.
 * `thinking` is while an answer is on its way, `typing` while a question is being written, and `calm` once there is a chat to read.
 */
export default function Pet({ thinking, typing, calm }) {
  const [act, setAct] = useState({ mood: 'wave', id: 0 }); // `mood` is null while it just sits there
  const [words, setWords] = useState(null);
  const [place, setPlace] = useState({ at: 0, time: 0, left: false }); // `at` is how many pixels it is from its place at the right end
  const [food, setFood] = useState(FOODS[0]);
  const root = useRef(null);
  const now = useRef({ mood: 'wave', at: 0, clicks: [], meals: [], trick: null, spoke: 0, greeted: 0, hovered: 0, waiting: false });
  const timers = useRef({});

  /** Stops where it is, in the middle of a walk. */
  const halt = () => {
    if (!['walk', 'run'].includes(now.current.mood)) return;
    const pet = root.current.parentElement;
    const gap = pet.parentElement.getBoundingClientRect().right - pet.getBoundingClientRect().right - parseFloat(getComputedStyle(pet).right);
    now.current.at = Math.min(FARTHEST, Math.max(0, gap));
    setPlace((old) => ({ ...old, at: now.current.at, time: 0 }));
  };
  const perform = (mood, time, then) => {
    clearTimeout(timers.current.act);
    now.current.mood = mood;
    setAct(({ id }) => ({ mood, id: id + 1 }));
    timers.current.act = setTimeout(() => { now.current.mood = null; setAct(({ id }) => ({ mood: null, id })); then?.(); }, time);
  };
  const speak = (kind, aloud = false, feed = false) => {
    clearTimeout(timers.current.words);
    const text = say(kind);
    now.current.spoke = Date.now();
    setWords({ text, aloud, feed });
    timers.current.words = setTimeout(() => setWords(null), (feed ? 4200 : 1800) + text.length * 45);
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
        // After its few steps it always walks back first.
        const away = now.current.at > 0;
        const { mood, time } = away ? { mood: 'walk', time: 0 } : nextIdle(last, quiet);
        last = mood;
        rest = time;
        if (mood === 'walk' || mood === 'run') {
          const from = now.current.at;
          const at = away ? 0 : between(FARTHEST / 2, FARTHEST);
          rest = Math.max(300, Math.abs(at - from) * (mood === 'run' ? 12 : 28));
          now.current.at = at;
          setPlace({ at, time: rest, left: at > from });
        }
        go(mood, rest);
        if (mood === 'sneeze' || mood === 'sing') talk(mood);
        else if (!quiet && mood !== 'sleep' && mood !== 'read' && Date.now() - now.current.spoke > 40000 && Math.random() < 0.4) talk(mood === 'wave' ? 'hello' : 'alone');
      }
      all.live = setTimeout(live, rest + (now.current.at > 0 ? between(1200, 3000) : between(2500, 11000)));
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

  const fright = () => {
    perform('startle', 1000);
    speak('woken', true);
  };

  const click = () => {
    const state = now.current;
    const time = Date.now();
    halt();
    clearTimeout(timers.current.cuddle);
    state.clicks = [...state.clicks.filter((at) => time - at < 2200), time];
    if (state.clicks.length >= 6) {
      state.clicks = [];
      perform('dizzy', 2800);
      speak('dizzy', true);
    } else if (state.mood === 'sleep') fright();
    else if (!['dizzy', 'eat', 'startle'].includes(state.mood)) {
      const greet = time - state.greeted > 45000; // the first click after a while is a hello
      const next = greet ? { mood: 'hop', time: 1300 } : nextClicked(state.trick);
      if (greet) state.greeted = time;
      state.trick = next.mood;
      perform(next.mood, next.time);
      speak(greet ? 'hi' : 'clicked', true, true);
    }
  };

  const feed = () => {
    const state = now.current;
    const time = Date.now();
    state.meals = state.meals.filter((at) => time - at < 90000);
    if (state.meals.length >= 3) {
      perform('shy', 2200);
      speak('full', true);
      return;
    }
    state.meals.push(time);
    clearTimeout(timers.current.words);
    setWords(null);
    setFood(FOODS[Math.floor(Math.random() * FOODS.length)]);
    perform('eat', 2800, () => {
      latest.current.perform('love', 2600);
      latest.current.speak('fed', true);
    });
  };

  // A mouse that comes by gets a small reaction, and one that stays gets love.
  const enter = (e) => {
    if (e.pointerType !== 'mouse') return;
    const state = now.current;
    halt();
    const free = !state.mood || ['walk', 'run', 'look', 'tap', 'read'].includes(state.mood);
    if (state.mood === 'sleep') fright();
    else if (free && Date.now() - state.hovered > 5000) {
      state.hovered = Date.now();
      const next = nextHovered(state.trick);
      state.trick = next.mood;
      perform(next.mood, next.time);
      if (Math.random() < 0.6) speak('hovered');
    } else if (['walk', 'run'].includes(state.mood)) perform('look', 1500);
    timers.current.cuddle = setTimeout(() => {
      if (['eat', 'dizzy', 'sleep'].includes(now.current.mood)) return;
      latest.current.perform('love', 2600);
      latest.current.speak('loved');
    }, 2600);
  };

  const mood = act.mood ?? (thinking ? 'think' : typing ? 'watch' : 'rest');
  return (
    <div className="pet-lane">
      <div className="pet" data-calm={calm || undefined} style={{ '--at': `${place.at}px`, transitionDuration: `${place.time}ms` }}>
        {/* Pressing it must not take the cursor out of the question box. */}
        <button ref={root} type="button" aria-label="Cogi, your study buddy" data-mood={mood} data-left={(['walk', 'run'].includes(mood) && place.left) || undefined} onPointerEnter={enter} onPointerLeave={() => clearTimeout(timers.current.cuddle)} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={click} className="pet-button">
          <span key={act.id} className="block"><Drawing food={food} /></span>
        </button>
        {words && (
          <div key={words.text} className="pet-words">
            <span role={words.aloud ? 'status' : undefined} aria-hidden={words.aloud ? undefined : true}>{words.text}</span>
            {words.feed && <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={feed} className="pet-feed">Feed me</button>}
          </div>
        )}
      </div>
    </div>
  );
}
