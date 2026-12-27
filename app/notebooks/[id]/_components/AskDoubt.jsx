import { useEffect, useRef, useState } from 'react';
import { Highlighter } from 'lucide-react';
import { MAX_QUOTE } from '@/lib/limits';

const ANSWER = '[data-answer]';
const BLOCKS = 'p, li, tr, pre, h1, h2, h3, h4, blockquote';
const ROOM = 48; // pixels the button needs

const elementOf = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);

/** The selected words, with formulas as LaTeX and without the source numbers. */
function quoteOf(range) {
  // A formula is drawn from many small pieces, so half of one makes no sense.
  const first = elementOf(range.startContainer).closest('.katex');
  const last = elementOf(range.endContainer).closest('.katex');
  if (first) range.setStartBefore(first);
  if (last) range.setEndAfter(last);
  const copy = range.cloneContents();
  copy.querySelectorAll('button').forEach((el) => el.remove());
  copy.querySelectorAll('.katex').forEach((el) => el.replaceWith(`$$${el.querySelector('annotation')?.textContent ?? ''}$$`));
  copy.querySelectorAll('td, th').forEach((el) => el.append(' '));
  copy.querySelectorAll(BLOCKS).forEach((el) => el.append('\n'));
  return copy.textContent.replace(/[^\S\n]+/g, ' ').replace(/ ?\n\s*/g, '\n').replace(/ (?=[.,;:](?:\s|$))/g, '').trim();
}

/** What is selected in one answer of the chat, and where the button for it goes. */
function readSelection(box) {
  const selection = window.getSelection();
  if (!selection.rangeCount || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0).cloneRange();
  const answer = elementOf(range.startContainer).closest(ANSWER) ?? elementOf(range.endContainer).closest(ANSWER);
  if (!answer || !box.contains(answer)) return null;
  // A selection easily runs into the next message. Only this answer counts.
  const whole = document.createRange();
  whole.selectNodeContents(answer.firstElementChild);
  if (range.compareBoundaryPoints(Range.START_TO_START, whole) < 0) range.setStart(whole.startContainer, whole.startOffset);
  if (range.compareBoundaryPoints(Range.END_TO_END, whole) > 0) range.setEnd(whole.endContainer, whole.endOffset);
  const quote = quoteOf(range);
  if (quote.length < 2) return null;

  const area = box.getBoundingClientRect();
  const { top, bottom, left, right } = range.getBoundingClientRect();
  if (bottom < area.top || top > area.bottom) return null;
  // Phones show their own menu above the selection, so there it goes below.
  const below = window.matchMedia('(hover: none)').matches || top - ROOM < area.top;
  const y = below ? Math.min(bottom + 12, area.bottom - ROOM) : top - ROOM + 4;
  return {
    quote: quote.slice(0, MAX_QUOTE).toWellFormed(),
    messageId: answer.dataset.answer || undefined,
    range,
    x: Math.min(area.width - 76, Math.max(76, (left + right) / 2 - area.left)),
    y: y - area.top,
  };
}

/** The button that appears at a selected part of an answer. */
export default function AskDoubt({ scroller, onAsk }) {
  const [spot, setSpot] = useState(null);
  const pressed = useRef(false); // while the button itself is pressed, which can end the selection

  useEffect(() => {
    const box = scroller.current;
    let dragging = false;
    let timer;
    const look = (wait) => {
      clearTimeout(timer);
      timer = setTimeout(() => { if (!dragging && !pressed.current) setSpot(readSelection(box)); }, wait);
    };
    const changed = () => {
      if (window.getSelection().isCollapsed && !pressed.current) setSpot(null);
      look(200);
    };
    const down = (e) => { dragging = e.pointerType === 'mouse'; };
    const up = () => { dragging = false; look(0); };
    const moved = () => { if (!window.getSelection().isCollapsed) look(0); };
    document.addEventListener('selectionchange', changed);
    document.addEventListener('pointerdown', down);
    document.addEventListener('pointerup', up);
    document.addEventListener('pointercancel', up);
    box.addEventListener('scroll', moved, { passive: true });
    window.addEventListener('resize', moved);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('selectionchange', changed);
      document.removeEventListener('pointerdown', down);
      document.removeEventListener('pointerup', up);
      document.removeEventListener('pointercancel', up);
      box.removeEventListener('scroll', moved);
      window.removeEventListener('resize', moved);
    };
  }, [scroller]);

  if (!spot) return null;
  const release = () => { pressed.current = false; };
  return (
    <button
      type="button"
      style={{ left: spot.x, top: spot.y }}
      onPointerDown={(e) => { e.preventDefault(); pressed.current = true; }}
      onPointerUp={release}
      onPointerCancel={release}
      onPointerLeave={release}
      onClick={() => { setSpot(null); onAsk(spot); window.getSelection().removeAllRanges(); }}
      className="absolute z-20 flex h-9 -translate-x-1/2 cursor-pointer select-none items-center gap-2 whitespace-nowrap rounded-full border border-white/12 bg-raised px-3.5 text-sm text-white shadow-lg shadow-black/50 outline-none transition-colors hover:border-lilac/50 focus-visible:outline-2 focus-visible:outline-lilac touch:h-11 touch:px-4"
    >
      <Highlighter aria-hidden="true" className="size-4 text-lilac" strokeWidth={1.8} />Ask a doubt
    </button>
  );
}
