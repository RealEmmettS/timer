import { useCallback, useEffect, useRef, useState } from 'react';
import { playCue } from '@/utils/audio';
import { nextHour } from '@/utils/soundTiming';

type Schedule = {
  finishAt?: number;
  step?: number;
  backgroundStep?: number;
  workMs?: number;
  restMs?: number;
};

export function useTimerEngine(
  enteredAt: number,
  { step = 1000, backgroundStep = step, workMs, restMs, finishAt = workMs }: Schedule,
) {
  const [elapsed, setElapsed] = useState(0);
  const [origin, setOrigin] = useState<number | null>(null);
  const saved = useRef(0);
  const originRef = useRef<number | null>(null);

  const readElapsed = useCallback(
    () => (originRef.current === null ? saved.current : Math.max(0, Date.now() - originRef.current)),
    [],
  );

  // The stopwatch has no display updates offscreen. Its hour marks must
  // still follow the original start time and the accumulated pause time.
  useEffect(() => {
    if (origin === null) return;
    let timer: number;
    function arm() {
      const elapsed = readElapsed();
      const mark = nextHour(elapsed);
      timer = window.setTimeout(() => {
        if (originRef.current !== origin) return;
        const late = readElapsed() - mark;
        if (late >= 0 && late < 1000 && mark !== finishAt) playCue('hour');
        arm();
      }, mark - elapsed);
    }
    arm();
    return () => window.clearTimeout(timer);
  }, [origin, readElapsed, finishAt]);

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
