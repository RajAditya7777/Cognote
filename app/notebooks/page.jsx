'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { Plus, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import AccountMenu from '@/components/account/AccountMenu';
import Logo from '@/components/brand/Logo';
import { KeysButton, useKeys } from '@/components/keys/KeysProvider';
import Planet from '@/components/space/Planet';
import DeleteDialog from '@/components/ui/DeleteDialog';
import Starfield from '@/components/space/Starfield';
import { dive } from '@/components/space/dive';
import { api, preloadNotebook } from '@/lib/client-api';

const EASE = [0.2, 0.7, 0.2, 1];
let lastSeen = null; // the list as it was, to show at once on coming back

function ago(value) {
  const hours = Math.floor((Date.now() - new Date(value)) / 3_600_000);
  if (hours < 1) return 'Just now';
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  return days < 7 ? `${days} days ago` : new Date(value).toLocaleDateString();
}

const sources = (n) => (n ? `${n} source${n === 1 ? '' : 's'}` : 'No sources yet');

/** Opens a notebook by flying into its planet, while it loads. New tabs and similar clicks stay ordinary links. */
function flyIn(event, id, href) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  preloadNotebook(id);
  const planet = event.currentTarget.closest('[data-planet]')?.querySelector('canvas');
  if (planet) dive(planet, href);
}

