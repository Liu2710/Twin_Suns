# Contract

Two objects cross a module boundary. Nothing else does.

## 1. `state` — simulation -> everyone

Produced by `src/sim/source.js`, once per frame.

```js
{
  t,                                   // simulated years
  bodies: [ { id, mass, L, pos, vel } ],  // stars + planet, positions in AU
  planet: { pos, spin },

  era: "STABLE" | "CHAOS" | "BURN" | "ALIGN" | "NIGHT" | "GIANT",
  eraSince,
  temp,        // instantaneous equilibrium temperature, K  (display only)
  meanTemp,    // 0.8-year average, K                      (use this for logic)
  dMin, bound, col, lineD, switchRate,

  habitable: true,                     // meanTemp in band AND bound to a star
  damage: { burn, ice, tidal },        // 0..1, the planet's scars
  events: [ { t, from, to } ],
}
```

## 2. `civState` — civilisation -> render / UI

Produced by `src/civilization/index.js`, once per frame, from `state`.

```js
{
  stage: "NONE" | "SETTLED" | "GROWING" | "ADVANCED" | "COLLAPSED",
  epoch, deaths, years, best,          // bookkeeping (the HUD shows these)
  population, tech, cityLight,         // 0..1, cityLight drives the night side
  kind: "temperate" | "cold" | "hot" | "volatile",
  palette: { ground, ocean, glow },    // the planet's colours come from here
  label,
}
```

Rules:

- **`meanTemp`, not `temp`,** decides habitability. `temp` swings every orbit.
- **`civState.palette`** is the only place the planet's colours are decided.
- **`civState.cityLight`** is the only thing that makes the night side glow.

## 3. Commands — UI -> app

The UI never mutates the world. It calls handlers passed into `createUI`:

| handler | payload | meaning |
|---|---|---|
| `onReset()` | — | restart the current seed |
| `onSeed(i)` | index into `SEEDS` | load another seed |
| `onView(mode)` | `"system"` / `"planet"` | camera mode |

Pause and speed are UI-local (`ui.paused`, `ui.speed`); the loop reads them.

## 4. File ownership

**One person per folder.** If you need a change elsewhere, say so in the LINE
group first, then open a PR.

| path | owner |
|---|---|
| `src/sim/**` | **Liu** |
| `src/render/**` | **Yushiro** |
| `src/ui/**`, `styles.css` | **Yuho** |
| `src/civilization/**` | **Gu** |
| `src/mock/**`, `docs/**` | Liu, unless noted |

`index.html` is empty on purpose: the UI builds its own DOM in `ui/ui.js`, so
the interface never has to edit the shell.

## 5. Conventions

- **1 scene unit = 1 AU**, 1 time unit = 1 year, 1 mass unit = 1 M_sun.
- **Display radii are exaggerated on purpose.** A real sun is 0.0047 AU, the
  planet 0.00004 AU. Keep the display radius in the module that draws it.
- **Never hardcode two suns.** Loop over `bodies.filter(b => b.mass > 0)`.
