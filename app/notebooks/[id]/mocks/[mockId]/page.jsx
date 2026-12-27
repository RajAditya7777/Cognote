'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Moon, Sun } from 'lucide-react';
import { useKeys } from '@/components/keys/KeysProvider';
import { api } from '@/lib/client-api';
import { mockName } from '@/lib/practice';
import PassageDialog from '../../_components/PassageDialog';
import { Before, Box } from './Box';
import Exam from './Exam';
import Review from './Review';
import { Blank, Head } from './Sheet';
import './exam.css';

const THEME = 'cognote-exam-theme';
const pause = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

function savedTheme() {
  try {
    return localStorage.getItem(THEME) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light'; // on the server, or storage is blocked
  }
}

/** One mock in its own tab: the instructions, the exam, the marking and then the review. */
export default function MockPage() {
  const { id: notebookId, mockId } = useParams();
  const [theme, setTheme] = useState('light');
  const [mock, setMock] = useState(null);
  const [subject, setSubject] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [timeUp, setTimeUp] = useState(false);
  const [citation, setCitation] = useState(null);
  const { saves } = useKeys(); // tries again once a key was fixed
  const { id, status } = mock ?? {};
  const title = mock ? mockName({ number: mock.number, attempt: mock.format.attempt }) : '';

  // The new try takes the place of the old one in this tab.
  const retake = useCallback(async () => {
    const next = await api(`/mocks/${mockId}/retake`, { method: 'POST' });
    window.location.replace(`/notebooks/${notebookId}/mocks/${next.id}`);
  }, [mockId, notebookId]);

  useEffect(() => {
    // The server does not know the choice, so it can only be read here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(savedTheme());
    if (window.location.hash === '#retake') {
      retake().catch((e) => setError(e.message));
      return;
    }
    Promise.all([api(`/mocks/${mockId}`), api(`/notebooks/${notebookId}`)]).then(([paper, { notebook }]) => {
      setSubject(notebook.title);
      setMock(paper);
      setError('');
    }).catch((e) => setError(e.message));
  }, [mockId, notebookId, retake, saves]);

  useEffect(() => { if (title) document.title = `${title} | Cognote`; }, [title]);

  // Asks for the next few marks until every answer has been read.
  useEffect(() => {
    if (status !== 'marking') return;
    let stopped = false;
    (async () => {
      for (;;) {
        let now;
        try {
          now = await api(`/mocks/${id}/mark`, { method: 'POST' });
        } catch (e) {
          if (!stopped) setError(e.message);
          return;
        }
        if (stopped) return;
        setMock(now);
        if (now.status !== 'marking') return;
        if (now.wait) await pause(now.wait);
        if (stopped) return;
      }
    })();
    return () => { stopped = true; };
  }, [id, status, attempt, saves]);

  const swap = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    try {
      localStorage.setItem(THEME, next);
    } catch {
      // Not remembered for next time, but it works for now.
    }
  };
  const update = async (body) => setMock(await api(`/mocks/${id}`, { method: 'PATCH', body }));

  const finish = async (answers, late) => {
    try {
      await update({ answers, finish: true });
    } catch (e) {
      // It may have been handed in from another tab.
      const now = await api(`/mocks/${id}`).catch(() => null);
      if (!now || now.status === 'ready') throw e;
      setMock(now);
    }
    setTimeUp(late);
  };

  const toggle = (
    <button type="button" onClick={swap} aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'} title={theme === 'light' ? 'Dark mode' : 'Light mode'} className="exam-icon">
      {theme === 'light' ? <Moon className="size-[18px]" /> : <Sun className="size-[18px]" />}
    </button>
  );
  const covered = (box) => (
    <>
      <header className="exam-bar"><p className="exam-name">{title}</p><div className="exam-actions">{toggle}</div></header>
      <main className="exam-desk"><div className="exam-sheet"><Head mock={mock} title={title} subject={subject} /><Blank /></div></main>
      {box}
    </>
  );

  let screen;
  if (!mock) screen = error ? <Box title="This did not work"><p>{error}</p><div className="exam-buttons"><a href={`/notebooks/${notebookId}`} className="exam-main">Back to the notebook</a></div></Box> : <p role="status" className="sr-only">Loading</p>;
  else if (status === 'writing') screen = covered(<Box title="Not ready yet"><p>This paper is still being written. Start it from the exam simulator once it is ready.</p></Box>);
  else if (status === 'marking') {
    screen = covered(error ? (
      <Box title="Your answers are safe"><p role="alert">{error}</p><div className="exam-buttons"><button type="button" onClick={() => { setError(''); setAttempt(attempt + 1); }} className="exam-main">Go on</button></div></Box>
    ) : (
      <Box title={timeUp ? 'Time is up' : 'Handed in'}>
        <p role="status">{mock.wait ? 'Your free AI limit needs a short break. The marking goes on by itself.' : `Reading your answers, ${Math.min(mock.marked, mock.parts)} of ${mock.parts}.`}</p>
        <span aria-hidden="true" className="exam-progress"><span style={{ transform: `scaleX(${Math.max(0.04, mock.marked / mock.parts)})` }} /></span>
      </Box>
    ));
  } else if (status === 'marked') screen = <Review mock={mock} title={title} subject={subject} notebookId={notebookId} toggle={toggle} onRetake={retake} onCite={setCitation} />;
  else if (!mock.startedAt) screen = covered(<Before mock={mock} title={title} onStart={() => update({ start: true })} />);
  else {
    screen = (
      <Exam
        key={id}
        mock={mock}
        title={title}
        subject={subject}
        toggle={toggle}
        onSave={(answers) => api(`/mocks/${id}`, { method: 'PATCH', body: { answers } })}
        onFinish={finish}
      />
    );
  }

  return (
    // A new key for each stage, so that it opens at the top.
    <div key={status} data-theme={theme} className="exam">
      {screen}
      {citation && <PassageDialog key={citation.chunkId} citation={citation} onClose={() => setCitation(null)} />}
    </div>
  );
}
