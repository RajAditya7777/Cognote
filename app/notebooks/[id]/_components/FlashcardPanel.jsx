'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, RotateCcw } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { EASE, StudyPanel } from './parts';

// Forward: the top card slides away and the next one rises from the deck. Back is the reverse.
const AWAY = { opacity: 0, x: '-60%', y: 0, rotate: -7, scale: 1, zIndex: 2 };
const IN_DECK = { opacity: 0, x: 0, y: 11, rotate: 0, scale: 0.94, zIndex: 1 };
const DEAL = {
  from: (way) => (way > 0 ? IN_DECK : AWAY),
  top: { opacity: 1, x: 0, y: 0, rotate: 0, scale: 1, zIndex: 1 },
  gone: (way) => (way > 0 ? AWAY : IN_DECK),
};
const ROUND = 'grid size-12 cursor-pointer place-items-center rounded-full border border-white/12 text-white/80 transition duration-300 hover:border-lilac/50 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac disabled:cursor-default disabled:opacity-30';

const questionSize = (text) => (text.length < 70 ? 'text-[1.7rem] leading-[1.25]' : text.length < 150 ? 'text-[1.4rem] leading-[1.35]' : 'text-lg leading-normal');
const answerSize = (text) => (text.length < 90 ? 'text-[1.4rem] leading-[1.4]' : text.length < 240 ? 'text-lg leading-relaxed' : 'text-base leading-relaxed');

function Face({ side, size, children, hint }) {
  return (
    <span data-side={side} className="study-card backface-hidden absolute inset-0 flex flex-col rounded-[1.75rem] text-left">
      <span className="flex min-h-0 flex-1 touch-pan-y flex-col overflow-y-auto px-7 pb-6 pt-8 touch-flat:pb-3 touch-flat:pt-5 [mask:linear-gradient(#000_calc(100%-28px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <span className={`my-auto text-pretty break-words tracking-[-0.015em] ${size}`}>{children}</span>
      </span>
      <span className="h-14 shrink-0 px-7 pt-4 touch-flat:h-9 touch-flat:pt-1 text-[13px] text-white/60">{hint}</span>
    </span>
  );
}

export default function FlashcardPanel({ flashcards, onClose, onDelete, onRemake }) {
  const [index, setIndex] = useState(0);
  const [way, setWay] = useState(1); // 1 going forward, -1 going back
  const [flipped, setFlipped] = useState(false);
  const [learned, setLearned] = useState(false); // hides the hint once someone has turned a card
  const dragged = useRef(false);
  const total = flashcards.length;
  const last = index === total - 1;

  const go = useCallback((step) => {
    setWay(step);
    setFlipped(false);
    setIndex((i) => Math.min(total - 1, Math.max(0, i + step)));
  }, [total]);

  const turn = useCallback(() => {
    setFlipped((on) => !on);
    setLearned(true);
  }, []);

  useEffect(() => {
    const press = (e) => {
      // Leave keys alone while the user is typing or using a control.
      if (e.target.closest?.('input, textarea, button, a, dialog, [contenteditable]')) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        turn();
      }
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [go, turn]);

  const card = flashcards[index];
  if (!card) return null;

  return (
    <StudyPanel title="Flashcards" onClose={onClose} onDelete={onDelete} onRemake={onRemake}>
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-hidden">
        <div className="relative mb-8 h-full max-h-[30rem] w-full max-w-[24rem] touch-flat:max-w-[34rem]">
          {/* The cards still waiting underneath. */}
          {[2, 1].map((depth) => (
            <span
              key={depth}
              aria-hidden="true"
              className="study-card absolute inset-0 origin-bottom rounded-[1.75rem] transition duration-500"
              style={{ transform: `translateY(${depth * 11}px) scale(${1 - depth * 0.06})`, opacity: total - 1 - index >= depth ? 1.05 - depth * 0.3 : 0 }}
            />
          ))}
          <MotionConfig reducedMotion="user">
          <AnimatePresence initial={false} custom={way}>
            <motion.div
              key={index}
              custom={way}
              variants={DEAL}
              initial="from"
              animate="top"
              exit="gone"
              transition={{ duration: 0.5, ease: EASE }}
              drag="x"
              dragSnapToOrigin
              dragElastic={0.5}
              dragConstraints={{ left: 0, right: 0 }}
              onPointerDown={() => { dragged.current = false; }}
              onDragStart={() => { dragged.current = true; }}
              onDragEnd={(_, { offset, velocity }) => {
                const push = offset.x + velocity.x * 0.2;
                if (push < -90 && !last) go(1);
                if (push > 90 && index > 0) go(-1);
              }}
              className="absolute inset-0 origin-bottom touch-pan-y [perspective:1500px]"
            >
              <motion.button
                type="button"
                onClick={() => { if (!dragged.current) turn(); }}
                onPointerMove={(e) => {
                  const box = e.currentTarget.parentElement.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--x', `${e.clientX - box.left}px`);
                  e.currentTarget.style.setProperty('--y', `${e.clientY - box.top}px`);
                }}
                aria-label={flipped ? `Answer: ${card.back}` : `Question: ${card.front}. Show the answer`}
                animate={{ rotateY: flipped ? 180 : 0 }}
                transition={{ duration: 0.8, ease: EASE }}
                className="relative block size-full cursor-pointer rounded-[1.75rem] outline-none [transform-style:preserve-3d] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lilac"
              >
                <Face side="front" size={`font-medium text-white ${questionSize(card.front)}`} hint={!learned && 'Tap to see the answer'}>{card.front}</Face>
                <Face side="back" size={`text-white/95 ${answerSize(card.back)}`}>{card.back}</Face>
              </motion.button>
            </motion.div>
          </AnimatePresence>
          </MotionConfig>
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-center gap-6 pt-3">
        <button type="button" aria-label="Previous card" onClick={() => go(-1)} disabled={index === 0} className={ROUND}><ArrowLeft className="size-[18px]" /></button>
        <div className="w-28 text-center">
          <p className="text-sm tabular-nums text-white/70"><span className="text-white">{index + 1}</span> of {total}</p>
          <div className="mt-2.5 h-[3px] overflow-hidden rounded-full bg-white/10">
            <div className="h-full origin-left rounded-full bg-lilac transition-transform duration-500" style={{ transform: `scaleX(${(index + 1) / total})` }} />
          </div>
        </div>
        {last && total > 1
          ? <button type="button" aria-label="Start again" title="Start again" onClick={() => { setWay(-1); setFlipped(false); setIndex(0); }} className={ROUND}><RotateCcw className="size-[17px]" /></button>
          : <button type="button" aria-label="Next card" onClick={() => go(1)} disabled={last} className={ROUND}><ArrowRight className="size-[18px]" /></button>}
      </div>
    </StudyPanel>
  );
}
