let timeout;

self.onmessage = ({ data: { action, interval = 50, origin = Date.now(), workMs, restMs } }) => {
  clearTimeout(timeout);
  if (action !== 'START' || interval <= 0) return;

  function tick() {
    self.postMessage('TICK');
    // Schedule against the original clock so throttled or late ticks never accumulate drift.
    const elapsed = Math.max(0, Date.now() - origin);
    let delay = interval - (elapsed % interval);
    if (workMs !== undefined) {
      // Align to the next displayed second and the exact end of the phase,
      // including fractional durations, zero rest and countdown overtime.
      const cycle = workMs + (restMs ?? 0);
      const position = restMs === undefined ? elapsed : elapsed % cycle;
      const end = restMs !== undefined && position >= workMs ? cycle : workMs;
      delay = (((end - position) % interval) + interval) % interval || interval;
    }
    timeout = setTimeout(tick, delay);
  }
  tick();
};
