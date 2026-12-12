// The one and only law set. Everything that defines *how* the world behaves
// lives here; a seed may only change where the bodies start and how heavy they
// are. If a seed needs a different constant to work, that seed is rejected.
//
// Rationale for each number is in RESULT.md; in short:
//   eps     - softening = the anti-collision mechanism
//   cage    - keeps the system bounded so a demo can run forever
//   drag    - circularising gas drag; the only reason capture is possible
//   tick    - fixed step, so the same seed always produces the same history

import { DEFAULT_CFG } from "./physics.js";

export const LAW = {
  ...DEFAULT_CFG,
  eps: 0.01,
  dtFactor: 0.02,
  dtMax: 1.2e-3,
  cage: {
    R0: 18,
    k: 60,
    power: 3,
    drag: { k: 0.25, R: 5, circular: true },
  },
};

export const TICK = 0.01;
