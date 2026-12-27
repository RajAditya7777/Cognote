import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import { api } from '@/lib/client-api';
import { GUIDES } from './guides';
import './keys.css';

const LINK = 'cursor-pointer rounded text-sm text-white/55 outline-none transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lilac disabled:opacity-50';

/** One key: an input while it is needed, and the end of the saved key once it works. */
function Field({ guide, saved: { state, hint }, changing, busy, checking, error, onChanging, onRemove }) {
  const { kind, field, placeholder, steps, note, link: [url, label] } = guide;
  const [helping, setHelping] = useState(false);
  const [sure, setSure] = useState(false);
  const pasting = changing || state !== 'ok';
  const message = error || (state === 'refused' && 'This key has expired. Paste a new one.');

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-4">
        <label htmlFor={`key-${kind}`} className="text-[15px] text-white/90">{field}</label>
        {pasting
          ? <button type="button" aria-expanded={helping} aria-label={`How to get your ${field}`} onClick={() => setHelping(!helping)} className={LINK}>{helping ? 'Hide steps' : 'How to get it'}</button>
          : <button type="button" disabled={busy} aria-label={`Change your ${field}`} onClick={() => { setSure(false); onChanging(true); }} className={LINK}>Change</button>}
      </div>

      {pasting
        ? <input id={`key-${kind}`} name={kind} type="password" placeholder={placeholder} aria-invalid={Boolean(error)} aria-describedby={message ? `key-${kind}-message` : undefined} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={2000} data-1p-ignore data-lpignore="true" readOnly={busy} className="field h-12 border-line bg-panel-high/50 text-base" />
        : <output id={`key-${kind}`} className="flex h-12 items-center justify-between gap-4 rounded-xl border border-line px-4 text-[15px]"><span className="truncate text-white/60">{hint}</span><span className="shrink-0 text-lilac">Connected</span></output>}

      {message && <p id={`key-${kind}-message`} role="alert" className={`mt-2 text-pretty text-sm leading-relaxed ${error ? 'text-red-300' : 'text-amber-200'}`}>{message}</p>}
      {checking && kind === 'database' && <p role="status" className="mt-2 text-sm text-white/55">Setting up your database. This can take a minute.</p>}

      {changing && state === 'ok' && (
        <div className="mt-3 flex items-center gap-5">
          <button type="button" disabled={busy} onClick={() => onChanging(false)} className={LINK}>Cancel</button>
          <button type="button" disabled={busy} onClick={() => (sure ? onRemove() : setSure(true))} className={`${LINK} ${sure ? '!text-red-300' : ''}`}>{sure ? 'Press again to remove' : 'Remove'}</button>
        </div>
      )}
      {changing && kind === 'database' && <p className="mt-2 text-sm leading-relaxed text-white/55">Your notebooks stay in the current database. A different one starts empty.</p>}

      {pasting && helping && (
        <div className="panel-in mt-4 text-sm leading-relaxed text-white/65">
          <ol className="list-decimal space-y-1.5 pl-5 marker:text-white/40">{steps.map((step) => <li key={step} className="pl-1">{step}</li>)}</ol>
          {note && <p className="mt-2.5 text-white/50">{note}</p>}
          <a href={url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 rounded text-lilac outline-none transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lilac">{label}<ArrowUpRight className="size-4" /></a>
        </div>
      )}
    </div>
  );
}

/** Three fields and one button. Everything that was pasted is checked and saved in one go. */
export default function KeysDialog({ states, start, onChange, onClose }) {
  const dialog = useRef(null);
  const form = useRef(null);
  const [changing, setChanging] = useState({}); // connected keys that are being replaced
  const [errors, setErrors] = useState({});
  const [checking, setChecking] = useState(null); // the key that is being saved or removed
  const [closing, setClosing] = useState(false);
  const pasting = GUIDES.some(({ kind }) => changing[kind] || states[kind].state !== 'ok');

  useEffect(() => {
    dialog.current.showModal();
    // On a phone this would bring up the keyboard over the popup.
    if (matchMedia('(hover: hover)').matches) (form.current.elements[start] ?? form.current.querySelector('input'))?.focus();
  }, [start]);

  const close = () => {
    setClosing(true);
    setTimeout(() => {
      dialog.current?.close(); // gives the focus back to the button that opened it
      onClose();
    }, 180);
  };

  const change = (kind, on) => {
    setChanging((now) => ({ ...now, [kind]: on }));
    setErrors((now) => ({ ...now, [kind]: '' }));
  };

  const send = async (kind, method, body) => {
    setChecking(kind);
    try {
      onChange(await api('/keys', { method, body: { kind, ...body } }), method === 'PUT');
      change(kind, false);
    } catch (e) {
      setErrors((now) => ({ ...now, [kind]: e.message }));
    }
    setChecking(null);
  };

  const save = async (event) => {
    event.preventDefault();
    if (!pasting) return close();
    const inputs = [...form.current.querySelectorAll('input')];
    const filled = inputs.map(({ name, value }) => [name, value.trim()]).filter(([, value]) => value);
    if (!filled.length) return inputs[0].focus();
    setErrors({});
    for (const [kind, value] of filled) await send(kind, 'PUT', { value });
  };

  return (
    <dialog ref={dialog} data-closing={closing || undefined} onCancel={(e) => { e.preventDefault(); close(); }} onClose={onClose} aria-labelledby="keys-title" className="keys m-auto max-h-[calc(100dvh-2rem)] w-[min(27rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-line bg-panel p-6 text-white sm:p-7">
      <div className="flex items-start justify-between gap-4">
        <h2 id="keys-title" className="text-xl font-medium tracking-tight">Your keys</h2>
        <button type="button" aria-label="Close" onClick={close} className="-mr-2.5 -mt-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-white/50 outline-none transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-lilac"><X className="size-5" /></button>
      </div>
      <p className="text-[15px] leading-relaxed text-white/60">All three are free. They are stored encrypted and used only for you.</p>

      <form ref={form} onSubmit={save} className="mt-7 space-y-6">
        {GUIDES.map((guide) => {
          const { kind } = guide;
          return <Field key={kind} guide={guide} saved={states[kind]} changing={Boolean(changing[kind])} busy={Boolean(checking)} checking={checking === kind} error={errors[kind]} onChanging={(on) => change(kind, on)} onRemove={() => send(kind, 'DELETE')} />;
        })}
        <button type="submit" disabled={Boolean(checking)} className="btn-light h-12 w-full text-[15px]">{checking ? 'Checking' : pasting ? 'Save' : 'Done'}</button>
      </form>
    </dialog>
  );
}
