import { Geist, Geist_Mono, Michroma } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
const michroma = Michroma({ variable: '--font-michroma', subsets: ['latin'], weight: '400' });

export const metadata = {
  title: 'Cognote',
  description: 'Add your PDFs, ask questions, and open the page behind every answer. Then study with flashcards, quizzes and summaries.',
};

export const viewport = { themeColor: '#02010d', colorScheme: 'dark' };

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="dark">
      <body className={`${geistSans.variable} ${geistMono.variable} ${michroma.variable} antialiased`} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
