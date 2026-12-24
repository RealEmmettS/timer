import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cafeQueue } from '../src/utils/cafe.ts';
import { hour, nextHour, shouldTick } from '../src/utils/soundTiming.ts';

test('every shuffled round plays all 30 distinct rooms with no adjacent repeats', () => {
  let seed = 71;
  const next = cafeQueue(30, () => (seed = (seed * 48271) % 2147483647) / 2147483647);
  let previous;
  for (let cycle = 0; cycle < 200; cycle++) {
    const round = Array.from({ length: 30 }, next);
    assert.equal(new Set(round).size, 30);
    assert.equal(Math.min(...round), 1);
    assert.equal(Math.max(...round), 30);
    assert.notEqual(round[0], previous);
    previous = round.at(-1);
  }
  const pair = cafeQueue(2, () => 0.99);
  assert.deepEqual(Array.from({ length: 6 }, pair), [2, 1, 2, 1, 2, 1]);
});

test('the playable sound files are present, distinct and independent of the app bundle', () => {
  const load = (name) => readFileSync(new URL('../public/sounds/' + name, import.meta.url));
  const rooms = new Set();
  for (let i = 1; i <= 30; i++) {
    const room = load('room-' + String(i).padStart(2, '0') + '.mp3');
    assert.ok(room.length > 100_000);
    rooms.add(room.subarray(4096, 4352).toString('base64'));
  }
  assert.equal(rooms.size, 30);
  assert.ok(load('rain.mp3').length > 100_000);
  for (const cue of ['finish', 'lap', 'hour', 'work', 'rest', 'tick', 'tock']) {
    const wav = load(cue + '.wav');
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
    assert.equal(wav.readUInt32LE(4) + 8, wav.length);
  }
});

test('hour marks use elapsed time and skip previously crossed hours', () => {
  assert.equal(nextHour(0), hour);
  assert.equal(nextHour(hour - 1), hour);
  assert.equal(nextHour(hour), 2 * hour);
  assert.equal(nextHour(3 * hour + 50), 4 * hour);
});

test('ticks follow the readout through fractional durations, zero and overtime', () => {
  const ready = { mode: 'countdown', running: false, elapsed: 0, seconds: 3 };
  const start = { ...ready, running: true };
  const second = { ...start, elapsed: 500, seconds: 2 };
  const last = { ...start, elapsed: 1500, seconds: 1 };
  const zero = { ...start, elapsed: 2500, seconds: 0 };
  const overtime = { ...start, elapsed: 3500, seconds: 1 };
  assert.equal(shouldTick(undefined, start), false);
  assert.equal(shouldTick(ready, start), false);
  assert.equal(shouldTick(start, second), true);
  assert.equal(shouldTick(second, last), true);
  assert.equal(shouldTick(last, zero), false);
  assert.equal(shouldTick(zero, overtime), true);
  assert.equal(shouldTick(overtime, ready), false);
});

test('fractions, other timers, pauses, phases, finishes and hour chimes do not add ticks', () => {
  const watch = { mode: 'stopwatch', running: true, elapsed: 950, seconds: 0 };
  const beat = { ...watch, elapsed: 1000, seconds: 1 };
  assert.equal(shouldTick(watch, { ...watch, elapsed: 990 }), false);
  assert.equal(shouldTick(watch, beat), true);
  assert.equal(shouldTick(watch, { ...beat, running: false }), false);
  assert.equal(shouldTick({ ...watch, running: false }, beat), false);
  assert.equal(shouldTick(watch, { ...beat, mode: 'interval' }), false);
  assert.equal(shouldTick(watch, { ...beat, seconds: 3600, elapsed: hour }), false);
  const work = { mode: 'interval', running: true, elapsed: 3000, seconds: 1, phase: '1Work' };
  const end = { ...work, seconds: 0, elapsed: 4000 };
  assert.equal(shouldTick(work, { ...end, phase: '1Rest', seconds: 2 }), false);
  assert.equal(shouldTick(work, { ...end, phase: '2Work', seconds: 4 }), false);
  assert.equal(shouldTick(work, { ...end, running: false }), false);
});
