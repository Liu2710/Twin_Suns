// How often does a planet SWITCH host stars?
// Run: node src/sim/host-switch.mjs [trials] [years]
//
// The planet starts bound to the light star (sun2). We watch which star it is
// bound to, debounce the reading over two years, and count real switches:
// light -> heavy is the one we want (a "stolen" planet).

import { G, makeStar, makePlanet, centreOfMass } from "./physics.js";
import { EraTracker, boundToStar } from "./era.js";
import { stepSim, TICK_YEARS } from "./sim-loop.js";
import { LAW } from "./law.js";
import { mulberry32 } from "./world.js";

function build(p) {
  const { m1, m2, aBin, eBin, phBin, q, Q, phase } = p;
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

  const host = sun2; // start around the light star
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

function run(p, years) {
  const system = { bodies: build(p), t: 0, _acc: 0 };
  const tracker = new EraTracker();
  const counts = {};
  let host = 1;              // 1 = light star (index 1 in stars[])
  let candidate = 1;
  let candidateFor = 0;
  let switches = 0;
  let stolen = false;        // light -> heavy at least once
  let stolenAt = null;
  let ended = false;
  let maxD = 0;

  while (system.t < years) {
    const st = stepSim(system, tracker, TICK_YEARS, LAW);
    if (!st) continue;
    counts[st.era] = (counts[st.era] || 0) + 1;

    const stars = system.bodies.filter((b) => b.mass > 0);
    const planet = system.bodies.find((b) => b.mass === 0);
    const b = boundToStar(planet, stars);
    const d = Math.max(...stars.map((s) => Math.hypot(
      s.pos[0] - planet.pos[0], s.pos[1] - planet.pos[1], s.pos[2] - planet.pos[2])));
    if (d > maxD) maxD = d;

    if (b >= 0 && b !== candidate) { candidate = b; candidateFor = 0; }
    else if (b >= 0) candidateFor += TICK_YEARS;

    if (candidateFor > 2 && candidate !== host) {
      const from = host;
      host = candidate;
      switches++;
      if (from === 1 && host === 0) { stolen = true; stolenAt = stolenAt ?? system.t; }
    }
    if (st.ended) { ended = true; break; }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  const pct = (k) => ((counts[k] || 0) / total) * 100;
  return {
    t: system.t, switches, stolen, stolenAt, ended, maxD,
    finalHost: host,
    stable: pct("STABLE"), chaos: pct("CHAOS"), night: pct("NIGHT"), burn: pct("BURN"),
  };
}

const trials = Number(process.argv[2] ?? 80);
const years = Number(process.argv[3] ?? 400);
const rnd = mulberry32(777);

const rows = [];
for (let i = 0; i < trials; i++) {
  const m2 = 0.25 + rnd() * 0.55;
  const L2 = Math.pow(m2, 3.5);
  const hz = Math.sqrt(L2);
  const q = hz * (0.75 + rnd() * 0.55);
  const p = {
    m1: 0.9 + rnd() * 0.3,
    m2,
    aBin: 1.8 + rnd() * 3.2,
    eBin: 0.1 + rnd() * 0.6,
    q,
    Q: q * (1.3 + rnd() * 1.2),
    phBin: rnd() * Math.PI * 2,
    phase: rnd() * Math.PI * 2,
  };
  rows.push({ ...run(p, years), p, hz });
}

const stolen = rows.filter((r) => r.stolen);
const ended = rows.filter((r) => r.ended);
console.log(`${trials} light-host planets, ${years} yr each\n`);
console.log(`stolen by the heavy star   ${stolen.length}/${trials}`);
console.log(`any host switch            ${rows.filter((r) => r.switches > 0).length}/${trials}`);
console.log(`ended inside a star        ${ended.length}/${trials}`);
console.log(`median max distance        ${rows.map((r) => r.maxD).sort((a, b) => a - b)[Math.floor(trials / 2)].toFixed(1)} AU`);

console.log("\nstolen cases:");
console.log("m1    m2    aBin  eBin  hz     stolenAt  switches  final  stable  night");
for (const r of stolen.slice(0, 10)) {
  console.log(
    r.p.m1.toFixed(2).padEnd(6) + r.p.m2.toFixed(2).padEnd(6) +
    r.p.aBin.toFixed(1).padEnd(6) + r.p.eBin.toFixed(2).padEnd(6) +
    r.hz.toFixed(2).padEnd(7) + r.stolenAt.toFixed(0).padEnd(10) +
    String(r.switches).padEnd(10) +
    (r.finalHost === 0 ? "heavy" : "light").padEnd(7) +
    `${r.stable.toFixed(0)}%`.padEnd(8) + `${r.night.toFixed(0)}%`
  );
}
