# CLAUDE.md — EV Cockpit OS (V12-style simulator)

Web (PWA) simulator of an automotive interface in the style of the V12 interface found in
electric sedans/SUVs (Model 3/Y layout), with telemetry, vehicle physics, body systems,
a simulated Autopilot and procedural 3D visualization. Runs on iPad (touch gestures,
fullscreen, landscape) and on laptops (keyboard).

> Independent project, not affiliated with any automaker. **Do not use** logos, proprietary
> fonts, sounds, icons or 3D models extracted from real products. Everything here is drawn
> or generated in code. Feature names (Autosteer, TACC, Sentry, etc.) are used descriptively.

## Language

**Everything in the repository is in English**: code, comments, identifiers, UI text,
tests, docs, screenshots and commit messages.

## Stack

| Layer | Technology |
| --- | --- |
| Core | React 19, TypeScript 5.9 (strict), Vite 8 |
| Styling | Tailwind CSS v4 (`@tailwindcss/vite`, tokens in `src/index.css`) |
| 3D | three.js, `@react-three/fiber` 9, `@react-three/drei` 10 |
| State | Zustand 5 (`persist` to `localStorage`) |
| Icons/Maps | `lucide-react`, MapLibre GL JS |
| PWA | `vite-plugin-pwa` (fullscreen + landscape, Workbox offline) |
| Tests | Vitest (pure `src/sim` modules) |

Commands: `npm run dev` · `npm run build` · `npm test` · `npm run typecheck` · `npm run lint`.

## Phases

1. **Phase 1 — Telemetry + physics** (done): `src/sim/*`, `src/store/*`, `src/hooks/*`.
2. **Phase 2 — Procedural 3D + driving scene** (done): `src/components/3d/*`.
3. **Phase 3 — V12 UI** (done): 35/65 split screen, touch bottom dock, drag gear selector,
   MapLibre map with navigation on the simulated highway, floating apps (Cameras, Media,
   Browser, Arcade, Energy, Chargers, Climate) and full Settings (including Service with raw
   telemetry and a simulated software update).

## Architecture

```
src/
  config/        vehicle physical spec, software info, 3D model source (procedural | glb)
  types/         domain types (VehicleSimState, Gear, ClosureId…)
  sim/           SIMULATION ENGINE — pure functions, no React, testable
    math.ts            numeric helpers (clamp, approach, lerp, table lookup)
    random.ts          deterministic PRNG (mulberry32) for road/traffic
    powertrain.ts      pedal → forces (torque/power curve, one-pedal regen, Creep/Roll/Hold)
    dynamics.ts        longitudinal dynamics + kinematic bicycle model in Frenet coordinates
    battery.ts         OCV × SoC, pack voltage/current, thermal model, limits, range
    charging.ts        DC/AC curves, port LED, time to limit
    climate.ts         cabin thermal model, heat pump (COP), heaters
    tires.ts           TPMS: pressure × temperature (Gay-Lussac), leaks
    lights.ts          auto headlights, auto high beam, self-cancelling signals, brake/reverse
    wipers.ts          rain sensor, intermittent/continuous cycles
    environment.ts     time of day, solar elevation, weather, outside temperature
    road.ts            infinite procedural highway (clothoids, speed limits, work zones)
    navigation.ts      POIs on the highway (chargers, cities, services), ETA, arrival SoC
    geo.ts             world (m) ↔ lat/lon projection of the "simulated GPS" (SIM_ORIGIN)
    traffic.ts         IDM traffic + lane changes (simplified MOBIL)
    autopilot.ts       TACC, Autosteer, auto lane change, FCW/AEB, BSD, LDW, hands-on nag
    alerts.ts          condition-based alert catalog + ephemeral notifications
    commands.ts        command rules (gear, locks, doors, charging, stalk)
    simulation.ts      `stepSimulation(state, input, dt)` — composes every subsystem
  store/
    carStore.ts        Zustand: full state + actions + `tick(dt)` + persistence
    inputStore.ts      driver inputs (pedals, wheel) — not persisted
    uiStore.ts         UI state: open app, destination, map, media, volume, brightness, update
    energyStore.ts     consumption history (one sample per 100 m) for the Energy app
  hooks/
    useSimulationLoop.ts       rAF with a fixed 120 Hz step + catch-up when the tab returns
    useKeyboardControls.ts     keyboard → inputStore / commands
    useNavigationAutomation.ts preconditioning, arrival, insufficient-charge warning
    useSoftwareUpdater.ts      simulated software update state machine
  components/
    3d/scene/      Canvas, lighting, environment, camera (orbit in P ↔ chase in D/R)
    3d/car/        procedural car (parametric loft), wheels, lights, doors, interior, GLB
    3d/parked/     floating 3D buttons (frunk, trunk, lock, charge port)
    3d/fsd/        road, lane lines, Autosteer path, traffic, cones, signs, rain
    controls/      virtual touch controls (wheel, pedals, turn signals, Autopilot)
    ui/
      layout/      AppShell, LeftPanel, StatusCluster, GearSelector, TopBar, AlertStack
      dock/        Dock (drag temperature/volume, seat heaters, apps, drawer)
      map/         MapView (MapLibre), custom style, simulator layers, NavPanels
      apps/        AppWindow + Cameras, Media (generative WebAudio), Browser, Arcade,
                   Energy, Chargers, Climate
      settings/    SettingsApp, tabs, SoftwareTab, TelemetryPanel (Service)
      primitives.tsx  Toggle, Segmented, Slider, SettingRow… (targets ≥ 44 px)
  dev/scenarios.ts URL-driven demo scenarios (?demo=, ?app=, ?tab=, ?nav=…)
```

