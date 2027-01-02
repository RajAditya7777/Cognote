import { useEffect, useRef, useState } from 'react';
import { api } from '@/lib/client-api';

const FIELD = 'field mt-3 resize-none py-3.5 text-base leading-relaxed sm:text-[15px]';

/** The study plan of this notebook, which the chat also fills in by itself, and the answer style of the account. */
export default function ChatSettings({ notebookId, plan, style, onPlan, onStyle, onClose }) {
  const ref = useRef(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    ref.current.showModal();
  }, []);

  const save = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [newPlan, newStyle] = [form.get('plan').trim(), form.get('style').trim()];
    setSaving(true);
    setError('');
    try {
      if (newStyle !== style) {
        await api('/me', { method: 'PATCH', body: { customPrompt: newStyle } });
        onStyle(newStyle);
      }
      if (newPlan !== plan) {
        await api(`/notebooks/${notebookId}`, { method: 'PATCH', body: { customPrompt: newPlan } });
        onPlan(newPlan);
      }
      ref.current.close();
    } catch (e) {
      setError(e.message);
      setSaving(false);
    }
  };

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && ref.current.close()} aria-labelledby="style-title" className="panel-in m-auto w-[min(30rem,calc(100vw-2rem))] rounded-3xl border border-line bg-panel p-0 text-white backdrop:bg-void/75 backdrop:backdrop-blur-sm">
      <form onSubmit={save} className="p-7">
        <h2 id="style-title" className="text-xl font-medium">How should Cognote teach you?</h2>
        <label htmlFor="plan" className="mt-6 block text-[15px] font-medium">Study plan</label>
        <p id="plan-note" className="mt-1 text-sm leading-relaxed text-white/60">For this notebook. Tell it to the chat and it is written down here.</p>
        <textarea id="plan" name="plan" defaultValue={plan} maxLength={2000} rows={4} aria-describedby="plan-note" placeholder="Exam on Monday, 10-mark questions. Skip chapter 2." className={FIELD} />
        <label htmlFor="style" className="mt-6 block text-[15px] font-medium">Answer style</label>
        <p id="style-note" className="mt-1 text-sm leading-relaxed text-white/60">For all your notebooks.</p>
        <textarea id="style" name="style" defaultValue={style} maxLength={2000} rows={3} aria-describedby="style-note" placeholder="Explain in Hinglish, with everyday examples." className={FIELD} />
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={() => ref.current.close()} className="h-11 cursor-pointer rounded-full px-5 text-sm text-white/80 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">Cancel</button>
          <button type="submit" disabled={saving} className="btn-light h-11 px-6 text-sm">Save</button>
        </div>
      </form>
    </dialog>
  );
}
