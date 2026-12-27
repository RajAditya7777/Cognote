import { useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import AccountMenu from '@/components/account/AccountMenu';
import { KeysButton } from '@/components/keys/KeysProvider';

export default function DashboardHeader({ user, notebook, onRename }) {
  const [draft, setDraft] = useState(null); // null while not editing

  const save = () => {
    const title = draft?.trim();
    setDraft(null);
    if (title && title !== notebook.title) onRename(title);
  };

  return (
    <header className="relative z-30 flex h-14 shrink-0 touch-flat:h-12 items-center justify-between gap-4 px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-1">
        <Link href="/notebooks" aria-label="All notebooks" title="All notebooks" className="group grid size-10 shrink-0 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/6 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac">
          <ChevronLeft className="size-5 transition-transform duration-300 group-hover:-translate-x-0.5" />
        </Link>
        {draft !== null ? (
          <input
            type="text"
            aria-label="Notebook title"
            value={draft}
            maxLength={200}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={save}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
              if (e.key === 'Escape') setDraft(null);
            }}
            autoFocus
            className="w-full max-w-80 rounded-lg bg-white/6 px-2 py-1 text-[15px] font-medium text-white outline-none"
          />
        ) : (
          <h1 className="min-w-0">
            <button type="button" onClick={() => setDraft(notebook.title)} title="Rename" className="block max-w-full cursor-text truncate rounded-lg px-2 py-1 touch:py-2 text-[15px] font-medium text-white transition-colors hover:bg-white/6 focus-visible:outline-2 focus-visible:outline-lilac">
              {notebook.title}
            </button>
          </h1>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2"><KeysButton />{user && <AccountMenu user={user} />}</div>
    </header>
  );
}
