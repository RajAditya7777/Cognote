import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';
import { api } from '@/lib/client-api';

const LONGEST = 5 * 60; // seconds of speech
const isLatin = (text) => (text.match(/\p{Script=Latin}/gu)?.length ?? 0) >= (text.match(/\p{L}/gu)?.length ?? 0) / 2;
const time = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// Indian English writes Hindi words in Latin letters, which is how Hinglish is typed.
const language = () => (/Calcutta|Kolkata/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? 'en-IN' : navigator.language);

/** Writes words out letter by letter. When the browser changes its mind about a word, it goes back to where they differ. */
function typewriter(show) {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shown = '';
  let target = '';
  const timer = setInterval(() => {
    if (shown === target) return;
    let same = 0;
    while (same < shown.length && shown[same] === target[same]) same++;
    shown = still ? target : target.slice(0, same + Math.max(1, Math.ceil((target.length - same) / 9)));
    show(shown);
  }, 28);
  return { type: (text) => { target = text; }, stop: () => clearInterval(timer) };
}

/**
 * The browser's own speech recognition, which says what it hears right away. Null where there is none.
 * `onWords` gets everything heard so far, and `onFail` is called when it cannot work here.
 */
function listen({ onWords, onFail }) {
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognition) return null;
  const phone = window.matchMedia('(pointer: coarse)').matches;
  let before = ''; // from earlier rounds: a browser stops listening now and then
  let round = '';
  let ended = false;
  let done;
  const over = new Promise((resolve) => { done = resolve; });
  const ear = new Recognition();
  ear.lang = language();
  ear.interimResults = true;
  ear.continuous = !phone; // Android repeats itself in a long round
  ear.onresult = (e) => {
    round = Array.from(e.results, (r) => r[0].transcript.trim()).join(' ');
    onWords(`${before} ${round}`.trim());
  };
  ear.onerror = (e) => {
    if (ended || e.error === 'no-speech' || e.error === 'aborted') return;
    ended = true;
    onFail();
  };
  ear.onend = () => {
    before = `${before} ${round}`.trim();
    round = '';
    if (!ended) {
      try {
        return ear.start();
      } catch {
        ended = true;
      }
    }
    done(before);
  };
  try {
    ear.start();
  } catch {
    return null;
  }
  return {
    /** Resolves with everything that was heard. */
    stop: () => {
      ended = true;
      ear.stop();
      return Promise.race([over, new Promise((resolve) => setTimeout(() => resolve(`${before} ${round}`.trim()), 1500))]);
    },
  };
}

/**
 * Speech to text. The words appear while they are spoken, and a recording is written down again at the end, because
 * that is more exact, above all for Hinglish. A phone cannot do both at once: there it records only if it cannot listen.
 * `onText` gets what was said so far, and `onBusy` whether it is listening or writing.
 */
export default function Dictation({ onStart, onText, onBusy, onError }) {
  const [state, setState] = useState('off'); // 'off', 'starting', 'on' or 'writing'
  const [seconds, setSeconds] = useState(0);
  const session = useRef(null);

  const change = (next) => {
    setState(next);
    onBusy(next !== 'off');
  };

  const start = async () => {
    onError('');
    onStart();
    change('starting');
    const now = { parts: [], writer: typewriter(onText), heard: '' };
    session.current = now;
    const alive = () => session.current === now;

    const record = async () => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const release = () => stream.getTracks().forEach((track) => track.stop());
      if (!alive()) return release();
      const tape = new MediaRecorder(stream, { audioBitsPerSecond: 24_000 });
      tape.ondataavailable = (e) => now.parts.push(e.data);
      now.tape = tape;
      now.release = release;
      tape.start();
    };
    const hear = (onFail) => listen({ onFail, onWords: (words) => { now.heard = words; if (alive()) now.writer.type(words); } });
    const deaf = () => {
      if (!alive()) return;
      end();
      onError('Cognote cannot hear you. Allow the microphone in your browser, or type instead.');
      change('off');
    };

    try {
      if (window.matchMedia('(pointer: coarse)').matches) {
        now.ear = hear(() => { now.ear = null; if (alive()) record().catch(deaf); });
        if (!now.ear) await record();
      } else {
        await record();
        if (alive()) now.ear = hear(() => { now.ear = null; });
      }
    } catch {
      return deaf();
    }
    if (!alive()) return;
    setSeconds(0);
    change('on');
  };

  /** Lets go of the microphone. */
  function end() {
    const now = session.current;
    session.current = null;
    if (!now) return;
    now.writer.stop();
    now.ear?.stop();
    if (now.tape?.state === 'recording') now.tape.stop();
    now.release?.();
  }

  const finish = async () => {
    const now = session.current;
    if (!now || now.finishing) return;
    now.finishing = true;
    change('writing');
    const recorded = now.tape && new Promise((resolve) => { now.tape.onstop = resolve; now.tape.stop(); });
    const [heard] = await Promise.all([now.ear?.stop(), recorded]);
    now.release?.();
    let text = heard || now.heard;
    let problem = 'Nothing was heard. Please try again.';
    if (now.tape) {
      try {
        const exact = await api('/transcribe', { method: 'POST', body: new Blob(now.parts, { type: now.tape.mimeType || 'audio/webm' }) });
        // Hindi written in Latin letters must not turn into another script under the student's eyes.
        if (exact.text && !(text && isLatin(text) && !isLatin(exact.text))) text = exact.text;
      } catch (e) {
        problem = e.message; // what was heard live is good enough
      }
    }
    if (session.current !== now) return;
    now.writer.stop();
    session.current = null;
    if (text) onText(text);
    else onError(problem);
    change('off');
  };

  const latest = useRef(null);
  useEffect(() => { latest.current = { finish, end }; });
  useEffect(() => () => latest.current.end(), []);
  useEffect(() => {
    if (state !== 'on') return;
    let passed = 0;
    const timer = setInterval(() => {
      setSeconds(++passed);
      if (passed >= LONGEST) latest.current.finish();
    }, 1000);
    return () => clearInterval(timer);
  }, [state]);

  if (state === 'on') {
    return <button type="button" onClick={finish} className="flex h-11 cursor-pointer items-center gap-2.5 rounded-full bg-lilac/15 px-4 text-sm text-white outline-none focus-visible:outline-2 focus-visible:outline-lilac"><Square aria-hidden="true" className="size-3 animate-pulse fill-current text-lilac" />Stop<span className="tabular-nums text-white/55">{time(seconds)}</span></button>;
  }
  return (
    <button type="button" disabled={state !== 'off'} onClick={start} className="flex h-11 cursor-pointer items-center gap-2 rounded-full px-4 text-sm text-white/75 outline-none transition-colors hover:bg-white/8 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac disabled:cursor-default disabled:opacity-60">
      <Mic aria-hidden="true" className="size-[17px]" />{state === 'writing' ? 'Checking the words' : 'Speak'}
    </button>
  );
}
