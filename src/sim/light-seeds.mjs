// Seeds where the planet orbits the LIGHTER star.
// Run: node src/sim/light-seeds.mjs [count] [years]
//
// A lighter star is much dimmer (L = m^3.5), so its habitable zone sits much
// closer. The planet is therefore sampled around sqrt(L) instead of around
// 1 AU. This is the control group: can a civilisation exist around the small
// sun at all?

import { writeFileSync } from "node:fs";
import { G, makeStar, makePlanet, centreOfMass } from "./physics.js";
import { EraTracker, boundToStar } from "./era.js";
import { stepSim, TICK_YEARS } from "./sim-loop.js";
import { LAW } from "./law.js";
import { mulberry32 } from "./world.js";
import { SEEDS } from "./seeds.js";

// same builder as world.js, but the host is sun2 by construction
function build(p) {
  const { aBin, eBin, phBin, m1, m2, q, Q, phase } = p;
  const M = m1 + m2;
  const rp = aBin * (1 - eBin);
  const vRel = Math.sqrt(((G * M) / aBin) * ((1 + eBin) / (1 - eBin)));
  const v1 = vRel * (m2 / M);
  const v2 = vRel * (m1 / M);

  const sun1 = makeStar("sun1", m1,
    [-rp * (m2 / M) * Math.cos(phBin), -rp * (m2 / M) * Math.sin(phBin), 0],
    [-v1 * Math.sin(phBin), v1 * Math.cos(phBin), 0]);
  const sun2 = makeStar("sun2", m2,
    [rp * (m1 / M) * Math.cos(phBin), rp * (m1 / M) * Math.sin(phBin), 0],
    [v2 * Math.sin(phBin), -v2 * Math.cos(phBin), 0]);
  sun1.L = Math.pow(m1, 3.5);
  sun2.L = Math.pow(m2, 3.5);

  const host = sun2;
  const ap = (q + Q) / 2;
  const vAp = Math.sqrt((G * host.mass) * (2 / Q - 1 / ap));
  const planet = makePlanet("planet",
    [host.pos[0] + Q * Math.cos(phase), host.pos[1] + Q * Math.sin(phase), 0],
    [host.vel[0] - vAp * Math.sin(phase), host.vel[1] + vAp * Math.cos(phase), 0]);

  const bodies = [sun1, sun2, planet];
  const com = centreOfMass(bodies);
  for (const b of bodies) {
    for (let k = 0; k < 3; k++) { b.pos[k] -= com.pos[k]; b.vel[k] -= com.vel[k]; }
  }
  return bodies;
}

function simulate(p, years) {
  const system = { bodies: build(p), t: 0, _acc: 0 };
  const tracker = new EraTracker();
  const counts = {};
  let bound = 0;
  let samples = 0;
  let ended = false;

  while (system.t < years) {
    const st = stepSim(system, tracker, TICK_YEARS, LAW);
    if (!st) continue;
    counts[st.era] = (counts[st.era] || 0) + 1;
    const stars = system.bodies.filter((b) => b.mass > 0);
    const planet = system.bodies.find((b) => b.mass === 0);
    if (boundToStar(planet, stars) >= 0) bound++;
    samples++;
    if (st.ended) { ended = true; break; }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const pct = (k) => ((counts[k] || 0) / total) * 100;
  return {
    t: system.t, ended, counts,
    bound: (bound / Math.max(samples, 1)) * 100,
    stable: pct("STABLE"), chaos: pct("CHAOS"), night: pct("NIGHT"),
    burn: pct("BURN"), giant: pct("GIANT"),
    deaths: tracker.events.filter((e) => ["BURN", "NIGHT", "GIANT"].includes(e.to)).length,
  };
}

const count = Number(process.argv[2] ?? 120);
const years = Number(process.argv[3] ?? 200);
const rnd = mulberry32(20261214);

const rows = [];
for (let i = 0; i < count; i++) {
  const m1 = 0.85 + rnd() * 0.35;
  const m2 = 0.25 + rnd() * 0.55;
  const L2 = Math.pow(m2, 3.5);
  const hz = Math.sqrt(L2);
  const q = hz * (0.75 + rnd() * 0.55);
  const Q = q * (1.4 + rnd() * 1.8);
  const p = {
    m1, m2, host: 2,
    aBin: 2.4 + rnd() * 2.6,
    eBin: 0.1 + rnd() * 0.55,
    q, Q,
    phBin: rnd() * Math.PI * 2,
    phase: rnd() * Math.PI * 2,
    terrain: Math.floor(rnd() * 1000),
  };
  const r = simulate(p, years);
  r.id = i; r.params = p; r.hz = hz;
  rows.push(r);
}

console.log(`${count} light-host seeds x ${years} yr`);
console.log("id   hz(AU)  stable  chaos  night  burn  giant  deaths  ended  bound%");
console.log("-".repeat(78));
for (const r of rows.slice(0, 12)) {
  console.log(
    String(r.id).padEnd(5) + r.hz.toFixed(2).padEnd(9) +
    `${r.stable.toFixed(0)}%`.padEnd(8) + `${r.chaos.toFixed(0)}%`.padEnd(7) +
    `${r.night.toFixed(0)}%`.padEnd(7) + `${r.burn.toFixed(0)}%`.padEnd(6) +
    `${r.giant.toFixed(0)}%`.padEnd(7) + String(r.deaths).padEnd(8) +
    String(r.ended).padEnd(7) + `${r.bound.toFixed(0)}%`
  );
}

const withStable = rows.filter((r) => r.stable > 5).sort((a, b) => b.stable - a.stable);
const churn = rows.filter((r) => r.deaths >= 3).sort((a, b) => b.deaths - a.deaths);
console.log(`\nseeds with >5% stable: ${withStable.length}/${rows.length}`);
console.log(`seeds with >=3 extinctions: ${churn.length}/${rows.length}`);

// one very calm, one in the middle, one that keeps getting wrecked: the three
// points the demo needs, rather than three copies of the same world
const calm = withStable[0];
const mid = withStable
  .filter((r) => r.stable > 20 && r.stable < 70)
  .sort((a, b) => Math.abs(a.stable - 45) - Math.abs(b.stable - 45))[0];
const doom = churn[0];
const picked = [calm, mid, doom].filter(Boolean)
  .filter((r, i, all) => all.indexOf(r) === i);

const existing = SEEDS.filter((s) => s.kind !== "L");
const light = picked.map((r, i) => ({
  name: `L-${i + 1}`,
  kind: "L",
  kindLabel: "环绕轻恒星",
  type: "binary",
  params: r.params,
  expect: { stable: Math.round(r.stable), deaths: r.deaths, bound: Math.round(r.bound) },
}));

const all = [...existing, ...light];
writeFileSync(
  "src/sim/seeds.js",
  "// generated by pick-seeds.mjs, extended by light-seeds.mjs\n" +
    "export const SEEDS = " + JSON.stringify(all, null, 2) + ";\n"
);
console.log(`\nappended ${light.length} light-host seeds: ${light.map((s) => s.name).join(", ")}`);
