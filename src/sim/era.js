// Era classification: turns raw geometry into the states from the novel.
//
// Design notes:
//  - Habitability is judged on a *smoothed* temperature over roughly one
//    planetary orbit; otherwise every perihelion flips the era and the HUD
//    strobes. This is the single most important detail here.
//  - Chaotic eras do NOT kill the civilisation (the Trisolarians dehydrate).
//    Only the four catastrophes do. That keeps deaths rare and dramatic
//    instead of "civilisation died 97 times in 60 years".

import { G, distance } from "./physics.js";

export const T_HABITABLE_LO = 235;
export const T_HABITABLE_HI = 280;
export const T_BURN = 450;
export const T_FREEZE = 200;

// Earth at 1 AU, L=1, albedo 0.3 -> 255 K. Fixes the constant.
const FLUX_TO_K = 254.5;

export function fluxAt(planetPos, stars) {
  let f = 0;
  for (const s of stars) {
    const d = distance(planetPos, s.pos);
    f += (s.L || 1) / Math.max(d * d, 1e-6);
  }
  return f;
}

export function tempFromFlux(flux) {
  return FLUX_TO_K * Math.pow(Math.max(flux, 0), 0.25);
}

function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function len(a) { return Math.sqrt(dot(a, a)); }
function norm(a) { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }

export function collinearity(stars) {
  if (stars.length < 3) return 1; // a binary has no line to be aligned on
  const a = sub(stars[1].pos, stars[0].pos);
  const b = sub(stars[2].pos, stars[0].pos);
  const la = len(a);
  const lb = len(b);
  if (la < 1e-9 || lb < 1e-9) return 1;
  return len(cross(a, b)) / (la * lb);
}

export function lineDistance(stars, planetPos) {
  let best = null;
  let bestD = -1;
  for (let i = 0; i < stars.length; i++) {
    for (let j = i + 1; j < stars.length; j++) {
      const d = distance(stars[i].pos, stars[j].pos);
      if (d > bestD) { bestD = d; best = [i, j]; }
    }
  }
  if (!best) return Infinity;
  const a = stars[best[0]].pos;
  const dir = norm(sub(stars[best[1]].pos, a));
  const w = sub(planetPos, a);
  const proj = dot(w, dir);
  const closest = [a[0] + dir[0] * proj, a[1] + dir[1] * proj, a[2] + dir[2] * proj];
  return distance(planetPos, closest);
}

export function boundToStar(planet, stars) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < stars.length; i++) {
    const d = distance(planet.pos, stars[i].pos);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (best < 0) return -1;
  const rel = sub(planet.vel, stars[best].vel);
  const vEsc = Math.sqrt((2 * G * stars[best].mass) / Math.max(bestD, 1e-6));
  return len(rel) < 0.95 * vEsc ? best : -1;
}

/** Bound to the whole system rather than to one star (circumbinary planet). */
export function boundToSystem(planet, stars) {
  let m = 0;
  const com = [0, 0, 0];
  const vel = [0, 0, 0];
  for (const s of stars) {
    m += s.mass;
    for (let k = 0; k < 3; k++) {
      com[k] += s.mass * s.pos[k];
      vel[k] += s.mass * s.vel[k];
    }
  }
  if (m <= 0) return false;
  const c = com.map((x) => x / m);
  const v = vel.map((x) => x / m);
  const d = distance(planet.pos, c);
  const rel = sub(planet.vel, v);
  const vEsc = Math.sqrt((2 * G * m) / Math.max(d, 1e-6));
  return len(rel) < 0.95 * vEsc;
}

export const DEFAULT_ERA_CFG = {
  smoothYears: 0.8,      // averaging window for habitability
  giantAU: 0.05,
  alignSin: 0.06,
  alignLineAU: 0.25,
  alignDwell: 0.06,
  burnDwell: 0.08,
  nightDwell: 0.15,
  nightAU: 6,
  stableHold: 0.4,       // how long a stable-looking state must hold
  stableDwell: 0.35,     // hysteresis for STABLE <-> CHAOS
  catastropheClear: 0.8, // minimum time before a catastrophe can be declared over
  switchWindow: 2.0,
};

export const ERA_LABEL = {
  STABLE: "Stable Era",
  CHAOS: "Chaotic Era",
  BURN: "Three Suns in the Sky",
  ALIGN: "Three Suns Aligned",
  NIGHT: "Long Night",
  GIANT: "Giant Sun",
};

export class EraTracker {
  constructor(cfg = {}) {
    this.cfg = { ...DEFAULT_ERA_CFG, ...cfg };
    this.era = "STABLE";
    this.eraSince = 0;
    this.t = 0;
    this.history = [];
    this.timers = { giant: 0, align: 0, burn: 0, night: 0 };
    this.clearTimer = 0;
    this.catastrophe = null;

    this.damage = { burn: 0, ice: 0, tidal: 0 };
    this.events = [];
  }

  measure(system) {
    const stars = system.bodies.filter((b) => b.mass > 0);
    const planet = system.bodies.find((b) => b.mass === 0);
    if (!planet || stars.length < 2) return null;

    const d = stars.map((s) => distance(planet.pos, s.pos));
    const dMin = Math.min(...d);
    const sorted = [...d].sort((a, b) => a - b);
    const flux = fluxAt(planet.pos, stars);
    const temp = tempFromFlux(flux);

    return {
      t: this.t,
      d, dMin, dSecond: sorted[1],
      idxMin: d.indexOf(dMin),
      flux, temp,
      boundStar: boundToStar(planet, stars),
      boundSys: boundToSystem(planet, stars),
      bound: boundToStar(planet, stars) >= 0 || boundToSystem(planet, stars) ? 1 : -1,
      col: collinearity(stars),
      lineD: lineDistance(stars, planet.pos),
    };
  }

