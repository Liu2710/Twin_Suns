// Physics core for Twin Suns. A two-star system with one planet.
// Units: AU, year, solar mass.  In these units G = 4*pi^2 exactly.
//
// Design notes:
//  - 3 stars (massive) + 1 planet (mass 0, test particle).
//  - Kick-drift-kick leapfrog (2nd order symplectic), adaptive dt.
//  - Plummer softening per pair, so a close encounter cannot produce a singularity.
//  - Deterministic: same seed + same dt policy -> identical trajectory.

export const G = 4 * Math.PI * Math.PI;

export function makeStar(id, mass, pos, vel) {
  return { id, mass, pos: pos.slice(), vel: vel.slice(), L: 1.0 };
}

export function makePlanet(id, pos, vel) {
  return { id, mass: 0.0, pos: pos.slice(), vel: vel.slice(), L: 0.0 };
}

/**
 * Pairwise softened gravitational acceleration, plus an optional confining
 * potential ("gravity cage").
 *
 * The cage is what the original wallpaper uses to stop bodies from escaping:
 * beyond R0 the inward pull grows steeply, so the system is bounded forever.
 * It is an external potential, so total energy is NOT conserved any more --
 * that is the price of a perpetual demo. Frame it in the report as a confining
 * halo (a standard device in star-cluster simulations), not as Newtonian truth.
 */
export function accelerations(bodies, epsOrCfg) {
  const eps = typeof epsOrCfg === "number" ? epsOrCfg : epsOrCfg.eps;
  const cage = typeof epsOrCfg === "number" ? null : epsOrCfg.cage;
  const n = bodies.length;
  const out = [];
  for (let i = 0; i < n; i++) out.push([0, 0, 0]);

  for (let i = 0; i < n; i++) {
    const bi = bodies[i];
    for (let j = i + 1; j < n; j++) {
      const bj = bodies[j];
      const dx = bj.pos[0] - bi.pos[0];
      const dy = bj.pos[1] - bi.pos[1];
      const dz = bj.pos[2] - bi.pos[2];
      const r2 = dx * dx + dy * dy + dz * dz + eps * eps;
      const inv = 1 / Math.sqrt(r2);
      const s = G * inv * inv * inv; // G / r^3
      const fi = s * bj.mass;
      const fj = s * bi.mass;
      out[i][0] += fi * dx; out[i][1] += fi * dy; out[i][2] += fi * dz;
      out[j][0] -= fj * dx; out[j][1] -= fj * dy; out[j][2] -= fj * dz;

      // anti-collision: an explicit short-range push apart. Softening alone
      // already keeps the force finite; this one keeps the bodies visibly
      // separated, at the cost of injecting energy.
      const rep = cage && cage.repulse;
      if (rep && rep.k > 0) {
        const r = Math.sqrt(r2 - 0); // softened distance is fine for the test
        const rr = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (rr < rep.R && rr > 1e-9) {
          const f = (rep.k * (1 - rr / rep.R)) / rr;
          out[i][0] -= f * dx; out[i][1] -= f * dy; out[i][2] -= f * dz;
          out[j][0] += f * dx; out[j][1] += f * dy; out[j][2] += f * dz;
        }
      }
    }
  }

  // Gas drag on the planet only. Capture without dissipation is impossible
  // (nothing removes orbital energy permanently), so the planet is braked
  // while it moves through the residual disk around a star. This is the one
  // mechanism in this file that is both physically real and does what we need.
  if (cage && cage.drag && cage.drag.k > 0) {
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      if (b.mass !== 0) continue;
      let best = null;
      let bestD = Infinity;
      for (const s of bodies) {
        if (s.mass <= 0) continue;
        const d = Math.sqrt(
          (s.pos[0] - b.pos[0]) ** 2 + (s.pos[1] - b.pos[1]) ** 2 + (s.pos[2] - b.pos[2]) ** 2
        );
        if (d < bestD) { bestD = d; best = s; }
      }
      if (best && bestD < cage.drag.R) {
        const k = cage.drag.k * (1 - bestD / cage.drag.R);
        if (cage.drag.circular) {
          // Damp toward the local circular orbit rather than toward zero
          // velocity: a gas disk circularises an orbit, it does not drag the
          // planet into the star.
          const rx = b.pos[0] - best.pos[0];
          const ry = b.pos[1] - best.pos[1];
          const rz = b.pos[2] - best.pos[2];
          const d2 = rx * rx + ry * ry + rz * rz;
          // clamp: without this a near-zero separation makes the target
          // velocity (and therefore the drag) explode
          const dclamp = Math.max(Math.sqrt(d2), 0.02);
          const vc = Math.sqrt((G * best.mass) / dclamp);
          // prograde tangential: z cross r, normalised
          let tx = -ry, ty = rx, tz = 0;
          const tl = Math.hypot(tx, ty, tz) || 1;
          tx /= tl; ty /= tl; tz /= tl;
          for (let j = 0; j < 3; j++) {
            const target = [best.vel[0] + tx * vc, best.vel[1] + ty * vc, best.vel[2] + tz * vc][j];
            out[i][j] -= k * (b.vel[j] - target);
          }
        } else {
          for (let j = 0; j < 3; j++) out[i][j] -= k * (b.vel[j] - best.vel[j]);
        }
      }
    }
  }

  if (cage && cage.k > 0) {
    for (let i = 0; i < n; i++) {
      const b = bodies[i];
      const r = Math.sqrt(b.pos[0] ** 2 + b.pos[1] ** 2 + b.pos[2] ** 2);
      if (r <= cage.R0 || r < 1e-9) continue;
      const over = (r - cage.R0) / cage.R0;
      // steep power law: gentle just outside R0, violent far away
      const a = -cage.k * Math.pow(over, cage.power ?? 3);
      out[i][0] += a * b.pos[0] / r;
      out[i][1] += a * b.pos[1] / r;
      out[i][2] += a * b.pos[2] / r;
    }
  }
  return out;
}

