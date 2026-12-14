// Curate the demo seed library. Run: node src/sim/curate.mjs
//
// Three targeted searches, each producing candidates for one story beat:
//   A  a planet stolen by the heavy star during a close encounter, and stable after
//   B  a planet that starts in chaos and recovers into a long stable era
//   C  a planet arriving from outside that is captured straight into a habitable orbit
//
// Existing categories (always stable, always destroyed, thrive-then-end, light
// host) are already in seeds.js and are not regenerated here.

import { G, makeStar, makePlanet, centreOfMass } from "./physics.js";
import { EraTracker, boundToStar } from "./era.js";
import { stepSim, TICK_YEARS } from "./sim-loop.js";
import { LAW } from "./law.js";
import { mulberry32 } from "./world.js";

function binary(p) {
  const { m1, m2, aBin, eBin, phBin } = p;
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

function recentre(bodies) {
  const com = centreOfMass(bodies);
  for (const b of bodies) for (let k = 0; k < 3; k++) { b.pos[k] -= com.pos[k]; b.vel[k] -= com.vel[k]; }
  return bodies;
}

/** planet on a bound orbit around one of the stars */
function boundStart(p) {
  const stars = binary(p);
  const host = p.host === 1 ? stars[0] : stars[1];
  const ap = (p.q + p.Q) / 2;
  const vAp = Math.sqrt(G * host.mass * (2 / p.Q - 1 / ap));
  const planet = makePlanet("planet",
    [host.pos[0] + p.Q * Math.cos(p.phase), host.pos[1] + p.Q * Math.sin(p.phase), 0],
    [host.vel[0] - vAp * Math.sin(p.phase), host.vel[1] + vAp * Math.cos(p.phase), 0]);
  return recentre([...stars, planet]);
}

/** planet arriving from far away on a wide, nearly unbound orbit */
function incomingStart(p) {
  const stars = binary(p);
  const M = p.m1 + p.m2;
  const v = p.f * Math.sqrt((G * M) / p.r0);
  const planet = makePlanet("planet",
    [p.r0 * Math.cos(p.theta), p.r0 * Math.sin(p.theta) + p.impact, 0],
    [-v * Math.sin(p.theta), v * Math.cos(p.theta), 0]);
  return recentre([...stars, planet]);
}

function run(bodies, years) {
  const system = { bodies, t: 0, _acc: 0 };
  const tracker = new EraTracker();
  const quarters = [0, 0, 0, 0];
  const qCounts = [0, 0, 0, 0];
  let host = -1, candidate = -1, candidateFor = 0;
  let switches = 0, stolen = false, stolenAt = null;
  let ended = false;

  while (system.t < years) {
    const st = stepSim(system, tracker, TICK_YEARS, LAW);
    if (!st) continue;
    const qi = Math.min(3, Math.floor((system.t / years) * 4));
    qCounts[qi]++;
    if (st.era === "STABLE") quarters[qi]++;

    const stars = system.bodies.filter((b) => b.mass > 0);
    const planet = system.bodies.find((b) => b.mass === 0);
    const b = boundToStar(planet, stars);
    if (b >= 0 && b !== candidate) { candidate = b; candidateFor = 0; }
    else if (b >= 0) candidateFor += TICK_YEARS;
    if (candidateFor > 2 && candidate !== host) {
      if (host >= 0) { switches++; if (host === 1 && candidate === 0) { stolen = true; stolenAt = stolenAt ?? system.t; } }
      host = candidate;
    }
    if (st.ended) { ended = true; break; }
  }

  return {
    t: system.t, ended, switches, stolen, stolenAt, finalHost: host,
    q: quarters.map((v, i) => (qCounts[i] ? (v / qCounts[i]) * 100 : 0)),
  };
}

const rnd = mulberry32(20261215);

// ---------------------------------------------------------------- A: stolen
console.log("=== A. planet stolen by the heavy star ===");
const stolenPicks = [];
for (let i = 0; i < 50; i++) {
  const m2 = 0.45 + rnd() * 0.35;
  const p = {
    m1: 0.95 + rnd() * 0.25, m2,
    aBin: 1.8 + rnd() * 1.4,
    eBin: 0.3 + rnd() * 0.4,
    q: 0.35 + rnd() * 0.3,
    Q: 0.9 + rnd() * 0.6,
    phBin: rnd() * Math.PI * 2,
    phase: rnd() * Math.PI * 2,
    host: 1, // start around the light star
  };
  const r = run(boundStart(p), 300);
  if (r.stolen) stolenPicks.push({ p, r });
}
stolenPicks.sort((a, b) => (b.r.q[3] + b.r.q[2]) / 2 - (a.r.q[3] + a.r.q[2]) / 2);
for (const { p, r } of stolenPicks.slice(0, 3)) {
  console.log(`  late-stable ${((r.q[2] + r.q[3]) / 2).toFixed(0)}%  stolen@${r.stolenAt?.toFixed(0)}  switches=${r.switches}  a=${p.aBin.toFixed(2)} e=${p.eBin.toFixed(2)} m2=${p.m2.toFixed(2)} q=${p.q.toFixed(2)}`);
}

// ------------------------------------------------------- B: chaos -> thrive
console.log("\n=== B. chaos first, then a long stable era ===");
const recovery = [];
for (let i = 0; i < 60; i++) {
  const p = {
    m1: 0.9 + rnd() * 0.3,
    m2: 0.25 + rnd() * 0.6,
    aBin: 2.2 + rnd() * 2.8,
    eBin: 0.1 + rnd() * 0.5,
    q: 0.6 + rnd() * 0.5,
    Q: 1.2 + rnd() * 2.0,
    phBin: rnd() * Math.PI * 2,
    phase: rnd() * Math.PI * 2,
    host: 0,
  };
  const r = run(boundStart(p), 240);
  if (r.q[0] < 20 && r.q[3] > 60) recovery.push({ p, r });
}
recovery.sort((a, b) => b.r.q[3] - a.r.q[3]);
for (const { p, r } of recovery.slice(0, 3)) {
  console.log(`  q=[${r.q.map((x) => x.toFixed(0)).join(",")}]  a=${p.aBin.toFixed(2)} e=${p.eBin.toFixed(2)} q=${p.q.toFixed(2)} Q=${p.Q.toFixed(2)}`);
}

// --------------------------------------------------------- C: incoming capture
console.log("\n=== C. captured from outside into a habitable orbit ===");
const captures = [];
for (let i = 0; i < 40; i++) {
  const p = {
    m1: 0.9 + rnd() * 0.3,
    m2: 0.25 + rnd() * 0.6,
    aBin: 2.4 + rnd() * 2.6,
    eBin: 0.1 + rnd() * 0.5,
    phBin: rnd() * Math.PI * 2,
    r0: 11 + rnd() * 4,
    f: 0.6 + rnd() * 0.15,
    theta: rnd() * Math.PI * 2,
    impact: (rnd() - 0.5) * 4,
  };
  const r = run(incomingStart(p), 300);
  if (!r.ended && r.q[3] > 55) captures.push({ p, r });
}
captures.sort((a, b) => b.r.q[3] - a.r.q[3]);
for (const { p, r } of captures.slice(0, 3)) {
  console.log(`  q=[${r.q.map((x) => x.toFixed(0)).join(",")}]  f=${p.f.toFixed(2)} r0=${p.r0.toFixed(1)} impact=${p.impact.toFixed(1)}`);
}
