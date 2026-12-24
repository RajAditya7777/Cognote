import Link from 'next/link';
import { BookOpenText, Check, FileText, Layers, ListChecks, MessageCircle, Quote } from 'lucide-react';
import Logo from '@/components/brand/Logo';
import Globe from '@/components/space/Globe';
import HeroScene from '@/components/space/HeroScene';
import { Comet, Eclipse } from '@/components/space/scenes';
import { Rise, Scene } from './motion';
import Phone from './Phone';

const SIGN_UP = '/auth?mode=signup';
const HEADING = 'text-balance text-[clamp(2rem,4.2vw,3.4rem)] font-medium leading-[1.08] tracking-[-0.025em] text-white';
const LEAD = 'text-pretty text-[15px] leading-relaxed text-white/65 sm:text-base';

export function Hero() {
  return (
    <section id="top" className="relative h-svh min-h-[620px] overflow-hidden">
      <HeroScene />
      <div className="pointer-events-none absolute inset-x-0 top-[66.5%] flex flex-col items-center px-6 text-center">
        <p className="hero-in text-[clamp(1.35rem,2.4vw,2.1rem)] tracking-[-0.01em] text-white [animation-delay:1.5s]">NOTES THAT ANSWER BACK</p>
        <Link href={SIGN_UP} className="hero-in btn-light pointer-events-auto mt-6 h-[60px] px-14 text-[17px] [animation-delay:1.75s]">Open Cognote</Link>
        <p className="hero-in mt-4 text-[13px] text-white/75 [animation-delay:1.95s]">Free to use, no card needed</p>
      </div>
    </section>
  );
}

