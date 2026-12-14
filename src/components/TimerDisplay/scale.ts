const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// One revolution, number of graduations, number of numbered divisions.
// Keep the same scale for a whole run, even as remaining time crosses a preset.
const presets = [
  [SECOND, 40, 4],
  [6 * SECOND, 60, 6],
  [12 * SECOND, 60, 12],
  [30 * SECOND, 30, 6],
  [MINUTE, 60, 12],
  [3 * MINUTE, 60, 12],
  [30 * MINUTE, 30, 6],
  [HOUR, 60, 12],
  [2 * HOUR, 60, 12],
  [6 * HOUR, 36, 6],
  [12 * HOUR, 60, 12],
  [DAY, 48, 12],
] as const;

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
function formatNumber(value: number) {
  return value >= 10000 ? compact.format(value) : String(value);
}

function extended(duration: number) {
  const days = duration / DAY;
  const magnitude = 10 ** Math.floor(Math.log10(days));
  const step = [1, 2, 5, 10].find((n) => n * magnitude >= days) ?? 10;
  return [step * magnitude * DAY, 48, 12] as const;
}

export function watchScale(duration?: number) {
  const time = duration || MINUTE;
  const [span, ticks, divisions] = presets.find(([limit]) => time <= limit) ?? extended(time);
  const [amount, unit] =
    span <= SECOND
      ? ([span, 'ms'] as const)
      : span <= 3 * MINUTE
        ? ([span / SECOND, 'sec'] as const)
        : span <= 2 * HOUR
          ? ([span / MINUTE, 'min'] as const)
          : ([span / HOUR, 'hr'] as const);
  const labels = Array.from({ length: 12 }, (_, i) => {
    if (i % (12 / divisions)) return '';
    const value = formatNumber((amount * i) / 12);
    return amount === 60 ? value.padStart(2, '0') : value;
  });
  return { span, ticks, divisions, labels, legend: formatNumber(amount) + ' ' + unit };
}
export type Scale = ReturnType<typeof watchScale>;
