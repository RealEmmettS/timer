import { DurationField, toMilliseconds, type Duration } from '@/components/shared/DurationField';
import { useEffect, useRef, useState } from 'react';
import { useTimerEngine } from '@/hooks/useTimerEngine';
import { Roller } from '@/components/TimerDisplay/Readout';
import { TimerDisplay } from '@/components/TimerDisplay';
import { NumberField } from '@/components/shared/NumberField';
import { prepareAudio, playCue } from '@/utils/audio';
import { hapticNudge, hapticSuccess } from '@/utils/haptics';

type Phase = 'Work' | 'Rest';

function workoutLength(ms: number) {
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  const seconds = (ms % 60000) / 1000;
  return (
    [hours && hours + 'h', minutes && minutes + 'm', seconds && seconds + 's'].filter(Boolean).join(' ') ||
    '0s'
  );
}

export default function useInterval(active: boolean, enteredAt: number) {
  const [work, setWork] = useState<Duration>({ amount: 20, unit: 'sec' });
  const [rest, setRest] = useState<Duration>({ amount: 10, unit: 'sec' });
  const [rounds, setRounds] = useState(8);
  const [previewPhase, setPreviewPhase] = useState<Phase>('Work');
  const workMs = toMilliseconds(work);
  const restMs = toMilliseconds(rest);
  const shortPhase = workMs <= 1000 || (restMs > 0 && restMs <= 1000);
  const cycle = workMs + restMs;
  const total = rounds * cycle;
  const clock = useTimerEngine(enteredAt, {
    finishAt: total,
    workMs,
    restMs,
    step: active && shortPhase ? 100 : 1000,
    backgroundStep: 1000,
  });
  const round = Math.min(rounds, Math.floor(clock.elapsed / cycle) + 1);
  const inCycle = clock.elapsed % cycle;
  const isWork = inCycle < workMs;
  const complete = clock.elapsed >= total;
  const { isRunning, stopAt } = clock;
  const ready = !isRunning && clock.elapsed === 0;
  const activePhase = isWork ? 'Work' : 'Rest';
  const phase = restMs === 0 ? 'Work' : complete ? 'Rest' : ready ? previewPhase : activePhase;
  const phaseDuration = phase === 'Work' ? workMs : restMs;
  const remaining = complete ? 0 : ready ? phaseDuration : (isWork ? workMs : cycle) - inCycle;
  const previousPhase = useRef({ isWork, round });

  useEffect(() => {
    if (isRunning && complete) {
      stopAt(total);
      playCue('finish');
      hapticSuccess();
    } else if (isRunning && (previousPhase.current.isWork !== isWork || previousPhase.current.round !== round)) {
      playCue(isWork ? 'work' : 'rest');
      if (previousPhase.current.isWork !== isWork) hapticNudge();
    }
    previousPhase.current = { isWork, round };
  }, [isRunning, complete, isWork, round, total, stopAt]);

  if (!active) return null;
  const state = complete
    ? 'Complete'
    : isRunning
      ? phase
      : !ready
        ? 'Paused'
        : phase === 'Rest'
          ? 'Rest preview'
          : 'Ready';
  return (
    <TimerDisplay
      mode="interval"
      label={complete ? 'Workout complete' : phase + ' interval'}
      ms={remaining}
      dialDuration={phaseDuration}
      interval={{ phase, round }}
      progress={remaining / phaseDuration}
      elapsed={clock.elapsed}
      isRunning={isRunning}
      complete={complete}
      status={`${state} · Round ${round} of ${rounds}`}
      onToggle={() => {
        if (isRunning) clock.pause();
        else {
          setPreviewPhase('Work');
          prepareAudio();
          clock.start();
        }
      }}
      onReset={() => {
        setPreviewPhase('Work');
        clock.reset();
      }}
    >
      <div className="settings interval-settings">
        <DurationField
          label="Work"
          minMs={1000}
          duration={work}
          disabled={isRunning}
          onChange={setWork}
          onPreview={() => setPreviewPhase('Work')}
        />
        <DurationField
          label="Rest"
          duration={rest}
          disabled={isRunning}
          onChange={setRest}
          onPreview={() => setPreviewPhase('Rest')}
        />
        <NumberField label="Rounds" value={rounds} min={1} disabled={isRunning} onChange={setRounds} />
        <div className="workout-total">
          <span className="setting-label">Workout total</span>
          <span>
            <Roller value={workoutLength(total)} />
          </span>
        </div>
      </div>
    </TimerDisplay>
  );
}
