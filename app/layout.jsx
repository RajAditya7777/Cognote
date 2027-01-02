import { Geist, Geist_Mono, Michroma } from 'next/font/google';
import { INTRO_SCRIPT } from '@/components/space/intro';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
// Only for code in answers, so it loads when there is some.
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'], preload: false });
const michroma = Michroma({ variable: '--font-michroma', subsets: ['latin'], weight: '400' });

export const metadata = {
  title: 'Cognote',
  description: 'Add your PDFs, ask questions, and open the page behind every answer. Then study with flashcards, quizzes and summaries.',
};

export const viewport = { themeColor: '#02010d', colorScheme: 'dark', interactiveWidget: 'resizes-content' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} ${michroma.variable} antialiased`} suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: INTRO_SCRIPT }} />
        {children}
      </body>
    </html>
  );
}
