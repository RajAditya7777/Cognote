import { useEffect, useRef, useState } from 'react';
import { patientApi } from '@/lib/client-api';
import { MAX_ANSWER } from '@/lib/practice';
import Answer from './Answer';
import Dictation from './Dictation';
import { PageLink, Points } from './Points';
import { INPUT, MAIN_BUTTON, QUIET_BUTTON, StudyPanel, Working } from './parts';

const TITLE = 'Explain it back';

function verdict(percent) {
  if (percent >= 90) return 'You really know this.';
  if (percent >= 70) return 'Nearly there.';
  if (percent >= 40) return 'You have part of it.';
  return 'Not there yet. That is what this is for.';
}

/** Topics from the PDFs, first the ones that were studied already. `topics` is null while they are looked up. */
function Topics({ topics, onChoose }) {
  if (!topics) {
    return (
      <div role="status" className="mt-7">
        <p className="text-[13px] text-white/50">Finding topics in your notes</p>
        <div aria-hidden="true" className="mt-3 flex animate-pulse flex-wrap gap-1.5">{[132, 96, 164, 112, 148].map((width) => <span key={width} style={{ width }} className="h-9 rounded-full bg-white/6" />)}</div>
      </div>
    );
  }
  const studied = topics.filter((t) => t.studied);
  const others = topics.filter((t) => !t.studied);
  return [['You have studied these', studied], [studied.length ? 'Also in your notes' : 'From your notes', others]].map(([title, list]) => list.length > 0 && (
    <section key={title} className="panel-in mt-7">
      <h3 className="mb-3 text-[13px] text-white/50">{title}</h3>
      <div className="flex flex-wrap gap-1.5">
        {list.map(({ name, studied: done }) => <button key={name} type="button" onClick={() => onChoose(name)} className={`min-h-9 cursor-pointer rounded-full border px-3.5 py-1.5 text-left text-sm outline-none transition-colors hover:bg-white/7 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac ${done ? 'border-lilac/35 bg-lilac/8 text-white/90' : 'border-white/12 text-white/75'}`}>{name}</button>)}
      </div>
    </section>
  ));
}

