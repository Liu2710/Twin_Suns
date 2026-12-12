// Fake state so rendering and UI can be built before the physics is wired.
// Same shape as the real contract (docs/CONTRACT.md). Use it with ?mock=1
// NOTE: this is NOT the demo data -- the default (no query string) runs the
// real simulation. Mock exists to force a specific era quickly.

const ERAS = [
  ["STABLE", 12], ["CHAOS", 4], ["STABLE", 10], ["BURN", 2],
  ["CHAOS", 5], ["STABLE", 14], ["NIGHT", 6],
];

export function createMockSource() {
  let t = 0;

  function eraAt(time) {
    const total = ERAS.reduce((a, e) => a + e[1], 0);
    let x = time % total;
    for (let i = 0; i < ERAS.length; i++) {
      if (x < ERAS[i][1]) return { era: ERAS[i][0], since: x };
      x -= ERAS[i][1];
    }
    return { era: ERAS[0][0], since: 0 };
  }

  return {
    update(dt) {
      t += dt;
      const { era, since } = eraAt(t);

      const ang = t * 2.1;
      const ang2 = t * 0.35;
      const sun2 = [Math.cos(ang2) * 4.2, Math.sin(ang2) * 4.2, 0];
      const planetPos = [Math.cos(ang) * 0.85, Math.sin(ang) * 0.85, 0];

      const temp = era === "BURN" ? 520 : era === "NIGHT" ? 90
        : era === "CHAOS" ? 300 : 252;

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
        dMin: 0.85,
        bound: 0,
        col: 1, lineD: 0, switchRate: 0,
        habitable: era === "STABLE",
        damage: {
          burn: era === "BURN" ? 1 : 0,
          ice: era === "NIGHT" ? 1 : 0,
          tidal: 0,
        },
        events: [],
      };
    },
  };
}
