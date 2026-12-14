import { useCallback, useEffect, useRef, useState } from 'react';

type Schedule = {
  step?: number;
  backgroundStep?: number;
  workMs?: number;
  restMs?: number;
};

export function useTimerEngine(
  enteredAt: number,
  { step = 1000, backgroundStep = step, workMs, restMs }: Schedule,
) {
  const [elapsed, setElapsed] = useState(0);
  const [origin, setOrigin] = useState<number | null>(null);
  const saved = useRef(0);
  const originRef = useRef<number | null>(null);

  const readElapsed = useCallback(
    () => (originRef.current === null ? saved.current : Math.max(0, Date.now() - originRef.current)),
    [],
  );

  useEffect(() => {
    if (origin === null || !step) return;
    const worker = new Worker('/timer.worker.js');
    function schedule() {
      const interval = document.hidden ? backgroundStep : step;
      worker.postMessage({ action: interval ? 'START' : 'STOP', interval, origin, workMs, restMs });
    }
    worker.onmessage = () => {
      if (originRef.current === origin) setElapsed(readElapsed());
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => {
      document.removeEventListener('visibilitychange', schedule);
      worker.terminate();
    };
  }, [origin, step, backgroundStep, readElapsed, workMs, restMs]);

  const start = () => {
    if (originRef.current !== null) return;
    originRef.current = Date.now() - saved.current;
    setOrigin(originRef.current);
  };
  const stopAt = useCallback((time: number) => {
    saved.current = time;
    originRef.current = null;
    setOrigin(null);
    setElapsed(time);
  }, []);
  return {
    // The stopwatch worker sleeps offscreen. Render the current reading on
    // the first frame back, before its first message can arrive.
    elapsed: origin === null ? elapsed : Math.max(elapsed, enteredAt - origin),
    isRunning: origin !== null,
    start,
    readElapsed,
    stopAt,
    pause: () => stopAt(readElapsed()),
    reset: () => stopAt(0),
  };
}
