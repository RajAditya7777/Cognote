import { useEffect, useRef, useState } from 'react';
import { ArrowUp, SquarePen, Trash2, X } from 'lucide-react';
import { api, streamAnswer } from '@/lib/client-api';
import Answer from './Answer';
import { IconButton, StudyPanel } from './parts';

const TITLE = 'Ask a doubt';
// Short on purpose: the server then keeps to the language of the conversation.
const QUICK = ['Explain this simply', 'Give me an example'];

const Words = ({ text }) => (text.includes('$$') ? <div className="rich"><Answer content={text} /></div> : <p className="whitespace-pre-line break-words">{text}</p>);

function Quote({ text, onRemove }) {
  const [all, setAll] = useState(false);
  const [long, setLong] = useState(false); // whether some of it is hidden
  const words = useRef(null);

  // The panel can change its width, so this is measured again each time.
  useEffect(() => {
    const box = words.current;
    if (all) return;
    const observer = new ResizeObserver(() => setLong(box.scrollHeight > box.clientHeight + 4));
    observer.observe(box);
    return () => observer.disconnect();
  }, [all]);

  return (
    <figure aria-label="The part you selected" className="panel-in mb-4 flex shrink-0 items-start gap-1 rounded-2xl bg-white/[0.045] py-3 pl-4 pr-2">
      <div className="min-w-0 flex-1 border-l-2 border-lilac/70 pl-3">
        <blockquote ref={words} className={`text-sm leading-relaxed text-white/80 ${all ? 'max-h-52 overflow-y-auto' : 'line-clamp-3'}`}><Words text={text} /></blockquote>
        {long && <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-1.5 cursor-pointer text-[13px] text-lilac outline-none hover:text-white focus-visible:outline-2 focus-visible:outline-lilac touch:-mb-2 touch:py-2">{all ? 'Show less' : 'Show all'}</button>}
      </div>
      {onRemove && <IconButton label="Remove this part" onClick={onRemove} className="-mt-1 size-8"><X className="size-4" /></IconButton>}
    </figure>
  );
}

function Earlier({ doubts, onOpen }) {
  if (!doubts?.length) return null;
  return (
    <section className="panel-in mt-8">
      <h3 className="mb-1 text-[13px] text-white/50">Earlier doubts</h3>
      <ul>
        {doubts.map((doubt) => (
          <li key={doubt.id}>
            <button type="button" onClick={() => onOpen(doubt)} className="block w-full cursor-pointer rounded-md py-2.5 text-left text-white/85 outline-none transition-colors hover:text-white focus-visible:text-lilac">
              <span className="block truncate text-[15px]">{doubt.turns[0].question}</span>
              {doubt.quote && <span className="mt-0.5 block truncate text-[13px] text-white/50">{doubt.quote.replaceAll('$$', '')}</span>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Clears a doubt beside the chat, so that the lesson stays where the student was reading. */
export default function DoubtPanel({ notebookId, fileIds, quote: selected, messageId, onNew, onBusy, onDelete, onCite, onClose }) {
  const [quote, setQuote] = useState(selected ?? '');
  const [doubt, setDoubt] = useState(null); // what is saved of it
  const [earlier, setEarlier] = useState(null);
  const [text, setText] = useState('');
  const [asking, setAsking] = useState(''); // the question that is being answered
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const page = useRef(null);
  const latest = useRef(null); // the newest question
  const input = useRef(null);
  const turns = doubt?.turns ?? [];
  const fresh = !turns.length && !asking;

  useEffect(() => {
    let gone = false;
    // They are only a shortcut, so a failure needs no message.
    api(`/notebooks/${notebookId}/doubts`).then((list) => { if (!gone) setEarlier(list); }, () => {});
    // On a phone the keyboard would cover half of the page before anything was read.
    if (window.matchMedia('(hover: hover)').matches) input.current.focus({ preventScroll: true });
    return () => { gone = true; };
  }, [notebookId]);

  // The newest question goes to the top at most, so that a long answer can be read from its start.
  useEffect(() => {
    if (!asking || !latest.current) return;
    const box = page.current;
    const top = box.scrollTop + latest.current.getBoundingClientRect().top - box.getBoundingClientRect().top;
    box.scrollTop = Math.min(box.scrollHeight - box.clientHeight, top);
  }, [asking, draft]);

  const send = async (words) => {
    const question = words.trim();
    if (!question || asking) return;
    setAsking(question);
    setText('');
    setError('');
    onBusy(true);
    try {
      setDoubt(await streamAnswer(`/notebooks/${notebookId}/doubts`, { question, fileIds, ...(doubt ? { doubtId: doubt.id } : { quote, ...(quote && { messageId }) }) }, setDraft));
    } catch (e) {
      setText(question); // it was not saved, so give it back for another try
      setError(e.message);
    }
    setAsking('');
    setDraft('');
    onBusy(false);
  };

  const open = (chosen) => {
    setDoubt(chosen);
    setQuote(chosen.quote);
    setError('');
  };

  return (
    <StudyPanel
      title={TITLE}
      actions={(
        <>
          {!fresh && <IconButton label="New doubt" onClick={onNew}><SquarePen className="size-4" /></IconButton>}
          {doubt && !asking && <IconButton label="Delete doubt" danger onClick={() => onDelete(doubt)}><Trash2 className="size-4" /></IconButton>}
        </>
      )}
      onClose={onClose}
    >
      {quote && <Quote key={quote} text={quote} onRemove={fresh ? () => setQuote('') : undefined} />}
      <div ref={page} className="min-h-0 flex-1 overflow-y-auto pb-4 pr-1">
        {fresh && !quote && (
          <div className="panel-in">
            <p className="text-pretty text-xl font-medium leading-snug tracking-[-0.01em] text-white">Select the part you are stuck on, or write your doubt below.</p>
            <p className="mt-2 text-pretty text-sm leading-relaxed text-white/55">It is answered here, so your chat stays where you were reading.</p>
            <Earlier doubts={earlier} onOpen={open} />
          </div>
        )}
        {fresh && quote && (
          <div className="flex flex-wrap gap-1.5">
            {QUICK.map((words) => <button key={words} type="button" onClick={() => send(words)} className="h-9 cursor-pointer rounded-full border border-white/12 px-3.5 text-sm text-white/75 outline-none transition-colors hover:bg-white/7 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac touch:h-10">{words}</button>)}
          </div>
        )}
        {!fresh && (
          <div className="space-y-6">
            {[...turns, ...(asking ? [{ question: asking }] : [])].map((turn, i, list) => (
              <article key={i} ref={i === list.length - 1 ? latest : undefined}>
                <p className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-[1.25rem] bg-raised px-4 py-2 text-[15px] leading-relaxed text-white">{turn.question}</p>
                <div className="rich mt-4 text-[15px] leading-relaxed text-white/90">
                  {turn.answer || draft
                    ? <Answer content={turn.answer ?? draft} citations={turn.citations} onCite={onCite} />
                    : <p role="status" className="w-fit animate-pulse text-white/60">Looking at your doubt</p>}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
      {error && <p role="alert" className="pb-3 text-sm text-red-300">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); send(text); }} className="flex shrink-0 items-end gap-2 rounded-[1.4rem] border border-white/10 bg-raised p-1.5 pl-4 transition-colors focus-within:border-white/20">
        <textarea
          ref={input}
          rows={1}
          value={text}
          maxLength={2000}
          aria-label="Your doubt"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            send(text);
          }}
          placeholder={turns.length ? 'Still stuck? Ask again' : 'What is your doubt?'}
          className="block max-h-40 min-w-0 flex-1 resize-none bg-transparent py-1.5 text-base leading-6 text-white outline-none [field-sizing:content] placeholder:text-white/40 lg:text-[15px]"
        />
        <button type="submit" aria-label="Ask" disabled={!text.trim() || Boolean(asking)} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-black outline-none transition-colors hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac disabled:cursor-default disabled:bg-white/12 disabled:text-white/40 touch:size-10"><ArrowUp className="size-[18px]" strokeWidth={2.2} /></button>
      </form>
    </StudyPanel>
  );
}
