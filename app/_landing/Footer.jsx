import Link from 'next/link';
import Dawn from '@/components/space/Dawn';
import { Rise } from './motion';

const LINK = 'rounded-full px-4 py-2.5 max-sm:px-2 transition-colors duration-300 hover:text-white focus-visible:outline-2 focus-visible:outline-lilac';

export default function Footer({ signedIn }) {
  return (
    <footer className="relative isolate flex h-svh min-h-[620px] flex-col items-center overflow-hidden bg-void px-5 text-center">
      <Dawn className="absolute inset-0 -z-10 size-full" />
      <div className="mt-[max(18rem,46svh)]">
        <Rise><p className="font-display text-[clamp(2.3rem,7.4vw,6.6rem)] leading-none text-white">COGNOTE</p></Rise>
        <Rise delay={0.12}><p className="mt-5 text-base text-white/70 sm:text-lg">Notes that answer back</p></Rise>
      </div>
      <div className="mt-auto pb-8">
        <nav aria-label="Footer" className="flex flex-wrap justify-center text-[15px] max-sm:text-sm text-white/75">
          <a href="#how-it-works" className={LINK}>How it works</a>
          <a href="#study-tools" className={LINK}>Study tools</a>
          {signedIn
            ? <Link href="/notebooks" className={LINK}>My notebooks</Link>
            : <Link href="/auth" className={LINK}>Log in</Link>}
          <Link href="/privacy" className={LINK}>Privacy</Link>
        </nav>
        <p className="mx-auto mt-5 max-w-[42rem] text-pretty text-xs leading-relaxed text-white/55">
          Cognote sends text from your PDFs to Groq and Google Gemini to write answers. Google may use it to improve its products, so leave out confidential documents. For adults aged 18 and over. Answers can be wrong.
        </p>
      </div>
    </footer>
  );
}
