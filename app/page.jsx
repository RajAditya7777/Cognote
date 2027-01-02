import SmoothScroll from '@/components/SmoothScroll';
import Footer from './_landing/Footer';
import Nav from './_landing/Nav';
import { Citations, FinalCall, Hero, HowItWorks, Languages, StudyTools } from './_landing/sections';

export default function Home() {
  return (
    <SmoothScroll>
      <Nav />
      <main className="overflow-x-clip bg-void">
        <Hero />
        <HowItWorks />
        <Citations />
        <StudyTools />
        <Languages />
        <FinalCall />
      </main>
      <Footer />
    </SmoothScroll>
  );
}
