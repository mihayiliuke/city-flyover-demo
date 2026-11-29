# Los Angeles 3D Digital Twin & Full-Windshield AR GIS City Drive

Interactive Three.js + WebGL 3D urban driving & Full-Windshield AR navigation showcase for Downtown Los Angeles (W 4th St → South Figueroa St → FIGat7th → Shell Gas Station → Crypto.com Arena Underground Garage P1).

## Highlights
- **Idle No-Destination Start**: Starts cleanly at W 4th St & South Figueroa St with zero ground guidance until a destination is confirmed.
- **Full-Windshield AR (94%) with Frosted Glass Corridor**: Architectural white-model bird's-eye overview where corridor office towers render as translucent frosted glass (`officeFrosted`), revealing the glowing cyan-emerald route and forward-pointing chevrons underneath while keeping flagship landmarks (`Crypto.com Arena`, `Wilshire Grand`, `FIGat7th`, `L.A. LIVE`) solid.
- **6-Step 1-Take Auto Demo (`▶ Auto Demo`)**:
  1. Set destination (`Crypto.com Arena · Lakers Home`) & activate ground AR guidance
  2. Full-Windshield AR (94%) 3D route overview
  3. Autonomous departure down South Figueroa St
  4. 200m-ahead AR-anchored `FIGat7th Open-Air Mall` top-rated dining card tracking live
  5. Low-range alert (`⚠ 42 km`) → simulated tap on `Shell Gas Station` → `⏩ 10×` fast-forward → exact stop beside Shell V-Power Pump #1 (`420 km` refuel)
  6. `⏩ 10×` fast-forward to W 11th St → 150m-ahead auto-opened `Crypto.com Arena · Lakers Live Hub` (`APPROACHING · 150m AHEAD`) → underground Garage P1 VIP bay parking (`✓ PARKED · GARAGE P1`)
- **Offline Standalone Bundle**: Open [`City-GIS-Flyover-Standalone.html`](./City-GIS-Flyover-Standalone.html) directly in any modern browser.

## Local Development
```bash
npm install
npm run dev
```

## Build & Pack Standalone HTML
```bash
npm run build
node scripts/pack-standalone.mjs
```
