# EV Cockpit OS — V12-style simulator

A PWA (iPad + laptop) that simulates the interface and engineering of an electric sedan in the
style of the V12 interface: vehicle physics, energy, charging, body systems, a simulated
Autopilot, procedural 3D visualization, a map with navigation, apps and full Settings.
Works offline (except the map tiles, which are cached after first use).

> Independent project, not affiliated with any automaker. No proprietary logo, font, sound or
> 3D model is used: the car, icons, music and scene are all generated in code.

## Screenshots (12.9" iPad, landscape)

| | |
| --- | --- |
| ![Parked](docs/screenshots/01-parked.png) | ![Autosteer and navigation](docs/screenshots/02-autosteer-navigation.png) |
| Parked: 3D buttons, edge gear selector, map | Autosteer + navigation to a charger (preconditioning) |
| ![Energy](docs/screenshots/03-energy.png) | ![Controls](docs/screenshots/04-settings-controls.png) |
| Energy app: consumption, range, power per system | Settings → Controls |
| ![Autopilot](docs/screenshots/05-settings-autopilot.png) | ![Charging](docs/screenshots/06-charging-dc-fast.png) |
| Settings → Autopilot | DC fast charging with an SoC-dependent curve |
| ![Climate](docs/screenshots/07-climate.png) | ![Media](docs/screenshots/08-media.png) |
| Full climate control | Media with generative music (WebAudio) |
| ![Cameras](docs/screenshots/09-cameras.png) | ![Chargers](docs/screenshots/10-chargers.png) |
| Cameras rendered from the 3D scene | Chargers on the route with arrival SoC |
| ![Arcade](docs/screenshots/11-arcade.png) | ![Light theme](docs/screenshots/12-light-theme-virtual-wheel.png) |
| Arcade (original game, P only) | Light theme + virtual wheel and pedals |
| ![Software](docs/screenshots/13-software.png) | |
| Software: version, hardware and simulated update | |

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # physics engine and navigation tests (Vitest)
npm run build    # production build + service worker
```

URL demos: `?demo=parked|doors|charging|drive|autosteer|lanechange|night|rain|trip`,
`?app=camera|media|browser|arcade|energy|chargers|climate|settings`,
`?tab=controls|pedals|charging|autopilot|display|safety|trips|software|service`,
`?nav=charger|city`, `?theme=dark|light`, `?controls=0|1`, `?cam=threeQuarter|side|front|rear|top|rearLeft`.

## Controls

- **iPad**: drag the selector on the left edge (up = D, down = R, hold = N, P button);
  virtual wheel, analog pedals and turn signals (app drawer → Virtual wheel); drag the
  temperatures and volume in the dock; orbit/zoom the car in P with one or two fingers.
- **Keyboard**: `W/S/A/D` or arrows drive · `Space` brake · `E` stalk down
  (D · 1× TACC · 2× Autosteer) · `Q` stalk up (R / disengage) · `P` park · `N` neutral ·
  `Z/X` turn signals · `H` hazards · `L` headlights · `K` wipers · `+/-` set speed ·
  `[ ]` following distance · `F/T/C` frunk/trunk/charge port · `U` lock.

Architecture, physical conventions and design rules: [`CLAUDE.md`](CLAUDE.md).