/** The student explains a topic with the notes closed, and sees what was right and what was missing. */
export default function ExplainPanel({ notebookId, fileIds, topic: wanted, onChanged, onCite, onClose }) {
  const [topic, setTopic] = useState(wanted ?? '');
  const [item, setItem] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(''); // 'topic' or 'check'
  const [error, setError] = useState('');
  const [topics, setTopics] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const before = useRef(''); // what was written before the microphone was switched on
  const page = useRef(null);

  const sources = fileIds.join();
  useEffect(() => {
    let gone = false;
    // Without them there is still the box to write in, so a failure needs no message.
    patientApi(`/notebooks/${notebookId}/topics`, { method: 'POST', body: { fileIds: sources ? sources.split(',') : [] } })
      .then((found) => found.topics, () => [])
      .then((found) => { if (!gone) setTopics(found); });
    return () => { gone = true; };
  }, [notebookId, sources]);

  // The newest words stay in sight while someone speaks.
  useEffect(() => {
    if (speaking && page.current) page.current.scrollTop = page.current.scrollHeight;
  }, [text, speaking]);

  const run = async (kind, work) => {
    setBusy(kind);
    setError('');
    try {
      setItem(await work());
    } catch (e) {
      setError(e.message);
    }
    setBusy('');
  };
  const choose = (name) => run('topic', async () => {
    const next = await patientApi(`/notebooks/${notebookId}/explanations`, { method: 'POST', body: { topic: name, fileIds } });
    setText('');
    return next;
  });
  const check = () => run('check', async () => {
    const next = await patientApi(`/explanations/${item.id}`, { method: 'PATCH', body: { answer: text } });
    onChanged();
    return next;
  });

  if (busy) return <StudyPanel title={TITLE} onClose={onClose}><Working>{busy === 'topic' ? 'Finding a good question in your notes' : 'Reading your explanation'}</Working></StudyPanel>;

  if (!item) {
    return (
      <StudyPanel title={TITLE} onClose={onClose}>
        <form onSubmit={(e) => { e.preventDefault(); choose(topic.trim()); }} className="flex min-h-0 flex-1 flex-col">
          <div className="panel-in min-h-0 flex-1 overflow-y-auto">
            <p className="text-pretty text-sm leading-relaxed text-white/60">If you can explain it simply, you know it. Explain a topic without looking at your notes.</p>
            <label className="mt-6 block">
              <span className="mb-2.5 block text-sm text-white/80">Write your own topic{topics?.length > 0 && ', or pick one below'}</span>
              <input value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} placeholder="Any topic from your notes" className={`${INPUT} h-12`} />
            </label>
            <Topics topics={topics} onChoose={choose} />
          </div>
          {error && <p role="alert" className="pt-3 text-sm text-red-300">{error}</p>}
          <div className="flex shrink-0 items-center justify-between pt-4">
            <button type="button" onClick={() => choose('')} className={`${QUIET_BUTTON} -ml-3`}>Pick one for me</button>
            <button type="submit" disabled={!topic.trim()} className={MAIN_BUTTON}>Start</button>
          </div>
        </form>
      </StudyPanel>
    );
  }

  const { result } = item;
  const other = () => { setItem(null); setSpeaking(false); setTopic(''); setError(''); };
  if (result) {
    return (
      <StudyPanel title={TITLE} onClose={onClose}>
        <div className="panel-in min-h-0 flex-1 overflow-y-auto pb-4 pr-1">
          <p className="text-sm text-white/55">{item.topic}</p>
          <p className="mt-2 text-6xl font-medium tracking-[-0.04em] text-white">{result.percent}<span className="text-white/35">%</span></p>
          <p className="mt-3 text-white/65">{verdict(result.percent)}</p>
          {result.feedback && <div className="rich mt-6 text-[15px] leading-relaxed text-white/90"><Answer content={result.feedback} /></div>}
          {result.wrong && <div className="rich mt-4 border-l-2 border-red-300/50 pl-3 text-sm leading-relaxed text-white/85"><Answer content={result.wrong} /></div>}
          <h3 className="mb-3 mt-8 text-[13px] text-white/50">A full explanation has</h3>
          <Points points={item.points} credits={result.points} />
          <details className="group mt-7">
            <summary className="w-fit cursor-pointer list-none text-[13px] text-lilac outline-none hover:text-white focus-visible:outline-2 focus-visible:outline-lilac [&::-webkit-details-marker]:hidden"><span className="group-open:hidden">Show a good explanation</span><span className="hidden group-open:inline">Hide it</span></summary>
            <div className="rich mt-3 text-[15px] leading-relaxed text-white/80"><Answer content={item.model} /></div>
          </details>
          <PageLink source={item.source} onCite={onCite} />
          {result.percent < 80 && <p className="mt-6 text-[13px] text-white/45">This topic will come back in your revision.</p>}
        </div>
        <div className="flex shrink-0 items-center justify-between pt-4">
          <button type="button" onClick={other} className={`${QUIET_BUTTON} -ml-3`}>Another topic</button>
          <button type="button" onClick={() => setItem({ ...item, result: null })} className={MAIN_BUTTON}>Try again</button>
        </div>
      </StudyPanel>
    );
  }

  return (
    <StudyPanel title={TITLE} onClose={onClose}>
      <div className="panel-in flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="rich text-xl font-medium leading-snug tracking-[-0.01em] text-white"><Answer content={item.question} /></div>
        <p className="mt-2 text-sm text-white/50">Use your own words, as if you were telling a friend.</p>
        <textarea ref={page} value={text} readOnly={speaking} maxLength={MAX_ANSWER} onChange={(e) => setText(e.target.value)} aria-label="Your explanation" placeholder={speaking ? 'Listening' : 'Type or speak'} className={`${INPUT} mt-5 min-h-44 flex-1 resize-none rounded-2xl px-4 py-3.5 text-base leading-relaxed lg:text-[15px]`} />
      </div>
      {error && <p role="alert" className="pt-3 text-sm text-red-300">{error}</p>}
      <div className="flex shrink-0 items-center gap-1 pt-4">
        <Dictation onStart={() => { before.current = text.trim(); }} onText={(said) => setText(`${before.current} ${said}`.trim().slice(0, MAX_ANSWER))} onBusy={setSpeaking} onError={setError} />
        <span className="flex-1" />
        <button type="button" onClick={other} className={`${QUIET_BUTTON} px-4`}>Back</button>
        <button type="button" disabled={!text.trim() || speaking} onClick={check} className={MAIN_BUTTON}>Check</button>
      </div>
    </StudyPanel>
  );
}
