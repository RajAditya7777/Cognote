import { useCallback, useEffect, useRef, useState } from 'react';
import { Kalam } from 'next/font/google';
import { Maximize2, Mic, MicOff, Minimize2, X } from 'lucide-react';
import { createVoiceSession } from '@/lib/voice/session';
import Board from './Board';
import VoiceOrb from './VoiceOrb';
import { IconButton } from './parts';

// Handwriting that can write both Hindi and English.
const kalam = Kalam({ weight: ['400', '700'], subsets: ['latin', 'devanagari'], preload: false });

const AGREED = 'cognote-voice-agreed';

const STATUS = {
  starting: 'Getting ready',
  listening: 'Listening',
  hearing: 'Go on, I’m listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
  muted: 'Microphone is off',
};

function hasAgreed() {
  try {
    return localStorage.getItem(AGREED) === 'yes';
  } catch {
    return false; // storage is blocked, so ask each time
  }
}

const silence = () => ({ ai: 0, user: 0 });

/** Shown before the first conversation, so nobody's voice is sent without them knowing where it goes. */
function Welcome({ onStart, onClose }) {
  return (
    <div className="board absolute inset-0 flex overflow-y-auto">
      <div className="m-auto flex flex-col items-center px-6 py-10 text-center">
        <span className="size-32"><VoiceOrb status="listening" getLevels={silence} /></span>
        <h2 className="mt-5 text-2xl font-medium tracking-[-0.02em] text-white">Learn it at the board</h2>
        <p className="mt-2 max-w-sm text-[15px] leading-relaxed text-white/65">Ask out loud, in Hindi, English or both. Cognote explains and draws it for you as it speaks.</p>
        <button type="button" autoFocus onClick={onStart} className="btn-light mt-6 h-12 px-8">Start talking</button>
        <button type="button" onClick={onClose} className="mt-2 cursor-pointer rounded-full px-4 py-2 text-sm text-white/55 hover:text-white">Not now</button>
        <p className="mt-3 max-w-sm text-xs leading-relaxed text-white/55">Your voice and parts of your PDFs go to Google Gemini. Google may use them to improve its products, and people may review them, so keep private details out.</p>
      </div>
    </div>
  );
}

/** The words being spoken, like subtitles, or what is happening when nobody speaks. */
function Caption({ status, question, getHearing }) {
  const [heard, setHeard] = useState('');

  useEffect(() => {
    if (status !== 'speaking') return;
    const timer = setInterval(() => setHeard(getHearing()?.text.trim() ?? ''), 150);
    return () => clearInterval(timer);
  }, [status, getHearing]);

  const words = status === 'speaking' ? heard : ['hearing', 'thinking'].includes(status) ? question : '';
  const recent = words.length > 110 ? words.slice(-110).replace(/^\S*\s/, '') : words;
  return (
    <div className="min-w-0 flex-1 pb-3">
      <p role="status" className={words ? 'sr-only' : 'text-[15px] text-white/60'}>{STATUS[status]}</p>
      {words && <p className={`line-clamp-2 text-pretty text-[15px] leading-snug ${status === 'speaking' ? 'text-white/85' : 'text-white/50'}`}>{recent}</p>}
    </div>
  );
}

function Conversation({ notebookId, selectedFileIds, onSaved, onCite, onEnd }) {
  const [view, setView] = useState({ status: 'starting', notice: '', question: '' });
  const [turns, setTurns] = useState([]); // everything on the board
  const [muted, setMuted] = useState(false);
  const session = useRef(null);
  const latest = useRef(null);
  const { status, notice, question } = view;

  useEffect(() => {
    latest.current = { selectedFileIds, onSaved, onEnd };
  });

  useEffect(() => {
    const voice = createVoiceSession({
      notebookId,
      getFileIds: () => latest.current.selectedFileIds,
      onChange({ turn, ...rest }) {
        setView(rest);
        if (!turn?.notes && !turn?.diagrams.length) return;
        setTurns((list) => (list[list.length - 1]?.id === turn.id ? [...list.slice(0, -1), turn] : [...list, turn]));
      },
      onSaved: (messages) => latest.current.onSaved(messages),
      onEnd: (message) => latest.current.onEnd(message),
    });
    session.current = voice;
    // Waits a moment, so React's double run of effects in development does not start two conversations.
    const timer = setTimeout(voice.start, 0);
    return () => {
      clearTimeout(timer);
      voice.stop();
    };
  }, [notebookId]);

  const getHearing = useCallback(() => session.current?.hearing() ?? null, []);
  const getLevels = useCallback(() => session.current?.levels() ?? silence(), []);

  const mute = () => {
    session.current.setMuted(!muted);
    setMuted(!muted);
  };

  return (
    <>
      <div className={kalam.className}>
        <Board turns={turns} getHearing={getHearing} onCite={onCite}>
          <div className="grid h-full place-content-center px-8 text-center">
            <p className="text-balance text-[1.9rem] leading-tight text-white/85 @3xl:text-[2.5rem]">What should we work out?</p>
            <p className="mt-3 text-pretty text-lg text-white/50">Ask out loud. You can pause, and you can interrupt.</p>
          </div>
        </Board>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-3 bg-linear-to-t from-(--board) from-55% to-transparent pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-5 pr-3 pt-16 *:pointer-events-auto">
        <IconButton label={muted ? 'Turn microphone on' : 'Turn microphone off'} aria-pressed={muted} disabled={status === 'starting'} onClick={mute} className={`mb-1.5 size-11 border border-white/12 ${muted ? 'bg-white text-black hover:bg-white/85 hover:text-black' : 'bg-raised'}`}>
          {muted ? <MicOff className="size-[18px]" /> : <Mic className="size-[18px]" />}
        </IconButton>
        {notice ? <p role="alert" className="min-w-0 flex-1 pb-3 text-sm text-red-300">{notice}</p> : <Caption status={status} question={question} getHearing={getHearing} />}
        <span className="size-28 shrink-0 @3xl:size-36"><VoiceOrb status={status} getLevels={getLevels} /></span>
      </div>
    </>
  );
}

/** Voice study mode: a whiteboard beside the chat, which can fill the window. */
export default function VoicePanel(props) {
  const [agreed, setAgreed] = useState(hasAgreed);
  const [full, setFull] = useState(false);

  useEffect(() => {
    if (!full) return;
    const leave = (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setFull(false); };
    window.addEventListener('keydown', leave);
    return () => window.removeEventListener('keydown', leave);
  }, [full]);

  const start = () => {
    try {
      localStorage.setItem(AGREED, 'yes');
    } catch {
      // Storage is blocked: the question simply comes back next time.
    }
    setAgreed(true);
  };

  return (
    <section aria-label="Voice board" className={`@container overflow-hidden bg-(--board) [--board:#0e0e12] ${full ? 'study-full fixed inset-0 z-50' : 'absolute inset-0'}`}>
      {agreed ? <Conversation {...props} /> : <Welcome onStart={start} onClose={props.onClose} />}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex h-14 items-center justify-end gap-0.5 bg-linear-to-b from-(--board) from-40% to-transparent px-3 *:pointer-events-auto">
        <span className="hidden lg:block"><IconButton label={full ? 'Back to the side' : 'Full screen'} onClick={() => setFull(!full)}>{full ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}</IconButton></span>
        <IconButton label="End voice conversation" onClick={props.onClose} className="touch:size-10"><X className="size-[18px]" /></IconButton>
      </div>
    </section>
  );
}
