import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { api } from '@/lib/client-api';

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
      className="m-auto w-full max-w-2xl rounded-2xl border border-white/10 bg-[#1a1a1a] text-white backdrop:bg-black/70"
    >
      <div className="flex max-h-[80vh] flex-col p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="truncate font-medium">{citation.filename}</h2>
            <p className="text-sm text-white/50">Page {citation.page}{data && ` of ${data.pageCount}`}</p>
          </div>
          <button onClick={() => dialogRef.current.close()} aria-label="Close" className="p-1 text-white/60 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto whitespace-pre-wrap break-words text-sm leading-relaxed text-white/60">
          {error || (!data && 'Loading...')}
          {data && (
            <>
              {data.before}
              <mark ref={markRef} className="rounded bg-blue-500/25 text-white">{data.passage}</mark>
              {data.after}
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
