import {
  memo,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from 'react';
import { animate, canAnimate, glide, settle } from './motion';
import { watchScale, type Scale } from './scale';

export type IntervalBeat = { phase: 'Work' | 'Rest'; round: number };
type Direction = 'clockwise' | 'counterclockwise';
export type DialHandle = { prepareReset: (direction: Direction) => void };

// Keep a stable set of physical slots so CSS can retarget a moving graduation
// in place. Unused marks fold into the rim toward their nearest neighbour.
const Marks = memo(function Marks({ ticks, divisions }: Pick<Scale, 'ticks' | 'divisions'>) {
  const slots = new Map<number, number>();
  for (let i = 0; i < ticks; i++) slots.set(Math.round((60 * i) / ticks), i);
  return (
    <g className="dial-marks">
      {Array.from({ length: 60 }, (_, slot) => {
        const mark = slots.get(slot);
        const major = mark !== undefined && mark % (ticks / divisions) === 0;
        const target = mark ?? Math.round((slot * ticks) / 60);
        const angle = (target * 360) / ticks;
        return (
          <g key={slot} style={{ transform: `rotate(${angle}deg)`, transitionDelay: `${slot}ms` }}>
            <line
              x1="120"
              x2="120"
              y1="14"
              y2="28"
              className={major ? 'major' : 'minor'}
              style={{
                opacity: mark === undefined ? 0 : 1,
                transform: `scaleY(${mark === undefined ? 0 : major ? 1 : 0.44})`,
                transitionDelay: `${slot}ms`,
              }}
            />
          </g>
        );
      })}
    </g>
  );
});

function Register({
  value,
  previous,
  x,
  y,
  className,
  clip,
  delay,
  onSettled,
}: {
  value: string;
  previous?: string;
  x: number;
  y: number;
  className: string;
  clip: string;
  delay: number;
  onSettled?: () => void;
}) {
  if (!value && !previous) return null;
  if (previous === undefined || previous === value) {
    return (
      <text x={x} y={y} className={className}>
        {value}
      </text>
    );
  }
  return (
    <g transform={`translate(${x} ${y})`}>
      <g clipPath={`url(#${clip})`}>
        <g
          key={value}
          className="dial-roll"
          style={{ animationDelay: delay + 'ms' }}
          onAnimationEnd={onSettled}
        >
          {previous && (
            <text className={className + ' dial-old-value'} aria-hidden="true">
              {previous}
            </text>
          )}
          {value && <text className={className}>{value}</text>}
        </g>
      </g>
    </g>
  );
}

const DialFace = memo(function DialFace({ scale }: { scale: Scale }) {
  const clip = useId();
  const [plate, setPlate] = useState<{ current: Scale; previous?: Scale }>({ current: scale });
  if (plate.current.legend !== scale.legend) {
    setPlate({ current: scale, previous: canAnimate() ? plate.current : undefined });
  }
  const previous = plate.previous;
  const step = previous && previous.span > scale.span ? -26 : 26;
  return (
    <g className="dial-face" style={{ '--roll-step': step + 'px' } as CSSProperties}>
      <defs>
        <clipPath id={clip}>
          <rect x="-73" y="-12" width="146" height="24" />
        </clipPath>
      </defs>
      <Marks ticks={scale.ticks} divisions={scale.divisions} />
      <g className="dial-labels">
        {scale.labels.map((value, i) => {
          const radians = (i * Math.PI) / 6;
          return (
            <Register
              key={i}
              value={value}
              previous={previous?.labels[i]}
              className={value.length > 3 ? 'dial-compact' : 'dial-number'}
              x={Number((120 + Math.sin(radians) * 77).toFixed(2))}
              y={Number((120 - Math.cos(radians) * 77).toFixed(2))}
              clip={clip}
              delay={i * 6}
            />
          );
        })}
      </g>
      <Register
        className="dial-unit"
        value={scale.legend}
        previous={previous?.legend}
        x={120}
        y={150}
        clip={clip}
        delay={70}
        onSettled={() => setPlate({ current: scale })}
      />
      <text className="dial-per-turn" x="120" y="166">
        per turn
      </text>
    </g>
  );
});

function paintedAngle(hand: SVGGElement) {
  const pose = hand.getCTM();
  return pose ? (Math.atan2(pose.b, pose.a) * 180) / Math.PI : 0;
}

export const Dial = memo(function Dial({
  ref,
  ms,
  duration,
  interval,
  running,
}: {
  ref: Ref<DialHandle>;
  ms: number;
  duration?: number;
  interval?: IntervalBeat;
  running: boolean;
}) {
  const scale = useMemo(() => watchScale(duration), [duration]);
  const angle = (ms / scale.span) * 360;
  const [initialAngle] = useState(angle);
  const setting = interval ? `${interval.round}-${interval.phase}-${duration}` : duration;
  const hand = useRef<SVGGElement>(null);
  const last = useRef({ angle, setting });
  const rewind = useRef<Direction | null>(null);
  const sweep = useRef<Animation | undefined>(undefined);
  useImperativeHandle(
    ref,
    () => ({
      prepareReset(direction) {
        rewind.current = direction;
      },
    }),
    [],
  );

  // Sample the actual painted pose before replacing the transform. A second
  // edit, reset or mode switch can arrive halfway through the previous sweep.
  useLayoutEffect(() => {
    const element = hand.current;
    if (!element) return;
    const previous = last.current;
    const direction = rewind.current;
    rewind.current = null;
    last.current = { angle, setting };
    const changed = previous.setting !== setting;
    if (!direction && !changed && previous.angle === angle) return;
    const from = paintedAngle(element);
    const clockwise = (((angle - from) % 360) + 360) % 360;
    let distance = clockwise > 180 ? clockwise - 360 : clockwise;
    let durationMs = 440;
    let easing = settle;
    const fast = running && scale.span <= 1000;
    if (direction) {
      if (Math.abs(distance) > 0.01) distance = direction === 'clockwise' ? clockwise : clockwise - 360;
      durationMs = 240 + Math.abs(distance) * 1.2;
      easing = glide;
    } else if (!changed && (fast || (!sweep.current?.pending && sweep.current?.playState !== 'running'))) {
      // Preserve whole turns on short running scales and in overtime.
      if (running && Math.abs(angle - previous.angle) >= 180 && Math.abs(angle - previous.angle) <= 360) {
        distance = angle - previous.angle;
      }
      durationMs = fast ? 100 : 150;
      easing = fast ? 'linear' : glide;
    }
    sweep.current?.cancel();
    element.style.transform = `rotate(${angle}deg)`;
    if (Math.abs(distance) < 0.01) return;
    sweep.current = animate(
      element,
      [{ transform: `rotate(${from}deg)` }, { transform: `rotate(${from + distance}deg)` }],
      durationMs,
      easing,
    );
  }, [angle, setting, running, scale.span]);

  return (
    <svg
      className="dial"
      viewBox="0 0 240 240"
      role={duration !== undefined ? 'img' : undefined}
      aria-hidden={duration === undefined ? true : undefined}
      aria-label={duration !== undefined ? scale.legend + ' per turn' : undefined}
    >
      <circle className="dial-rim" cx="120" cy="120" r="116" />
      <circle className="dial-track" cx="120" cy="120" r="89" />
      <DialFace scale={scale} />
      <g ref={hand} className="dial-hand" style={{ transform: `rotate(${initialAngle}deg)` }}>
        <path className="needle" d="M119 21 Q120 17 121 21 L123 133 Q120 138 117 133Z" />
      </g>
      <circle className="pin" cx="120" cy="120" r="7" />
      <circle className="pin-inner" cx="120" cy="120" r="2.5" />
    </svg>
  );
});
