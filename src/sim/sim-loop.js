// Frame-rate independent simulation stepping.
//
// Two problems this solves:
//  1. The era tracker must be fed at a fixed granularity. At 20x speed one
//     frame covers a third of a year, longer than the hysteresis window, and
//     the state machine chatters (one run reported 29 extinctions in 80 years).
//  2. A chaotic N-body system diverges if the step sequence changes at all, so
//     the trajectory would depend on the frame rate. Fixed ticks make the run
//     a pure function of the tick count: same seed -> same history, at any
//     speed, on any machine.

import { advance } from "./physics.js";

export const TICK_YEARS = 0.01;

export function stepSim(system, tracker, dyears, cfg, stepsPerTick = 4000) {
  system._acc = (system._acc ?? 0) + dyears;

  let last = null;
  let ticks = 0;
  while (system._acc >= TICK_YEARS - 1e-12 && ticks++ < 100000) {
    advance(system, TICK_YEARS, cfg, stepsPerTick);
    last = tracker.update(system, TICK_YEARS) ?? last;
    system._acc -= TICK_YEARS;
  }
  return last;
}
