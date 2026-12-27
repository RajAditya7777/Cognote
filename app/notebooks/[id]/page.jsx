'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { X } from 'lucide-react';
import DeleteDialog from '@/components/ui/DeleteDialog';
import { api, since } from '@/lib/client-api';
import { QUIZ_SIZES } from '@/lib/limits';
import { mockName } from '@/lib/practice';
import { extractPdfText } from '@/lib/pdf';
import { useKeys } from '@/components/keys/KeysProvider';
import DashboardHeader from './_components/DashboardHeader';
import MainContent from './_components/MainContent';
import PassageDialog from './_components/PassageDialog';
import SidePanel from './_components/SidePanel';
import SourcesPanel from './_components/SourcesPanel';
import StudyTools from './_components/StudyTools';
import { useMockWriter } from './_components/useMockWriter';

const CARD = 'shrink-0 overflow-hidden bg-side max-lg:fixed max-lg:inset-0 max-lg:z-40 lg:relative lg:z-10 lg:rounded-[1.75rem] lg:border lg:border-white/7 lg:transition-[width] lg:duration-300 lg:ease-out';
const FOLDED = 'cognote-folded-panels';
const NO_PRACTICE = { revision: { today: 0, total: 0 }, plan: null, mocks: [] };

function readFolded() {
  try {
    return JSON.parse(localStorage.getItem(FOLDED)) ?? {};
  } catch {
    return {}; // on the server, or storage is blocked
  }
}

