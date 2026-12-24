import { memo, useLayoutEffect, useRef, useState } from 'react';
import { animate } from '../TimerDisplay/motion';
import { playCue, prepareAudio } from '@/utils/audio';
import { useTimerEngine } from '@/hooks/useTimerEngine';
import { TimerDisplay, formatTime } from '@/components/TimerDisplay';

const LapList = memo(function LapList({ laps }: { laps: number[] }) {
  const rows = useRef<HTMLTableSectionElement>(null);
  const previous = useRef(laps.length);
  useLayoutEffect(() => {
    const body = rows.current;
    const latest = body?.firstElementChild;
    if (body && latest && laps.length > previous.current) {
      animate(
        body,
        [
          { transform: `translateY(-${latest.getBoundingClientRect().height}px)` },
          { transform: 'translateY(0)' },
        ],
        250,
      );
    }
    previous.current = laps.length;
  }, [laps.length]);
  return (
    <div className="lap-scroll">
      <table className="laps">
        <caption className="sr-only">Stopwatch laps</caption>
        <thead>
          <tr>
            <th>Lap</th>
            <th>Split</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody ref={rows}>
          {laps
            .map((time, i) => (
              <tr key={i}>
                <th scope="row">{String(i + 1).padStart(2, '0')}</th>
                <td>{formatTime(time - (laps[i - 1] ?? 0), true)}</td>
                <td>{formatTime(time, true)}</td>
              </tr>
            ))
            .reverse()}
        </tbody>
      </table>
    </div>
  );
});

export default function useStopwatch(active: boolean, enteredAt: number) {
  const clock = useTimerEngine(enteredAt, { step: active ? 50 : 0, backgroundStep: 0 });
  const [laps, setLaps] = useState<number[]>([]);
  if (!active) return null;
  return (
    <TimerDisplay
      mode="stopwatch"
      laps={laps.length}
      label="Elapsed time"
      ms={clock.elapsed}
      progress={(clock.elapsed % 60000) / 60000}
      fraction
      elapsed={clock.elapsed}
      isRunning={clock.isRunning}
      status={clock.isRunning ? 'Timing' : clock.elapsed ? 'Paused' : 'Ready'}
      onToggle={() => {
        if (clock.isRunning) clock.pause();
        else {
          prepareAudio();
          clock.start();
        }
      }}
      onReset={() => {
        clock.reset();
        setLaps([]);
      }}
      onLap={() => {
        const time = clock.readElapsed();
        setLaps((prev) => [...prev, time]);
        playCue('lap');
      }}
    >
      {laps.length > 0 && <LapList laps={laps} />}
    </TimerDisplay>
  );
}
