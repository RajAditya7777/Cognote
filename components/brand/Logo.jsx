/** A small ring with a comet on it, next to the name. */
export default function Logo({ className = '', word = true }) {
  return (
    <span className={`flex w-fit items-center gap-2.5 text-white ${className}`}>
      <svg viewBox="0 0 24 24" className="size-[1.5em] shrink-0" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.4" />
        <path d="M6.6 15.4a6.2 6.2 0 0 1 9.2-7" stroke="var(--color-lilac)" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="16.4" cy="8.8" r="1.7" fill="currentColor" />
      </svg>
      {word ? <span className="font-display text-[0.95em] leading-none tracking-wide [transform:translateY(0.06em)]">COGNOTE</span> : <span className="sr-only">Cognote</span>}
    </span>
  );
}
