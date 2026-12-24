import { useEffect, useEffectEvent, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { hapticMedium, hapticRigid, hapticSoft, hapticWarning } from '@/utils/haptics';

import { tickWatch } from '@/utils/audio';
import { shouldTick, type WatchReading } from '@/utils/soundTiming';
import { Readout, Roller } from './Readout';
import { Panel } from './Panel';
import type { Mode } from '../shared/ModeSwitcher';
import { Dial, type DialHandle, type IntervalBeat } from './Dial';

export function formatTime(ms: number, fraction = false, roundUp = false) {
  const seconds = (roundUp ? Math.ceil : Math.floor)(Math.max(0, ms) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = Math.floor(seconds / 3600);
  const clock =
    (hours ? pad(hours) + ':' : '') + pad(Math.floor(seconds / 60) % 60) + ':' + pad(seconds % 60);
  return fraction ? clock + '.' + pad(Math.floor(ms / 10) % 100) : clock;
}

type Props = {
  mode: Mode;
  laps?: number;
  label: string;
  ms: number;
  status: string;
  isRunning: boolean;
  elapsed: number;
  onToggle: () => void;
  onReset: () => void;
  onLap?: () => void;
  dialDuration?: number;
  interval?: IntervalBeat;
  progress: number;
  fraction?: boolean;
  overtime?: boolean;
  complete?: boolean;
  children?: ReactNode;
};

export function TimerDisplay({
  mode,
  laps = 0,
  label,
  ms,
  status,
  elapsed,
  isRunning,
  onToggle,
  onReset,
  onLap,
  dialDuration,
  interval,
  progress,
  fraction,
  overtime,
  complete,
  children,
}: Props) {
  const dial = useRef<DialHandle>(null);
  const time = formatTime(ms, fraction, !fraction && !overtime);
  const reading = useRef<WatchReading | undefined>(undefined);
  const phase = interval && interval.round + interval.phase;
  const seconds = (fraction || overtime ? Math.floor : Math.ceil)(ms / 1000);
  useLayoutEffect(() => {
    const next = { mode, seconds, phase, elapsed, running: isRunning && !complete };
    if (shouldTick(reading.current, next)) tickWatch();
    reading.current = next;
  }, [mode, seconds, phase, elapsed, isRunning, complete]);

  const action = isRunning ? 'Pause' : complete ? 'Done' : elapsed ? 'Resume' : 'Start';
  const toggle = () => {
    if (complete) return;
    (isRunning ? hapticSoft : hapticMedium)();
    onToggle();
  };
  const shortcut = useEffectEvent(toggle);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.code !== 'Space' ||
        event.repeat ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        !(event.target === document.body || event.target === document.documentElement)
      )
        return;
      event.preventDefault();
      shortcut();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <section className="instrument" aria-label={label}>
      <div className="face" data-mode={mode}>
        <div className="face-body">
          <h2 className="face-title">
            <Roller value={label} />
          </h2>
          <Readout time={time} overtime={overtime} />
          <div className="status" data-active={isRunning} data-alert={overtime} role="status">
            <i aria-hidden="true" />
            <Roller value={status} />
          </div>
          <div className="actions">
            <button
              type="button"
              className="primary"
              onClick={toggle}
              disabled={complete}
              aria-keyshortcuts="Space"
            >
              <span className="play-icon" data-playing={isRunning}>
                <Play />
                <Pause />
              </span>
              <Roller value={action} />
              <kbd aria-hidden="true">Space</kbd>
            </button>
            <button
              type="button"
              className="secondary"
              disabled={!elapsed && !isRunning}
              onClick={() => {
                hapticWarning();
                const direction = dialDuration === undefined || overtime ? 'counterclockwise' : 'clockwise';
                dial.current?.prepareReset(direction);
                onReset();
              }}
            >
              <RotateCcw />
              Reset
            </button>
            <button
              type="button"
              className="secondary"
              data-lap=""
              aria-hidden={!onLap}
              disabled={!isRunning || !onLap}
              onClick={() => {
                hapticRigid();
                onLap?.();
              }}
            >
              <Flag />
              Lap
            </button>
          </div>
        </div>
        <div className="dial-well">
          <Dial
            ref={dial}
            running={isRunning}
            ms={dialDuration === undefined ? Math.floor(ms / 1000) * 1000 : ms}
            duration={dialDuration}
            interval={interval}
          />
        </div>
        <div className="progress-track" aria-hidden="true">
          <span style={{ transform: `scaleX(${Math.max(0, Math.min(1, progress))})` }} />
        </div>
      </div>
      <Panel panel={mode === 'stopwatch' && !laps ? 'empty' : mode} rows={laps}>
        {children}
      </Panel>
    </section>
  );
}
