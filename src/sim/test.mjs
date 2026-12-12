// Validation of the integrator against analytic cases.
// Run: node test.mjs

import { G, makeStar, makePlanet, energy, step, pickDt, DEFAULT_CFG, distance, centreOfMass, detectFailure } from "./physics.js";
import { EraTracker } from "./era.js";

let failures = 0;
function check(name, ok, detail) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  " + detail : ""}`);
  if (!ok) failures++;
}

// ---------------------------------------------------------------- two-body
{
  const m = 1.0;
  const d = 1.0;
  const v = 0.5 * Math.sqrt((G * 2 * m) / d);
  const bodies = [
    makeStar("a", m, [-d / 2, 0, 0], [0, -v, 0]),
    makeStar("b", m, [d / 2, 0, 0], [0, v, 0]),
  ];
  const cfg = { ...DEFAULT_CFG, dtMax: 2e-3 };
  const e0 = energy(bodies, cfg.eps);
  const period = 2 * Math.PI * Math.sqrt((d * d * d) / (G * 2 * m));
  const steps = Math.round((10 * period) / 2e-3);

  let maxErr = 0;
  for (let i = 0; i < steps; i++) {
    step(bodies, cfg, 2e-3);
    maxErr = Math.max(maxErr, Math.abs(distance(bodies[0].pos, bodies[1].pos) - d) / d);
  }
  const e1 = energy(bodies, cfg.eps);
  check("two-body circular keeps separation", maxErr < 0.01, `max drift ${(maxErr * 100).toFixed(4)}%`);
  check("two-body circular conserves energy", Math.abs((e1 - e0) / e0) < 1e-4,
    `rel ${Math.abs((e1 - e0) / e0).toExponential(2)} over 10 orbits`);
}

// ---------------------------------------------------------- planet on a star
{
  const bodies = [
    makeStar("sun", 1.0, [0, 0, 0], [0, 0, 0]),
    makePlanet("p", [1.0, 0, 0], [0, Math.sqrt(G / 1.0), 0]),
  ];
  const cfg = { ...DEFAULT_CFG, dtMax: 2e-3 };
  const r0 = distance(bodies[1].pos, bodies[0].pos);
  let maxErr = 0;
  for (let i = 0; i < 20000; i++) {
    step(bodies, cfg, 2e-3);
    maxErr = Math.max(maxErr, Math.abs(distance(bodies[1].pos, bodies[0].pos) - r0) / r0);
  }
  check("planet on circular orbit stays on it", maxErr < 0.01, `max drift ${(maxErr * 100).toFixed(4)}%`);
}

// ------------------------------------------------- three bodies, long run
{
  const s = 0.9;
  const bodies = [
    makeStar("sun1", 1.0, [-s, 0, 0], [0, -0.5 * Math.sqrt((G * 2) / 1.0), 0]),
    makeStar("sun2", 1.0, [0, s, 0], [0.5 * Math.sqrt((G * 2) / 1.0) * 0.0, 0, 0]),
    makeStar("sun3", 1.0, [0, 0, 0], [0, 0, 0]),
  ];
  // give the third body a small nudge so it is not exactly collinear/static
  bodies[2].vel = [0.1, -0.2, 0.05];
  const cfg = { ...DEFAULT_CFG, dtMax: 2e-3 };
  const e0 = energy(bodies, cfg.eps);
  let t = 0;
  let steps = 0;
  let broke = null;
  while (t < 100 && !broke) {
    const dt = pickDt(bodies, cfg);
    step(bodies, cfg, dt);
    t += dt;
    steps++;
    if (steps % 200 === 0) broke = detectFailure({ bodies }, cfg);
  }
  const e1 = energy(bodies, cfg.eps);
  const finite = bodies.every((b) => b.pos.every(Number.isFinite));
  // A random triple legitimately ejects a star; what matters is that the
  // integrator reports it instead of producing NaN and that energy is sane.
  check("three-body stays finite (ejection allowed)", finite,
    `t=${t.toFixed(1)} yr, ${steps} steps, outcome: ${broke ?? "still bound"}`);
  check("three-body energy drift bounded", Math.abs((e1 - e0) / e0) < 0.05,
    `rel ${Math.abs((e1 - e0) / e0).toExponential(2)}`);
}

// ------------------------------------------------------------ determinism
{
  const mk = () => [
    makeStar("sun1", 1.0, [-0.8, 0, 0], [0, -3.1, 0]),
    makeStar("sun2", 1.0, [0.8, 0, 0], [0, 3.1, 0]),
    makeStar("sun3", 1.0, [0, 12, 0], [-2.4, 0, 0]),
    makePlanet("p", [-0.3, 0.2, 0], [0.2, 3.0, 0]),
  ];
  const cfg = DEFAULT_CFG;
  const run = () => {
    const b = mk();
    const tr = new EraTracker();
    let t = 0;
    while (t < 20) {
      const dt = pickDt(b, cfg);
      step(b, cfg, dt);
      t += dt;
      tr.t = t;
      tr.update({ bodies: b }, dt);
    }
    return b.map((x) => x.pos).flat();
  };
  const a = run();
  const b = run();
  const same = a.every((x, i) => x === b[i]);
  check("same initial condition gives identical result", same);
}

console.log(failures === 0 ? "\nALL PASS" : `\n${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
