// Draw the whole collection before reshuffling, including across mute/unmute.
export function cafeQueue(count = 30, random = Math.random) {
  const bag: number[] = [];
  let last = 0;
  return () => {
    if (!bag.length) {
      for (let i = 1; i <= count; i++) bag.push(i);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[count - 1] === last) [bag[0], bag[count - 1]] = [last, bag[0]];
    }
    last = bag.pop()!;
    return last;
  };
}

const nextRoom = cafeQueue();
const fadeIn = Float32Array.from({ length: 128 }, (_, i) => Math.sin((Math.PI * i) / 254));
const fadeOut = fadeIn.slice().reverse();

// The rain is continuous. Schedule the overlapping rooms on the audio clock
// so a busy UI thread cannot interrupt a crossfade.
export function startCafe(context: AudioContext, output: AudioNode) {
  const bus = context.createGain();
  bus.connect(output);
  const controller = new AbortController();
  const { signal } = controller;
  const active = new Set<AudioBufferSourceNode>();
  let timer: number;

  async function load(name: string) {
    const response = await fetch('/sounds/' + name + '.mp3', { signal });
    if (!response.ok) throw new Error('Unavailable ambience');
    return context.decodeAudioData(await response.arrayBuffer());
  }

  function source(buffer: AudioBuffer) {
    const player = context.createBufferSource();
    player.buffer = buffer;
    const volume = context.createGain();
    player.connect(volume).connect(bus);
    active.add(player);
    player.onended = () => {
      active.delete(player);
      player.disconnect();
      volume.disconnect();
    };
    return { player, gain: volume.gain };
  }

  void load('rain')
    .then((buffer) => {
      if (signal.aborted) return;
      const { player, gain } = source(buffer);
      player.loop = true;
      // The master is exactly 77 s. Some decoders retain MP3 end padding.
      player.loopEnd = Math.min(77, buffer.duration);
      gain.setValueAtTime(0, context.currentTime);
      gain.linearRampToValueAtTime(1, context.currentTime + 2);
      player.start();
    })
    .catch(() => {
      /* Room playback is independent of the rain. */
    });

  async function queue(start = 0, failures = 0) {
    if (signal.aborted) return;
    try {
      const buffer = await load('room-' + String(nextRoom()).padStart(2, '0'));
      if (signal.aborted) return;
      const { player, gain } = source(buffer);
      const when = Math.max(context.currentTime, start);
      const overlap = Math.min(8, buffer.duration / 3);
      const next = when + buffer.duration - overlap;
      gain.setValueCurveAtTime(fadeIn, when, start && start === when ? overlap : 1.8);
      gain.setValueCurveAtTime(fadeOut, next, overlap);
      player.start(when);
      // Only the current room and its successor are needed. Leave ample
      // time for the network, decoding and background timer throttling.
      timer = window.setTimeout(() => void queue(next), (next - context.currentTime - 14) * 1000);
    } catch {
      if (!signal.aborted && failures < 2) {
        timer = window.setTimeout(() => void queue(start, failures + 1), 1200);
      }
    }
  }
  void queue();

  return {
    duck() {
      const now = context.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0.54, now, 0.04);
      bus.gain.setTargetAtTime(1, now + 0.65, 0.36);
    },
    stop() {
      controller.abort();
      window.clearTimeout(timer);
      for (const player of active) player.stop(context.currentTime + 0.05);
    },
  };
}
