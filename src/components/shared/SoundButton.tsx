import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { hapticSelection } from '@/utils/haptics';
import { setSound, settings } from '@/utils/audio';
import { canAnimate } from '../TimerDisplay/motion';

// A common outline and two detail strokes let the metalwork change shape
// in place. Each cubic segment has the same counterpart in every glyph.
const shapes = [
  'M11 4 C11 4 11 8 11 12 C11 16 11 20 11 20 C10 19 8 17 6 15 L3 15 C2 15 2 15 2 14 L2 10 C2 9 2 9 3 9 L6 9 Q8 7 11 4 L11 4 Z M16 9 C17 10 21 14 22 15 L22 15 L22 15 M16 15 C17 14 21 10 22 9 L22 9 L22 9',
  'M12 4 C16 4 18 7 18 11 C18 14 20 15 20 16 C20 17 20 17 19 17 L5 17 C4 17 4 17 4 16 L5 14 C7 11 4 4 12 4 L12 4 Q12 4 12 4 L12 4 Z M10 20 C11 21.6 13 21.6 14 20 L14 20 L14 20 M12 2 C12 2 12 3 12 4 L12 4 L12 4',
  'M12 2 C17.52 2 22 6.48 22 12 C22 17.52 17.52 22 12 22 C12 22 12 22 12 22 L12 22 C6.48 22 2 17.52 2 12 L2 12 C2 6.48 6.48 2 12 2 L12 2 Q12 2 12 2 L12 2 Z M12 12 C13 12.5 15 14 16 14.5 L16 14.5 L16 14.5 M12 6 C12 8 12 10 12 12 L12 12 L12 12',
  'M5 3 C8 3 16 3 19 3 C20 3 21.5 8 22 9 C22 12.5 17.7 13.5 17 10 L17 10 C16 13 13 13 12 10 L12 10 C11 13 8 13 7 10 L7 10 Q2 14 2 9 L5 3 Z M4 12 C4 12 4 21 4 21 L20 21 L20 12 M10 21 C10 21 10 15 10 15 L14 15 L14 21',
];

const number = /-?\d+(?:\.\d+)?/g;
const points = shapes.map((path) => path.match(number)!.map(Number));

function SoundIcon({ index }: { index: number }) {
  const path = useRef<SVGPathElement>(null);
  const current = useRef(points[0]);

  useLayoutEffect(() => {
    const glyph = path.current!;
    const from = current.current;
    const to = points[index];
    if (from === to) return;
    const start = performance.now();
    let frame: number;
    function draw(now: number) {
      const t = canAnimate() ? Math.min(1, Math.max(0, now - start) / 310) : 1;
      const amount = t * t * (3 - 2 * t);
      current.current = t === 1 ? to : to.map((end, i) => from[i] + (end - from[i]) * amount);
      let i = 0;
      glyph.setAttribute(
        'd',
        shapes[index].replace(number, () => String(current.current[i++])),
      );
      if (t < 1) frame = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [index]);

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path ref={path} d={shapes[0]} />
    </svg>
  );
}

export function SoundButton() {
  const [index, setIndex] = useState(0);
  const next = (index + 1) % settings.length;
  const label = 'Sound: ' + settings[index] + '. Switch to ' + settings[next];
  useEffect(() => () => setSound('Muted'), []);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => {
        hapticSelection();
        setSound(settings[next]);
        setIndex(next);
      }}
    >
      <SoundIcon index={index} />
      <span className="sr-only" aria-live="polite">
        {settings[index]}
      </span>
    </button>
  );
}
