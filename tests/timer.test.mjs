import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';
import { watchScale } from '../src/components/TimerDisplay/scale.ts';

test('watch faces select the first familiar span and align labels with major ticks', () => {
  let previous = 0;
  for (const [seconds, legend, ticks, divisions] of [
    [1, '1000 ms', 40, 4],
    [6, '6 sec', 60, 6],
    [12, '12 sec', 60, 12],
    [30, '30 sec', 30, 6],
    [60, '60 sec', 60, 12],
    [180, '180 sec', 60, 12],
    [1800, '30 min', 30, 6],
    [3600, '60 min', 60, 12],
    [7200, '120 min', 60, 12],
    [21600, '6 hr', 36, 6],
    [43200, '12 hr', 60, 12],
    [86400, '24 hr', 48, 12],
    [172800, '48 hr', 48, 12],
    [432000, '120 hr', 48, 12],
  ]) {
    const span = seconds * 1000;
    const face = watchScale(span);
    assert.deepEqual(face, watchScale(previous + 1));
    assert.deepEqual([face.span, face.legend, face.ticks, face.divisions], [span, legend, ticks, divisions]);
    assert.equal(face.labels.filter(Boolean).length, divisions);
    face.labels.forEach((label, index) => {
      if (label) {
        assert.equal((index * divisions) % 12, 0);
        assert.equal(Number(label), (parseInt(legend) * index) / 12);
      }
    });
    previous = span;
  }
});

test('zero, stopwatch, common minute settings and very long durations', () => {
  assert.deepEqual(watchScale(0), watchScale());
  assert.equal(watchScale().legend, '60 sec');
  for (const minutes of [5, 20, 27]) {
    const face = watchScale(minutes * 60000);
    assert.equal(face.legend, '30 min');
    assert.deepEqual(face.labels.filter(Boolean), ['0', '5', '10', '15', '20', '25']);
  }
  assert.ok(watchScale(Number.MAX_SAFE_INTEGER).span >= Number.MAX_SAFE_INTEGER);
});

const source = readFileSync(new URL('../public/timer.worker.js', import.meta.url), 'utf8');

function nextTick(elapsed, schedule) {
  let delay;
  const self = { postMessage: (message) => assert.equal(message, 'TICK') };
  runInNewContext(source, {
    self,
    Date: { now: () => elapsed },
    setTimeout: (_, ms) => {
      delay = ms;
    },
    clearTimeout: () => {
      delay = undefined;
    },
  });
  self.onmessage({ data: { action: 'START', interval: 1000, origin: 0, ...schedule } });
  return delay;
}

test('fractional countdown, overtime and late worker messages align to the original deadline', () => {
  const countdown = { workMs: 1250 };
  assert.equal(nextTick(0, countdown), 250);
  assert.equal(nextTick(259, countdown), 991);
  assert.equal(nextTick(1300, countdown), 950);
  assert.equal(nextTick(450, { workMs: 0 }), 550);
});

test('work, rest, repeated rounds and stopwatch ticks use their own time boundaries', () => {
  const workout = { workMs: 1250, restMs: 350 };
  assert.equal(nextTick(1100, workout), 150);
  assert.equal(nextTick(1250, workout), 350);
  assert.equal(nextTick(1600, workout), 250);
  assert.equal(nextTick(2510, { ...workout, restMs: 0 }), 240);
  assert.equal(nextTick(815, { interval: 50 }), 35);
  assert.equal(nextTick(815, { action: 'STOP' }), undefined);
});
