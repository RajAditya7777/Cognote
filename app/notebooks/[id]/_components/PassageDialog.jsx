import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '@/lib/client-api';
import { IconButton } from './parts';

/** Shows the page a citation points to, with the cited passage highlighted. */
export default function PassageDialog({ citation, onClose }) {
  const dialogRef = useRef(null);
  const markRef = useRef(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    dialogRef.current.showModal();
    api(`/passages/${citation.chunkId}`).then(setData).catch((e) => setError(e.message));
  }, [citation.chunkId]);

  useEffect(() => {
    markRef.current?.scrollIntoView({ block: 'center' });
  }, [data]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()}
      aria-label={citation.filename}
      className="panel-in m-auto w-[min(42rem,calc(100vw-2rem))] rounded-3xl border border-line bg-panel p-0 text-white backdrop:bg-void/75 backdrop:backdrop-blur-sm"
    >
      <div className="flex max-h-[80vh] flex-col p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate font-medium">{citation.filename}</h2>
            <p className="text-sm text-white/50">Page {citation.page}{data && ` of ${data.pageCount}`}</p>
          </div>
          <IconButton label="Close" onClick={() => dialogRef.current.close()} className="-mr-2 -mt-1"><X className="size-[18px]" /></IconButton>
        </div>
        <div className="overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-white/60">
          {error || (!data && 'Loading...')}
          {data && (
            <>
              {data.before}
              <mark ref={markRef} className="rounded bg-glow/25 text-white">{data.passage}</mark>
              {data.after}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
