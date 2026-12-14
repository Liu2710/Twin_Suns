// The only place that knows how the universe behaves. A seed may change where
// the bodies start and how heavy they are; everything else lives in law.js.

import { buildInitial } from "./world.js";
import { EraTracker } from "./era.js";
import { stepSim } from "./sim-loop.js";
import { LAW } from "./law.js";
import { SEEDS } from "./seeds.js";

export { SEEDS };

export function createSource(seedIndex = 0) {
  let system = null;
  let tracker = null;
  let last = null;
  let index = seedIndex;

  // The snapshot carries the measurements; the renderer needs the geometry, so
  // bodies and planet are copied in here. This is the one place that knows both.
  function bodies() {
    return system.bodies.map((b) => ({ ...b, pos: b.pos.slice(), vel: b.vel.slice() }));
  }

  function planet() {
    const p = system.bodies.find((b) => b.mass === 0);
    return { pos: p.pos.slice(), spin: system.t * 0.7 };
  }

  function snapshot() {
    return {
      ...tracker.snapshot(tracker.measure(system), tracker.smoothed(), 0),
      bodies: bodies(),
      planet: planet(),
      events: tracker.events,
    };
  }

  function load(i) {
    index = ((i % SEEDS.length) + SEEDS.length) % SEEDS.length;
    const seed = SEEDS[index];
    system = { bodies: buildInitial({ ...seed.params, type: seed.type }), t: 0, _acc: 0 };
    tracker = new EraTracker();
    last = snapshot();
    return last;
  }

  load(index);

  return {
    get index() { return index; },
    get seed() { return SEEDS[index]; },
    setSeed(i) { return load(i); },
    reset() { return load(index); },
    /** Advance by dtYears of simulated time and return the latest state. */
    update(dtYears) {
      // GIANT is terminal: once the planet is inside a star, time stops.
      if (last && last.ended) return last;
      if (dtYears > 0) {
        const st = stepSim(system, tracker, dtYears, LAW, 4000);
        if (st) last = { ...st, bodies: bodies(), planet: planet(), events: tracker.events };
      }
      return last;
    },
  };
}
