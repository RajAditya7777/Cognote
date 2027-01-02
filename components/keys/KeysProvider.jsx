'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { KEY_PROBLEM, api } from '@/lib/client-api';
import { GUIDES } from './guides';
import KeysDialog from './KeysDialog';

const Keys = createContext({ user: null, states: null, saves: 0, show: () => {}, onUser: () => {} });

/** { user, states, saves, show, onUser }. `user` is null until loaded, and `saves` goes up whenever a key was saved, so pages can load again. */
export const useKeys = () => useContext(Keys);

/** Knows the person and the state of their keys, and opens the dialog when one is missing or has expired. */
export default function KeysProvider({ children }) {
  const [user, setUser] = useState(null);
  const [states, setStates] = useState(null);
  const [saves, setSaves] = useState(0);
  const [open, setOpen] = useState(null); // { kind } while the dialog is open
  const [quiet, setQuiet] = useState([]); // expired keys whose notice was closed

  const refresh = useCallback(() => api('/me').then(({ keys, ...person }) => {
    setUser(person);
    setStates(keys);
  }).catch(() => setUser((now) => now ?? {})), []); // the pages also work without a name

  useEffect(() => {
    refresh().then(() => {
      if (!new URLSearchParams(window.location.search).has('keys')) return;
      window.history.replaceState(window.history.state, '', window.location.pathname);
      setOpen({});
    });
    const problem = ({ detail }) => {
      refresh();
      // Something could not be done without this key. Otherwise the notice is enough.
      // Someone new has nothing yet, and starts with the first key.
      // A dialog that is already open stays as it is.
      if (detail.blocked) setOpen((now) => now ?? (detail.kind === 'database' && detail.problem === 'missing' ? {} : { kind: detail.kind }));
    };
    window.addEventListener(KEY_PROBLEM, problem);
    return () => window.removeEventListener(KEY_PROBLEM, problem);
  }, [refresh]);

  const changed = (next, saved) => {
    setStates(next);
    setQuiet([]);
    if (saved) setSaves((n) => n + 1);
  };

  const expired = !open && GUIDES.find(({ kind }) => states?.[kind].state === 'refused' && !quiet.includes(kind));
  return (
    <Keys.Provider value={{ user, states, saves, show: (kind) => setOpen({ kind }), onUser: (change) => setUser((now) => ({ ...now, ...change })) }}>
      {children}
      {expired && (
        <div role="alert" className="panel-in fixed left-1/2 top-[4.75rem] z-50 flex w-max max-w-[calc(100vw-1.5rem)] -translate-x-1/2 items-center gap-1 rounded-full border border-amber-200/20 bg-[#211b12] py-1.5 pl-5 pr-1.5 text-sm text-amber-100 shadow-xl shadow-black/50">
          <span className="mr-2">Your {expired.field} has expired.</span>
          <button type="button" onClick={() => setOpen({ kind: expired.kind })} className="h-9 shrink-0 cursor-pointer rounded-full bg-amber-100 px-4 font-medium text-black outline-none transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Fix it</button>
          <button type="button" aria-label="Dismiss" onClick={() => setQuiet((list) => [...list, expired.kind])} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full transition-colors hover:bg-white/8"><X className="size-4" /></button>
        </div>
      )}
      {open && states && <KeysDialog states={states} start={open.kind} onChange={changed} onClose={() => setOpen(null)} />}
    </Keys.Provider>
  );
}

/** Opens the keys from a page header. A dot shows that one needs attention. */
export function KeysButton() {
  const { states, show } = useKeys();
  const waiting = states && GUIDES.filter(({ kind }) => states[kind].state !== 'ok').length;
  return (
    <button type="button" onClick={() => show()} aria-label={waiting ? `Your keys, ${waiting} to add` : 'Your keys'} className="relative flex h-10 cursor-pointer items-center gap-2 rounded-full border border-white/10 px-4 text-sm text-white/80 outline-none transition-colors hover:border-white/25 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac max-sm:w-10 max-sm:justify-center max-sm:px-0">
      <KeyRound className="size-4" strokeWidth={1.8} />
      <span className="max-sm:hidden">Keys</span>
      {waiting > 0 && <span aria-hidden="true" className="absolute right-0 top-0 size-2.5 rounded-full bg-amber-300 ring-4 ring-ink" />}
    </button>
  );
}
