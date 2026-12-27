import { useEffect, useEffectEvent, useState } from 'react';
import { api } from '@/lib/client-api';

const pause = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

/** Asks for the next few questions of an unfinished paper until it is ready. { id, now, error, again } */
export function useMockWriter(mocks, onDone) {
  const id = mocks.findLast((m) => m.status === 'writing')?.id; // the oldest first
  const [work, setWork] = useState({}); // `now` is the paper as it was last sent
  const [attempt, setAttempt] = useState(0);
  const done = useEffectEvent(onDone);

  useEffect(() => {
    if (!id) return;
    let stopped = false;
    (async () => {
      for (;;) {
        let now;
        try {
          now = await api(`/mocks/${id}/write`, { method: 'POST' });
        } catch (e) {
          if (!stopped) setWork({ id, error: e.message });
          return;
        }
        if (stopped) return;
        setWork({ id, now });
        if (now.status !== 'writing') return done();
        if (now.wait) await pause(now.wait);
        if (stopped) return;
      }
    })();
    return () => { stopped = true; };
  }, [id, attempt]);

  return { ...(work.id === id && work), id, again: () => { setWork({}); setAttempt(attempt + 1); } };
}
