// Shared initial-condition builder, used by the seed search and the browser demo.

import { G, makeStar, makePlanet, centreOfMass } from "./physics.js";

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rot3(v, incDeg) {
  const i = (incDeg * Math.PI) / 180;
  const c = Math.cos(i);
  const s = Math.sin(i);
  return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}

/**
 * Hierarchical triple:
 *   - an eccentric inner binary (sun1 + sun2) at pericentre,
 *   - a wide, inclined third star (sun3) that drives Kozai cycles,
 *   - the planet on a circular orbit around sun1.
 * This hierarchy is what keeps the stars from being ejected while still
 * letting the planet be stripped at periastron passages.
 */
/** Three equal masses on the Chenciner-Montgomery figure eight, planet outside. */
export function buildFigure8(p) {
  const { L, planetR, phase } = p;
  const X = [0.97000436, -0.24308753, 0];
  const V = [-0.93240737, -0.86473146, 0];
  const tau = Math.sqrt((L * L * L) / G);

  const stars = [
    makeStar("sun1", 1, X.map((x) => x * L), [-0.5 * V[0] * L / tau, -0.5 * V[1] * L / tau, 0]),
    makeStar("sun2", 1, X.map((x) => -x * L), [-0.5 * V[0] * L / tau, -0.5 * V[1] * L / tau, 0]),
    makeStar("sun3", 1, [0, 0, 0], [V[0] * L / tau, V[1] * L / tau, 0]),
  ];

  const com = centreOfMass(stars);
  const pos = [com.pos[0] + Math.cos(phase) * planetR, com.pos[1] + Math.sin(phase) * planetR, com.pos[2]];
  const v = Math.sqrt((G * 3) / planetR);
  const vel = [com.vel[0] - Math.sin(phase) * v, com.vel[1] + Math.cos(phase) * v, com.vel[2]];

  return [...stars, makePlanet("planet", pos, vel)];
}

/** Unequal-mass binary + planet on a bound orbit around the primary. */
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

  // start the planet at its apocentre Q around the primary; drag will
  // circularise it near q over the first few orbits
  const ap = (q + Q) / 2;
  const vAp = Math.sqrt((G * m1) * (2 / Q - 1 / ap));
  const planet = makePlanet("planet",
    [sun1.pos[0] + Q * Math.cos(phase), sun1.pos[1] + Q * Math.sin(phase), 0],
    [sun1.vel[0] - vAp * Math.sin(phase), sun1.vel[1] + vAp * Math.cos(phase), 0]);

  const bodies = [sun1, sun2, planet];
  const com = centreOfMass(bodies);
  for (const b of bodies) {
    for (let k = 0; k < 3; k++) { b.pos[k] -= com.pos[k]; b.vel[k] -= com.vel[k]; }
  }
  return bodies;
}

/**
 * Two inner suns + one distant sun, planet arriving from outside and captured
 * by gas drag. This is the structure that actually gives a habitable planet and
 * a story: the planet settles near one sun, the outer star comes in every so
 * often and wrecks the place.
 */
export function buildCapture(p) {
  const { m1, m2, m3, aBin, eBin, r3, e3, planetR0, phase, impact } = p;
  const M = m1 + m2;
  const rp = aBin * (1 - eBin);
  const vRel = Math.sqrt(((G * M) / aBin) * ((1 + eBin) / (1 - eBin)));

  const sun1 = makeStar("sun1", m1, [-rp * (m2 / M), 0, 0], [0, -vRel * (m2 / M), 0]);
  const sun2 = makeStar("sun2", m2, [rp * (m1 / M), 0, 0], [0, vRel * (m1 / M), 0]);
  sun1.L = Math.pow(m1, 3.5);
  sun2.L = Math.pow(m2, 3.5);

  const rp3 = r3 * (1 - e3);
  const v3 = Math.sqrt(((G * (M + m3)) / r3) * ((1 + e3) / (1 - e3)));
  const sun3 = makeStar("sun3", m3,
    [rp3 * Math.cos(phase), rp3 * Math.sin(phase), 0],
    [-v3 * Math.sin(phase), v3 * Math.cos(phase), 0]);
  sun3.L = Math.pow(m3, 3.5);

  const th = phase + Math.PI * 0.6;
  const pos = [planetR0 * Math.cos(th), planetR0 * Math.sin(th) + impact, 0];
  const r = Math.hypot(pos[0], pos[1]);
  const v = 0.72 * Math.sqrt((G * (M + m3)) / r);
  const planet = makePlanet("planet", pos, [-v * Math.sin(th), v * Math.cos(th), 0]);

  const bodies = [sun1, sun2, sun3, planet];
  const com = centreOfMass(bodies);
  for (const b of bodies) {
    for (let k = 0; k < 3; k++) { b.pos[k] -= com.pos[k]; b.vel[k] -= com.vel[k]; }
  }
  return bodies;
}

