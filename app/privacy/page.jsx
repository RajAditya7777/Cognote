import Link from 'next/link';
import Logo from '@/components/brand/Logo';

export const metadata = {
  title: 'Privacy policy | Cognote',
  description: 'What Cognote stores, who it is shared with, and how to delete it.',
};

const LINK = 'text-lilac underline underline-offset-4 hover:text-white';

// Keep this in step with the code: prisma/schema.prisma, lib/session.js, lib/server/{google,keys,models,user-database}.js.
const SECTIONS = [
  ['What we store', [
    'Your account: email address, name, optional username, and a scrambled (hashed) form of your password if you set one.',
    'If you use Google: your Google account ID, name, email address and the web address of your profile photo. Cognote cannot see your Gmail, Drive, contacts or Google password.',
    'Your keys: the Groq and Gemini keys and the database address you add. They are saved only after you agree, encrypted first, used only for your own requests, and never shown again. If a provider refuses one, we note that, so we can ask you for a new one. We also count how much of your free AI limits is used, to show you what is left.',
    'Your study material, in your own Neon database: the names of your PDFs and the text inside them, your notebooks, chats, doubts, study plans, answer style, notes, flashcards, quizzes, summaries, mind maps and exam sheets, your exam date and syllabus, mocks with your answers and marks, explanations, and revision cards. Your browser reads the PDF, and only its text is uploaded.',
    'For safety: a short-lived count of sign-in attempts and AI requests, some of it linked to your IP address, to stop abuse.',
  ]],
  ['Voice conversations', [
    'If you use voice, your browser sends what you say straight to Google Gemini, along with your PDF names, recent chat, answer style and matching parts of your PDFs. Google sends back a spoken answer and a written version of both sides.',
    'Cognote does not keep the sound. It saves the written question with the notes or answer in your chat.',
    'On the free plan of Gemini, Google may use what is sent to improve its products, and people may review it, so do not say anything private.',
    'The microphone is on only while the voice panel is open. Silence is not sent, though loud background sounds can be picked up. The microphone switches off after five quiet minutes.',
  ]],
  ['How we use it', [
    'Only to sign you in, answer your questions and make your study material. There are no ads, no tracking tools, and we do not sell your data.',
    'Google account details are used only to sign you in and show your name and photo. They are never sent to the AI services.',
  ]],
  ['Who it is shared with', [
    'Groq and Google Gemini receive, through your own keys, your question, recent chat, answer style, syllabus, the answers you want marked and text from your PDFs to write answers and study material, and to mark your work. If you speak an explanation, Groq receives the recording to turn it into text, and your browser may use the speech service of its maker, such as Google or Apple, to show your words while you speak. Cognote does not keep the recording. Google may use text sent to Gemini to improve its products, so leave out confidential documents.',
    'Neon stores two things: your account and encrypted keys in Cognote’s database, and your study material in yours. Vercel runs the website, so your data passes through it.',
  ]],
  ['Cookies', [
    'One cookie keeps you signed in for up to 7 days. Another lasts up to 10 minutes while you sign in with Google. Neither is used for ads or tracking.',
  ]],
  ['Keeping and deleting it', [
    'Your data stays until you delete it. Deleting a PDF removes its text and the study material made from it. Deleting a notebook also removes its PDFs, chats, doubts and notes.',
    'You can remove a key at any time under “Your keys”. Removing the database only disconnects it: your study material stays in your Neon account until you delete it there.',
    'You can delete your account at any time in your profile. This removes your account, your keys and our counts at once, and your notebooks from your Neon database if it is connected and can be reached.',
    'To remove Cognote’s access to your Google account, open the third-party connections page in your Google Account.',
  ]],
];

export default function PrivacyPage() {
  return (
    <main className="min-h-svh bg-void bg-[radial-gradient(70%_420px_at_50%_0%,rgb(40_24_190/0.45),transparent)] px-5 pb-20 pt-8 text-white sm:pt-12">
      <div className="mx-auto max-w-2xl">
        <Link href="/" aria-label="Cognote home" className="inline-block py-2"><Logo className="text-[15px]" /></Link>
        <h1 className="mt-10 text-4xl font-medium tracking-[-0.03em] sm:text-5xl">Privacy policy</h1>
        <p className="mt-4 text-white/60">Last updated 2 January 2027</p>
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
            To ask a question, use the support email shown on the Google sign-in screen, or open an issue on{' '}
            <a href="https://github.com/RajAditya7777/Cognote/issues" target="_blank" rel="noreferrer" className={LINK}>GitHub</a>. Issues are public, so leave out private details.
          </p>
        </section>
      </div>
    </main>
  );
}
