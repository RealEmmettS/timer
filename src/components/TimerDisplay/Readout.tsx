import { canAnimate } from './motion';
import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

// The outgoing value is decorative. Only the new text is in the DOM and
// changing one digit never restarts the motion of its neighbours.
export const Roller = memo(function Roller({ value, delay = 0 }: { value: string; delay?: number }) {
  const [pair, setPair] = useState({ value, before: '' });
  if (value !== pair.value) setPair({ value, before: canAnimate() ? pair.value : '' });
  return (
    <span className="roller">
      <span
        key={value}
        data-before={pair.before || undefined}
        style={{ animationDelay: delay + 'ms' }}
        onAnimationEnd={(event) => {
          if (event.animationName === 'roll-in') setPair({ value, before: '' });
        }}
      >
        {value}
      </span>
    </span>
  );
});

function Digits({ value }: { value: string }) {
  return Array.from(value, (digit, i) => <Roller key={value.length - i} value={digit} delay={i * 12} />);
}

// Retain only the visual imprint of an outgoing prefix or fraction. Keep the
// live hundredths unanimated and avoid extra renders on every fast tick.
const OptionalPart = memo(function OptionalPart({
  part,
  value,
}: {
  part: 'sign' | 'hours' | 'fraction';
  value: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = ref.current!;
    if (value) {
      node.dataset.imprint = value;
      return;
    }
    if (!node.dataset.imprint) return;
    // Discard the old glyphs once they have faded, including when motion
    // is disabled or the switch is interrupted.
    const clear = () => {
      if (node.dataset.show === 'false') delete node.dataset.imprint;
    };
    const fade = node.getAnimations().find((animation) =>
      animation instanceof CSSTransition && animation.transitionProperty === 'opacity',
    );
    if (fade) fade.finished.then(clear, clear);
    else clear();
  }, [value]);
  return (
    <span ref={ref} className={part} data-show={!!value} aria-hidden="true">
      {part === 'hours' ? <Digits value={value} /> : value}
    </span>
  );
});

export function Readout({ time, overtime }: { time: string; overtime?: boolean }) {
  const [whole, decimal] = time.split('.');
  const hours = whole.slice(0, -5);

  return (
    <div className="readout-wrap">
      <div
        className="readout"
        role="timer"
        aria-live="off"
        aria-label={(overtime ? '+' : '') + time}
        style={{ '--hours': hours.length, '--extra': decimal ? 1.6 : overtime ? 0.6 : 0 } as CSSProperties}
      >
        <OptionalPart part="sign" value={overtime ? '+' : ''} />
        <OptionalPart part="hours" value={hours} />
        <Digits value={whole.slice(-5)} />
        <OptionalPart part="fraction" value={decimal ? '.' + decimal : ''} />
      </div>
    </div>
  );
}
