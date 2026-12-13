// Civilization layer. Owned by Gu.
//
// Input : the environment from the simulation (temperature, era, habitable)
// Output: what the civilisation *is* right now -- stage, population, look.
//
// The classification criteria from the plan live here:
//   1. temperature level   -> what kind of civilisation (cold / temperate / hot)
//   2. duration            -> how far it has developed
//   3. rate of change      -> whether it is stable or volatile
//
// Extend freely: nothing outside this folder reads anything but the object this
// file returns.

const STAGE_BY_YEARS = [
  [0.5, "SETTLED"],
  [8, "GROWING"],
  [30, "ADVANCED"],
];

const PALETTE = {
  temperate: { ground: 0x4a7a3c, ocean: 0x14406e, glow: 0xffb347 },
  cold: { ground: 0x93aebd, ocean: 0x21465e, glow: 0x9fd8ff },
  hot: { ground: 0x9a6a3f, ocean: 0x5a2a12, glow: 0xff7040 },
  volatile: { ground: 0x6f6a63, ocean: 0x2a2f38, glow: 0xff5a3c },
};

export function createCivilization() {
  let years = 0;          // how long the current civilisation has lasted
  let best = 0;           // longest so far
  let deaths = 0;
  let epoch = 1;          // "civilisation No. N"
  let stage = "NONE";
  let kind = "temperate";
  let temperature = null; // last meanTemp, for the rate of change
  let rate = 0;           // smoothed |dT/dt|, K per year

  function stageFor(y) {
    for (const [limit, name] of STAGE_BY_YEARS) if (y < limit) return name;
    return "ADVANCED";
  }

  return {
    get epoch() { return epoch; },

    update(state, dt) {
      // --- 3. rate of change -------------------------------------------
      if (temperature !== null && dt > 0) {
        const d = Math.abs(state.meanTemp - temperature) / dt;
        rate += (d - rate) * Math.min(1, dt * 0.5);
      }
      temperature = state.meanTemp;

      // --- 1. temperature level ----------------------------------------
      const cold = state.meanTemp < 248;
      const hot = state.meanTemp > 262;
      kind = rate > 12 ? "volatile" : cold ? "cold" : hot ? "hot" : "temperate";

      // --- 2. duration --------------------------------------------------
      if (state.habitable) {
        years += dt;
        best = Math.max(best, years);
        stage = stageFor(years);
      } else if (years > 0.5) {
        // the planet stopped being liveable after a real civilisation existed
        deaths += 1;
        epoch += 1;
        years = 0;
        stage = "COLLAPSED";
      } else {
        years = 0;
        stage = "NONE";
      }

      const population = Math.min(1, years / 40);
      const tech = Math.min(1, years / 80);
      const cityLight = state.habitable ? Math.min(1, years / 25) : 0;

      return {
        stage, epoch, deaths, years, best,
        population, tech, cityLight,
        kind,
        palette: PALETTE[kind],
        // handy for the HUD: "civilisation No. 3, 42 years"
        label: stage === "NONE" ? "no civilisation" : `No. ${epoch}, ${years.toFixed(0)} yr`,
      };
    },
  };
}
