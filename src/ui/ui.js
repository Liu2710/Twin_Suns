// Everything the user reads or clicks. Owned by C.
// Contract: createUI({ seeds, onReset, onSeed }) -> { update(state), paused, speed }.
// The UI never imports three.js and never touches the scene.

const ERA_LABEL = {
  STABLE: "Stable Era", CHAOS: "Chaotic Era", BURN: "Scorched Era",
  NIGHT: "Long Night", GIANT: "Giant Sun",
};
const ERA_JP = {
  STABLE: "恒紀元", CHAOS: "乱紀元", BURN: "灼熱",
  NIGHT: "長夜", GIANT: "巨大太陽",
};
const ERA_COLOR = {
  STABLE: "#5ec8ff", CHAOS: "#e0a15a", BURN: "#ff6a3d",
  NIGHT: "#a8e6ff", GIANT: "#ffd34d",
};
const SPEEDS = [
  { label: "1月/s", v: 1 / 12 },
  { label: "3月/s", v: 0.25 },
  { label: "1年/s", v: 1 },
  { label: "5年/s", v: 5 },
];

export function createUI({ seeds = [], onReset, onSeed }) {
  const hud = document.getElementById("hud-root");
  const bar = document.getElementById("bar-root");

  hud.innerHTML = `
    <div class="hud">
      <div class="era" data-era>—</div>
      <div class="era-jp" data-era-jp></div>
      <div class="era-years" data-era-years></div>
      <dl>
        <div><dt>surface</dt><dd data-temp>—</dd></div>
        <div><dt>orbital mean</dt><dd data-mean>—</dd></div>
        <div><dt>nearest sun</dt><dd data-dmin>—</dd></div>
        <div><dt>civilisation</dt><dd><span data-civ>0 yr</span> · <span data-epoch>No. 1</span></dd></div>
        <div><dt>extinctions</dt><dd data-deaths>0</dd></div>
        <div><dt>sim time</dt><dd data-time>0 yr</dd></div>
      </dl>
      <ul class="log" data-log></ul>
    </div>`;

  bar.innerHTML = `
    <div class="bar">
      <button data-act="pause">Pause</button>
      ${SPEEDS.map((s, i) => `<button data-speed="${i}">${s.label}</button>`).join("")}
      <button data-act="reset">Reset</button>
      <select data-seed></select>
      <span class="speed" data-speed-label></span>
    </div>`;

  const $ = (sel) => document.querySelector(sel);
  const el = {
    era: $("[data-era]"), eraJp: $("[data-era-jp]"), eraYears: $("[data-era-years]"),
    temp: $("[data-temp]"), mean: $("[data-mean]"), dmin: $("[data-dmin]"),
    civ: $("[data-civ]"), epoch: $("[data-epoch]"), deaths: $("[data-deaths]"),
    time: $("[data-time]"), log: $("[data-log]"), speedLabel: $("[data-speed-label]"),
    pause: $('[data-act="pause"]'), select: $("[data-seed]"),
  };

  // seed dropdown, grouped by archetype
  const groups = new Map();
  seeds.forEach((s, i) => {
    const kind = s.kind ?? "?";
    if (!groups.has(kind)) {
      const g = document.createElement("optgroup");
      g.label = `${kind} · ${s.kindLabel ?? ""}`;
      groups.set(kind, g);
      el.select.appendChild(g);
    }
    const o = document.createElement("option");
    o.value = String(i);
    o.textContent = `${s.name} — ${s.expect?.stable ?? "?"}% stable`;
    groups.get(kind).appendChild(o);
  });
  el.select.addEventListener("change", (e) => onSeed?.(Number(e.target.value)));

  let paused = false;
  let speedIdx = 0;
  const speed = () => SPEEDS[speedIdx].v;

  function paintSpeed() {
    bar.querySelectorAll("[data-speed]").forEach((b) => {
      b.classList.toggle("on", Number(b.dataset.speed) === speedIdx);
    });
    el.speedLabel.textContent = paused ? "paused" : SPEEDS[speedIdx].label;
  }

  bar.querySelectorAll("[data-speed]").forEach((b) => {
    b.addEventListener("click", () => { speedIdx = Number(b.dataset.speed); paused = false; paintSpeed(); });
  });
  el.pause.addEventListener("click", () => { paused = !paused; paintSpeed(); });
  $('[data-act="reset"]').addEventListener("click", () => onReset?.());
  paintSpeed();

  return {
    get paused() { return paused; },
    get speed() { return speed(); },
    setPaused(v) { paused = v; paintSpeed(); },
    setSpeed(i) { speedIdx = Math.max(0, Math.min(SPEEDS.length - 1, i)); paused = false; paintSpeed(); },
    selectSeed(i) { el.select.value = String(i); },

    update(state, civ) {
      const era = state.era;
      const ended = state.ended === true;
      el.era.textContent = ended ? "Engulfed" : (ERA_LABEL[era] ?? era);
      el.era.style.color = ended ? "#ff5a3c" : (ERA_COLOR[era] ?? "#e8eef7");
      el.eraJp.textContent = ended ? "模擬終了" : (ERA_JP[era] ?? "");
      el.eraYears.textContent = `${state.eraSince.toFixed(1)} yr in this era`;
      el.temp.textContent = `${Math.round(state.temp ?? 0)} K`;
      el.mean.textContent = `${Math.round(state.meanTemp ?? 0)} K`;
      el.dmin.textContent = `${(state.dMin ?? 0).toFixed(2)} AU`;
      el.civ.textContent = `${(civ?.years ?? 0).toFixed(1)} yr`;
      el.epoch.textContent = `No. ${civ?.epoch ?? 1}`;
      el.deaths.textContent = String(civ?.deaths ?? 0);
      el.time.textContent = `${state.t.toFixed(1)} yr`;
      el.log.innerHTML = (state.events ?? []).slice(-4).reverse()
        .map((e) => `<li><span>${e.t.toFixed(1)} yr</span> ${ERA_LABEL[e.to] ?? e.to}</li>`)
        .join("");
    },
  };
}
