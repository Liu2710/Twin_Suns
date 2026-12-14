// Initial conditions. A seed may only set masses, geometry and the planet's
// orbit; everything else lives in law.js.

import { G, makeStar, makePlanet, centreOfMass } from "./physics.js";

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Two stars on a Keplerian orbit, one planet on a bound orbit around the
 * primary. The planet starts at its apocentre Q and falls in to pericentre q;
 * the gas drag in law.js circularises it over the first few orbits.
 *
 *   aBin, eBin   the two stars' orbit
 *   m1, m2       their masses (also drive colour and radius in the renderer)
 *   q, Q         the planet's pericentre and apocentre around sun1
 *   phBin, phase starting angles
 */
function recentre(bodies) {
  const com = centreOfMass(bodies);
  for (const b of bodies) {
    for (let k = 0; k < 3; k++) { b.pos[k] -= com.pos[k]; b.vel[k] -= com.vel[k]; }
  }
  return bodies;
}

export function buildBinary(p) {
  const { aBin, eBin, phBin, m1, m2 } = p;
  const q = p.q ?? 0.8;
  const Q = p.Q ?? 2.4;
  const phase = p.phase ?? 0;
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

  // A seed either starts already bound to a star, or arrives from outside.
  // "incoming" is the only way to actually watch a capture happen.
  if (p.start === "incoming") {
    const v = p.f * Math.sqrt((G * (m1 + m2)) / p.r0);
    const planet = makePlanet("planet",
      [p.r0 * Math.cos(p.theta), p.r0 * Math.sin(p.theta) + p.impact, 0],
      [-v * Math.sin(p.theta), v * Math.cos(p.theta), 0]);
    return recentre([sun1, sun2, planet]);
  }

  // host: 1 = the heavier star (sun1), 2 = the lighter one (sun2).
  const host = p.host === 2 ? sun2 : sun1;
  const ap = (q + Q) / 2;
  const vAp = Math.sqrt((G * host.mass) * (2 / Q - 1 / ap));
  const planet = makePlanet("planet",
    [host.pos[0] + Q * Math.cos(phase), host.pos[1] + Q * Math.sin(phase), 0],
    [host.vel[0] - vAp * Math.sin(phase), host.vel[1] + vAp * Math.cos(phase), 0]);

  return recentre([sun1, sun2, planet]);
}

/** Entry point used by source.js: a seed's params in, bodies out. */
export function buildInitial(p) {
  return buildBinary(p);
}
