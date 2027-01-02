'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import AccountMenu from '@/components/account/AccountMenu';
import Logo from '@/components/brand/Logo';
import { api } from '@/lib/client-api';

const LINKS = [
  ['How it works', '#how-it-works'],
  ['Citations', '#citations'],
  ['Study tools', '#study-tools'],
  ['Languages', '#languages'],
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const look = () => api('/visitor').then(setUser).catch(() => {}); // the page is fine without it
    // The browser's Back button can show an old copy of this page, from before signing in or out.
    const back = (event) => event.persisted && look();
    look();
    window.addEventListener('pageshow', back);
    return () => window.removeEventListener('pageshow', back);
  }, []);

  return (
    <header className="nav-in fixed inset-x-0 top-4 z-50 px-4 sm:top-8 touch-flat:top-3">
      <div className="mx-auto max-w-[1136px] rounded-[2rem] border border-white/5 bg-[rgb(8_6_20/0.62)] backdrop-blur-xl">
        <div className="flex h-[60px] items-center justify-between pl-6 pr-2.5">
          <a href="#top" aria-label="Cognote, back to top" className="max-sm:py-2.5"><Logo className="text-[15px] max-[389px]:text-sm" /></a>
          <nav aria-label="Main" className="hidden gap-9 md:flex touch:max-lg:gap-5">
            {LINKS.map(([label, href]) => (
              <a key={href} href={href} className="text-[13px] text-white/85 transition-colors hover:text-lilac">{label}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-5">
            {user ? (
              <>
                <Link href="/notebooks" className="btn-light hidden h-10 px-6 text-[13px] sm:inline-flex">My notebooks</Link>
                <AccountMenu user={user} />
              </>
            ) : (
              <>
                <Link href="/auth" className="hidden text-[13px] text-white/85 hover:text-lilac sm:block">Log in</Link>
                <Link href="/auth?mode=signup" className="btn-light h-10 px-6 text-[13px] max-[389px]:px-4">Start free</Link>
              </>
            )}
            <button
              type="button"
              onClick={() => setOpen(!open)}
              aria-expanded={open}
              aria-label={open ? 'Close menu' : 'Open menu'}
              className="grid size-10 place-items-center rounded-full text-white md:hidden"
            >
              {open ? <X className="size-5" /> : <Menu className="size-5" />}
            </button>
          </div>
        </div>
        {open && (
          <nav aria-label="Mobile" className="flex flex-col px-6 pb-5 md:hidden">
            {(user ? LINKS : [...LINKS, ['Log in', '/auth']]).map(([label, href]) => (
              <a key={href} href={href} onClick={() => setOpen(false)} className="border-t border-white/5 py-3 text-white/85">{label}</a>
            ))}
          </nav>
        )}
      </div>
    </header>
  );
}
