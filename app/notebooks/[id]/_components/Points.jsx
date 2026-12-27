import { Check, Minus, X } from 'lucide-react';
import Answer from './Answer';

const CREDIT = {
  full: [Check, 'text-emerald-300', 'You said this'],
  half: [Minus, 'text-amber-200', 'Partly there'],
  none: [X, 'text-red-300', 'Missing'],
};

export function PageLink({ source, onCite }) {
  return source && <button type="button" onClick={() => onCite(source)} className="mt-3 cursor-pointer text-[13px] text-lilac outline-none hover:text-white focus-visible:outline-2 focus-visible:outline-lilac touch:-my-1 touch:py-1">See page {source.page} of your notes</button>;
}

/** What a full explanation has, and whether the student said it. */
export function Points({ points, credits }) {
  return (
    <ul className="space-y-2.5">
      {points.map((point, i) => {
        const [Icon, tone, says] = CREDIT[credits[i]];
        return (
          <li key={i} className="flex items-start gap-3 text-sm leading-relaxed">
            <Icon role="img" aria-label={says} className={`mt-1 size-4 shrink-0 ${tone}`} />
            <div className={`min-w-0 flex-1 rich ${credits[i] === 'full' ? 'text-white/60' : 'text-white/90'}`}><Answer content={point} /></div>
          </li>
        );
      })}
    </ul>
  );
}
