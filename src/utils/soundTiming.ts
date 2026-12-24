export const hour = 3_600_000;

export function nextHour(elapsed: number) {
  return (Math.floor(elapsed / hour) + 1) * hour;
}

export type WatchReading = {
  mode: string;
  seconds: number;
  running: boolean;
  phase?: string;
  elapsed: number;
};

// Only the displayed clock ticks. Entering a mode, editing a duration or
// moving between phases can also change digits without a second passing.
export function shouldTick(before: WatchReading | undefined, after: WatchReading) {
  return (
    !!before &&
    before.mode === after.mode &&
    before.phase === after.phase &&
    before.running &&
    after.running &&
    after.elapsed > before.elapsed &&
    before.seconds !== after.seconds &&
    !(after.mode === 'countdown' && after.seconds === 0) &&
    Math.floor(before.elapsed / hour) === Math.floor(after.elapsed / hour)
  );
}