  pushHistory(m, dt) {
    this.history.push({ t: m.t, temp: m.temp, bound: m.bound, dMin: m.dMin });
    while (this.history.length && this.history[0].t < m.t - this.cfg.smoothYears) {
      this.history.shift();
    }
  }

  smoothed() {
    const h = this.history;
    if (!h.length) return { temp: 0, boundFrac: 0, dMin: 0, span: 0 };
    let temp = 0;
    let boundCount = 0;
    let dMin = 0;
    for (const s of h) {
      temp += s.temp;
      if (s.bound >= 0) boundCount++;
      dMin += s.dMin;
    }
    return {
      temp: temp / h.length,
      boundFrac: boundCount / h.length,
      dMin: dMin / h.length,
      span: h[h.length - 1].t - h[0].t,
    };
  }

  computeSwitchRate(m, dt) {
    if (m.idxMin !== this._lastIdx) {
      this._flips = (this._flips || 0) + 1;
      this._lastIdx = m.idxMin;
    }
    this._switchAcc = (this._switchAcc || 0) + dt;
    if (this._switchAcc > this.cfg.switchWindow) {
      this._switchAcc = 0;
      this._rate = this._flips / this.cfg.switchWindow;
      this._flips = 0;
    }
    return this._rate || 0;
  }

  update(system, dt) {
    this.t += dt;
    const m = this.measure(system);
    if (!m) return null;
    this.pushHistory(m, dt);
    const sm = this.smoothed();
    const switchRate = this.computeSwitchRate(m, dt);

    // ---- catastrophe timers -------------------------------------------
    const c = this.cfg;
    this.timers.giant = m.dMin < c.giantAU ? this.timers.giant + dt : 0;
    this.timers.align =
      m.col < c.alignSin && m.lineD < c.alignLineAU && m.dMin < 2.0 ? this.timers.align + dt : 0;
    this.timers.burn = m.temp > T_BURN ? this.timers.burn + dt : 0;
    this.timers.night =
      m.temp < T_FREEZE && m.dMin > c.nightAU ? this.timers.night + dt : 0;

    let catastrophe = null;
    if (this.timers.giant > 0.02) catastrophe = "GIANT";
    else if (this.timers.align > c.alignDwell) catastrophe = "ALIGN";
    else if (this.timers.burn > c.burnDwell) catastrophe = "BURN";
    else if (this.timers.night > c.nightDwell) catastrophe = "NIGHT";

    // ---- era decision --------------------------------------------------
    let next = this.era;
    if (catastrophe) {
      if (this.era !== catastrophe) {
        this.commit(catastrophe, m, sm);
      } else {
        this.eraSince += dt;
      }
      this.clearTimer = 0;
    } else if (this.catastrophe || this.isCatastrophe(this.era)) {
      // catastrophe just ended: hold for a moment, then fall back
      this.clearTimer += dt;
      this.eraSince += dt;
      if (this.clearTimer > c.catastropheClear) {
        const stable = this.looksStable(sm);
        this.commit(stable ? "STABLE" : "CHAOS", m, sm);
      }
    } else {
      const stable = this.looksStable(sm);
      const want = stable ? "STABLE" : "CHAOS";
      if (want !== this.era) {
        this.candidate = want;
        this.candidateSince = (this.candidateSince || 0) + dt;
        if (this.candidateSince > c.stableDwell) this.commit(want, m, sm);
      } else {
        this.candidateSince = 0;
        this.eraSince += dt;
      }
    }


    for (const k of Object.keys(this.damage)) {
      this.damage[k] = Math.max(0, this.damage[k] - dt * 0.02);
    }

    return this.snapshot(m, sm, switchRate);
  }

  isCatastrophe(era) {
    return era === "BURN" || era === "ALIGN" || era === "GIANT" || era === "NIGHT";
  }

  looksStable(sm) {
    return sm.boundFrac > 0.75 &&
      sm.temp >= T_HABITABLE_LO &&
      sm.temp <= T_HABITABLE_HI;
  }

  commit(next, m, sm) {
    const prev = this.era;
    if (prev === next) return;
    this.era = next;
    this.eraSince = 0;
    this.candidateSince = 0;

    const catastrophic = this.isCatastrophe(next);
    if (catastrophic) {
      this.catastrophe = next;
      if (next === "BURN" || next === "GIANT") this.damage.burn = 1;
      if (next === "NIGHT") this.damage.ice = 1;
      if (next === "ALIGN") this.damage.tidal = 1;
    }
    if (next === "STABLE") this.catastrophe = null;
    this.events.push({
      t: this.t, from: prev, to: next,
      temp: m.temp, meanTemp: sm.temp, dMin: m.dMin,
    });
  }

  snapshot(m, sm, switchRate) {
    return {
      t: this.t,
      era: this.era,
      eraSince: this.eraSince,
      temp: m.temp,
      meanTemp: sm.temp,
      flux: m.flux,
      dMin: m.dMin,
      bound: m.bound,
      col: m.col,
      lineD: m.lineD,
      switchRate,
      // the one boolean the civilisation module needs: is the planet liveable
      // right now, judged on the smoothed temperature and on being bound
      habitable: sm.boundFrac > 0.75 && sm.temp >= T_HABITABLE_LO && sm.temp <= T_HABITABLE_HI,
      damage: { ...this.damage },
    };
  }
}
