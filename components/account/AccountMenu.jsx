'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { KeyRound, LogOut, NotebookText, User } from 'lucide-react';
import { logout } from '@/lib/client-api';
import Avatar from './Avatar';

const ITEM = 'flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-white/85 transition-colors hover:bg-white/8 hover:text-white focus-visible:bg-white/8 focus-visible:outline-2 focus-visible:outline-lilac disabled:opacity-60';

/** The person's photo; opens a small menu with their account and Log out. */
export default function AccountMenu({ user }) {
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState('');
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event) => {
      if (!root.current?.contains(event.target)) setOpen(false);
    };
    const escape = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const leave = async () => {
    setLeaving(true);
    setError('');
    try {
      await logout();
    } catch (e) {
      setError(e.message);
      setLeaving(false);
    }
  };

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Your account"
        className="grid size-10 cursor-pointer place-items-center rounded-full outline-none ring-lilac/70 transition hover:ring-2 focus-visible:ring-2"
      >
        <Avatar user={user} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-4 w-64 rounded-2xl border border-line bg-panel p-2 shadow-2xl shadow-black/60">
          <div className="mb-1 border-b border-line px-3 pb-3 pt-2">
            {user.name && <p className="truncate text-sm font-medium text-white">{user.name}</p>}
            <p className="truncate text-xs text-white/60">{user.email}</p>
          </div>
          <Link href="/notebooks" className={ITEM}><NotebookText className="size-4 text-lilac" />My notebooks</Link>
          {/* A full page load, so that it also works from inside the notebooks. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/notebooks?keys" className={ITEM}><KeyRound className="size-4 text-lilac" />Your keys</a>
          <Link href="/profile" className={ITEM}><User className="size-4 text-lilac" />Profile</Link>
          <button type="button" onClick={leave} disabled={leaving} className={ITEM}><LogOut className="size-4 text-lilac" />Log out</button>
          {error && <p role="alert" className="px-3 py-2 text-xs text-red-300">{error}</p>}
        </div>
      )}
    </div>
  );
}
