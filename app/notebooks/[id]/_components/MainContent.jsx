import { useEffect, useRef, useState } from 'react';
import { ArrowUp, SlidersHorizontal } from 'lucide-react';
import { api, streamChat } from '@/lib/client-api';
import Answer from './Answer';
import ChatSettings from './ChatSettings';
import { IconButton } from './parts';

const STARTERS = ['Explain the main ideas simply', 'What should I remember for an exam?', 'Which parts are hardest, and why?'];

export default function MainContent({ notebookId, files, selectedFileIds, uploading, onPick, onCite }) {
  const [message, setMessage] = useState('');
  const [history, setHistory] = useState(null); // null until loaded
  const [thinking, setThinking] = useState(false);
  const [draft, setDraft] = useState(''); // the answer while it is being written
  const [error, setError] = useState('');
  const [style, setStyle] = useState(null); // the saved answer style while its dialog is open
  const scroller = useRef(null);
  const input = useRef(null);
  const settled = useRef(false);
  const used = selectedFileIds.length || files.length;
  const talking = thinking || history?.length > 0;

  useEffect(() => {
    api(`/notebooks/${notebookId}/messages`).then(setHistory).catch((e) => {
      setError(e.message);
      setHistory([]);
    });
  }, [notebookId]);

  // Opens at the latest message at once; after that, new messages glide into view.
  useEffect(() => {
    const box = scroller.current;
    if (!box || !history) return;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ top: box.scrollHeight, behavior: settled.current && !calm ? 'smooth' : 'instant' });
    settled.current = true;
  }, [history, thinking]);

  // While an answer arrives, follow it only if the reader is already at the bottom.
  useEffect(() => {
    const box = scroller.current;
    if (draft && box.scrollHeight - box.scrollTop - box.clientHeight < 140) box.scrollTop = box.scrollHeight;
  }, [draft]);

  // The box grows with the question.
  useEffect(() => {
    const box = input.current;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 180)}px`;
  }, [message]);

  const send = async (text) => {
    const content = text.trim();
    if (!content || thinking || !history) return;
    setHistory((list) => [...list, { role: 'user', content }]);
    setMessage('');
    setError('');
    setThinking(true);
    try {
      const answer = await streamChat(notebookId, { message: content, fileIds: selectedFileIds }, setDraft);
      setHistory((list) => [...list, { ...answer, fresh: true }]);
    } catch (e) {
      // The question was not saved, so give it back for another try.
      setHistory((list) => list.slice(0, -1));
      setMessage(content);
      setError(e.message);
    } finally {
      setThinking(false);
      setDraft('');
    }
  };

  const openStyle = async () => {
    setError('');
    try {
      setStyle((await api('/me')).customPrompt || '');
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <section aria-label="Chat" className="relative isolate flex min-w-0 flex-1 flex-col overflow-hidden">
      <div aria-hidden="true" data-state={thinking ? 'thinking' : talking ? 'talking' : 'quiet'} className="horizon" />
      {style !== null && <ChatSettings initial={style} onClose={() => setStyle(null)} />}

      <div ref={scroller} className="fade-edges min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 sm:px-8">
        {history && !talking && (
          <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center py-10 text-center">
            {files.length === 0 ? (
              <>
                <h2 className="rise text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-medium leading-tight tracking-[-0.03em] text-white">What are you studying?</h2>
                <p className="rise mt-4 max-w-sm leading-relaxed text-white/65 [animation-delay:0.08s]"><span className="touch:hidden">Drop a PDF anywhere on this page, or choose one.</span><span className="hidden touch:inline">Choose a PDF from your phone or tablet.</span> Then ask it anything.</p>
                <button type="button" onClick={onPick} disabled={Boolean(uploading)} className="rise btn-light mt-8 h-13 px-9 [animation-delay:0.16s]">{uploading ? 'Reading your PDF…' : 'Choose a PDF'}</button>
                <p className="rise mt-7 max-w-md text-xs leading-relaxed text-white/55 [animation-delay:0.24s]">Sources go to Groq and Google Gemini to create answers. Google may use them to improve its products, so leave out confidential files.</p>
              </>
            ) : (
              <>
                <h2 className="rise text-balance text-[clamp(1.9rem,3.6vw,2.9rem)] font-medium leading-tight tracking-[-0.03em] text-white">What do you want to know?</h2>
                <ul className="mt-7 space-y-1">
                  {STARTERS.map((text, i) => (
                    <li key={text} className="rise" style={{ animationDelay: `${0.1 + i * 0.07}s` }}>
                      <button type="button" onClick={() => send(text)} className="cursor-pointer rounded-full px-5 py-2.5 text-white/65 transition-colors duration-300 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">{text}</button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}

        {talking && (
          <div className="mx-auto max-w-[44rem] space-y-9 pb-10 pt-6">
            {history.map((item, i) =>
              item.role === 'user' ? (
                <p key={i} className="rise ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-3xl rounded-br-lg bg-white/8 px-5 py-3 text-[15px] leading-relaxed text-white">{item.content}</p>
              ) : (
                // An answer that was just written out is already on screen, so it does not animate again.
                <div key={i} className={`answer text-white/90 ${item.fresh ? '' : 'rise'}`}><Answer content={item.content} citations={item.citations} onCite={onCite} /></div>
              ),
            )}
            {thinking && (draft
              ? <div className="answer text-white/90"><Answer content={draft} /></div>
              : <p role="status" className="thinking rise w-fit text-[15px]">{files.length ? 'Reading your sources' : 'Thinking'}</p>)}
          </div>
        )}
      </div>

      <div className="mx-auto w-full max-w-[48rem] shrink-0 px-3 pb-3 sm:px-6 sm:pb-5">
        {error && <p role="alert" className="mb-3 text-center text-sm text-red-300">{error}</p>}
        <form
          onSubmit={(e) => { e.preventDefault(); send(message); }}
          className="flex items-end gap-1 rounded-[1.75rem] border border-white/8 bg-[rgb(16_13_34/0.72)] p-2 backdrop-blur-xl transition-[border-color,box-shadow] duration-500 focus-within:border-lilac/35 focus-within:shadow-[0_0_50px_-12px_rgb(106_69_255/0.55)]"
        >
          <IconButton label="Answer style" onClick={openStyle} className="size-10"><SlidersHorizontal className="size-[18px]" /></IconButton>
          <textarea
            ref={input}
            rows={1}
            value={message}
            maxLength={4000}
            aria-label="Your question"
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
              e.preventDefault();
              send(message);
            }}
            placeholder={files.length ? 'Ask about your sources' : 'Ask anything'}
            className="min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-6 text-white outline-none placeholder:text-white/50"
          />
          {files.length > 0 && <span className="hidden h-10 items-center whitespace-nowrap px-2 text-[13px] text-white/55 sm:flex">{used} source{used === 1 ? '' : 's'}</span>}
          <button type="submit" aria-label="Send" disabled={!message.trim() || thinking} className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-white text-black transition duration-300 hover:bg-lilac focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac disabled:cursor-default disabled:bg-white/8 disabled:text-white/40">
            <ArrowUp className="size-[18px]" />
          </button>
        </form>
        <p className="mt-2.5 text-center text-xs text-white/50 touch-flat:hidden">Cognote can make mistakes, so check the sources.</p>
      </div>
    </section>
  );
}