export function buildInitial(p) {
  if (p.type === "capture") return buildCapture(p);
  if (p.type === "binary" || (p.m1 !== undefined && p.sun3R === undefined)) return buildBinary(p);
  if (p.type === "figure8" || p.L) return buildFigure8(p);
  const { aBin, eBin, planetR, sun3R, sun3Inc, planetInc, phBin, phPlanet, phSun3 } = p;
  const m1 = 1.0, m2 = 1.0, m3 = 1.0;
  const M12 = m1 + m2;

  const rp = aBin * (1 - eBin);
  const dx = Math.cos(phBin), dy = Math.sin(phBin);
  const tx = -dy, ty = dx;

  const r1 = [-rp * (m2 / M12) * dx, -rp * (m2 / M12) * dy, 0];
  const r2 = [rp * (m1 / M12) * dx, rp * (m1 / M12) * dy, 0];

  const vp = Math.sqrt(((G * M12) / aBin) * ((1 + eBin) / (1 - eBin)));
  const v1 = [-vp * (m2 / M12) * tx, -vp * (m2 / M12) * ty, 0];
  const v2 = [vp * (m1 / M12) * tx, vp * (m1 / M12) * ty, 0];

  // planet: circular around sun1, slightly inclined
  const pOff = [planetR * Math.cos(phPlanet), planetR * Math.sin(phPlanet), 0];
  const pOffRot = rot3(pOff, planetInc);
  const pDir = [-Math.sin(phPlanet), Math.cos(phPlanet), 0];
  const vCirc = Math.sqrt((G * m1) / planetR);
  const pVelT = rot3(pDir.map((x) => x * vCirc), planetInc);

  const planetPos = [r1[0] + pOffRot[0], r1[1] + pOffRot[1], r1[2] + pOffRot[2]];
  const planetVel = [v1[0] + pVelT[0], v1[1] + pVelT[1], v1[2] + pVelT[2]];

  // wide third star
  const s3Pos = [sun3R * Math.cos(phSun3), sun3R * Math.sin(phSun3), 0];
  const s3Rot = rot3(s3Pos, sun3Inc);
  const v3 = Math.sqrt((G * (M12 + m3)) / sun3R);
  const s3VelRaw = [-Math.sin(phSun3) * v3, Math.cos(phSun3) * v3, 0];
  const s3Vel = rot3(s3VelRaw, sun3Inc);

  const bodies = [
    makeStar("sun1", m1, r1, v1),
    makeStar("sun2", m2, r2, v2),
    makeStar("sun3", m3, s3Rot, s3Vel),
    makePlanet("planet", planetPos, planetVel),
  ];

  const com = centreOfMass(bodies);
  for (const b of bodies) {
    for (let k = 0; k < 3; k++) {
      b.pos[k] -= com.pos[k];
      b.vel[k] -= com.vel[k];
    }
  }
  return bodies;
}

export function sampleParams(rnd) {
  return {
    aBin: 2.2 + rnd() * 3.8,
    eBin: 0.25 + rnd() * 0.6,
    planetR: 0.35 + rnd() * 0.55,
    sun3R: 18 + rnd() * 40,
    sun3Inc: 15 + rnd() * 45,
    planetInc: rnd() * 15,
    phBin: rnd() * Math.PI * 2,
    phPlanet: rnd() * Math.PI * 2,
    phSun3: rnd() * Math.PI * 2,
  };
}
