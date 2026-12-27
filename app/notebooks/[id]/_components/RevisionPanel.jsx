import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api, since } from '@/lib/client-api';
import Answer from './Answer';
import { PageLink } from './Points';
import { IconButton, MAIN_BUTTON, PANEL_BUTTON, StudyPanel, Working } from './parts';

const RATINGS = [['again', 'Again'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']];
const ORIGIN = { quiz: 'You missed this in a quiz', mock: 'You lost marks on this', teachback: 'You explained part of this' };
const GROUPS = [
  ['Your mistakes', 'From quizzes, mocks and explanations', (c) => c.origin !== 'flashcard'],
  ['About to forget', 'You knew these, and they are fading', (c) => c.origin === 'flashcard' && c.seen],
  ['New to you', 'Flashcards you have not revised yet', (c) => c.origin === 'flashcard' && !c.seen],
];
const cards = (n) => `${n} card${n === 1 ? '' : 's'}`;

function away(days) {
  if (days < 14) return `${days} day${days === 1 ? '' : 's'}`;
  if (days < 60) return `${Math.round(days / 7)} weeks`;
  return `${Math.round(days / 30)} months`;
}

/** What today's cards are, and why it is these. */
function Start({ list, learned, total, onStart }) {
  return (
    <>
      <div className="panel-in min-h-0 flex-1 overflow-y-auto pb-4">
        <p className="text-2xl font-medium tracking-[-0.02em] text-white">{cards(list.length)} for today</p>
        <p className="mt-3 text-pretty text-sm leading-relaxed text-white/60">Flashcards show you everything. This picks what you need today: what you got wrong, what you are about to forget, and a few new cards.</p>
        <ul className="mt-6 divide-y divide-white/8 rounded-2xl bg-white/[0.045] px-4">
          {GROUPS.map(([name, about, belongs]) => [name, about, list.filter(belongs).length]).filter(([, , n]) => n > 0).map(([name, about, n]) => (
            <li key={name} className="flex items-center gap-4 py-3.5">
              <span className="min-w-0 flex-1"><span className="block text-[15px] text-white">{name}</span><span className="mt-0.5 block text-pretty text-[13px] text-white/50">{about}</span></span>
              <span className="text-xl font-medium tabular-nums text-lilac">{n}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 text-pretty text-[13px] leading-relaxed text-white/50">Say how well you remembered each one. Hard ones come back in a day or two, easy ones after weeks.{learned > 0 && ` ${learned} of ${total} are in your long-term memory.`}</p>
      </div>
      <button type="button" onClick={onStart} className={`${MAIN_BUTTON} mt-3 h-12`}>Start</button>
    </>
  );
}

/** Cards that are due today. Each rating decides when a card is seen again. */
export default function RevisionPanel({ notebookId, onChanged, onCite, onMakeCards, onClose }) {
  const [session, setSession] = useState(null);
  const [queue, setQueue] = useState([]); // cards still to go; forgotten ones join the end
  const [started, setStarted] = useState(false);
  const [shown, setShown] = useState(false);
  const [rated, setRated] = useState(() => new Set()); // cards whose next day is decided
  const [error, setError] = useState('');

  const load = (more) =>
    api(`/notebooks/${notebookId}/revision?${since()}${more ? '&more' : ''}`).then((next) => {
      setSession(next);
      setQueue(next.cards);
      setRated(new Set());
      setShown(false);
      setError('');
    }, (e) => setError(e.message));
  useEffect(() => {
    load();
    // Loaded once: later changes happen here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notebookId]);

  const [card] = queue;

  const rate = async (rating) => {
    setQueue((list) => (rating === 'again' ? [...list.slice(1), list[0]] : list.slice(1)));
    setShown(false);
    // Only the first try of the day counts: it shows what was remembered.
    if (rated.has(card.id)) return;
    setRated((ids) => new Set([...ids, card.id]));
    try {
      await api(`/reviews/${card.id}`, { method: 'PATCH', body: { rating } });
      setError('');
      if (queue.length === 1) onChanged();
    } catch (e) {
      setError(e.message);
      setRated((ids) => new Set([...ids].filter((id) => id !== card.id)));
      setQueue((list) => (list.some((c) => c.id === card.id) ? list : [...list, card]));
    }
  };

  const remove = async () => {
    try {
      await api(`/reviews/${card.id}`, { method: 'DELETE' });
      setQueue((list) => list.filter((c) => c.id !== card.id));
      setShown(false);
      onChanged();
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    if (!card || !started) return;
    const press = (e) => {
      // Leave keys alone while the student is typing or using a control.
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input, textarea, select, button, a, dialog, [contenteditable]')) return;
      if (!shown && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        setShown(true);
      } else if (shown && RATINGS[Number(e.key) - 1]) rate(RATINGS[Number(e.key) - 1][0]);
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  });

  const frame = { title: 'Smart revision', onClose: () => { onChanged(); onClose(); } };
  if (!session) return <StudyPanel {...frame}>{error ? <p role="alert" className="text-sm text-red-300">{error}</p> : <Working>Getting your cards</Working>}</StudyPanel>;

  if (!card) {
    const { total, tomorrow, learned } = session;
    const finished = rated.size;
    const waiting = session.waiting - Math.max(0, session.cards.length - session.today);
    return (
      <StudyPanel {...frame}>
        <div className="panel-in grid flex-1 place-content-center justify-items-center pb-10 text-center">
          <p className="text-2xl font-medium tracking-[-0.02em] text-white">{total ? (finished ? 'Done for today' : 'Nothing to revise today') : 'No cards yet'}</p>
          <p className="mt-3 max-w-[19rem] text-pretty text-[15px] leading-relaxed text-white/60">
            {!total ? 'Make flashcards, take a quiz or a mock. What you need to remember comes back here, just before you would forget it.'
              : `${finished ? `You went through ${cards(finished)}. ` : ''}${tomorrow ? `${cards(tomorrow)} already planned for tomorrow.` : 'Come back tomorrow to see if anything is due.'}`}
          </p>
          {learned > 0 && <p className="mt-2 text-[13px] text-white/45">{learned} of {total} are in your long-term memory.</p>}
          {!total && <button type="button" onClick={onMakeCards} className={`${MAIN_BUTTON} mt-7`}>Make flashcards</button>}
          {total > 0 && waiting > 0 && <button type="button" onClick={() => load(true)} className={`${PANEL_BUTTON} mt-7 px-6`}>Do more, {waiting} waiting</button>}
          {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
        </div>
      </StudyPanel>
    );
  }

  if (!started) return <StudyPanel {...frame}><Start list={session.cards} learned={session.learned} total={session.total} onStart={() => setStarted(true)} /></StudyPanel>;

  const size = session.cards.length;
  const again = rated.has(card.id);
  return (
    <StudyPanel {...frame} actions={<IconButton label="Stop revising this card" danger onClick={remove}><Trash2 className="size-4" /></IconButton>}>
      <div className="flex shrink-0 items-center gap-3">
        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full origin-left rounded-full bg-lilac transition-transform duration-500" style={{ transform: `scaleX(${(size - new Set(queue.map((c) => c.id)).size) / size})` }} /></div>
        <span className="text-[13px] tabular-nums text-white/50">{queue.length} left</span>
      </div>
      <div key={`${card.id}-${queue.length}`} className="panel-in flex min-h-0 flex-1 flex-col overflow-y-auto py-6">
        <div className="my-auto">
          {(again || ORIGIN[card.origin]) && <p className="mb-3 text-[13px] text-white/45">{again ? 'Once more' : ORIGIN[card.origin]}</p>}
          <div className={`rich break-words tracking-[-0.01em] text-white ${card.front.length < 160 ? 'text-2xl font-medium leading-snug' : 'text-base leading-relaxed'}`}><Answer content={card.front} /></div>
          {shown && (
            <div className="panel-in mt-6 border-t border-white/10 pt-6">
              <div className={`rich text-white/85 ${card.back.length < 240 ? 'text-lg' : 'text-[15px]'} leading-relaxed`}><Answer content={card.back} /></div>
              <PageLink source={card.source} onCite={onCite} />
            </div>
          )}
        </div>
      </div>
      {error && <p role="alert" className="pb-2 text-sm text-red-300">{error}</p>}
      {shown ? (
        <div role="group" aria-label="How well did you remember it?" className="grid shrink-0 grid-cols-4 gap-2 pt-3">
          {RATINGS.map(([key, label]) => (
            <button key={key} type="button" onClick={() => rate(key)} className="cursor-pointer rounded-2xl border border-white/12 py-2.5 text-center outline-none transition-colors hover:border-lilac/50 hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-lilac">
              <span className="block text-sm text-white">{label}</span>
              <span className="mt-0.5 block text-xs text-white/45">{key === 'again' ? 'Soon' : again ? 'Tomorrow' : away(card.days[key])}</span>
            </button>
          ))}
        </div>
      ) : <button type="button" onClick={() => setShown(true)} className={`${MAIN_BUTTON} mt-3 h-12`}>Show the answer</button>}
    </StudyPanel>
  );
}
