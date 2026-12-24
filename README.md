# SHAUGHV Timer

A countdown, stopwatch, and interval timer for the browser. Each mode keeps its time when you switch to another. The digital readout uses Geist Mono and the interface uses Makira, both hosted on the SHAUGHV CDN.

- In Countdown, Work, and Rest, enter a number and choose seconds, minutes, or hours, or type a shortcut like `2s`, `34m`, or `1.5h`. Press Enter or leave the field to show the number and selected unit separately.
- Countdown and interval dials use a fixed watch scale for each run or phase. A five-minute countdown starts at the five-minute mark on a 30-minute face. A 56-minute countdown uses the same 60-minute face as a full hour. Reset rewinds to the selected time.
- The countdown continues into overtime. Quick adjustments use the selected unit and are available while the countdown is idle or paused.
- The stopwatch records lap splits and cumulative times. It displays hundredths and samples the clock independently when you record a lap or pause.
- Work and rest each accept seconds, minutes, or hours. Editing a phase previews its dial and updates the workout total across all rounds. Each phase keeps its own scale while running. The chime respects the sound control, including while another mode is open.
- Space starts or pauses the visible timer when the page itself has focus. Timers support light and dark themes, reduced motion, and touch.

## Sound

Each visit starts muted. Press the sound button beside the theme control to cycle through the settings. Space or Enter also works when that button has focus.

| Setting | What plays |
| --- | --- |
| Muted | Silence, including at the finish |
| Alerts | Finishes, laps, work and rest changes, and every hour of running time |
| Clock | Alerts and a tick as each second changes on the visible watch |
| Café | Clock plus a rainy coffeehouse that keeps playing during pauses |

The countdown continues ticking in overtime. At a finish that coincides with an hour mark, only the finish bell sounds. Each timer tracks its own hours, excluding pauses. Start, pause, resume and reset stay quiet.

The original sounds were made with OpenAI Sound. Selecting Café loads rain and a shuffled sequence of 30 variations recorded from the same listening perspective. Each plays once per cycle, with about eight seconds of overlap at each transition. Only the current and upcoming rooms need to be in memory. Playback uses the files in `public/sounds` and requires no generation service.

## Development

Run `npm ci`, then `npm run dev`. Check changes with `npm run lint` and `npm run build`. Run the sound, scale and worker tests with `node --test tests/*.test.mjs` on Node 24.

## Timing and motion

Each mode owns an instance of `useTimerEngine`. Elapsed time comes from the start timestamp. The worker schedules updates aligned to that timestamp. Idle timers have no worker, and an offscreen stopwatch keeps time without refreshing its display. Browsers may defer alarms while a device sleeps.

The three modes share one mounted watch. A mode change sweeps the hand to its new position, rolls the changed digits, and adjusts the controls and panel below. Changing a duration also recalibrates the marks when the scale changes. For example, the 30-minute face has 30 divisions and the 60-minute face has 60. Both mark every fifth minute. The operating system’s reduced-motion setting makes these changes immediate.

The pointer-driven grid is confined to the uncovered workspace and has no idle animation loop.

## License

The timer's source code is licensed under the [MIT License](LICENSE). Third-party fonts and other third-party assets retain their respective licenses.