### Data flow

```
keyboard/touch ──► inputStore ─┐
                               ├─► useSimulationLoop (fixed 120 Hz) ─► stepSimulation() ─► carStore.set()
UI actions ──► carStore ───────┘                                                       │
                                             3D: useFrame + getState() (no re-render)
                                             UI: Zustand selectors (re-render per slice)
```

Rules:
- **All business rules live in `src/sim`** (pure). Components never compute physics.
- `stepSimulation` does not mutate: it returns a new `VehicleSimState`.
- 3D components read high-frequency state via `useCarStore.getState()` inside `useFrame`;
  they only subscribe with selectors to discrete values (e.g. headlights on, gear).
- Persistence via `partialize`: settings, SoC/energy, odometer, trips, locks, climate,
  light/wiper modes, TPMS, environment. Dynamics (speed, traffic) never.
  On rehydration: gear `P`, speed 0.

## Physical conventions (mandatory)

- **SI internally**: m, s, kg, N, W, °C. Conversions only at the edge (`kph`, `psi`, `kWh`).
- **3D axes**: Y up; the car faces **−Z**; right = +X.
  Positive yaw ψ = counter-clockwise seen from above (= turning **left**).
  Car forward with yaw ψ: `(−sin ψ, 0, −cos ψ)`; left: `(−cos ψ, 0, sin ψ)`.
- **Steering wheel and wheels**: positive angle = left. A "right" user input is negative.
- **Frenet**: `s` = distance along the road centerline; `d` = lateral offset, positive to
  the left; `ψr` = yaw relative to the tangent. Curvature κ > 0 = left turn.
  - `ṡ = v·cos ψr / (1 − κ·d)`, `ḋ = v·sin ψr`, `ψ̇r = v·tan δ / L − κ·ṡ`.
- **Lanes**: 3 lanes of 3.6 m; index 0 = leftmost. Lane i center: `d = (1 − i)·3.6`.
- **Speed** `speedMps` is signed (negative in reverse).
- **Power** `packPowerKw` positive = discharge, negative = regen/charging.
- **Car origin**: on the ground at the wheelbase center. Front axle at `z = −L/2`.

## Vehicle engineering (`config/vehicleSpec.ts`)

Reference values for a long-range AWD electric sedan (public orders of magnitude, not
manufacturer data): mass 1,900 kg, Cd 0.23, A 2.22 m², wheelbase 2.875 m, wheel 0.334 m,
9:1 reduction, 324 kW peak, ~15 kN traction, 80 kW regen, 75 kWh usable battery (96s),
132 Wh/km rated consumption.

Implemented automation (all in `src/sim`):
- **Gears**: leaving P requires the brake; P only below 3 km/h; D↔R only below 8 km/h;
  a connected cable blocks leaving P; **Auto-Park** when the driver door opens at standstill.
