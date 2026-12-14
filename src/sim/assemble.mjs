// Assemble the final demo library: 16 seeds, eight story beats.
// Run: node src/sim/assemble.mjs
//
// Keeps the existing hand-picked seeds and adds three new ones:
//   K-1, K-2  a planet arriving from outside and captured into a habitable orbit
//   S-1       a planet stolen from the light star by the heavy one

import { writeFileSync } from "node:fs";
import { SEEDS } from "./seeds.js";

const byName = Object.fromEntries(SEEDS.map((s) => [s.name, s]));

const K1 = {
  m1: 1.0550427525071426, m2: 0.33807008769363167,
  aBin: 3.7552681196015327, eBin: 0.22656434730160982, phBin: 3.3175793871150674,
  r0: 12.944790378212929, f: 0.5820079769380391,
  theta: 3.0533641724851286, impact: -1.1056171329692006, start: "incoming",
};
const K2 = {
  m1: 0.9681185651337728, m2: 0.5462402123957872,
  aBin: 4.088081183331087, eBin: 0.18436453784815968, phBin: 2.7516312738587736,
  r0: 12.503409494645894, f: 0.6745750528853386,
  theta: 1.833268081008425, impact: 1.3513652607798576, start: "incoming",
};
const S1 = {
  m1: 1.0565639471635222, m2: 0.6537158954772166,
  aBin: 1.9205075757578016, eBin: 0.5791462964378298,
  q: 0.5576186478603631, Q: 1.0019290439318866,
  phBin: 0.6085606976586199, phase: 6.102904562380078, host: 1,
};

const pick = (name, kind, kindLabel, expect) => {
  const s = byName[name];
  if (!s) throw new Error(`missing seed ${name}`);
  return { name, kind, kindLabel, type: "binary", params: s.params, expect };
};

const seeds = [
  // calm worlds
  pick("A-1", "A", "环形重星 · 永远稳定", { stable: 100, deaths: 0 }),
  pick("A-2", "A", "环形重星 · 永远稳定", { stable: 100, deaths: 0 }),
  pick("A-3", "A", "环形重星 · 永远稳定", { stable: 100, deaths: 0 }),
  pick("L-1", "L", "环绕轻星 · 永远稳定", { stable: 100, deaths: 0 }),
  pick("L-2", "L", "环绕轻星 · 有起伏", { stable: 42, deaths: 0 }),
  pick("L-3", "L", "环绕轻星 · 被毁", { stable: 1, deaths: 3 }),

  // a civilisation that rises and then ends
  pick("C-1", "C", "繁盛后终结", { stable: 86, deaths: 2 }),
  pick("C-2", "C", "繁盛后终结", { stable: 80, deaths: 1 }),
  pick("C-3", "C", "繁盛后终结", { stable: 78, deaths: 3 }),

  // special beginnings
  { name: "K-1", kind: "K", kindLabel: "捕获 · 先乱后稳", type: "binary", params: K1, expect: { note: "caught at 12 AU, settles after ~60 yr" } },
  { name: "K-2", kind: "K", kindLabel: "捕获 · 先乱后稳", type: "binary", params: K2, expect: { note: "caught, stable from the second quarter" } },
  { name: "S-1", kind: "S", kindLabel: "更换恒星", type: "binary", params: S1, expect: { note: "starts around the light star, stolen 3 times" } },

  // hard to survive
  pick("B-1", "B", "永远被毁", { stable: 0, deaths: "many" }),
  pick("B-2", "B", "永远被毁", { stable: 0, deaths: "many" }),
  pick("D-2", "D", "反复毁灭", { stable: 2, deaths: 15 }),

  // terminal
  pick("D-1", "X", "终局 · 被恒星吞噬", { note: "ends inside the star at ~49 yr" }),
];

writeFileSync(
  "src/sim/seeds.js",
  "// curated demo library: 16 seeds, eight story beats\n" +
    "export const SEEDS = " + JSON.stringify(seeds, null, 2) + ";\n"
);
console.log(`wrote ${seeds.length} seeds`);
for (const s of seeds) console.log(`  ${s.name.padEnd(5)} ${s.kindLabel}`);
