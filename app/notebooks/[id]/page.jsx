'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FileText, LayoutGrid, MessageCircle, X } from 'lucide-react';
import DeleteDialog from '@/components/ui/DeleteDialog';
import { api } from '@/lib/client-api';
import { extractPdfText } from '@/lib/pdf';
import DashboardHeader from './_components/DashboardHeader';
import SidebarLeft from './_components/SidebarLeft';
import SidebarRight from './_components/SidebarRight';
import MainContent from './_components/MainContent';
import PassageDialog from './_components/PassageDialog';

const TABS = [
  ['sources', 'Sources', FileText],
  ['chat', 'Chat', MessageCircle],
  ['studio', 'Study', LayoutGrid],
];

export default function NotebookPage() {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [notebook, setNotebook] = useState(null);
  const [files, setFiles] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [selectedFileIds, setSelectedFileIds] = useState([]);
  const [uploading, setUploading] = useState(null); // name of the PDF being read
  const [dropping, setDropping] = useState(false);
  const [doomed, setDoomed] = useState(null); // what the delete dialog is about
  const picker = useRef(null);
  const [generating, setGenerating] = useState(null); // 'quiz' | 'flashcards' | 'summary'
  const [panel, setPanel] = useState(null); // { type, fileId }
  const [citation, setCitation] = useState(null);
  const [sidebarWidth, setSidebarWidth] = useState(320);
  const [tab, setTab] = useState('chat'); // on small screens, one column shows at a time
  const [isResizing, setIsResizing] = useState(false);

  const refresh = useCallback(
    () =>
      api(`/notebooks/${id}`).then((data) => {
        setNotebook(data.notebook);
        setFiles(data.files);
      }),
    [id],
  );

  useEffect(() => {
    Promise.all([refresh(), api('/me').then(setUser)]).catch((e) => setLoadError(e.message));
  }, [refresh]);

  useEffect(() => {
    if (!isResizing) return;
    const resize = (e) => setSidebarWidth(Math.min(800, Math.max(250, window.innerWidth - e.clientX)));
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

  const openPanel = (type, fileId) => {
    setPanel({ type, fileId });
    setSidebarWidth((width) => (width < 400 ? 500 : width));
  };

  const closePanel = () => {
    setPanel(null);
    setSidebarWidth((width) => (width === 500 ? 320 : width));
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
    await attempt(async () => {
      const { fileId, made } = await api(`/notebooks/${id}/generate`, {
        method: 'POST',
        body: { type, fileIds: selectedFileIds, count },
      });
      await refresh();
      openPanel(type, fileId);
      if (made < count) setError(`Made ${made} of ${count} questions. A longer source, or another try in a minute, gives more.`);
    });
    setGenerating(null);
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
        await refresh();
      },
    });

  const deleteContent = (type, fileId) =>
    setDoomed({
      title: `Delete ${type === 'flashcards' ? 'these flashcards' : `this ${type}`}?`,
      text: 'You can always create new ones from the same source.',
      run: async () => {
        await api(`/files/${fileId}/${type}`, { method: 'DELETE' });
        closePanel();
        await refresh();
      },
    });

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

  if (!notebook) {
    return (
      <div data-loading={loadError ? undefined : ''} className="min-h-screen bg-void flex flex-col items-center justify-center gap-4 text-white">
        {loadError ? <p className="text-xl">{loadError}</p> : <><span className="ring-light is-lit relative size-20 rounded-full" /><p role="status" className="sr-only">Loading</p></>}
        {loadError && <Link href="/notebooks" className="underline text-white/70">Back to notebooks</Link>}
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div {...drag} className="relative flex h-dvh flex-col overflow-hidden bg-void text-white">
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
        {dropping && (
          <div className="pointer-events-none absolute inset-0 z-40 grid place-items-center bg-void/80 backdrop-blur-sm">
            <span className="ring-light is-lit relative grid size-52 place-items-center rounded-full text-lg font-medium">Drop your PDF</span>
          </div>
        )}

        <DashboardHeader user={user} notebook={notebook} onRename={rename} />
        {error && (
          <div role="alert" className="panel-in absolute left-1/2 top-2.5 z-40 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-full border border-red-300/20 bg-[#1c0a18] py-2 pl-5 pr-2 text-sm text-red-200 shadow-xl shadow-black/40">
            {error}
            <button type="button" onClick={() => setError('')} aria-label="Dismiss" className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-white/8"><X className="size-4" /></button>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <SidebarLeft
            className={tab === 'sources' ? 'flex' : 'hidden lg:flex'}
            files={files}
            uploading={uploading}
            onPick={pick}
            onDeleteFile={deleteFile}
            selectedFileIds={selectedFileIds}
            onToggleFile={(fileId) =>
              setSelectedFileIds((ids) => (ids.includes(fileId) ? ids.filter((x) => x !== fileId) : [...ids, fileId]))
            }
          />
          <div className={`min-w-0 flex-1 ${tab === 'chat' ? 'flex' : 'hidden lg:flex'}`}>
            <MainContent notebookId={id} files={files} selectedFileIds={selectedFileIds} uploading={uploading} onPick={pick} onCite={setCitation} />
          </div>
          <div
            onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }}
            className="group relative z-20 hidden w-2 shrink-0 cursor-col-resize lg:block"
          >
            <span className={`absolute inset-y-10 left-1/2 w-px bg-gradient-to-b from-transparent via-lilac to-transparent transition-opacity duration-500 ${isResizing ? 'opacity-90' : 'opacity-0 group-hover:opacity-60'}`} />
          </div>
          <aside
            aria-label="Study"
            style={{ '--studio': `${sidebarWidth}px` }}
            className={`relative w-full shrink-0 flex-col lg:w-(--studio) ${isResizing ? '' : 'transition-[width] duration-500 ease-[cubic-bezier(0.2,0.7,0.2,1)]'} ${tab === 'studio' ? 'flex' : 'hidden lg:flex'}`}
          >
            <SidebarRight
              files={files}
              selectedFileIds={selectedFileIds}
              generating={generating}
              panel={panel}
              onGenerate={generate}
              onOpen={openPanel}
              onClose={closePanel}
              onDelete={deleteContent}
            />
          </aside>
        </div>

        <nav aria-label="Notebook sections" className="grid shrink-0 grid-cols-3 pb-[env(safe-area-inset-bottom)] lg:hidden">
          {TABS.map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              aria-current={tab === key ? 'page' : undefined}
              className={`grid h-15 cursor-pointer place-content-center justify-items-center gap-1 touch-flat:h-10 touch-flat:grid-flow-col touch-flat:items-center touch-flat:gap-2 text-xs transition-colors duration-300 ${tab === key ? 'text-lilac' : 'text-white/55'}`}
            >
              <Icon className="size-5" strokeWidth={1.7} />{label}
            </button>
          ))}
        </nav>
      </div>
    </MotionConfig>
  );
}