function GridFloor({ className = '' }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden ${className}`}>
      <div className="absolute inset-0 bg-[linear-gradient(to_top,#efe6ff_0,#a77bff_7%,#5a2fd6_24%,rgb(38_14_140/0.55)_52%,transparent)]" />
      <div className="grid-floor absolute inset-x-[-60%] bottom-0 h-full" />
    </div>
  );
}

export function HowItWorks() {
  return (
    <Scene id="how-it-works" className="scroll-mt-24 px-4 py-20 sm:py-28">
      <div className="relative mx-auto grid max-w-[1136px] overflow-hidden rounded-[2rem] bg-gradient-to-b from-[#04021a] to-[#0a0440] md:min-h-[560px] md:grid-cols-2">
        <div aria-hidden="true" className="stars absolute inset-x-0 top-0 h-2/3" />
        <GridFloor className="h-[46%]" />
        <div className="relative z-10 flex flex-col justify-center px-7 pb-6 pt-14 sm:px-16 md:py-16">
          <h2 className="text-[clamp(2.6rem,5vw,4.1rem)] font-medium leading-[1.06] tracking-[-0.03em] text-white">Upload.<br />Ask.<br />Understand.</h2>
          <p className="mt-6 max-w-[23rem] text-base leading-relaxed text-white/85">Add a PDF, ask in your own words, and open the page behind every answer.</p>
          <div className="mt-8 flex flex-wrap items-center gap-5">
            <Link href={SIGN_UP} className="btn-light h-14 px-10">Add your first PDF</Link>
            <span className="max-w-28 text-[13px] leading-snug text-white/80">PDFs up to 30 MB</span>
          </div>
        </div>
        <div className="relative z-10 flex items-end justify-center px-4 pt-6 md:pt-14"><Phone /></div>
      </div>
    </Scene>
  );
}

export function Citations() {
  return (
    <Scene id="citations" className="scroll-mt-24 px-4 py-16">
      <div className="relative mx-auto max-w-[1136px]">
        <Comet className="mx-auto block h-[min(560px,130vw)] w-full max-w-[860px]" />
        <div className="relative z-10 mx-auto -mt-[min(200px,42vw)] max-w-[44rem] text-center">
          <Rise><h2 className={HEADING}>Every answer has a source</h2></Rise>
          <Rise delay={0.15}><p className={`mx-auto mt-4 max-w-[34rem] ${LEAD}`}>Cognote answers from the PDFs you add. Each claim links to its passage, and if your sources don’t cover a question, it says so.</p></Rise>
        </div>
        <div className="relative z-10 mx-auto mt-12 grid max-w-[850px] gap-5 md:grid-cols-2">
          <Rise>
            <article className="overflow-hidden rounded-3xl border border-lilac/15 bg-gradient-to-b from-[#1b1261] via-[#0a0630] to-void pb-7">
              <Searchlight />
              <p className="px-8 text-center text-[15px] leading-relaxed text-white/85">Finds the one line you need, even in a 400-page book.</p>
            </article>
          </Rise>
          <Rise delay={0.15}>
            <article className="overflow-hidden rounded-3xl border border-lilac/15 bg-gradient-to-b from-[#0d0732] to-void pb-7 md:mt-5">
              <PageGrid />
              <p className="px-8 text-center text-[15px] leading-relaxed text-white/85">Click a citation to open that page with the passage highlighted.</p>
            </article>
          </Rise>
        </div>
      </div>
    </Scene>
  );
}

function Searchlight() {
  return (
    <svg viewBox="0 0 400 210" className="block w-full" aria-hidden="true">
      <defs>
        <linearGradient id="beam" x1="0.7" y1="0" x2="0.3" y2="1"><stop stopColor="#8d8bff" stopOpacity="0.75" /><stop offset="1" stopColor="#3b2bd8" stopOpacity="0" /></linearGradient>
      </defs>
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x="70" y={48 + i * 24} width={[250, 226, 262, 205, 240, 170][i]} height="7" rx="3.5" fill="#8f86ff" opacity={i === 3 ? 0 : 0.17} />)}
      <path d="M276 -6 62 108a206 206 0 0 0 134 96Z" fill="url(#beam)" />
      <path d="M276-6 196 204" stroke="#c9c4ff" strokeWidth="1.5" opacity="0.8" />
      <rect x="70" y="118" width="205" height="11" rx="5.5" fill="#fff" />
      <circle cx="276" cy="-2" r="20" fill="#5b74ff" />
      {[[232, 109], [170, 160], [120, 74], [338, 60], [350, 150]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.6" fill="#d9d4ff" />)}
    </svg>
  );
}

function PageGrid() {
  const filled = { 4: 0.35, 9: 0.2, 14: 0.5, 17: 0.25, 22: 0.4 };
  return (
    <div className="relative grid h-[210px] place-items-center" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(closest-side,rgb(120_60_255/0.38),transparent)]" />
      <div className="relative grid grid-cols-7 [mask-image:radial-gradient(closest-side,#000_45%,transparent)]">
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} className="size-11 border border-lilac/20" style={{ background: filled[i] && `rgb(104 60 255 / ${filled[i]})` }} />
        ))}
      </div>
      <span className="absolute grid size-14 place-items-center rounded-sm border-2 border-white bg-glow/70 text-white shadow-[0_0_34px_#7b5cff]"><Check className="size-6" strokeWidth={3} /></span>
    </div>
  );
}

const TOOLS = [
  [MessageCircle, 'Chat'],
  [Quote, 'Citations'],
  [Layers, 'Flashcards'],
  [ListChecks, 'Quizzes'],
  [BookOpenText, 'Summaries'],
];

export function StudyTools() {
  return (
    <Scene id="study-tools" className="scroll-mt-10 py-10">
      <div className="relative">
        <Eclipse className="block h-[min(620px,120vw)] w-full" />
        <div className="relative z-10 mx-auto -mt-[min(130px,22vw)] max-w-[48rem] px-6 text-center">
          <Rise><h2 className={HEADING}>One PDF, five ways to learn it</h2></Rise>
          <Rise delay={0.15}><p className={`mx-auto mt-4 max-w-[34rem] ${LEAD}`}>Talk it through, then test yourself. Quizzes explain why each option is right or wrong.</p></Rise>
        </div>
        <ul className="relative z-10 mx-auto mt-12 grid max-w-[1136px] grid-cols-2 gap-4 px-4 sm:grid-cols-3 lg:grid-cols-5">
          {TOOLS.map(([Icon, label], i) => (
            <li key={label} className="last:col-span-2 sm:last:col-span-1">
              <Rise delay={i * 0.1}>
                <div className="grid h-36 place-content-center justify-items-center gap-4 rounded-2xl bg-[linear-gradient(150deg,rgb(10_6_44/0.9)_30%,#1a0c8f)] text-[15px] text-white">
                  <Icon className="size-7 text-lilac" strokeWidth={1.4} />{label}
                </div>
              </Rise>
            </li>
          ))}
        </ul>
      </div>
    </Scene>
  );
}

export function Languages() {
  return (
    <Scene id="languages" className="scroll-mt-24 overflow-hidden px-4 py-20">
      <div className="relative mx-auto max-w-[1000px]">
        <div className="mx-auto h-[min(400px,74vw)] w-full max-w-[640px] overflow-hidden [mask-image:linear-gradient(#000_62%,transparent)]">
          <Globe className="mx-auto block aspect-square w-full" />
        </div>
        <div className="relative z-10 mx-auto -mt-16 max-w-[44rem] text-center sm:-mt-24">
          <Rise><h2 className={HEADING}>Ask in your language</h2></Rise>
          <Rise delay={0.15}><p className={`mx-auto mt-4 max-w-[34rem] ${LEAD}`}>Ask in Hindi about an English PDF, or in English about a Hindi one. The answer comes back in the language you asked in.</p></Rise>
        </div>
        <dl className="mt-10 flex justify-center gap-14 md:mt-0">
          <Callout side="left" value="50" label="sources in one notebook" />
          <Callout side="right" value="400" label="pages in a single book" />
        </dl>
      </div>
    </Scene>
  );
}

function Callout({ side, value, label }) {
  const left = side === 'left';
  return (
    <div className={`flex items-start gap-4 md:absolute ${left ? 'md:left-0 md:top-[34%]' : 'md:right-0 md:top-[43%] md:flex-row-reverse'}`}>
      <div className={`flex flex-col-reverse ${left ? 'md:text-right' : ''}`}>
        <dt className="mt-1 max-w-28 text-[13px] leading-snug text-white/60">{label}</dt>
        <dd className="text-4xl font-medium leading-none tracking-tight text-white">{value}</dd>
      </div>
      <span aria-hidden="true" className={`mt-4 hidden w-28 items-center md:flex ${left ? '' : 'flex-row-reverse'}`}>
        <span className="h-px flex-1 bg-white/50" />
        <span className="grid size-7 place-items-center rounded-full bg-lilac/45"><span className="size-1.5 rounded-full bg-white" /></span>
      </span>
    </div>
  );
}

export function FinalCall() {
  return (
    <section className="relative overflow-hidden pt-24">
      <GridFloor className="h-[330px]" />
      <div className="relative z-10 flex flex-col items-center px-4 text-center">
        <Rise><h2 className={`${HEADING} max-w-[44rem]`}>Got a chapter to finish tonight?</h2></Rise>
        <Rise delay={0.15}><Link href={SIGN_UP} className="btn-light mt-8 h-[60px] px-14 text-[17px]">Open Cognote</Link></Rise>
        <Rise delay={0.25} className="mt-12"><Phone className="mx-auto text-left" /></Rise>
      </div>
    </section>
  );
}

export function Footer({ signedIn }) {
  return (
    <footer className="relative z-10 bg-void px-4 py-14">
      <div className="mx-auto grid max-w-[1136px] gap-10 md:grid-cols-[1fr_auto]">
        <div className="max-w-xl">
          <Logo className="text-lg" />
          <p className="mt-5 flex gap-3 text-[13px] leading-relaxed text-white/60">
            <FileText className="mt-0.5 size-4 shrink-0 text-lilac" />
            To write answers, Cognote sends text from your PDFs to Groq and Google Gemini. Google may use it to improve its products, so please don’t add confidential documents. Cognote is for adults aged 18 and over, and its answers can be wrong.
          </p>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 content-start gap-x-14 gap-y-3 text-sm text-white/75">
          <a href="#how-it-works" className="hover:text-lilac">How it works</a>
          <a href="#citations" className="hover:text-lilac">Citations</a>
          <a href="#study-tools" className="hover:text-lilac">Study tools</a>
          <a href="#languages" className="hover:text-lilac">Languages</a>
          {signedIn ? (
            <>
              <Link href="/notebooks" className="hover:text-lilac">My notebooks</Link>
              <Link href="/profile" className="hover:text-lilac">Profile</Link>
            </>
          ) : (
            <>
              <Link href="/auth" className="hover:text-lilac">Log in</Link>
              <Link href={SIGN_UP} className="hover:text-lilac">Sign up</Link>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
