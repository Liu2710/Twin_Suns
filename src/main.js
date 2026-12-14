// Assembly only. Owned by Liu (Simulation).
// If you find yourself writing logic in this file, it belongs in a module.

import { createScene } from "./render/scene.js";
import { createSuns } from "./render/suns.js";
import { createPlanet } from "./render/planet.js";
import { createAtmosphere } from "./render/atmosphere.js";
import { createUI } from "./ui/ui.js";
import { createCivilization } from "./civilization/index.js";
import { createSource, SEEDS } from "./sim/source.js";
import { createMockSource } from "./mock/state.js";

// ?mock=<mode> runs on placeholder data. Modes: cycle | stable | night |
// burn | giant. Without it the real simulation runs.
const params = new URLSearchParams(location.search);
const mockMode = params.has("mock") ? (params.get("mock") || "cycle") : null;
const useMock = mockMode !== null;

const canvas = document.getElementById("scene");
const view = createScene(canvas);
const suns = createSuns(view.scene, view.sunLights);
const planet = createPlanet(view.scene);
const atmosphere = createAtmosphere(view.scene, planet);

const source = useMock ? createMockSource(mockMode) : createSource(0);
let civ = createCivilization();

let state = source.update(0);
let civState = civ.update(state, 0);
view.frame(state.bodies);

const ui = createUI({
  seeds: SEEDS,
  onReset() {
    civ = createCivilization();
    state = useMock ? source.update(0) : source.reset();
    civState = civ.update(state, 0);
    view.frame(state.bodies);
    ui.update(state, civState);
  },
  onSeed(i) {
    if (useMock) return;
    source.setSeed(i);
    civ = createCivilization();
    state = source.update(0);
    civState = civ.update(state, 0);
    view.frame(state.bodies);
    ui.update(state, civState);
  },
});

ui.update(state, civState);

addEventListener("keydown", (e) => {
  if (e.code === "Space") { ui.setPaused(!ui.paused); e.preventDefault(); }
  if (e.key >= "1" && e.key <= "4") ui.setSpeed(Number(e.key) - 1);
});

let prev = performance.now();
function frame(now) {
  const dt = Math.min((now - prev) / 1000, 0.1);
  prev = now;

  if (!ui.paused) {
    const step = useMock ? dt : ui.speed * dt;
    state = source.update(step);
    civState = civ.update(state, step);
  }

  suns.update(state);
  planet.update(state, civState);
  atmosphere.update(state);
  ui.update(state, civState);
  view.render();

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
