// Pick the two new "special" seeds and print them as JSON.
// Run: node src/sim/pick-extra.mjs
//   K  captured from outside into a habitable orbit
//   S  starts around the light star, stolen by the heavy one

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
  const v1 = vRel * (m2 / M), v2 = vRel * (m1 / M);
  const s1 = makeStar("sun1", m1,
    [-rp * (m2 / M) * Math.cos(phBin), -rp * (m2 / M) * Math.sin(phBin), 0],
    [-v1 * Math.sin(phBin), v1 * Math.cos(phBin), 0]);
  const s2 = makeStar("sun2", m2,
    [rp * (m1 / M) * Math.cos(phBin), rp * (m1 / M) * Math.sin(phBin), 0],
    [v2 * Math.sin(phBin), -v2 * Math.cos(phBin), 0]);
  s1.L = Math.pow(m1, 3.5); s2.L = Math.pow(m2, 3.5);
  return [s1, s2];
}

function recentre(b) {
  const com = centreOfMass(b);
  for (const x of b) for (let k = 0; k < 3; k++) { x.pos[k] -= com.pos[k]; x.vel[k] -= com.vel[k]; }
  return b;
}

function boundStart(p) {
  const stars = binary(p);
  const host = stars[1]; // light star
  const ap = (p.q + p.Q) / 2;
  const vAp = Math.sqrt(G * host.mass * (2 / p.Q - 1 / ap));
  const pl = makePlanet("planet",
    [host.pos[0] + p.Q * Math.cos(p.phase), host.pos[1] + p.Q * Math.sin(p.phase), 0],
    [host.vel[0] - vAp * Math.sin(p.phase), host.vel[1] + vAp * Math.cos(p.phase), 0]);
  return recentre([...stars, pl]);
}

function incomingStart(p) {
  const stars = binary(p);
  const M = p.m1 + p.m2;
  const v = p.f * Math.sqrt((G * M) / p.r0);
  const pl = makePlanet("planet",
    [p.r0 * Math.cos(p.theta), p.r0 * Math.sin(p.theta) + p.impact, 0],
    [-v * Math.sin(p.theta), v * Math.cos(p.theta), 0]);
  return recentre([...stars, pl]);
}

function run(bodies, years) {
  const sys = { bodies, t: 0, _acc: 0 };
  const tr = new EraTracker();
  const q = [0, 0, 0, 0], c = [0, 0, 0, 0];
  let host = -1, cand = -1, candFor = 0, switches = 0, stolen = false;
  let ended = false;
  while (sys.t < years) {
    const st = stepSim(sys, tr, TICK_YEARS, LAW);
    if (!st) continue;
    const qi = Math.min(3, Math.floor((sys.t / years) * 4));
    c[qi]++; if (st.era === "STABLE") q[qi]++;
    const stars = sys.bodies.filter((b) => b.mass > 0);
    const planet = sys.bodies.find((b) => b.mass === 0);
    const b = boundToStar(planet, stars);
    if (b >= 0 && b !== cand) { cand = b; candFor = 0; } else if (b >= 0) candFor += TICK_YEARS;
    if (candFor > 2 && cand !== host) { if (host >= 0) { switches++; if (host === 1 && cand === 0) stolen = true; } host = cand; }
    if (st.ended) { ended = true; break; }
  }
  return { t: sys.t, ended, switches, stolen, q: q.map((v, i) => (c[i] ? (v / c[i]) * 100 : 0)) };
}

// ---- K: capture
const rnd = mulberry32(4242);
const kCands = [];
for (let i = 0; i < 40; i++) {
  const p = {
    m1: 0.9 + rnd() * 0.3, m2: 0.25 + rnd() * 0.6,
    aBin: 2.4 + rnd() * 2.6, eBin: 0.1 + rnd() * 0.5,
    phBin: rnd() * Math.PI * 2,
    r0: 11 + rnd() * 4, f: 0.58 + rnd() * 0.18,
    theta: rnd() * Math.PI * 2, impact: (rnd() - 0.5) * 4,
  };
  const r = run(incomingStart(p), 300);
  if (r.ended) continue;
  const score = r.q[3] + r.q[2] - r.q[0]; // want late stability, some early struggle
  kCands.push({ p, r, score });
}
kCands.sort((a, b) => b.score - a.score);
const bestK = kCands[0];
const secondK = kCands.find((c) => Math.abs(c.r.q[0] - bestK.r.q[0]) > 20);

// ---- S: stolen
const rnd2 = mulberry32(9191);
let bestS = null;
for (let i = 0; i < 40; i++) {
  const p = {
    m1: 0.95 + rnd2() * 0.25, m2: 0.45 + rnd2() * 0.35,
    aBin: 1.8 + rnd2() * 1.4, eBin: 0.3 + rnd2() * 0.4,
    q: 0.35 + rnd2() * 0.3, Q: 0.9 + rnd2() * 0.6,
    phBin: rnd2() * Math.PI * 2, phase: rnd2() * Math.PI * 2, host: 1,
  };
  const r = run(boundStart(p), 300);
  if (!r.stolen) continue;
  if (!bestS || r.switches > bestS.r.switches) bestS = { p, r };
}

if (bestK) console.log("K1 (capture, chaotic start):", JSON.stringify({ params: bestK.p, q: bestK.r.q.map(Math.round) }));
if (secondK) console.log("K2 (capture, smooth):", JSON.stringify({ params: secondK.p, q: secondK.r.q.map(Math.round) }));
if (bestS) {
  console.log("S (stolen):", JSON.stringify({ params: bestS.p, q: bestS.r.q.map(Math.round), switches: bestS.r.switches }));
}
