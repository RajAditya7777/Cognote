'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, FileText, Plus, Settings2 } from 'lucide-react';
import Globe from '@/components/space/Globe';

const PAGES = 42;

/** An example of Cognote reading a PDF and then answering from it. */
export default function Phone({ className = '' }) {
  const [step, setStep] = useState(0); // counts up to PAGES while reading, then holds the answer
  const ready = step >= PAGES;

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const id = setTimeout(() => setStep(PAGES), 0);
      return () => clearTimeout(id);
    }
    const id = setTimeout(() => setStep(ready ? 0 : step + 1), ready ? 6500 : 75);
    return () => clearTimeout(id);
  }, [step, ready]);

  return (
    <div
      role="img"
      aria-label="Example: Cognote reads a 42-page biology PDF, then answers a question and cites page 12."
      className={`relative w-[min(340px,84vw)] overflow-hidden rounded-t-[3rem] border border-b-0 border-lilac/45 bg-gradient-to-b from-[#0b0922] to-[#050311] px-5 pt-6 shadow-[0_-10px_80px_rgb(70_50_255/0.25)] ${className}`}
    >
      <div className="flex items-center justify-between">
        <span className="grid size-9 place-items-center rounded-xl bg-white/7 text-white"><Settings2 className="size-4" /></span>
        <span className="font-display text-sm text-white">COGNOTE</span>
        <span className="grid size-9 place-items-center rounded-xl bg-white/7 text-white"><Plus className="size-4" /></span>
      </div>
      <p className="mt-5 text-center text-xs text-white/60">{ready ? 'Ready to answer' : 'Reading pages'}</p>
      <p className="mt-1 text-center font-display text-[26px] tabular-nums text-white">
        {String(Math.min(step, PAGES)).padStart(2, '0')}<span className="text-white/35">/{PAGES}</span>
      </p>
      <p className="mt-1 flex items-center justify-center gap-1.5 text-[13px] text-white"><FileText className="size-3.5 text-lilac" /> Cell biology.pdf</p>

      <div className="relative mt-3 h-[270px]">
        <Globe step={2.6} className="absolute left-1/2 top-0 size-[330px] -translate-x-1/2" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#050311] to-transparent" />
        <AnimatePresence mode="wait">
          {ready ? (
            <motion.div key="answer" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }} className="absolute inset-x-0 bottom-6 space-y-2.5 text-[13px] leading-snug">
              <p className="ml-auto w-fit rounded-2xl rounded-br-md bg-white px-3.5 py-2 text-black">Where is ATP made?</p>
              <p className="w-[92%] rounded-2xl rounded-bl-md border border-lilac/20 bg-[#171238]/95 px-3.5 py-2.5 text-white">
                Mostly in the mitochondria, across the inner membrane.
                <span className="ml-1.5 rounded bg-glow/50 px-1.5 text-[11px]">p. 12</span>
              </p>
            </motion.div>
          ) : (
            <motion.div key="ring" exit={{ opacity: 0, scale: 0.8 }} className="absolute left-1/2 top-[88px] grid size-28 -translate-x-1/2 place-items-center rounded-full bg-[#070416] text-[11px] text-white/80 shadow-[0_0_40px_rgb(120_70_255/0.5)]">
              <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" fill="none">
                <circle cx="50" cy="50" r="46" stroke="#2b1c6b" strokeWidth="6" />
                <circle cx="50" cy="50" r="46" stroke="#9a6bff" strokeWidth="6" strokeLinecap="round" pathLength="100" strokeDasharray={`${(step / PAGES) * 100} 100`} />
              </svg>
              <span className="grid justify-items-center gap-1"><Check className="size-5 text-white" />Reading</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
