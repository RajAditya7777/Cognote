'use client';

import { useEffect, useRef, useState } from 'react';
import { Play, Volume2, VolumeX, X } from 'lucide-react';

const EASE = 'cubic-bezier(0.7, 0, 0.18, 1)';
const OPEN_MS = 950;
const CLOSE_MS = 800;
const CONTROL = 'grid size-11 cursor-pointer place-items-center rounded-full bg-black/35 text-white/85 backdrop-blur-md transition-colors hover:bg-white/15 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac';

/** A Play button that grows into the film, and that the film shrinks back into. */
export default function FilmButton({ className = '' }) {
  const button = useRef(null);
  const dialog = useRef(null);
  const panel = useRef(null);
  const rim = useRef(null);
  const running = useRef([]);
  const video = useRef(null);
  const bar = useRef(null);
  const phase = useRef('closed'); // 'closed' | 'open' | 'closing'
  const [open, setOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);

  // Where the button is, measured from the edges of the full-screen panel.
  const buttonShape = () => {
    const from = button.current.getBoundingClientRect();
    const full = dialog.current.getBoundingClientRect();
    return [from.top - full.top, full.right - from.right, full.bottom - from.bottom, from.left - full.left, from.height / 2];
  };

  /** Moves the panel's cut-out and its glowing rim together, from the button to full screen (1) or back (0). */
  const morph = (shape, to, duration) => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const now = getComputedStyle(panel.current); // it may still be moving the other way
    const px = (values) => values.map((value) => `${value}px`);
    const box = (values) => {
      const [top, right, bottom, left, radius] = px(values);
      return { clip: { clipPath: `inset(${top} ${right} ${bottom} ${left} round ${radius})` }, rim: { top, right, bottom, left, borderRadius: radius } };
    };
    const small = box(shape);
    const full = box([0, 0, 0, 0, 0]);
    const edge = getComputedStyle(rim.current);
    const startClip = to ? small.clip : { clipPath: now.clipPath };
    const startRim = to ? { ...small.rim, opacity: 0.4 } : { top: edge.top, right: edge.right, bottom: edge.bottom, left: edge.left, borderRadius: edge.borderRadius, opacity: edge.opacity };
    const timing = { duration: calm ? 200 : duration, easing: calm ? 'ease' : EASE, fill: 'both' };
    const moves = calm
      ? [panel.current.animate([{ opacity: to ? 0 : 1 }, { opacity: to }], timing)]
      : [
          panel.current.animate([startClip, to ? full.clip : small.clip], timing),
          rim.current.animate([startRim, { opacity: 1, offset: to ? 0.45 : 0.6 }, { ...(to ? full : small).rim, opacity: to ? 0 : 0.4 }], timing),
        ];
    running.current.forEach((move) => move.cancel());
    running.current = moves;
    return moves[0].finished.catch(() => {}); // a new movement cancels the old one
  };

  const start = () => {
    if (phase.current !== 'closed') return;
    phase.current = 'open';
    setOpen(true);
    dialog.current.showModal();
    morph(buttonShape(), 1, OPEN_MS);
    video.current.volume = 1;
    // Must be called straight from the click, or browsers block the sound.
    video.current.play().catch(() => setPaused(true));
  };

  const finish = async () => {
    if (phase.current !== 'open') return;
    phase.current = 'closing';
    const film = video.current;
    const began = performance.now();
    const fade = setInterval(() => { film.volume = Math.max(0, 1 - (performance.now() - began) / (CLOSE_MS * 0.7)); }, 40);
    setOpen(false);
    await morph(buttonShape(), 0, CLOSE_MS);
    clearInterval(fade);
    dialog.current?.close();
  };

  const reset = () => {
    phase.current = 'closed';
    setOpen(false);
    setPaused(false);
    video.current.pause();
    video.current.currentTime = 0;
    bar.current.style.transform = 'scaleX(0)';
    button.current.focus({ preventScroll: true });
  };

  const toggle = () => {
    if (video.current.paused) video.current.play().catch(() => {});
    else video.current.pause();
  };

  // Keeps the page behind the film still, and moves the progress line on every frame.
  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    document.documentElement.classList.add('film-open');
    const hold = (event) => event.preventDefault();
    element.addEventListener('wheel', hold, { passive: false });
    element.addEventListener('touchmove', hold, { passive: false });
    let frame = 0;
    const tick = () => {
      const { currentTime, duration } = video.current;
      if (duration) bar.current.style.transform = `scaleX(${currentTime / duration})`;
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(frame);
      document.documentElement.classList.remove('film-open');
      element.removeEventListener('wheel', hold);
      element.removeEventListener('touchmove', hold);
    };
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={start}
        onPointerEnter={() => { video.current.preload = 'auto'; }}
        aria-label="Play the Cognote film, 30 seconds"
        className={`flex h-12 cursor-pointer items-center gap-2.5 rounded-full border border-lilac/45 bg-[rgb(12_8_36/0.7)] pl-5 pr-6 text-[15px] font-medium text-white shadow-[0_0_30px_-6px_rgb(106_69_255/0.7)] backdrop-blur-md transition duration-300 hover:border-lilac hover:bg-[rgb(46_30_122/0.7)] hover:shadow-[0_0_44px_-2px_rgb(106_69_255/0.85)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lilac ${className}`}
      >
        <span className={`flex items-center gap-2.5 transition-opacity duration-300 ${open ? 'opacity-0' : 'opacity-100 delay-300'}`}>
          <Play className="size-4 fill-current" aria-hidden="true" />Play
        </span>
      </button>

      <dialog
        ref={dialog}
        aria-label="Cognote film"
        data-lenis-prevent
        onCancel={(event) => { event.preventDefault(); finish(); }}
        onClose={reset}
        onKeyDown={(event) => {
          if (event.key === ' ' && event.target.tagName !== 'BUTTON') { event.preventDefault(); toggle(); }
          if (/^(Arrow|Page|Home|End)/.test(event.key)) event.preventDefault();
        }}
        className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent p-0 outline-none backdrop:bg-transparent"
      >
        <div ref={panel} className={`absolute inset-0 transition-colors duration-700 [will-change:clip-path] ${open ? 'bg-black' : 'bg-[#0c0824]'}`}>
          <video
            ref={video}
            playsInline
            preload="none"
            muted={muted}
            onClick={toggle}
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(phase.current === 'open' && !video.current.ended)}
            onEnded={finish}
            className={`size-full object-contain ${open ? 'scale-100 opacity-100 [transition:transform_950ms_cubic-bezier(0.7,0,0.18,1),opacity_500ms_200ms]' : 'scale-[0.55] opacity-0 [transition:transform_800ms_cubic-bezier(0.7,0,0.18,1),opacity_350ms_330ms]'}`}
          >
            <source src="/film/cognote-720.mp4" type="video/mp4" media="(max-width: 900px)" />
            <source src="/film/cognote-1080.mp4" type="video/mp4" />
          </video>
          <span aria-hidden="true" className={`pointer-events-none absolute inset-0 m-auto grid size-20 place-items-center rounded-full bg-black/40 text-white backdrop-blur-md transition duration-300 ${paused ? 'opacity-100' : 'scale-90 opacity-0'}`}>
            <Play className="ml-1 size-7 fill-current" />
          </span>
          <div className={`absolute right-4 top-4 flex gap-2 transition-opacity sm:right-6 sm:top-6 ${open ? 'opacity-100 delay-700 duration-500' : 'opacity-0 duration-150'}`}>
            <button type="button" aria-label={muted ? 'Turn sound on' : 'Turn sound off'} onClick={() => setMuted(!muted)} className={CONTROL}>
              {muted ? <VolumeX className="size-[18px]" /> : <Volume2 className="size-[18px]" />}
            </button>
            <button type="button" aria-label="Close" title="Close (Esc)" onClick={finish} className={CONTROL}><X className="size-5" /></button>
          </div>
          <span ref={bar} aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] origin-left scale-x-0 bg-lilac/80" />
          <p className="sr-only">400 pages. 12 days. One exam. Meet Cognote. It teaches you from your own notes, and every answer shows its page. Stuck on a line? Ask right there. Or talk it through, and it draws as it explains. Explain it back, and see what you missed. Get a plan for every day, and revise what is fading. Then sit a mock, on the clock. Flashcards, quizzes, mind maps, exam sheets. Cognote. Notes that answer back.</p>
        </div>
        <span ref={rim} aria-hidden="true" className="pointer-events-none absolute inset-0 border border-lilac opacity-0 shadow-[0_0_70px_rgb(106_69_255/0.8),inset_0_0_50px_rgb(106_69_255/0.35)]" />
      </dialog>
    </>
  );
}
