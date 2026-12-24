import Link from 'next/link';
import Logo from '@/components/brand/Logo';

export const metadata = {
  title: 'Privacy policy | Cognote',
  description: 'What Cognote stores, who it is shared with, and how to delete it.',
};

const LINK = 'text-lilac underline underline-offset-4 hover:text-white';

// Keep this in step with the code: prisma/schema.prisma, lib/session.js, lib/server/{google,models}.js.
const SECTIONS = [
  ['What we store', [
    'Your account: email address, name, optional username, and a scrambled (hashed) form of your password if you set one.',
    'If you use Google: your Google account ID, name, email address and the web address of your profile photo. Cognote cannot see your Gmail, Drive, contacts or Google password.',
    'Your study material: the names of your PDFs and the text inside them, your notebooks, chats, answer style, flashcards, quizzes and summaries. Your browser reads the PDF, and only its text is uploaded.',
    'For safety: a short-lived count of sign-in attempts and AI requests, some of it linked to your IP address, to stop abuse.',
  ]],
  ['How we use it', [
    'Only to sign you in, answer your questions and make your study material. There are no ads, no tracking tools, and we do not sell your data.',
    'Google account details are used only to sign you in and show your name and photo. They are never sent to the AI services.',
  ]],
  ['Who it is shared with', [
    'Groq and Google Gemini receive your question, recent chat, answer style and text from your PDFs to write answers and study material. Google may use text sent to Gemini to improve its products, so leave out confidential documents.',
    'Neon stores the database and Vercel runs the website. Both handle data only to provide Cognote.',
  ]],
  ['Cookies', [
    'One cookie keeps you signed in for up to 7 days. Another lasts up to 10 minutes while you sign in with Google. Neither is used for ads or tracking.',
  ]],
  ['Keeping and deleting it', [
    'Your data stays until you delete it. Deleting a PDF removes its text and the study material made from it. Deleting a notebook also removes its PDFs and chats.',
    'To remove Cognote’s access to your Google account, open the third-party connections page in your Google Account.',
  ]],
];

export default function PrivacyPage() {
  return (
    <main className="min-h-svh bg-void bg-[radial-gradient(70%_420px_at_50%_0%,rgb(40_24_190/0.45),transparent)] px-5 pb-20 pt-8 text-white sm:pt-12">
      <div className="mx-auto max-w-2xl">
        <Link href="/" aria-label="Cognote home" className="inline-block py-2"><Logo className="text-[15px]" /></Link>
        <h1 className="mt-10 text-4xl font-medium tracking-[-0.03em] sm:text-5xl">Privacy policy</h1>
        <p className="mt-4 text-white/60">Last updated 24 December 2026</p>
        <p className="mt-8 leading-relaxed text-white/80">Cognote is a study tool: you add PDFs, ask questions and get answers with sources. This page explains what happens to your data. Cognote is for adults aged 18 and over.</p>
        {SECTIONS.map(([title, points]) => (
          <section key={title} className="mt-10">
            <h2 className="text-xl font-medium">{title}</h2>
            <ul className="mt-4 list-disc space-y-3 pl-5 leading-relaxed text-white/75 marker:text-lilac/60">
              {points.map((text) => <li key={text}>{text}</li>)}
            </ul>
          </section>
        ))}
        <section className="mt-10">
          <h2 className="text-xl font-medium">Contact</h2>
          <p className="mt-4 leading-relaxed text-white/75">
            To ask a question or have your whole account deleted, use the support email shown on the Google sign-in screen, or open an issue on{' '}
            <a href="https://github.com/RajAditya7777/Cognote/issues" target="_blank" rel="noreferrer" className={LINK}>GitHub</a>. Issues are public, so leave out private details.
          </p>
        </section>
      </div>
    </main>
  );
}
