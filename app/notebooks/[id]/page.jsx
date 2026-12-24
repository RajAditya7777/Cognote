'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FileText, LayoutGrid, MessageCircle, X } from 'lucide-react';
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
  ['studio', 'Studio', LayoutGrid],
];

export default function NotebookPage() {
  const { id } = useParams();
  const [user, setUser] = useState(null);
  const [notebook, setNotebook] = useState(null);
  const [files, setFiles] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [selectedFileIds, setSelectedFileIds] = useState([]);
  const [uploading, setUploading] = useState(false);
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

  const upload = async (file) => {
    setUploading(true);
    await attempt(async () => {
      const text = await extractPdfText(file);
      await api(`/notebooks/${id}/sources`, { method: 'POST', body: { filename: file.name, text } });
      await refresh();
    });
    setUploading(false);
  };

  const generate = async (type) => {
    if (!files.length) return setError('Add a source first');
    setGenerating(type);
    await attempt(async () => {
      const { fileId } = await api(`/notebooks/${id}/generate`, {
        method: 'POST',
        body: { type, fileIds: selectedFileIds },
      });
      await refresh();
      openPanel(type, fileId);
    });
    setGenerating(null);
  };

  const deleteFile = (fileId) =>
    attempt(async () => {
      await api(`/files/${fileId}`, { method: 'DELETE' });
      setSelectedFileIds((ids) => ids.filter((x) => x !== fileId));
      setPanel((p) => (p?.fileId === fileId ? null : p));
      await refresh();
    });

  const deleteContent = (type, fileId) =>
    attempt(async () => {
      await api(`/files/${fileId}/${type}`, { method: 'DELETE' });
      setPanel(null);
      await refresh();
    });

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
    <div className="h-dvh flex flex-col bg-void overflow-hidden font-sans">
      {citation && <PassageDialog key={citation.chunkId} citation={citation} onClose={() => setCitation(null)} />}
      <DashboardHeader user={user} notebook={notebook} onRename={rename} />
      {error && (
        <div role="alert" className="flex items-center justify-between px-4 py-2 bg-red-500/10 border-b border-red-500/20 text-red-300 text-sm">
          {error}
          <button onClick={() => setError('')} aria-label="Dismiss"><X className="w-4 h-4" /></button>
        </div>
      )}
      <div className="flex-1 flex overflow-hidden">
        <SidebarLeft
          className={tab === 'sources' ? 'flex' : 'hidden lg:flex'}
          files={files}
          uploading={uploading}
          onUpload={upload}
          onDeleteFile={deleteFile}
          selectedFileIds={selectedFileIds}
          onToggleFile={(fileId) =>
            setSelectedFileIds((ids) => (ids.includes(fileId) ? ids.filter((x) => x !== fileId) : [...ids, fileId]))
          }
        />
        <div className={`flex-1 min-w-0 overflow-hidden ${tab === 'chat' ? 'flex' : 'hidden lg:flex'}`}>
          <MainContent
            notebookId={id}
            files={files}
            selectedFileIds={selectedFileIds}
            uploading={uploading}
            onUpload={upload}
            onCite={setCitation}
          />
        </div>
        <div
          className={`hidden w-1 bg-white/10 hover:bg-glow cursor-col-resize transition-colors z-20 lg:flex items-center justify-center group ${isResizing ? 'bg-glow' : ''}`}
          onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }}
        >
          <div className="h-8 w-1 bg-white/20 rounded-full group-hover:bg-white/50" />
        </div>
        <div style={{ '--studio': `${sidebarWidth}px` }} className={`w-full shrink-0 flex-col h-full bg-void border-line lg:w-(--studio) lg:border-l ${tab === 'studio' ? 'flex' : 'hidden lg:flex'}`}>
          <SidebarRight
            files={files}
            selectedFileIds={selectedFileIds}
            generating={generating}
            panel={panel}
            onGenerate={generate}
            onOpen={openPanel}
            onClose={() => setPanel(null)}
            onDelete={deleteContent}
          />
        </div>
      </div>
      <nav aria-label="Notebook sections" className="grid shrink-0 grid-cols-3 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] lg:hidden">
        {TABS.map(([key, label, Icon]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            aria-current={tab === key ? 'page' : undefined}
            className={`grid h-16 place-content-center justify-items-center gap-1 text-xs ${tab === key ? 'text-lilac' : 'text-white/55'}`}
          >
            <Icon className="size-5" />{label}
          </button>
        ))}
      </nav>
    </div>
  );
}
