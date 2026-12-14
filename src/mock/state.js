// Placeholder data for rendering and UI work, before or without the physics.
// Same shape as the real contract (docs/CONTRACT.md).
//
//   ?mock=cycle    a fixed schedule of eras (default)
//   ?mock=stable   permanent stable era
//   ?mock=night    permanent long night
//   ?mock=burn     permanent scorched era
//   ?mock=giant    the terminal state, immediately
//
// The default (no query string) runs the real simulation. This file exists so
// the others can jump straight to the case they are drawing.

const CYCLE = [
  ["STABLE", 12], ["CHAOS", 4], ["STABLE", 10], ["BURN", 2],
  ["CHAOS", 5], ["STABLE", 14], ["NIGHT", 6],
];

const FIXED = {
  stable: { era: "STABLE", temp: 252, habitable: true },
  night: { era: "NIGHT", temp: 90, habitable: false },
  burn: { era: "BURN", temp: 520, habitable: false },
  giant: { era: "GIANT", temp: 2000, habitable: false, ended: true },
};

export function createMockSource(mode = "cycle") {
  let t = 0;

  function eraAt(time) {
    const total = CYCLE.reduce((a, e) => a + e[1], 0);
    let x = time % total;
    for (let i = 0; i < CYCLE.length; i++) {
      if (x < CYCLE[i][1]) return { era: CYCLE[i][0], since: x };
      x -= CYCLE[i][1];
    }
    return { era: CYCLE[0][0], since: 0 };
  }

  return {
    update(dt) {
      t += dt;

      const fixed = FIXED[mode];
      const era = fixed ? fixed.era : eraAt(t).era;
      const since = fixed ? t : eraAt(t).since;
      const temp = fixed ? fixed.temp : (era === "BURN" ? 520 : era === "NIGHT" ? 90 : era === "CHAOS" ? 300 : 252);

      // orbit radius: the giant case sits right on the star, the night case far out
      const radius = fixed
        ? (era === "GIANT" ? 0.03 : era === "NIGHT" ? 9 : 0.85)
        : 0.85;
      const ang = t * 2.1;
      const sun2ang = t * 0.35;
      const planetPos = [Math.cos(ang) * radius, Math.sin(ang) * radius, 0];
      const sun2 = [Math.cos(sun2ang) * 4.2, Math.sin(sun2ang) * 4.2, 0];

      return {
        t,
        bodies: [
          { id: "sun1", mass: 1.0, L: 1.0, pos: [0, 0, 0], vel: [0, 0, 0] },
          { id: "sun2", mass: 0.6, L: 0.17, pos: sun2, vel: [0, 0, 0] },
          { id: "planet", mass: 0, L: 0, pos: planetPos, vel: [0, 0, 0] },
        ],
        planet: { pos: planetPos, spin: 0.3 },
        era,
        eraSince: since,
        temp,
        meanTemp: temp,
        dMin: radius,
        bound: era === "GIANT" ? 1 : 0,
        switchRate: 0,
        habitable: fixed ? fixed.habitable : era === "STABLE",
        ended: fixed ? !!fixed.ended : false,
        damage: {
          burn: era === "BURN" ? 1 : era === "GIANT" ? 1 : 0,
          ice: era === "NIGHT" ? 1 : 0,
          tidal: era === "GIANT" ? 1 : 0,
        },
        events: [],
      };
    },
  };
}
