import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client-api';

/** Lets people say how answers should sound. Kept on the account, so it applies to every notebook. */
export default function ChatSettings({ initial, onClose }) {
  const ref = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    ref.current.showModal();
  }, []);

  const save = async (event) => {
    event.preventDefault();
    const customPrompt = new FormData(event.currentTarget).get('customPrompt');
    setSaving(true);
    setError('');
    try {
      await api('/me', { method: 'PATCH', body: { customPrompt } });
      ref.current.close();
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current.close()} aria-labelledby="style-title" className="panel-in m-auto w-[min(30rem,calc(100vw-2rem))] rounded-3xl border border-line bg-panel p-0 text-white backdrop:bg-void/75 backdrop:backdrop-blur-sm">
      <form onSubmit={save} className="p-7">
        <h2 id="style-title" className="text-xl font-medium">How should Cognote answer?</h2>
        <p id="style-note" className="mt-2 text-sm leading-relaxed text-white/65">This applies to chats and study material in all your notebooks.</p>
        <textarea name="customPrompt" defaultValue={initial} maxLength={2000} rows={5} aria-labelledby="style-title" aria-describedby="style-note" placeholder="Keep it short, and give an everyday example." className="field mt-5 resize-none py-3.5 text-base leading-relaxed sm:text-[15px]" />
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => ref.current.close()} className="h-11 cursor-pointer rounded-full px-5 text-sm text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">Cancel</button>
          <button type="submit" disabled={saving} className="btn-light h-11 px-6 text-sm">Save</button>
        </div>
      </form>
    </dialog>
  );
}
