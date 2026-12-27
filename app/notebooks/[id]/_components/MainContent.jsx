import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { createPortal } from 'react-dom';
import { ArrowUp, Bookmark, Check, Copy, Mic, Paperclip } from 'lucide-react';
import { stripCitations } from '@/lib/citations';
import { api, streamAnswer } from '@/lib/client-api';
import { stripDiagrams } from '@/lib/diagram';
import AddMenu from './AddMenu';
import Answer from './Answer';
import AskDoubt from './AskDoubt';
import ChatSettings from './ChatSettings';
import { greeting } from './greeting';
import { IconButton } from './parts';
import Pet from './Pet';
import UsageMeter from './UsageMeter';

const VoicePanel = dynamic(() => import('./VoicePanel'), { ssr: false });

const CHIP = 'flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/10 bg-ink/60 px-4 text-sm max-sm:gap-1.5 max-sm:px-3 max-sm:text-[13px] text-white/75 outline-none transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70 disabled:cursor-default disabled:opacity-50';

function CopyButton({ content }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(stripCitations(stripDiagrams(content)));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // The browser refused; the text can still be selected by hand.
    }
  };
  return <IconButton label={copied ? 'Copied' : 'Copy answer'} onClick={copy} className="size-8 text-white/40">{copied ? <Check className="size-4" /> : <Copy className="size-[15px]" />}</IconButton>;
}

function SaveButton({ saved, onSave }) {
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    await onSave();
    setBusy(false);
  };
  return <IconButton label={saved ? 'Remove from notes' : 'Save to notes'} aria-pressed={saved} disabled={busy} onClick={save} className="size-8 text-white/40"><Bookmark className={`size-[15px] ${saved ? 'fill-current text-lilac' : ''}`} /></IconButton>;
}

const STARTERS = ['Teach me these notes, topic by topic', 'What matters most for the exam?'];
// Short on purpose: the server then keeps to the language of the conversation.
const AFTER_LESSON = ['Next topic', 'Explain it more simply', 'Test me on this'];
const LESSON_LENGTH = 1200;
const MARK = 'doubt'; // styled in globals.css
const PET_AWAY = 'cognote-pet-away';

function petIsAway() {
  try {
    return localStorage.getItem(PET_AWAY) === '1';
  } catch {
    return false;
  }
}

