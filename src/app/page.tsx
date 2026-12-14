'use client';

import { createElement, useState } from 'react';
import { Moon, Sun, Volume2, VolumeX } from 'lucide-react';
import { ModeSwitcher, type Mode } from '@/components/shared/ModeSwitcher';
import { DurationUnitProvider } from '@/components/shared/DurationField';
import useCountdown from '@/components/modes/CountdownView';
import useStopwatch from '@/components/modes/StopwatchView';
import useInterval from '@/components/modes/IntervalView';
import InteractiveGridBackground from '@/components/InteractiveGridBackground';
import { prepareAudio } from '@/utils/audio';
import { hapticSelection } from '@/utils/haptics';

// The three clocks keep their own state. Returning one TimerDisplay at the
// same React position lets the real instrument stay mounted through a switch.
function Instrument({ mode, enteredAt, sound }: { mode: Mode; enteredAt: number; sound: boolean }) {
  const countdown = useCountdown(mode === 'countdown', sound, enteredAt);
  const stopwatch = useStopwatch(mode === 'stopwatch', enteredAt);
  const interval = useInterval(mode === 'interval', sound, enteredAt);
  return countdown ?? stopwatch ?? interval;
}

export default function Home() {
  const [selection, select] = useState<{ mode: Mode; enteredAt: number }>({
    mode: 'countdown',
    enteredAt: 0,
  });
  const [sound, setSound] = useState(true);

  function toggleTheme() {
    hapticSelection();
    const root = document.documentElement;
    const current =
      root.dataset.theme ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    root.dataset.theme = current === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem('timer-theme', root.dataset.theme);
    } catch {
      /* Storage is optional. */
    }
  }
  return (
    <main className="workspace">
      <InteractiveGridBackground />
      <header className="masthead">
        <div className="masthead-inner">
          <h1 className="masthead-title">
            {createElement('shaughv-mark', { 'data-static': '', 'aria-label': 'SHAUGHV', role: 'img' })}
            <span className="mast-divider" aria-hidden="true" />
            Timer
          </h1>
          <div className="tools">
            <button
              type="button"
              aria-label="Timer sounds"
              aria-pressed={sound}
              title={sound ? 'Mute timer sounds' : 'Enable timer sounds'}
              onClick={() => {
                hapticSelection();
                if (!sound) prepareAudio();
                setSound(!sound);
              }}
            >
              <Volume2 className="sound-on" />
              <VolumeX className="sound-off" />
            </button>
            <button
              type="button"
              aria-label="Switch color theme"
              title="Switch color theme"
              onClick={toggleTheme}
            >
              <Sun className="sun" />
              <Moon className="moon" />
            </button>
          </div>
        </div>
      </header>
      <div className="workbench">
        <ModeSwitcher
          activeMode={selection.mode}
          onChange={(mode) => select({ mode, enteredAt: Date.now() })}
        />
        <DurationUnitProvider>
          <Instrument {...selection} sound={sound} />
        </DurationUnitProvider>
      </div>
    </main>
  );
}