export default function NotebookPage() {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [notebook, setNotebook] = useState(null);
  const [files, setFiles] = useState([]);
  const [notes, setNotes] = useState([]);
  const [practice, setPractice] = useState(NO_PRACTICE); // the study plan, mocks and how much there is to revise
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [selectedFileIds, setSelectedFileIds] = useState([]);
  const [uploading, setUploading] = useState(null); // name of the PDF being read
  const [dropping, setDropping] = useState(false);
  const [doomed, setDoomed] = useState(null); // what the delete dialog is about
  const picker = useRef(null);
  const chat = useRef(null);
  const [generating, setGenerating] = useState(null); // the type of study material being made
  const [panel, setPanel] = useState(null); // open study material: { type, fileId }, { type, making: true } or { type: 'notes' }
  const [clearing, setClearing] = useState(false); // whether a doubt is being answered
  const openings = useRef(0); // so that every doubt starts with an empty panel
  const [citation, setCitation] = useState(null);
  const [panelWidth, setPanelWidth] = useState(480);
  const { saves } = useKeys(); // loads again once a key was fixed
  const [folded, setFolded] = useState(readFolded); // which side panels are folded on a computer
  const [voice, setVoice] = useState(false); // whether the voice board is open
  const [board, setBoard] = useState(null); // the element it goes in
  const [sheet, setSheet] = useState(false); // whether the sources cover the chat on a phone
  const [isResizing, setIsResizing] = useState(false);

  const refresh = useCallback(
    () =>
      api(`/notebooks/${id}`).then((data) => {
        setNotebook(data.notebook);
        setFiles(data.files);
        setNotes(data.notes);
      }),
    [id],
  );

  const refreshPractice = useCallback(() => api(`/notebooks/${id}/practice?${since()}`).then(setPractice).catch((e) => setError(e.message)), [id]);

  useEffect(() => {
    Promise.all([refresh(), refreshPractice(), api('/me').then(setUser)]).then(() => setLoadError('')).catch((e) => setLoadError(e.message));
  }, [refresh, refreshPractice, saves]);

  // Papers go on being written while the student does something else here.
  const writer = useMockWriter(practice.mocks, refreshPractice);

  // An exam is taken in its own tab, so look again when the student comes back to this one.
  useEffect(() => {
    if (!practice.mocks.length) return;
    const back = () => { if (!document.hidden) refreshPractice(); };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [practice.mocks.length, refreshPractice]);

  useEffect(() => {
    if (!isResizing) return;
    const resize = (e) => setPanelWidth(Math.min(860, Math.max(340, window.innerWidth - e.clientX - 12)));
    const stop = () => setIsResizing(false);
    window.addEventListener('mousemove', resize);
    window.addEventListener('mouseup', stop);
    return () => {
      window.removeEventListener('mousemove', resize);
      window.removeEventListener('mouseup', stop);
    };
  }, [isResizing]);

  /** Runs an action and shows its error, if any. Returns whether it worked. */
  const attempt = async (action) => {
    setError('');
    try {
      await action();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };

  const closePanel = () => setPanel(null);

  const fold = (side, value) => {
    setFolded((now) => ({ ...now, [side]: value }));
    try {
      localStorage.setItem(FOLDED, JSON.stringify({ ...readFolded(), [side]: value }));
    } catch {
      // Not remembered, but it still folds.
    }
  };

  const showSources = () => {
    fold('sources', false);
    setSheet(true);
  };

  const pick = () => picker.current.click();

  const upload = async (file) => {
    if (uploading) return;
    if (!/\.pdf$/i.test(file.name)) return setError('Only PDF files can be added for now');
    setUploading(file.name);
    await attempt(async () => {
      const text = await extractPdfText(file);
      await api(`/notebooks/${id}/sources`, { method: 'POST', body: { filename: file.name, text } });
      await refresh();
    });
    setUploading(null);
  };

  const generate = async (type, count) => {
    if (!files.length) return setError('Add a source first');
    setGenerating(type);
    setPanel({ type, making: true });
    const worked = await attempt(async () => {
      const { fileId, made } = await api(`/notebooks/${id}/generate`, {
        method: 'POST',
        body: { type, fileIds: selectedFileIds, count },
      });
      await refresh();
      if (type === 'flashcards') refreshPractice();
      setPanel({ type, fileId });
      if (made < count) setError(`Made ${made} of ${count} questions. A longer source, or another try in a minute, gives more.`);
    });
    if (!worked) setPanel((open) => (open?.making ? null : open));
    setGenerating(null);
  };

  /** Opens what a source already has, or makes it. A quiz size always means a new quiz. */
  const study = (type, file, count) => {
    const made = file?.[type];
    const has = Array.isArray(made) ? made.length : made;
    if (has && !count) setPanel({ type, fileId: file.id });
    else generate(type, count ?? (type === 'quiz' ? QUIZ_SIZES[0] : undefined));
  };

  // The dialog shows any error, so these do not go through `attempt`.
  const deleteFile = (file) =>
    setDoomed({
      title: `Delete “${file.filename}”?`,
      text: 'Everything created from it goes too. This cannot be undone.',
      run: async () => {
        await api(`/files/${file.id}`, { method: 'DELETE' });
        setSelectedFileIds((ids) => ids.filter((x) => x !== file.id));
        if (panel?.fileId === file.id) closePanel();
        await Promise.all([refresh(), refreshPractice()]);
      },
    });

  const deleteContent = (type, fileId) =>
    setDoomed({
      title: `Delete ${{ flashcards: 'these flashcards', mindmap: 'this mind map', exam: 'this exam sheet' }[type] ?? `this ${type}`}?`,
      text: 'You can always create new ones from the same source.',
      run: async () => {
        await api(`/files/${fileId}/${type}`, { method: 'DELETE' });
        closePanel();
        await Promise.all([refresh(), refreshPractice()]);
      },
    });

  const deleteMock = (mock) =>
    setDoomed({
      title: `Delete ${mockName(mock)}?`,
      text: 'Its questions, your answers and the marks go too. This cannot be undone.',
      run: async () => {
        await api(`/mocks/${mock.id}`, { method: 'DELETE' });
        await refreshPractice();
      },
    });

  const deleteDoubt = (doubt) =>
    setDoomed({
      title: 'Delete this doubt?',
      text: 'Its questions and answers go. Your chat stays as it is.',
      run: async () => {
        await api(`/doubts/${doubt.id}`, { method: 'DELETE' });
        openDoubt();
      },
    });

  /** Opens a doubt beside the chat, about a selected part of an answer if there is one. */
  const openDoubt = (part) => {
    setVoice(false);
    openings.current += 1;
    setPanel({ type: 'doubt', key: openings.current, ...part });
  };

  /** Opens the planner, revision, explain it back or the exam simulator. */
  const openPractice = (type, topic) => {
    setVoice(false);
    if (type === 'flashcards') study(type, file);
    else if (type === 'doubt') openDoubt();
    else setPanel({ type, topic });
  };

  const saveMistakes = (quizIds) => attempt(async () => {
    await api(`/notebooks/${id}/revision`, { method: 'POST', body: { quizIds } });
    await refreshPractice();
  });

  const openNotes = () => {
    setVoice(false);
    setPanel({ type: 'notes' });
  };

  const addNote = (body) =>
    attempt(async () => {
      const note = await api(`/notebooks/${id}/notes`, { method: 'POST', body });
      setNotes((list) => [note, ...list.filter((n) => n.id !== note.id)]);
    });

  const removeNote = async (note) => {
    await api(`/notes/${note.id}`, { method: 'DELETE' });
    setNotes((list) => list.filter((n) => n.id !== note.id));
  };

  /** The bookmark under an answer saves it, or takes it out again. */
  const saveAnswer = (messageId) => {
    const saved = notes.find((n) => n.messageId === messageId);
    return saved ? attempt(() => removeNote(saved)) : addNote({ messageId });
  };

  const noteActions = {
    onAdd: (content) => addNote({ content }),
    onEdit: (note, content) =>
      attempt(async () => {
        const changed = await api(`/notes/${note.id}`, { method: 'PATCH', body: { content } });
        setNotes((list) => list.map((n) => (n.id === note.id ? changed : n)));
      }),
    onDelete: (note) => setDoomed({ title: 'Delete this note?', text: note.messageId ? 'The answer stays in your chat.' : 'This cannot be undone.', run: () => removeNote(note) }),
  };

  /** Asks in the chat, which an open panel covers on a phone. */
  const ask = (question) => {
    if (!window.matchMedia('(min-width: 1024px)').matches) closePanel();
    chat.current.ask(question);
  };

  const drag = {
    onDragOver: (e) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      setDropping(true);
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) setDropping(false);
    },
    onDrop: (e) => {
      if (!e.dataTransfer.types.includes('Files')) return;
      e.preventDefault();
      setDropping(false);
      if (e.dataTransfer.files[0]) upload(e.dataTransfer.files[0]);
    },
  };

  const rename = (title) =>
    attempt(async () => setNotebook(await api(`/notebooks/${id}`, { method: 'PATCH', body: { title } })));

  // Study material is stored per source: the first ticked one, or the newest.
  const file = files.find((f) => f.id === selectedFileIds[0]) ?? files[0];

  // The greeting needs the name, so both are loaded first.
  if (!notebook || !user) {
    return (
      <div data-loading={loadError ? undefined : ''} className="min-h-screen bg-ink flex flex-col items-center justify-center gap-4 text-white">
        {loadError ? <p className="text-xl">{loadError}</p> : <p role="status" className="sr-only">Loading</p>}
        {loadError && <Link href="/notebooks" className="underline text-white/70">Back to notebooks</Link>}
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div {...drag} className="relative flex h-dvh flex-col overflow-clip bg-ink text-white">
        <input
          ref={picker}
          type="file"
          accept=".pdf"
          aria-label="Choose a PDF"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ''; // lets the same file be picked again
            if (file) upload(file);
          }}
        />
        {citation && <PassageDialog key={citation.chunkId} citation={citation} onClose={() => setCitation(null)} />}
        {doomed && <DeleteDialog title={doomed.title} text={doomed.text} onClose={() => setDoomed(null)} onDelete={async () => { await doomed.run(); setDoomed(null); }} />}
        {dropping && <div className="pointer-events-none absolute inset-3 z-50 grid place-items-center rounded-3xl border border-dashed border-white/35 bg-ink/90 text-lg font-medium">Drop your PDF</div>}
        {error && (
          <div role="alert" className="panel-in absolute left-1/2 top-2.5 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-red-300/20 bg-[#241316] py-2 pl-5 pr-2 text-sm text-red-200 shadow-xl shadow-black/40">
            {error}
            <button type="button" onClick={() => setError('')} aria-label="Dismiss" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-white/8"><X className="size-4" /></button>
          </div>
        )}

        <DashboardHeader user={user} notebook={notebook} onRename={rename} />

        {/* Two panels float beside the chat on a computer. On a phone they cover it, and only when asked for. */}
        <div className="flex min-h-0 flex-1 lg:gap-3 lg:px-3 lg:pb-3">
          <aside aria-label="Sources" className={`${CARD} ${sheet ? '' : 'max-lg:hidden'} ${folded.sources ? 'lg:w-13' : 'lg:w-[17rem]'}`}>
            <SourcesPanel
              files={files}
              uploading={uploading}
              selectedFileIds={selectedFileIds}
              slim={Boolean(folded.sources) && !sheet}
              onFold={() => { setSheet(false); fold('sources', !folded.sources); }}
              onClose={() => setSheet(false)}
              onPick={pick}
              onDeleteFile={deleteFile}
              onToggleFile={(fileId) => setSelectedFileIds((ids) => (ids.includes(fileId) ? ids.filter((x) => x !== fileId) : [...ids, fileId]))}
            />
          </aside>

          <MainContent
            ref={chat}
            notebookId={id}
            user={user}
            files={files}
            file={file}
            notes={notes}
            plan={notebook.customPrompt ?? ''}
            onPlan={(customPrompt) => setNotebook((now) => ({ ...now, customPrompt }))}
            selectedFileIds={selectedFileIds}
            uploading={uploading}
            generating={generating}
            voice={voice}
            board={board}
            onVoice={setVoice}
            onPick={pick}
            onSources={showSources}
            onStudy={(...args) => { setVoice(false); study(...args); }}
            onNotes={openNotes}
            practice={practice}
            onPractice={openPractice}
            onSaveAnswer={saveAnswer}
            doubted={panel?.type === 'doubt' && panel.quote ? panel.key : null}
            clearing={clearing}
            onDoubt={openDoubt}
            onCite={setCitation}
          />

          <aside
            aria-label={voice ? 'Voice' : 'Study'}
            style={{ '--panel': voice ? `max(23rem, min(${Math.max(panelWidth, 720)}px, 100vw - 44rem))` : `max(19rem, min(${panelWidth}px, 100vw - 46rem))` }}
            className={`${CARD} has-[.study-full]:z-50 ${isResizing ? 'lg:transition-none' : ''} ${panel || voice ? 'lg:w-(--panel)' : `max-lg:hidden ${folded.study ? 'lg:w-13' : 'lg:w-[19rem]'}`}`}
          >
            {voice ? <div ref={setBoard} className="absolute inset-0" /> : panel ? (
              <>
                <div onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }} className="absolute inset-y-6 left-0 z-20 hidden w-1.5 cursor-col-resize lg:block" />
                <SidePanel panel={panel} notebookId={id} files={files} fileIds={selectedFileIds} practice={practice} writer={writer} onPractice={refreshPractice} onPlan={(plan) => setPractice((now) => ({ ...now, plan }))} onOpen={openPractice} onDeleteMock={deleteMock} onMistakes={saveMistakes} onDeleteDoubt={deleteDoubt} onBusy={setClearing} notes={notes} noteActions={noteActions} generating={generating} onCite={setCitation} onAsk={ask} onGenerate={generate} onDelete={deleteContent} onClose={closePanel} />
              </>
            ) : <StudyTools files={files} file={file} notes={notes} practice={practice} onPractice={openPractice} onNotes={openNotes} generating={generating} slim={Boolean(folded.study)} onFold={() => fold('study', !folded.study)} onStudy={study} />}
          </aside>
        </div>
      </div>
    </MotionConfig>
  );
}
