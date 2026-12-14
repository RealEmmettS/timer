import { useLayoutEffect, useRef } from 'react';
import { animate, settle } from '../TimerDisplay/motion';
import { Hourglass, Repeat2, Timer } from 'lucide-react';
import { hapticSelection } from '@/utils/haptics';

const modes = [
  { id: 'countdown', label: 'Countdown', icon: Hourglass },
  { id: 'stopwatch', label: 'Stopwatch', icon: Timer },
  { id: 'interval', label: 'Interval', icon: Repeat2 },
] as const;
export type Mode = (typeof modes)[number]['id'];

export function ModeSwitcher({ activeMode, onChange }: { activeMode: Mode; onChange: (mode: Mode) => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const underline = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const line = underline.current!;
    const group = bar.current!;
    const active = group.querySelector<HTMLButtonElement>('[aria-pressed="true"]')!;
    function position(moving: boolean) {
      const from = line.getBoundingClientRect();
      const to = active.getBoundingClientRect();
      const x = to.left - group.getBoundingClientRect().left;
      if (
        Math.abs(parseFloat(line.style.left) - x) < 0.01 &&
        Math.abs(parseFloat(line.style.width) - to.width) < 0.01
      )
        return;
      line.getAnimations().forEach((animation) => animation.cancel());
      line.style.left = x + 'px';
      line.style.width = to.width + 'px';
      if (!moving || !from.width || !to.width) return;
      const offset = from.left - to.left;
      animate(
        line,
        [
          { transform: `translateX(${offset}px) scaleX(${from.width / to.width})` },
          { transform: `translateX(${offset * 0.5 - 9}px) scaleX(1.2)`, offset: 0.5 },
          { transform: 'none' },
        ],
        420,
        settle,
      );
    }
    position(true);
    const resize = new ResizeObserver(() => position(false));
    resize.observe(group);
    for (const button of group.querySelectorAll('button')) resize.observe(button);
    return () => resize.disconnect();
  }, [activeMode]);
  return (
    <div ref={bar} className="mode-bar" role="group" aria-label="Timer mode">
      {modes.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === activeMode}
          onClick={() => {
            if (id !== activeMode) {
              hapticSelection();
              onChange(id);
            }
          }}
        >
          <Icon aria-hidden="true" size={17} />
          {label}
        </button>
      ))}
      <span className="mode-line" aria-hidden="true" ref={underline} />
    </div>
  );
}