/** Total mechanical energy of the massive bodies only. */
export function energy(bodies, eps) {
  let ke = 0;
  let pe = 0;
  for (const b of bodies) {
    if (b.mass <= 0) continue;
    ke += 0.5 * b.mass * (b.vel[0] ** 2 + b.vel[1] ** 2 + b.vel[2] ** 2);
  }
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i];
      const b = bodies[j];
      if (a.mass <= 0 || b.mass <= 0) continue;
      const dx = b.pos[0] - a.pos[0];
      const dy = b.pos[1] - a.pos[1];
      const dz = b.pos[2] - a.pos[2];
      pe -= (G * a.mass * b.mass) / Math.sqrt(dx * dx + dy * dy + dz * dz + eps * eps);
    }
  }
  return ke + pe;
}

export function centreOfMass(bodies) {
  let m = 0;
  const p = [0, 0, 0];
  const v = [0, 0, 0];
  for (const b of bodies) {
    if (b.mass <= 0) continue;
    m += b.mass;
    for (let k = 0; k < 3; k++) {
      p[k] += b.mass * b.pos[k];
      v[k] += b.mass * b.vel[k];
    }
  }
  if (m === 0) return { mass: 0, pos: p, vel: v };
  return { mass: m, pos: p.map((x) => x / m), vel: v.map((x) => x / m) };
}

export function distance(a, b) {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Smallest separation and largest mass sum across pairs. */
export function tightestPair(bodies) {
  let rmin = Infinity;
  let msum = 0;
  for (let i = 0; i < bodies.length; i++) {
    for (let j = i + 1; j < bodies.length; j++) {
      const d = distance(bodies[i].pos, bodies[j].pos);
      if (d < rmin) {
        rmin = d;
        msum = bodies[i].mass + bodies[j].mass;
      }
    }
  }
  return { rmin, msum };
}

/**
 * Adaptive step size: a fraction of the free-fall time of the tightest pair.
 * Clamped so a close encounter cannot stall the frame or blow up the state.
 */
export function pickDt(bodies, cfg) {
  const { rmin, msum } = tightestPair(bodies);
  if (!isFinite(rmin) || msum <= 0) return cfg.dtMax;
  const tff = Math.sqrt((rmin * rmin * rmin) / (G * msum));
  const dt = cfg.dtFactor * tff;
  return Math.min(cfg.dtMax, Math.max(cfg.dtMin, dt));
}

/** One kick-drift-kick (velocity Verlet) step of size h. */
function kdk(bodies, cfg, h) {
  const a0 = accelerations(bodies, cfg);
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    for (let k = 0; k < 3; k++) b.vel[k] += 0.5 * h * a0[i][k];
  }
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    for (let k = 0; k < 3; k++) b.pos[k] += h * b.vel[k];
  }
  const a1 = accelerations(bodies, cfg);
  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i];
    for (let k = 0; k < 3; k++) b.vel[k] += 0.5 * h * a1[i][k];
  }
}

// Yoshida (1990) 4th-order composition of three leapfrog steps.
// w1 + w0 + w1 = 1, so the sequence still advances exactly dt.
const CBRT2 = Math.cbrt(2);
const W1 = 1 / (2 - CBRT2);
const W0 = -CBRT2 * W1;

/**
 * One 4th-order symplectic step. Mutates bodies, returns dt actually taken.
 * Cost is 3x a single leapfrog, but the error falls as dt^4 instead of dt^2,
 * so energy stays flat over much longer runs.
 */
export function step(bodies, cfg, dtForced) {
  const dt = dtForced ?? pickDt(bodies, cfg);
  kdk(bodies, cfg, W1 * dt);
  kdk(bodies, cfg, W0 * dt);
  kdk(bodies, cfg, W1 * dt);
  return dt;
}

/** Advance the system by at most `dyears`, sub-stepping, capped at maxSteps. */
export function advance(system, dyears, cfg, maxSteps = 20000) {
  let remaining = dyears;
  let steps = 0;
  while (remaining > 1e-12 && steps < maxSteps) {
    const dt = Math.min(pickDt(system.bodies, cfg), remaining);
    step(system.bodies, cfg, dt);
    system.t += dt;
    remaining -= dt;
    steps++;
  }
  return { steps, advanced: dyears - remaining };
}

export const DEFAULT_CFG = {
  eps: 0.008,        // softening, AU
  dtFactor: 0.02,    // fraction of free-fall time
  dtMin: 2e-5,       // yr
  dtMax: 2e-3,       // yr
  escapeAU: 80,      // distance from centre of mass that counts as escaped
};

/** True if any body is non-finite or has been flung out of the system. */
export function detectFailure(system, cfg) {
  const com = centreOfMass(system.bodies);
  for (const b of system.bodies) {
    if (!isFinite(b.pos[0] + b.pos[1] + b.pos[2])) return "nan";
    if (distance(b.pos, com.pos) > cfg.escapeAU) return b.id + " escaped";
  }
  return null;
}
