import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { normalizeCitations } from '@/lib/citations';

const PREFIX = '#cite-';

/** Shows AI text as Markdown. [1] becomes a button that opens the cited passage. */
export default function Answer({ content, citations, onCite }) {
  const byNumber = new Map((citations ?? []).map((c) => [String(c.n), c]));
  const text = normalizeCitations(content).replace(/\[(\d+)\](?!\()/g, (match, n) =>
    byNumber.has(n) ? `[${n}](${PREFIX}${n})` : match,
  );
  return (
    <div className="space-y-3 text-sm leading-relaxed break-words [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_code]:bg-white/10 [&_code]:px-1 [&_code]:rounded [&_pre]:overflow-x-auto [&_pre]:bg-white/5 [&_pre]:p-3 [&_pre]:rounded-lg [&_table]:block [&_table]:overflow-x-auto [&_th]:text-left [&_th]:p-2 [&_td]:p-2 [&_td]:border-t [&_td]:border-line">
      <Markdown
        remarkPlugins={[remarkGfm]}
        disallowedElements={['img']} // an image address in an answer could send data to another site
        components={{
          a({ href, children }) {
            const citation = href?.startsWith(PREFIX) && byNumber.get(href.slice(PREFIX.length));
            if (!citation) return <a href={href} target="_blank" rel="noreferrer" className="underline">{children}</a>;
            const label = `${citation.filename}, page ${citation.page}`;
            return (
              <button
                type="button"
                onClick={() => onCite(citation)}
                title={label}
                aria-label={`Open source ${citation.n}: ${label}`}
                className="relative mx-0.5 inline-flex touch:after:absolute touch:after:-inset-2.5 touch:after:content-[''] min-w-5 h-5 px-1 items-center justify-center rounded bg-glow/20 text-lilac hover:bg-glow/40 text-xs font-medium align-text-bottom"
              >
                {children}
              </button>
            );
          },
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
