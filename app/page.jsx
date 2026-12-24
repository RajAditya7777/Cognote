import { cookies } from 'next/headers';
import SmoothScroll from '@/components/SmoothScroll';
import { currentUser } from '@/lib/server/api';
import { SESSION_COOKIE } from '@/lib/session';
import Footer from './_landing/Footer';
import Nav from './_landing/Nav';
import { Citations, FinalCall, Hero, HowItWorks, Languages, StudyTools } from './_landing/sections';

async function visitor() {
  if (!(await cookies()).has(SESSION_COOKIE)) return null;
  try {
    const user = await currentUser({ name: true, email: true, picture: true });
    return user && { name: user.name, email: user.email, picture: user.picture };
  } catch (error) {
    // The landing page must open even when the database does not answer.
    console.error('Landing page account', error);
    return null;
  }
}

export default async function Home() {
  const user = await visitor();
  return (
    <SmoothScroll>
      <Nav user={user} />
      <main className="overflow-x-clip bg-void">
        <Hero />
        <HowItWorks />
        <Citations />
        <StudyTools />
        <Languages />
        <FinalCall />
      </main>
      <Footer signedIn={Boolean(user)} />
    </SmoothScroll>
  );
}
