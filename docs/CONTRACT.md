# Contract

Two objects cross a module boundary. Nothing else does.

## 1. `state` — simulation -> everyone

Produced by `src/sim/source.js`, once per frame.

```js
{
  t,                                   // simulated years
  bodies: [ { id, mass, L, pos, vel } ],  // stars + planet, positions in AU
  planet: { pos, spin },

  era: "STABLE" | "CHAOS" | "BURN" | "NIGHT" | "GIANT",
  eraSince,
  temp,        // instantaneous equilibrium temperature, K  (display only)
  meanTemp,    // 0.8-year average, K                      (use this for logic)
  dMin, bound, switchRate,

  habitable: true,                     // meanTemp in band AND bound to a star
  ended: false,                        // true = the planet is inside a star
  damage: { burn, ice, tidal },        // 0..1, the planet's scars
  events: [ { t, from, to } ],
}
```

### The five states

`era` is the engine's classification of the planet's **environment**. It is
deliberately simple: five values, each with one clear meaning.

| era | plain meaning | trigger | recovers? |
|---|---|---|---|
| `STABLE` | calm, liveable | bound to a star and the 0.8-year mean temperature is in 235–280 K, held for 0.35 yr | — |
| `CHAOS` | everything in between | none of the other four | yes |
| `NIGHT` | frozen | temperature below 200 K and far from every star, for 0.15 yr | yes |
| `BURN` | scorched | temperature above 450 K for 0.08 yr | yes |
| `GIANT` | **swallowed** | closer than 0.04 AU to a star for 0.1 yr | **no** |

**`BURN` and `GIANT` are different things.**

- `BURN` is a *thermal* state: the planet is too hot, possibly because both
  suns are close, possibly because it grazed one. It is survivable — the
  temperature will fall again and the planet returns to `CHAOS` or `STABLE`.
- `GIANT` is a *geometric* state: the planet is **inside** the star. It is
  terminal. When `era === "GIANT"`, `ended` becomes `true`, the simulation
  stops advancing, and `t` freezes. The UI shows "Engulfed" and the only way
  forward is a reset.

So: `BURN` = a bad day. `GIANT` = the end.

### How the civilisation layer should read this

`state.era` is what the *engine* saw. The civilisation layer may re-derive its
own vocabulary from the raw numbers, and by agreement it does so **from
temperature alone**:

| civ type | derived from | meaning |
|---|---|---|
| cold | `meanTemp < 200` | long night |
| hot | `meanTemp > 450` | scorched |
| stable | `235 <= meanTemp <= 280` and `habitable` | a calm era |
| chaotic | everything else | an unstable era |
| end | `ended === true` | swallowed |

A "chaotic era" is then not one instant but a *window*: if the last few years
contain both a cold reading and a hot reading, that is the freezing/burning
cycle; if it only ever swung one way, it is a cold or a hot chaos.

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