function DeleteButton({ notebook, onClick, className = '' }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Delete ${notebook.title}`}
      className={`grid size-10 cursor-pointer place-items-center rounded-full text-white/55 transition hover:bg-red-500/15 hover:text-red-300 focus-visible:outline-2 focus-visible:outline-lilac ${className}`}
    >
      <Trash2 className="size-4" />
    </button>
  );
}

function Latest({ notebook, creating, onCreate, onDelete }) {
  const href = `/notebooks/${notebook.id}`;
  const count = notebook._count.files;
  return (
    <section data-planet aria-label="Latest notebook" className="relative mx-auto grid max-w-[1136px] grid-cols-[minmax(0,1fr)] items-center touch-flat:grid-cols-2 lg:min-h-[640px] lg:grid-cols-[1fr_1.12fr]">
      <div className="relative z-10 order-2 -mt-6 text-center touch-flat:order-1 touch-flat:mt-0 touch-flat:text-left lg:order-1 lg:mt-0 lg:text-left">
        <p className="hero-in text-sm text-lilac [animation-delay:0.5s]">Pick up where you stopped</p>
        <h2 className="hero-in mt-3 line-clamp-3 break-words pb-1 text-[clamp(2.2rem,5vw,4.1rem)] font-medium leading-[1.06] tracking-[-0.03em] [animation-delay:0.6s]">{notebook.title}</h2>
        <p className="hero-in mt-5 text-white/65 [animation-delay:0.7s]">
          {count ? `${sources(count)} in orbit` : 'Add a PDF and it gets its first moon'} <span aria-hidden="true" className="px-1.5 text-white/30">/</span> {ago(notebook.updatedAt)}
        </p>
        <div className="hero-in mt-9 flex flex-wrap items-center justify-center gap-2 [animation-delay:0.8s] touch-flat:mt-5 touch-flat:justify-start sm:gap-3 lg:justify-start">
          <Link href={href} onClick={(e) => flyIn(e, notebook.id, href)} className="btn-light h-14 px-6 sm:px-10">Open notebook</Link>
          <button type="button" onClick={onCreate} disabled={creating} className="flex h-14 cursor-pointer items-center gap-2 rounded-full border border-line px-5 text-white/85 sm:px-7 transition-colors hover:border-lilac/50 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-lilac disabled:opacity-60">
            <Plus className="size-4" />New
          </button>
          <DeleteButton notebook={notebook} onClick={onDelete} />
        </div>
      </div>
      <motion.div
        initial={{ opacity: 0, y: 90, scale: 0.86 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1.8, ease: EASE }}
        className="order-1 ml-[calc(50%-min(59vw,220px))] w-[min(118vw,440px)] touch-flat:order-2 touch-flat:mx-auto touch-flat:w-[min(100%,78svh)] lg:order-2 lg:-mr-24 lg:ml-0 lg:w-[740px] lg:max-w-[58vw]"
      >
        <Planet id={notebook.id} moons={count} delay={0.35} spinnable className="w-full" />
      </motion.div>
    </section>
  );
}

function Orbiting({ notebook, index, onDelete }) {
  const href = `/notebooks/${notebook.id}`;
  return (
    <motion.li
      layout="position"
      data-planet
      initial={{ opacity: 0, y: 40 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '60px' }}
      exit={{ opacity: 0, scale: 0.2, filter: 'blur(8px)' }}
      transition={{ duration: 0.8, ease: EASE, delay: Math.min(index, 7) * 0.07, layout: { duration: 0.6, ease: EASE } }}
      className="group relative text-center"
    >
      <div className="transition-transform duration-700 ease-[cubic-bezier(0.2,0.7,0.2,1)] group-focus-within:scale-[1.07] group-hover:scale-[1.07]">
        <Planet id={notebook.id} moons={notebook._count.files} delay={0.2 + Math.min(index, 7) * 0.12} className="w-full" />
      </div>
      <h3 className="-mt-3 line-clamp-2 break-words px-2 text-[17px] font-medium transition-colors group-hover:text-lilac">
        <Link href={href} onClick={(e) => flyIn(e, notebook.id, href)} className="outline-none after:absolute after:inset-0 after:rounded-3xl focus-visible:after:outline-2 focus-visible:after:outline-lilac">{notebook.title}</Link>
      </h3>
      <p className="mt-1 text-[13px] text-white/55">{sources(notebook._count.files)}</p>
      <p className="text-[13px] text-white/55">{ago(notebook.updatedAt)}</p>
      <DeleteButton notebook={notebook} onClick={onDelete} className="absolute right-0 top-0 z-10 opacity-0 focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100" />
    </motion.li>
  );
}

/** An unlit ring that lights up, like the one that opens the landing page. */
function NewRing({ creating, onCreate, large = false }) {
  return (
    <button type="button" onClick={onCreate} disabled={creating} className="group/ring w-full cursor-pointer text-center outline-none">
      <span className="grid aspect-square w-full place-items-center">
        <span data-ring className={`ring-light relative grid aspect-square w-[56%] place-items-center rounded-full ${creating ? 'is-lit' : ''}`}>
          <Plus className={`${large ? 'size-9' : 'size-6'} text-white/75 transition duration-500 group-hover/ring:rotate-90 group-hover/ring:text-white`} />
        </span>
      </span>
      <span className="-mt-3 block text-[17px] font-medium text-white/80 transition-colors group-hover/ring:text-white group-focus-visible/ring:text-lilac">{creating ? 'Creating…' : large ? 'Create your first notebook' : 'New notebook'}</span>
    </button>
  );
}

export default function NotebooksPage() {
  const router = useRouter();
  const { user, saves, show } = useKeys();
  const [locked, setLocked] = useState(false); // no working database to load from
  const [notebooks, setNotebooks] = useState(lastSeen); // null until loaded
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [creating, setCreating] = useState(false);
  const [doomed, setDoomed] = useState(null); // the notebook the delete dialog is about

  useEffect(() => {
    api('/notebooks')
      .then((list) => { setNotebooks(list); setLocked(false); setError(''); })
      .catch((e) => (e.key ? setLocked(true) : setError(e.message)));
  }, [saves]);
  useEffect(() => { lastSeen = notebooks; }, [notebooks]);

  const create = async (event) => {
    const button = event.currentTarget;
    setError('');
    setCreating(true);
    try {
      const { id } = await api('/notebooks', { method: 'POST' });
      const href = `/notebooks/${id}`;
      preloadNotebook(id);
      dive(button.querySelector('[data-ring]') ?? button, href);
      router.push(href);
    } catch (e) {
      setError(e.message);
      setCreating(false);
    }
  };

  const remove = async () => {
    await api(`/notebooks/${doomed.id}`, { method: 'DELETE' });
    setNotebooks((list) => list.filter((n) => n.id !== doomed.id));
    setDoomed(null);
  };

  const [latest, ...others] = notebooks ?? [];
  const wanted = query.trim().toLowerCase();
  // A search looks through everything, including the big one at the top.
  const shown = wanted ? notebooks.filter((n) => n.title.toLowerCase().includes(wanted)) : others;

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-svh overflow-x-clip bg-void text-white">
        <div aria-hidden="true" className="pointer-events-none fixed inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_72%_18%,rgb(50_24_200/0.34),transparent_70%),radial-gradient(60%_50%_at_10%_100%,rgb(110_40_210/0.16),transparent_70%)]" />
          <Starfield className="absolute inset-0 size-full" />
        </div>

        <header className="nav-in sticky top-4 z-30 px-4 [animation-delay:0.1s] sm:top-6">
          <div className="mx-auto flex h-[60px] max-w-[1136px] items-center justify-between rounded-full border border-white/5 bg-[rgb(8_6_20/0.62)] pl-6 pr-2.5 backdrop-blur-xl">
            <Link href="/" aria-label="Cognote home"><Logo className="text-[15px]" /></Link>
            <div className="flex items-center gap-2"><KeysButton />{user && <AccountMenu user={user} />}</div>
          </div>
        </header>

        <main className="relative px-5 pb-28 pt-10 sm:px-8">
          <h1 className="sr-only">My notebooks</h1>
          {error && <p role="alert" className="mx-auto mb-6 max-w-[1136px] rounded-2xl bg-red-500/12 px-5 py-3 text-sm text-red-300">{error}</p>}

          {locked && !notebooks && (
            <section className="hero-in mx-auto flex min-h-[72svh] max-w-md flex-col items-center justify-center text-center">
              <h2 className="text-balance text-[clamp(2rem,5vw,3rem)] font-medium leading-[1.1] tracking-[-0.03em]">Connect your keys to begin</h2>
              <p className="mt-5 leading-relaxed text-white/65">Cognote runs on your own free Groq, Gemini and Neon accounts. Each one comes with a short guide.</p>
              <button type="button" onClick={() => show()} className="btn-light mt-9 h-14 px-10">Connect keys</button>
            </section>
          )}

          {!notebooks && !error && !locked && (
            <div role="status" className="grid min-h-[70svh] place-items-center">
              <span className="ring-light is-lit relative size-24 rounded-full" />
              <span className="sr-only">Loading your notebooks</span>
            </div>
          )}

          {notebooks?.length === 0 && (
            <section className="hero-in mx-auto flex min-h-[72svh] max-w-md flex-col items-center justify-center text-center">
              <NewRing large creating={creating} onCreate={create} />
              <p className="mt-3 max-w-xs leading-relaxed text-white/60">Each notebook becomes its own planet. Every PDF you add becomes a moon.</p>
            </section>
          )}

          {latest && <Latest key={latest.id} notebook={latest} creating={creating} onCreate={create} onDelete={() => setDoomed(latest)} />}

          {others.length > 0 && (
            <section aria-labelledby="more" className="mx-auto mt-16 max-w-[1136px] lg:mt-10">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 id="more" className="text-2xl font-medium tracking-[-0.02em]">{wanted ? 'Search results' : 'More notebooks'}</h2>
                <label className="relative block w-full sm:w-72">
                  <span className="sr-only">Search notebooks</span>
                  <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-white/55" />
                  <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notebooks" className="h-11 w-full rounded-full border border-line bg-white/5 pl-11 pr-4 text-base outline-none transition-colors placeholder:text-white/50 focus:border-glow sm:text-sm touch:text-base" />
                </label>
              </div>
              <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 lg:grid-cols-4 lg:gap-x-8 lg:[&>li:nth-child(even)]:top-9">
                <AnimatePresence mode="popLayout">
                  {!wanted && (
                    <motion.li key="new" layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="relative">
                      <NewRing creating={creating} onCreate={create} />
                    </motion.li>
                  )}
                  {shown.map((n, i) => <Orbiting key={n.id} notebook={n} index={i} onDelete={() => setDoomed(n)} />)}
                </AnimatePresence>
              </ul>
              {wanted && !shown.length && <p className="py-16 text-center text-white/60">No notebook is called “{query.trim()}”.</p>}
            </section>
          )}
        </main>
        {doomed && <DeleteDialog title={`Delete “${doomed.title}”?`} text="Its sources, chats and study material go with it. This cannot be undone." onDelete={remove} onClose={() => setDoomed(null)} />}
      </div>
    </MotionConfig>
  );
}