- **Stalk**: down = D; in D, 1× = TACC, 2× quickly = Autosteer; up = R or disengage.
- **Locks**: drive-away locking (> 8 km/h), unlock on park (configurable), mirrors fold.
- **Closures**: frunk/trunk/charge port only in P; doors do not open above 5 km/h.
- **Autopilot**: TACC (IDM with following distance 1–7), Autosteer (pure pursuit + curvature
  feedforward), lane change via turn signal with blind-spot check, hands-on nag with strikes,
  140 km/h limit, FCW (sensitivity) and AEB, LDW/assist, speed limit warning,
  obstacle-aware acceleration, stop & go.
- **Energy**: OCV×SoC, internal resistance, I²R, regen limited at high SoC/cold battery,
  heat pump with COP, auxiliary loads, rated vs projected range.
- **Charging**: fast DC charging (curve up to 250 kW), 11.5 kW AC, 7.4 kW mobile, charge
  limit, port LED, cable latch, automatic port closing, preconditioning when navigating.
- **Climate/lights/wipers/TPMS**: cabin overheat protection, automatic headlights from solar
  elevation, auto high beam, self-cancelling turn signals, rain-sensing wipers, tire
  pressure alerts.

## 3D engineering

- **Procedural** car (`components/3d/car/bodyGeometry.ts`): parametric surface `P(u, q)` —
  `u` along the length, `q` around the half-section (0 = bottom, TOP = roof) — lofted into
  a mesh. Doors, frunk and trunk are **cut-outs of the same grid**, so they close without
  gaps and open around their hinge. Same geometry, two materials: `FrontSide` (paint) and
  `BackSide` (dark inner finish).
- Wheel arches: the section is clamped by the arch height, producing the arches in the silhouette.
- Wheels: tire via `LatheGeometry`, aero rim via `ExtrudeGeometry` with holes; real Ackermann.
- Lights: ribbons following the surface (sampled from `P(u, q)`), volumetric headlight beam,
  brake lights on deceleration (including regen > 1.3 m/s²).
- **Future GLB**: `config/vehicleModel.ts` → `source: 'gltf'` + `url`. Nodes with
  conventional names (`door_fl`, `wheel_fl`, `frunk`… see `public/models/README.md`) receive
  the same animations. A load failure falls back to the procedural model.
- Camera: `P` → orbit (touch/mouse, no pan, polar limits); `D/R/N` → rear-top chase.
  The scene is **ego-centric**: the car sits at the origin and the world is transformed by
  the inverse ego pose (float32 precision on long drives).
- Road built in 50 m chunks with chunk-local vertices.
- iPad performance: no post-processing, contact shadows only in P, "blob" shadow in D,
  `dpr` capped at 2, memoized and disposed geometries.

## Design rules (V12 UI)

- Dark mode by default: background `#000`/`#111`, surfaces `#1c1c1e`, text `#f5f5f7`,
  secondary `#8e8e93`, blue accent `#3e6ae1`, Autosteer blue `#2f7bff`, alert `#e82127`,
  amber `#f5a623`, charging green `#30d158`. Light mode: background `#f2f2f2`, text `#171a20`.
- Typography: Inter Variable (self-hosted). Speed numbers at weight 500, tabular.
- 12–16 px corners, no heavy shadows, 200–300 ms `ease-out` transitions.
- Touch targets ≥ 44 px; gestures with Pointer Events + `setPointerCapture`;
  `touch-action: none` on draggable surfaces; no pinch zoom on the page.
- Layout: left panel 35% (3D, speedometer, gears on the left edge, battery, telltales) |
  right panel 65% (map, search, chargers, floating apps). Fixed bottom dock: driver/passenger
  temperature (drag), seat heaters, volume, apps.
- Theme: CSS variables in `index.css` (`[data-theme=dark|light]`), applied by AppShell;
  Tailwind `bg-ui-*`/`text-ui-*` classes read the variables (`@theme inline`).
- Map: OpenFreeMap vector tiles (no key) with a custom style and English labels; if they
  fail, it falls back to an offline style (only the simulated highway and POIs). The MapLibre
  worker is pointed to via `?url` (Vite pre-bundling breaks the relative path).
- Apps open one at a time (`uiStore.openApp`) in an `AppWindow` over the map.
- UI text in English (US). Metric units by default, imperial available in Settings.

## Code conventions

- Strict TypeScript, no `any`. No `// TODO`/placeholders: delivered code works.
- `src/sim` functions take state + `dt` and return new state; cover them with Vitest.
- React components in PascalCase, one main component per file.
- Imports with the `@/` alias → `src/`.
- Commit messages in English, imperative mood.
