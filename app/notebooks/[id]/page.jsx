'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { X } from 'lucide-react';
import { api } from '@/lib/client-api';
import { extractPdfText } from '@/lib/pdf';
import DashboardHeader from './_components/DashboardHeader';
import SidebarLeft from './_components/SidebarLeft';
import SidebarRight from './_components/SidebarRight';
import MainContent from './_components/MainContent';
import PassageDialog from './_components/PassageDialog';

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
      <div className="min-h-screen bg-black flex flex-col items-center justify-center gap-4 text-white">
        <p className="text-xl">{loadError || 'Loading...'}</p>
        {loadError && <Link href="/notebooks" className="underline text-white/70">Back to notebooks</Link>}
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-black overflow-hidden font-sans">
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
          files={files}
          uploading={uploading}
          onUpload={upload}
          onDeleteFile={deleteFile}
          selectedFileIds={selectedFileIds}
          onToggleFile={(fileId) =>
            setSelectedFileIds((ids) => (ids.includes(fileId) ? ids.filter((x) => x !== fileId) : [...ids, fileId]))
          }
        />
        <div className="flex-1 flex min-w-0 overflow-hidden">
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
          className={`w-1 bg-white/10 hover:bg-blue-500 cursor-col-resize transition-colors z-50 flex items-center justify-center group ${isResizing ? 'bg-blue-500' : ''}`}
          onMouseDown={(e) => { e.preventDefault(); setIsResizing(true); }}
        >
          <div className="h-8 w-1 bg-white/20 rounded-full group-hover:bg-white/50" />
        </div>
        <div style={{ width: sidebarWidth }} className="shrink-0 flex flex-col h-full bg-black border-l border-white/10">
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
    </div>
  );
}