export default function MainContent({ ref, notebookId, user, files, file, notes, plan, onPlan, selectedFileIds, uploading, generating, voice, board, onVoice, onPick, onSources, onStudy, onNotes, practice, onPractice, onSaveAnswer, doubted, clearing, onDoubt, onCite }) {
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState(null); // null until loaded
  const [thinking, setThinking] = useState(false);
  const [draft, setDraft] = useState(''); // the answer while it is being written
  const [error, setError] = useState('');
  const [style, setStyle] = useState(null); // the saved answer style while its dialog is open
  const [petAway, setPetAway] = useState(petIsAway);
  const [hello] = useState(() => greeting(user));
  const scroller = useRef(null);
  const input = useRef(null);
  const atEnd = useRef(true); // whether to keep the latest message in view
  const lastTop = useRef(0);
  const asked = useRef(null); // the latest question
  const reading = useRef(false); // whether an answer is being read from its start
  const place = useRef(null); // what the reader is looking at, and how far down it is
  const resizedAt = useRef(0);
  const ready = history !== null;
  const talking = thinking || history?.length > 0;
  const docked = talking; // the box sits at the bottom once there is something above it
  const latest = history?.at(-1);
  const taught = !thinking && latest?.role === 'assistant' && latest.content.length > LESSON_LENGTH;
  const used = selectedFileIds.length || files.length;

  useEffect(() => {
    api(`/notebooks/${notebookId}/messages`).then(setHistory).catch((e) => {
      setError(e.message);
      setHistory([]);
    });
  }, [notebookId]);

  // Stays at the latest message while answers and diagrams grow, unless the reader has scrolled up.
  // A long answer stops once its question reaches the top, so that it can be read from the start.
  useEffect(() => {
    if (!talking) return;
    const box = scroller.current;
    let width = box.clientWidth;
    const follow = () => {
      // A panel that opens or closes beside the chat wraps the text anew. The lines being read stay where they are.
      if (box.clientWidth !== width) {
        width = box.clientWidth;
        resizedAt.current = performance.now();
        if (place.current) box.scrollTop += place.current.at.getBoundingClientRect().top - place.current.top;
        return;
      }
      if (!atEnd.current) return;
      const top = reading.current && asked.current ? box.scrollTop + asked.current.getBoundingClientRect().top - box.getBoundingClientRect().top - 24 : Infinity;
      box.scrollTop = Math.max(reading.current ? box.scrollTop : 0, Math.min(box.scrollHeight - box.clientHeight, top));
    };
    const observer = new ResizeObserver(follow);
    observer.observe(box);
    observer.observe(box.firstElementChild);
    return () => observer.disconnect();
  }, [talking]);

  // The box grows with the question.
  useEffect(() => {
    const box = input.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 200)}px`;
  }, [message, ready, docked]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || thinking || !history) return;
    const question = { role: 'user', content };
    atEnd.current = true;
    reading.current = true;
    setHistory((list) => [...list, question]);
    setMessage('');
    setError('');
    setThinking(true);
    try {
      const { plan: newPlan, ...answer } = await streamAnswer(`/notebooks/${notebookId}/chat`, { message: content, fileIds: selectedFileIds }, setDraft);
      setHistory((list) => [...list, { ...answer, planned: Boolean(newPlan) }]);
      if (newPlan) onPlan(newPlan);
    } catch (e) {
      // The question was not saved, so give it back for another try.
      setHistory((list) => list.filter((item) => item !== question));
      setMessage(content);
      setError(e.message);
    } finally {
      setThinking(false);
      setDraft('');
    }
  };

  // Lets the mind map ask a question here.
  useImperativeHandle(ref, () => ({ ask: send }));

  const openStyle = async () => {
    setError('');
    try {
      setStyle((await api('/me')).customPrompt || '');
    } catch (e) {
      setError(e.message);
    }
  };

  const togglePet = () => {
    setPetAway(!petAway);
    try {
      localStorage.setItem(PET_AWAY, petAway ? '0' : '1');
    } catch {
      // Not remembered for next time, but it works for now.
    }
  };

  // Only scrolling up stops it: content that grows below also moves the end out of view.
  const track = ({ currentTarget: box }) => {
    if (box.scrollHeight - box.scrollTop - box.clientHeight < 140) atEnd.current = true;
    else if (box.scrollTop < lastTop.current) atEnd.current = false;
    lastTop.current = box.scrollTop;
    // Not while a panel moves: those are our own corrections, not the reader.
    if (performance.now() - resizedAt.current < 400) return;
    const { left, top, width, height } = box.getBoundingClientRect();
    const at = document.elementFromPoint(left + width / 2, top + height * 0.3)?.closest('[data-answer] *');
    if (at) place.current = { at, top: at.getBoundingClientRect().top };
  };

  const askDoubt = ({ quote, messageId, range }) => {
    atEnd.current = false;
    place.current = { at: range, top: range.getBoundingClientRect().top };
    if (window.CSS?.highlights) CSS.highlights.set(MARK, new Highlight(range));
    onDoubt({ quote, messageId });
  };

  // The part stays marked while its doubt is open, so that the reader finds it again.
  useEffect(() => {
    if (!doubted) window.CSS?.highlights?.delete(MARK);
  }, [doubted]);
  useEffect(() => () => { window.CSS?.highlights?.delete(MARK); }, []);

  if (!ready) return <section aria-label="Chat" aria-busy="true" className="flex-1" />;

  return (
    <section aria-label="Chat" className="@container relative isolate flex min-w-0 flex-1 flex-col">
      {style !== null && <ChatSettings notebookId={notebookId} plan={plan} style={style} onPlan={onPlan} onClose={() => setStyle(null)} />}

      <div ref={scroller} onScroll={track} className={`flex min-h-0 flex-1 basis-0 flex-col overflow-y-auto overflow-x-hidden overscroll-contain px-4 sm:px-6 ${docked ? 'fade-edges' : ''}`}>
        {!docked && (
          <div className="mx-auto mt-auto w-full max-w-[46rem] pb-18 pt-4 text-center max-sm:pb-15 touch-flat:pb-4">
            <h2 className="text-balance break-words text-[clamp(2rem,4.4vw,3.25rem)] font-semibold leading-[1.1] tracking-[-0.035em] text-white">{hello}</h2>
            <p className="mt-3 text-base text-white/55 sm:text-lg touch-flat:hidden">{files.length ? 'Learn your notes topic by topic, or just ask.' : 'Add a PDF, then ask it anything.'}</p>
          </div>
        )}
        {talking && (
          <div className="mx-auto w-full max-w-[46rem] space-y-8 pb-10 pt-6">
            {history.map((item, i) =>
              item.role === 'user' ? (
                <p key={i} ref={i >= history.length - 2 ? asked : undefined} className="ml-auto w-fit max-w-[80%] whitespace-pre-wrap break-words rounded-[1.4rem] bg-raised px-4.5 py-2.5 text-base leading-relaxed text-white">{item.content}</p>
              ) : (
                <div key={i} data-answer={item.id ?? ''} className="answer text-white/90"><Answer content={item.content} citations={item.citations} onCite={onCite} /><div className="-ml-2 mt-2 flex"><CopyButton content={item.content} />{item.id && <SaveButton saved={notes.some((n) => n.messageId === item.id)} onSave={() => onSaveAnswer(item.id)} />}</div>
                  {item.planned && <button type="button" onClick={openStyle} className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-white/55 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white/70"><Check className="size-4 text-lilac" />Study plan saved. See or change it</button>}
                </div>
              ),
            )}
            {thinking && (draft
              ? <div data-answer="" className="answer text-white/90"><Answer content={draft} /></div>
              : <p role="status" className="w-fit animate-pulse text-base text-white/60">{files.length ? 'Reading your notes' : 'Thinking'}</p>)}
            {taught && (
              <div className="flex flex-wrap gap-2">
                {AFTER_LESSON.map((text) => <button key={text} type="button" onClick={() => send(text)} className={CHIP}>{text}</button>)}
              </div>
            )}
          </div>
        )}
      </div>

      {talking && <AskDoubt scroller={scroller} onAsk={askDoubt} />}

      <div className="relative mx-auto w-full max-w-[48rem] shrink-0 px-3 sm:px-4">
        <div aria-hidden="true" data-docked={docked || undefined} className="dawn"><span /></div>
        {error && <p role="alert" className="mb-3 text-center text-sm text-red-300">{error}</p>}
        {/* The board is drawn in the panel on the right, but what is said there belongs to this chat. */}
        {voice && board && createPortal(
          <VoicePanel
            notebookId={notebookId}
            selectedFileIds={selectedFileIds}
            onSaved={(messages) => { reading.current = false; setHistory((list) => [...(list ?? []), ...messages]); }}
            onCite={onCite}
            onClose={() => onVoice(false)}
            onEnd={(text) => { onVoice(false); setError(text); }}
          />,
          board,
        )}
        <div className="relative">
          {!petAway && <Pet thinking={thinking} typing={Boolean(message.trim())} calm={docked} />}
          <form
            onSubmit={(e) => { e.preventDefault(); send(message); }}
            onClick={(e) => { if (e.target === e.currentTarget) input.current.focus(); }}
            className="cursor-text rounded-[1.6rem] border border-white/10 bg-raised shadow-[0_12px_40px_rgb(0_0_0/0.45)] transition-colors focus-within:border-white/20"
          >
            <textarea
              ref={input}
              rows={docked ? 1 : 2}
              value={message}
              maxLength={4000}
              aria-label="Your question"
              onChange={(e) => setMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
                e.preventDefault();
                send(message);
              }}
              placeholder={files.length ? 'Ask, or share your exam plan' : 'Ask anything'}
              className="block w-full resize-none bg-transparent px-5 pb-1 pt-4 text-base leading-6 text-white outline-none placeholder:text-white/40"
            />
            <div className="flex cursor-default items-center gap-2 px-3 pb-3 pt-1">
              <AddMenu files={files} file={file} uploading={uploading} generating={generating} onPick={onPick} onSources={onSources} onStudy={(type, count) => onStudy(type, file, count)} onNotes={onNotes} practice={practice} onPractice={onPractice} onStyle={openStyle} petAway={petAway} onPet={togglePet} />
              {(uploading || files.length > 0) && (
                <button type="button" onClick={onSources} className="h-9 min-w-0 cursor-pointer truncate rounded-full px-3 text-sm text-white/55 outline-none transition-colors hover:bg-white/7 hover:text-white focus-visible:outline-2 focus-visible:outline-white/70">
                  {uploading ? <span role="status" className="animate-pulse">Reading your PDF</span> : `${used} source${used === 1 ? '' : 's'}`}
                </button>
              )}
              <span className="flex-1" />
              {!voice && <IconButton label="Talk instead of typing" onClick={() => { setError(''); onVoice(true); }} className="touch:size-10"><Mic className="size-[19px]" strokeWidth={1.8} /></IconButton>}
              <button type="submit" aria-label="Send" disabled={!message.trim() || thinking} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-black outline-none transition-colors touch:size-10 hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/70 disabled:cursor-default disabled:bg-white/12 disabled:text-white/40">
                <ArrowUp className="size-[18px]" strokeWidth={2.2} />
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Holds the box in the middle of an empty notebook, and lets it sink once the talk begins. */}
      <div className={`flex shrink basis-auto flex-col items-center px-4 transition-[flex-grow] duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] ${docked ? 'grow-0' : 'grow-[0.8]'}`}>
        {!docked && (
          <div className="mt-6 flex flex-wrap justify-center gap-2 max-sm:gap-1.5 lg:mt-12 touch-flat:mt-3">
            {files.length ? (
              STARTERS.map((text) => <button key={text} type="button" onClick={() => send(text)} className={CHIP}>{text}</button>)
            ) : <button type="button" onClick={onPick} disabled={Boolean(uploading)} className={CHIP}><Paperclip className="size-4" />{uploading ? 'Reading your PDF' : 'Add a PDF'}</button>}
          </div>
        )}
        <div className="mt-auto flex w-full max-w-[46rem] flex-wrap items-center justify-center gap-x-4 pb-3 pt-1.5 touch-flat:hidden sm:justify-between">
        <UsageMeter busy={thinking || clearing || Boolean(generating)} />
        <p className="text-balance py-1 text-center text-xs leading-relaxed text-white/45">
          {/* On a computer the sources panel says where PDFs go. */}
          {docked || files.length ? 'Cognote can make mistakes, so check the sources.' : <span className="lg:hidden">PDFs go to Groq and Google Gemini to create answers. Google may use them to improve its products, so leave out confidential files.</span>}
        </p>
        </div>
        <span className="h-[env(safe-area-inset-bottom)] shrink-0 touch-flat:min-h-2" />
      </div>
    </section>
  );
}
