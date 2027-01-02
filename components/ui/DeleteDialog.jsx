'use client';

import { useEffect, useRef, useState } from 'react';

/** Asks before something is deleted for good. `onDelete` gets what was filled in, and may throw to show an error here. */
export default function DeleteDialog({ title, text, onDelete, onClose, children }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    ref.current.showModal();
  }, []);

  const remove = async (event) => {
    event.preventDefault();
    const filled = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      await onDelete(filled);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current.close()}
      aria-labelledby="delete-title"
      className="hero-in m-auto w-[min(26rem,calc(100vw-2rem))] rounded-3xl border border-line bg-panel p-0 text-white backdrop:bg-void/75 backdrop:backdrop-blur-sm [animation-duration:0.35s]"
    >
      <form onSubmit={remove} className="p-7">
        <h2 id="delete-title" className="break-words text-xl font-medium">{title}</h2>
        <p className="mt-3 text-sm leading-relaxed text-white/70">{text}</p>
        {children}
        {error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}
        <div className="mt-7 flex justify-end gap-3">
          <button type="button" onClick={() => ref.current.close()} className="h-11 cursor-pointer rounded-full px-5 text-sm text-white/80 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">Keep</button>
          <button type="submit" disabled={busy} className="h-11 cursor-pointer rounded-full bg-red-500/90 px-6 text-sm font-medium transition-colors hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-300 disabled:opacity-60">Delete</button>
        </div>
      </form>
    </dialog>
  );
}
