// Can a planet arriving from outside be CAPTURED into a habitable orbit?
// Run: node src/sim/capture-search.mjs [trials] [years]
//
// Every existing seed starts already bound to one star; the drag only
// circularises. This script starts the planet on a wide, nearly unbound orbit
// and asks whether the gas drag is enough to pull it into a habitable orbit
// around the heavy star -- and how often.

import { G, makeStar, makePlanet, centreOfMass } from "./physics.js";
import { EraTracker, boundToStar } from "./era.js";
import { stepSim, TICK_YEARS } from "./sim-loop.js";
import { LAW } from "./law.js";
import { mulberry32 } from "./world.js";
import { distance } from "./physics.js";

function buildBinary(m1, m2, aBin, eBin, phBin) {
  const M = m1 + m2;
  const rp = aBin * (1 - eBin);
  const vRel = Math.sqrt(((G * M) / aBin) * ((1 + eBin) / (1 - eBin)));
  const v1 = vRel * (m2 / M);
  const v2 = vRel * (m1 / M);
  const s1 = makeStar("sun1", m1,
    [-rp * (m2 / M) * Math.cos(phBin), -rp * (m2 / M) * Math.sin(phBin), 0],
    [-v1 * Math.sin(phBin), v1 * Math.cos(phBin), 0]);
  const s2 = makeStar("sun2", m2,
    [rp * (m1 / M) * Math.cos(phBin), rp * (m1 / M) * Math.sin(phBin), 0],
    [v2 * Math.sin(phBin), -v2 * Math.cos(phBin), 0]);
  s1.L = Math.pow(m1, 3.5);
  s2.L = Math.pow(m2, 3.5);
  return [s1, s2];
}

function build(p) {
  const stars = buildBinary(p.m1, p.m2, p.aBin, p.eBin, p.phBin);
  const com = centreOfMass(stars);
  for (const s of stars) for (let k = 0; k < 3; k++) s.pos[k] -= com.pos[k];

  const M = p.m1 + p.m2;
  const r0 = p.r0;
  const vCirc = Math.sqrt((G * M) / r0);
  // f < 1 -> bound but very eccentric; f > 1 -> hyperbolic
  const v = p.f * vCirc;
  const planet = makePlanet("planet",
    [r0 * Math.cos(p.theta), r0 * Math.sin(p.theta) + p.impact, 0],
    [-v * Math.sin(p.theta), v * Math.cos(p.theta), 0]);
  return [...stars, planet];
}

function simulate(p, years) {
  const system = { bodies: build(p), t: 0, _acc: 0 };
  const tracker = new EraTracker();
  const counts = {};
  let minD = Infinity;
  let host = -1;
  let captureAt = null;
  let boundFor = 0;
  let ended = false;

  while (system.t < years) {
    const st = stepSim(system, tracker, TICK_YEARS, LAW);
    if (!st) continue;
    counts[st.era] = (counts[st.era] || 0) + 1;
    if (st.dMin < minD) minD = st.dMin;

    const stars = system.bodies.filter((b) => b.mass > 0);
    const planet = system.bodies.find((b) => b.mass === 0);
    const b = boundToStar(planet, stars);
    if (b >= 0) {
      boundFor += TICK_YEARS;
      if (!captureAt && boundFor > 2) {
        captureAt = system.t;
        host = b; // 0 = sun1 (heavy), 1 = sun2
      }
    } else {
      boundFor = 0;
    }
    if (st.ended) { ended = true; break; }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const pct = (k) => ((counts[k] || 0) / total) * 100;
  return {
    t: system.t, minD, captureAt, host, ended,
    stable: pct("STABLE"), chaos: pct("CHAOS"), night: pct("NIGHT"),
    burn: pct("BURN"), giant: pct("GIANT"),
  };
}

const trials = Number(process.argv[2] ?? 60);
const years = Number(process.argv[3] ?? 200);
const rnd = mulberry32(20261214);

const rows = [];
for (let i = 0; i < trials; i++) {
  const p = {
    m1: 0.9 + rnd() * 0.3,
    m2: 0.28 + rnd() * 0.6,
    aBin: 2.4 + rnd() * 2.6,
    eBin: 0.1 + rnd() * 0.5,
    phBin: rnd() * Math.PI * 2,
    r0: 8 + rnd() * 8,
    f: 0.55 + rnd() * 0.55,   // 0.55 .. 1.10
    theta: rnd() * Math.PI * 2,
    impact: (rnd() - 0.5) * 6,
  };
  rows.push({ ...simulate(p, years), p });
}

const captured = rows.filter((r) => r.captureAt !== null);
const heavy = captured.filter((r) => r.host === 0);
const light = captured.filter((r) => r.host === 1);
const habitable = captured.filter((r) => r.stable > 20);
const survived = rows.filter((r) => !r.ended);

console.log(`${trials} incoming planets, ${years} yr each\n`);
console.log(`captured at all        ${captured.length}/${trials}`);
console.log(`  by the heavy star    ${heavy.length}`);
console.log(`  by the light star    ${light.length}`);
console.log(`  ended in a star      ${rows.filter((r) => r.ended).length}`);
console.log(`captured AND >20% stable   ${habitable.length}`);
console.log(`median capture time   ${captured.length ? captured.map((r) => r.captureAt).sort((a, b) => a - b)[Math.floor(captured.length / 2)].toFixed(0) + " yr" : "-"}`);

console.log("\nbest captures:");
console.log("f      r0    minD   capAt   host   stable  chaos  night  burn");
for (const r of captured.sort((a, b) => b.stable - a.stable).slice(0, 8)) {
  console.log(
    r.p.f.toFixed(2).padEnd(7) + r.p.r0.toFixed(1).padEnd(6) +
    r.minD.toFixed(2).padEnd(7) + String(r.captureAt?.toFixed(0)).padEnd(8) +
    (r.host === 0 ? "heavy" : "light").padEnd(7) +
    `${r.stable.toFixed(0)}%`.padEnd(8) + `${r.chaos.toFixed(0)}%`.padEnd(7) +
    `${r.night.toFixed(0)}%`.padEnd(7) + `${r.burn.toFixed(0)}%`
  );
}
