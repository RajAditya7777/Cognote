'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { EASE, IconButton, StudyPanel } from './parts';

const FACE = 'backface-hidden absolute inset-0 flex flex-col items-center overflow-y-auto rounded-3xl border p-7 text-center';

export default function FlashcardPanel({ flashcards, onClose, onDelete }) {
  const [index, setIndex] = useState(0);
  const [way, setWay] = useState(1); // which side the next card comes from
  const [flipped, setFlipped] = useState(false);
  const total = flashcards.length;

  const go = useCallback((step) => {
    setWay(step);
    setFlipped(false);
    setIndex((i) => Math.min(total - 1, Math.max(0, i + step)));
  }, [total]);

  useEffect(() => {
    const press = (e) => {
      // Leave keys alone while the user is typing or using a control.
      if (e.target.closest?.('input, textarea, button, a, dialog, [contenteditable]')) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setFlipped((on) => !on);
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [go]);

  const card = flashcards[index];
  if (!card) return null;

  return (
    <StudyPanel title="Flashcards" onClose={onClose} onDelete={onDelete}>
      <div className="relative grid min-h-0 flex-1 place-items-center">
        <AnimatePresence mode="popLayout" initial={false} custom={way}>
          <motion.div
            key={index}
            custom={way}
            variants={{ from: (w) => ({ opacity: 0, x: w * 50 }), here: { opacity: 1, x: 0 }, gone: (w) => ({ opacity: 0, x: w * -50 }) }}
            initial="from"
            animate="here"
            exit="gone"
            transition={{ duration: 0.4, ease: EASE }}
            className="h-full max-h-[440px] w-full max-w-md [perspective:1400px]"
          >
            <motion.button
              type="button"
              onClick={() => setFlipped(!flipped)}
              aria-label={flipped ? `Answer: ${card.back}` : `Question: ${card.front}. Show the answer`}
              animate={{ rotateY: flipped ? 180 : 0 }}
              transition={{ duration: 0.7, ease: EASE }}
              className="relative block size-full cursor-pointer rounded-3xl outline-none [transform-style:preserve-3d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lilac"
            >
              <span className={`${FACE} border-line bg-panel`}>
                <span className="my-auto text-balance break-words text-2xl font-medium leading-snug tracking-[-0.01em] text-white">{card.front}</span>
                <span className="mt-4 text-[13px] text-white/55">Tap to turn</span>
              </span>
              <span className={`${FACE} border-lilac/25 bg-panel-high [transform:rotateY(180deg)]`}>
                <span className="my-auto text-pretty break-words text-lg leading-relaxed text-white/90">{card.back}</span>
              </span>
            </motion.button>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="mt-5 flex shrink-0 items-center justify-center gap-4">
        <IconButton label="Previous card" onClick={() => go(-1)} disabled={index === 0}><ChevronLeft className="size-5" /></IconButton>
        <span className="min-w-14 text-center text-sm tabular-nums text-white/65">{index + 1} / {total}</span>
        <IconButton label="Next card" onClick={() => go(1)} disabled={index === total - 1}><ChevronRight className="size-5" /></IconButton>
      </div>
    </StudyPanel>
  );
}
