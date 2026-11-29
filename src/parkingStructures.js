import * as THREE from 'three';
import {
  createBrutalistConcretePBR,
  createSidewalkConcretePBR,
} from './heroTextures.js';
import { createWorldUVBox } from './laCorridorLandmarks.js';
import { heroLocalToWorld, LA_HERO_YAW, routeCenterX } from './laHeroBlock.js';
import { batchStaticGroup } from './sceneOptimizer.js';

/**
 * EXHIBITION-GRADE 3D DRIVE-IN PARKING STRUCTURES & UNDERGROUND GARAGE PORTALS
 * Builds realistic, drivable 3D parking facilities at EVERY marked Parking POI in BOTH Los Angeles & Houston:
 *  - Los Angeles Hero Corridor Recessed Underground/Podium Drive-In Garages:
 *      #3 Parking Garage ($10/hr · 64 spots · ★ BEST) — Block 2 East (Figueroa at Wilshire, lz = 265m)
 *      #2 Public Parking ($26/hr · 32 spots)           — Block 6 West (Oceanwide Plaza, lz = 927m)
 *      #4 Public Parking ($22/hr · FULL)               — Block 7 East North (Olympic & Figueroa, lz = 1066m)
 *      #5 Public Parking ($14/hr · 19 spots · ★ BEST)  — Block 7 East South (Circa / L.A. LIVE, lz = 1147m)
 *  - Los Angeles Standalone 4-Story Open-Deck Drive-In Parking Structures:
 *      #0 The Metropolitan Apartments ($8/hr · 48 spots) — South Hope St
 *      #1 FIGat7th Parking ($16/hr · FULL)               — West 8th St
 *  - Houston: All 7 Marked Parking POIs built as 4-Story Open-Deck Drive-In Garages facing their nearest street!
 *
 * Every open garage features:
 *  - Illuminated blue "P  PARKING · $XX/HR · OPEN" architectural portal marquee + "CLEARANCE 7' 6"" beam
 *  - Animated striped red/white automatic barrier gate arm that smoothly lifts (0° -> 82°) as Ego Car approaches!
 *  - Brightly lit concrete interior with fluorescent ceiling tubes, safety-striped structural columns,
 *    painted parking stalls (A-01..A-06), EV green charging bay, parked GLB sedans/SUVs,
 *    and a wide-open marked stall so the Ego Car literally drives INSIDE, parks cleanly, and exits forward!
 */

function makeTex(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

function createParkingSignTex({ title, rateText, isFull = false, isLakers = false }) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = isLakers ? '#1b0f2e' : '#0c1626';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = isFull ? '#f43f5e' : (isLakers ? '#fdb927' : '#38bdf8');
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 1004, 236);

  // Iconic illuminated "P" parking emblem box (Lakers Purple/Gold for Crypto.com Arena Underground P1!)
  ctx.fillStyle = isFull ? '#475569' : (isLakers ? '#552583' : '#0284c7');
  ctx.fillRect(28, 28, 190, 200);
  ctx.fillStyle = isLakers ? '#fdb927' : '#ffffff';
  ctx.font = '900 144px "Plus Jakarta Sans", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('P', 123, 134);

  // Garage Title & Live Rate / Status
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 54px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  const cleanTitle = (title || 'PUBLIC PARKING').trim().toUpperCase().slice(0, 23);
  ctx.fillText(cleanTitle, 246, 94);

  // Status badge pill
  ctx.fillStyle = isFull ? '#dc2626' : (isLakers ? '#fdb927' : '#059669');
  ctx.fillRect(246, 138, isFull ? 210 : 185, 68);
  ctx.fillStyle = isLakers ? '#1b0f2e' : '#ffffff';
  ctx.font = '800 40px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(isFull ? 'FULL' : (isLakers ? 'P1' : 'OPEN'), isFull ? 351 : 338, 174);

  ctx.textAlign = 'left';
  ctx.fillStyle = isFull ? '#fda4af' : (isLakers ? '#fde047' : '#7dd3fc');
  ctx.font = '700 42px "JetBrains Mono", monospace';
  ctx.fillText(rateText || 'ENTER →', isFull ? 480 : 458, 174);

  return makeTex(c);
}

function createClearanceTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#facc15'; ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#111827';
  for (let x = -40; x < 540; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 96); ctx.lineTo(x + 26, 0); ctx.lineTo(x + 42, 0); ctx.lineTo(x + 16, 96); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#facc15'; ctx.fillRect(92, 12, 328, 72);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 42px "Arial Black", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText("CLEARANCE 7' 6\"", 256, 50);
  return makeTex(c);
}

function createRooftopPTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0c2340'; ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 22; ctx.strokeRect(20, 20, 472, 472);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 310px "Plus Jakarta Sans", "Arial Black", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('P', 256, 232);
  ctx.fillStyle = '#7dd3fc';
  ctx.font = '800 58px "Segoe UI", sans-serif';
  ctx.fillText('PARKING', 256, 428);
  return makeTex(c);
}

// =========================================================================
// EXACT LA HERO CORRIDOR DRIVE-IN GARAGE REGISTRY
// All 4 Hero-Corridor parking POIs match the carved openings in laCorridorLandmarks.js!
// =========================================================================
export const LA_HERO_GARAGES = [
  {
    id: 'la_garage_wilshire',
    poiIdx: 3,
    poiX: 146.8, poiZ: -98.9,
    name: 'Parking Garage',
    rateText: '$10/HR · 64 SPOTS',
    isFull: false,
    lz: 265,
    side: 1, // East side of South Figueroa St (Block 2)
    zSpan: 34,
    depth: 30,
  },
  {
    id: 'la_garage_oceanwide',
    poiIdx: 2,
    poiX: -311.4, poiZ: 382.9,
    name: 'Oceanwide Garage',
    rateText: '$26/HR · 32 SPOTS',
    isFull: false,
    lz: 927,
    side: -1, // West side of South Figueroa St (Block 6 — Legal right-hand entry!)
    zSpan: 34,
    depth: 30,
  },
  {
    id: 'la_garage_olympic_full',
    poiIdx: 4,
    poiX: -332.4, poiZ: 524.9,
    name: 'Olympic Lot',
    rateText: '$22/HR · 0 SPOTS',
    isFull: true,
    lz: 1066,
    side: 1, // East side of South Figueroa St (Block 7 North)
    zSpan: 24,
    depth: 26,
  },
  {
    id: 'la_garage_lalive',
    poiIdx: 5,
    poiX: -392.5, poiZ: 600.3,
    name: 'L.A. LIVE Garage',
    rateText: '$14/HR · 19 SPOTS',
    isFull: false,
    lz: 1147,
    side: 1, // East side of South Figueroa St (Block 7 South — right across from L.A. LIVE!)
    zSpan: 34,
    depth: 30,
  },
  {
    id: 'la_garage_arena_p1',
    poiIdx: 6,
    poiX: heroLocalToWorld(routeCenterX(1438) - 40.2, 1438)[0],
    poiZ: heroLocalToWorld(routeCenterX(1438) - 40.2, 1438)[1],
    name: 'Crypto.com Arena P1',
    rateText: 'UNDERGROUND · OPEN',
    isFull: false,
    isLakers: true,
    lz: 1438,
    side: -1, // West side of South Figueroa St — 100% LEGAL right-hand entry directly into Crypto.com Arena Underground Garage!
    zSpan: 34,
    depth: 30,
  },
];

// Standalone Multi-Story Drive-In Garages for off-corridor LA Parking POIs (#0 Metropolitan, #1 FIGat7th)
export const LA_STANDALONE_GARAGES = [
  {
    id: 'la_garage_metropolitan',
    poiIdx: 0,
    poiX: -113.3, poiZ: 507.7,
    roadPt: [-73.7, 539.1],
    name: 'Metropolitan Garage',
    rateText: '$8/HR · 48 SPOTS',
    isFull: false,
  },
  {
    id: 'la_garage_fig7',
    poiIdx: 1,
    poiX: -232.0, poiZ: -6.8,
    roadPt: [-266.1, 40.3],
    name: 'FIGat7th Parking',
    rateText: '$16/HR · 0 SPOTS',
    isFull: true,
  },
];

/**
 * Computes exact 100% TRAFFIC-COMPLIANT world-space Drive-In -> Gate -> Parking Stall -> Drive-Out polyline
 * for ANY LA Hero-Corridor garage:
 *  - Early lane change into curbside lane (50m ahead, NEVER cutting across 3 lanes at the portal!)
 *  - Square asphalt-only 90° turn strictly through the open curb-cut apron (ZERO sidewalk corner-cutting!)
 *  - Straight aligned entry through the dedicated ENTER lane under the lifted barrier gate
 *  - Clean stop dead-center in the marked interior bay -> straight forward EXIT lane -> smooth rejoin into traffic!
 */
export function getHeroGarageDrivePlan(g) {
  const cx = routeCenterX(g.lz);
  const s = g.side; // +1 = East side (+lx), -1 = West side (-lx)
  // East garages: merge cleanly into leftmost lane (+4.8m); West garage: rightmost general lane (-2.6m, outside BUS ONLY!)
  const laneX = cx + (s > 0 ? 4.8 : -2.6);
  const entryZ = g.lz - 6.8; // Dedicated North ENTER lane (strictly centered inside open 34m apron g.lz - 17 .. g.lz + 17!)
  const stallZ = g.lz;
  const exitZ = g.lz + 6.8;  // Dedicated South EXIT lane (zero head-on conflict, >10m from South portal wall!)
  const bayInDepth = g.isLakers ? (14.2 + g.depth - 4.0) : 29.5; // Pull ALL THE WAY into the painted center parking bay!

  return {
    id: g.id,
    name: g.name,
    isFull: g.isFull,
    // Early merge point 46m upstream so Auto Drive smoothly changes into the curbside lane BEFORE turning!
    roadEntry: heroLocalToWorld(laneX, g.lz - 46),
    driveInPts: g.isLakers ? [
      heroLocalToWorld(laneX, g.lz - 32),                // Cruising cleanly in curbside lane
      heroLocalToWorld(laneX, g.lz - 13.5),              // Hold straight in lane until aligned with open driveway apron!
      heroLocalToWorld(laneX + s * 1.6, entryZ - 2.0),   // Begin square right turn strictly inside open curb-cut apron!
      heroLocalToWorld(cx + s * 9.8, entryZ),            // Cross flush curb-cut strictly inside open driveway!
      heroLocalToWorld(cx + s * 17.5, entryZ),           // Straight aligned pass cleanly under fully raised barrier gate!
      heroLocalToWorld(cx + s * 24.5, entryZ),           // Straight into lit underground driving aisle
      heroLocalToWorld(cx + s * 29.5, entryZ + 3.4),     // Smooth S-curve aligning with center VIP bay (z = g.lz)!
      heroLocalToWorld(cx + s * 34.0, stallZ),           // Aligned dead-straight in front of painted center stall!
      heroLocalToWorld(cx + s * bayInDepth, stallZ),     // PARKED DEAD-CENTER INSIDE MARKED VIP STALL (in front of wheel-stop)!
    ] : [
      heroLocalToWorld(laneX, g.lz - 32),                // Cruising cleanly in curbside lane
      heroLocalToWorld(laneX, g.lz - 13.5),              // Hold straight in lane until aligned with open driveway apron!
      heroLocalToWorld(laneX + s * 1.6, entryZ - 2.2),   // Begin square turn STRICTLY inside open curb-cut apron!
      heroLocalToWorld(cx + s * 9.8, entryZ),            // Cross flush curb-cut strictly inside open driveway!
      heroLocalToWorld(cx + s * 16.5, entryZ),           // Straight aligned pass under fully raised barrier gate!
      heroLocalToWorld(cx + s * 23.5, entryZ),           // Straight into lit garage aisle
      heroLocalToWorld(cx + s * 28.5, entryZ + 2.6),     // Gentle interior curve into reserved bay
      heroLocalToWorld(cx + s * 29.5, stallZ),           // EXACT RESERVED PARKING BAY STOP!
    ],
    stallWorld: heroLocalToWorld(cx + s * bayInDepth, stallZ),
    driveOutPts: [
      heroLocalToWorld(cx + s * 28.5, exitZ - 2.4),    // Pull smoothly FORWARD out of bay
      heroLocalToWorld(cx + s * 23.5, exitZ),          // Straight along dedicated EXIT lane
      heroLocalToWorld(cx + s * 16.5, exitZ),          // Straight toward exit threshold (yield check!)
      heroLocalToWorld(cx + s * 9.8, exitZ),           // Exit strictly through open flush driveway apron!
      heroLocalToWorld(laneX + s * 1.6, exitZ + 2.2),  // Complete square turn onto street asphalt (ZERO sidewalk clipping!)
      heroLocalToWorld(laneX, g.lz + 15.5),            // Aligned cleanly in curbside traffic lane!
      heroLocalToWorld(laneX, g.lz + 30),              // Smooth acceleration back into Figueroa traffic!
    ],
    roadExit: heroLocalToWorld(laneX, g.lz + 34),
    // Exact South-West heading down South Figueroa St so post-garage routing NEVER snaps backward!
    exitHeading: Math.atan2(0.6254, -0.7803),
  };
}

/**
 * Computes exact US RIGHT-HAND TRAFFIC drive-in path for a standalone parking structure
 * (Local +Z = into garage, local -X = RIGHT-HAND INBOUND lane, local +X = RIGHT-HAND OUTBOUND lane!).
 */
function getStandaloneDrivePlan(poiX, poiZ, roadPt, name, isFull) {
  const dx = poiX - roadPt[0];
  const dz = poiZ - roadPt[1];
  const dist = Math.hypot(dx, dz) || 1;
  const inX = dx / dist;
  const inZ = dz / dist; // Unit vector pointing FROM road INTO garage!
  const rightX = -inZ;
  const rightZ = inX;

  // Position garage center 21m back from road centerline so facade sits cleanly at 7m behind curb
  const gx = roadPt[0] + inX * Math.min(dist, 24);
  const gz = roadPt[1] + inZ * Math.min(dist, 24);
  const yaw = Math.atan2(inX, inZ); // Local +Z = into garage, local -Z = facing street, local -X = RIGHT!

  const toW = (lx, lz) => [
    gx + lx * Math.cos(yaw) + lz * Math.sin(yaw),
    gz - lx * Math.sin(yaw) + lz * Math.cos(yaw),
  ];

  return {
    name,
    isFull,
    center: [gx, gz],
    yaw,
    roadEntry: [roadPt[0] + rightX * 3.0, roadPt[1] + rightZ * 3.0],
    driveInPts: [
      toW(-4.8, -19.5), // Square right-hand turn off street onto flush entry apron
      toW(-4.8, -14.5), // Aligned straight with RIGHT-HAND INBOUND gate lane
      toW(-4.8, -9.5),  // Passing cleanly under raised automatic barrier gate!
      toW(-4.8, -2.5),  // Inside lit parking deck
      toW(0.0,   2.5),  // EXACT RESERVED PARKING BAY STOP inside structure!
    ],
    stallWorld: toW(0.0, 2.5),
    driveOutPts: [
      toW(4.8, -2.5),   // Forward loop into RIGHT-HAND OUTBOUND exit aisle
      toW(4.8, -9.5),   // Straight out exit portal
      toW(4.8, -15.5),  // Flush exit apron
      toW(4.8, -20.5),  // Smooth rejoin onto street!
    ],
    roadExit: [roadPt[0] - rightX * 3.0, roadPt[1] - rightZ * 3.0],
  };
}

/**
 * Finds the nearest surface road point for any (px, pz) POI in cityData.
 */
function findNearestSurfaceRoadPt(cityData, px, pz) {
  let bestD = 1e9;
  let bestPt = [px + 20, pz];
  for (const r of cityData.roads) {
    if (r.t === 'motorway' || r.t === 'trunk' || !r.p || r.p.length < 2) continue;
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1];
      const dx = bx - ax, dz = bz - az;
      const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz + 1e-8)));
      const cx = ax + dx * t, cz = az + dz * t;
      const d = Math.hypot(px - cx, pz - cz);
      if (d < bestD) { bestD = d; bestPt = [cx, cz]; }
    }
  }
  return bestPt;
}

/**
 * Helper: resolves the exact drive-in parking plan for ANY Parking POI in LA or Houston!
 */
export function resolveParkingDrivePlan(cityData, poiX, poiZ, poiName = 'Parking Garage', isFull = false) {
  if (cityData.id === 'la') {
    for (const g of LA_HERO_GARAGES) {
      if (Math.hypot(poiX - g.poiX, poiZ - g.poiZ) < 28) {
        return getHeroGarageDrivePlan(g);
      }
    }
    for (const sg of LA_STANDALONE_GARAGES) {
      if (Math.hypot(poiX - sg.poiX, poiZ - sg.poiZ) < 28) {
        return getStandaloneDrivePlan(sg.poiX, sg.poiZ, sg.roadPt, sg.name, sg.isFull);
      }
    }
  }
  const roadPt = findNearestSurfaceRoadPt(cityData, poiX, poiZ);
  return getStandaloneDrivePlan(poiX, poiZ, roadPt, poiName, isFull);
}

/**
 * Checks whether a world point sits inside a standalone 3D parking structure footprint
 * (so generic OSM boxes are cleanly suppressed and NEVER block the drive-in garage!).
 */
export function isInsideStandaloneParking(cityData, wx, wz, pad = 22) {
  if (cityData.id === 'la') {
    for (const sg of LA_STANDALONE_GARAGES) {
      const plan = getStandaloneDrivePlan(sg.poiX, sg.poiZ, sg.roadPt, sg.name, sg.isFull);
      if (Math.hypot(wx - plan.center[0], wz - plan.center[1]) < pad) return true;
    }
    return false;
  }
  for (const p of (cityData.pois || [])) {
    if (p.cat !== 'parking') continue;
    const roadPt = findNearestSurfaceRoadPt(cityData, p.x, p.z);
    const plan = getStandaloneDrivePlan(p.x, p.z, roadPt, p.name, false);
    if (Math.hypot(wx - plan.center[0], wz - plan.center[1]) < pad) return true;
  }
  return false;
}

/**
 * Builds an animated automatic parking barrier gate + ticket kiosk!
 */
function buildBarrierGate(mats, isFull = false) {
  const grp = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.08, 0.42), mats.matYellowSafe);
  housing.position.y = 0.54;
  housing.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), mats.matDarkSteel);
  cap.position.y = 1.12;

  // Ticket kiosk & glowing green/red status LED screen
  const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.38, 0.48), mats.matDarkSteel);
  kiosk.position.set(0, 0.69, -0.78);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.24),
    new THREE.MeshBasicMaterial({ color: isFull ? 0xf43f5e : 0x34d399 })
  );
  screen.position.set(0, 1.05, -0.53);

  // Pivoting red-and-white striped boom barrier arm!
  const pivot = new THREE.Group();
  pivot.position.set(0, 0.92, 0);
  pivot.userData.dynamic = true;
  for (let s = 0; s < 6; s++) {
    const seg = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.085, 0.06),
      s % 2 === 0 ? mats.matRedAccent : mats.matWhitePaint
    );
    seg.position.set(0.32 + s * 0.62, 0, 0);
    pivot.add(seg);
  }
  grp.userData.dynamic = true;
  grp.add(housing, cap, kiosk, screen, pivot);
  return { grp, pivot };
}

/**
 * Populates a richly detailed illuminated interior parking floor with:
 *  - Smooth sealed concrete deck + painted yellow/white parking stalls + glowing EV bay
 *  - Overhead glowing LED ceiling light tubes + structural concrete columns with safety stripes
 *  - Real GLB parked sedans & SUVs in occupied bays (leaving the reserved bay WIDE OPEN!)
 */
function populateGarageInterior({
  grp, width, depth, clearH, isFull, assets, mats, openBayLocalPos, parkedCarSpecs,
}) {
  // Smooth sealed light-grey epoxy/concrete garage floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, depth), mats.matFloor);
  floor.position.set(0, 0.14, 0);
  floor.receiveShadow = true;
  grp.add(floor);

  // Painted white parking bay stall dividers along the back wall!
  const stallCount = Math.max(3, Math.floor((width - 4) / 3.6));
  const startX = -((stallCount - 1) * 3.6) * 0.5;
  for (let i = 0; i <= stallCount; i++) {
    const sx = startX - 1.8 + i * 3.6;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.4), mats.matWhitePaint);
    line.rotation.x = -Math.PI / 2;
    line.position.set(sx, 0.232, depth * 0.5 - 3.2);
    grp.add(line);
  }
  // Yellow wheel-stop curbs in every stall
  for (let i = 0; i < stallCount; i++) {
    const sx = startX + i * 3.6;
    const stop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.22), mats.matYellowSafe);
    stop.position.set(sx, 0.28, depth * 0.5 - 1.1);
    grp.add(stop);
  }

  // Glowing blue target stall floor outline at the reserved OPEN bay!
  if (!isFull && openBayLocalPos) {
    const [bx, bz] = openBayLocalPos;
    const matBayGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const bayPad = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.05, 24), matBayGlow);
    bayPad.rotation.x = -Math.PI / 2;
    bayPad.position.set(bx, 0.242, bz);
    grp.add(bayPad);
  }

  // Glowing green EV Charging stall emblem + wall charger unit on the side!
  const evPad = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.8), new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 }));
  evPad.rotation.x = -Math.PI / 2;
  evPad.position.set(startX, 0.23, depth * 0.5 - 3.2);
  const evUnit = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.55, 0.32), new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35 }));
  evUnit.position.set(startX, 0.98, depth * 0.5 - 0.45);
  grp.add(evPad, evUnit);

  // Structural concrete columns with high-visibility yellow safety bands
  for (const cx of [-width * 0.44, width * 0.44]) {
    for (const cz of [-depth * 0.28, depth * 0.22]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.68, clearH, 0.68), mats.matConcMed);
      col.position.set(cx, clearH * 0.5 + 0.15, cz);
      col.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.05, 0.72), mats.matYellowSafe);
      band.position.set(cx, 0.88, cz);
      grp.add(col, band);
    }
  }

  // Bright recessed LED garage ceiling light tubes (illuminating the interior cleanly!)
  for (const lx of [-width * 0.26, 0, width * 0.26]) {
    for (const lz of [-depth * 0.26, depth * 0.04, depth * 0.30]) {
      const tube = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 3.2), mats.matWarmLed);
      tube.position.set(lx, clearH - 0.06, lz);
      grp.add(tube);
    }
  }

  // Interior walls (back wall + left/right walls enclosing the underground/ground bay cleanly!)
  const backWall = new THREE.Mesh(createWorldUVBox(width, clearH, 0.65, 5.5), mats.matConcDark);
  backWall.position.set(0, clearH * 0.5 + 0.15, depth * 0.5);
  const leftWall = new THREE.Mesh(createWorldUVBox(0.65, clearH, depth, 5.5), mats.matConcMed);
  leftWall.position.set(-width * 0.5, clearH * 0.5 + 0.15, 0);
  const rightWall = new THREE.Mesh(createWorldUVBox(0.65, clearH, depth, 5.5), mats.matConcMed);
  rightWall.position.set(width * 0.5, clearH * 0.5 + 0.15, 0);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), mats.matCeiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, clearH + 0.12, 0);
  grp.add(backWall, leftWall, rightWall, ceiling);

  // Parked GLB Cars in neighboring bays (leaving the drive aisle & reserved stall 100% open!)
  // Disable shadow casting inside covered concrete garages (sunlight is blocked by roof -> saves ~200 shadow draw calls!)
  for (const [px, pz, ry, col, isSuv] of parkedCarSpecs) {
    const car = isSuv ? assets.createSUV(col) : assets.createSedan(col);
    car.position.set(px, 0.22, pz);
    car.rotation.y = ry;
    car.traverse((ch) => {
      if (ch.isMesh) { ch.castShadow = false; ch.receiveShadow = false; }
    });
    grp.add(car);
  }
}

/**
 * Builds ALL 3D Drive-In Parking Garages & Underground Portals for Los Angeles OR Houston!
 */
export function buildCityParkingStructures({ cityData, assets, aerialWhiteMat }) {
  const root = new THREE.Group();
  const archGroup = new THREE.Group();
  const streetGroup = new THREE.Group();
  root.add(archGroup, streetGroup);

  const archSwappables = [];
  const regArch = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    archSwappables.push({ mesh, pbrMat: mesh.material });
    archGroup.add(mesh);
    return mesh;
  };

  const concLight = createBrutalistConcretePBR({ baseRgb: [186, 184, 178], panelCols: 4, panelRows: 3, seed: 311 });
  const concMed = createBrutalistConcretePBR({ baseRgb: [142, 144, 148], panelCols: 4, panelRows: 3, seed: 319 });
  const concDark = createBrutalistConcretePBR({ baseRgb: [62, 66, 74], panelCols: 3, panelRows: 3, seed: 327 });
  const floorPBR = createSidewalkConcretePBR({ repeatX: 2, repeatY: 2 });

  const mats = {
    matConcLight: new THREE.MeshStandardMaterial({ map: concLight.map, bumpMap: concLight.bumpMap, bumpScale: 0.06, roughness: 0.86 }),
    matConcMed: new THREE.MeshStandardMaterial({ map: concMed.map, bumpMap: concMed.bumpMap, bumpScale: 0.07, roughness: 0.88 }),
    matConcDark: new THREE.MeshStandardMaterial({ map: concDark.map, bumpMap: concDark.bumpMap, bumpScale: 0.06, roughness: 0.84 }),
    matFloor: new THREE.MeshStandardMaterial({ map: floorPBR.map, color: 0xb8c0ca, roughness: 0.72, metalness: 0.06 }),
    matCeiling: new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.9 }),
    matDarkSteel: new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.44, metalness: 0.75 }),
    matGalvSteel: new THREE.MeshStandardMaterial({ color: 0x9aa4b0, roughness: 0.34, metalness: 0.84 }),
    matYellowSafe: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.12 }),
    matRedAccent: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 }),
    matWhitePaint: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.65 }),
    matWarmLed: new THREE.MeshBasicMaterial({ color: 0xe8f6ff }),
  };

  const clearanceTex = createClearanceTex();
  const rooftopPTex = createRooftopPTex();
  const animatedGates = []; // { pivot, worldX, worldZ, isFull, angle }
  const colliders = [];

  // =========================================================================
  // 1. LOS ANGELES HERO-CORRIDOR RECESSED UNDERGROUND / PODIUM DRIVE-IN GARAGES
  // =========================================================================
  if (cityData.id === 'la') {
    for (const g of LA_HERO_GARAGES) {
      const cx = routeCenterX(g.lz);
      const s = g.side; // +1 = East, -1 = West
      // Center of garage interior sits at x = cx + s * (14.2 + g.depth * 0.5), z = g.lz in hero-local coords!
      const [wx, wz] = heroLocalToWorld(cx + s * (14.2 + g.depth * 0.5), g.lz);
      const grp = new THREE.Group();
      grp.position.set(wx, 0, wz);
      // Orient local +Z pointing INTO the garage (away from Figueroa St) and local -Z facing Figueroa St!
      // Hero +X = world LA_HERO_UX = (0.7803, 0.6254) -> yaw = LA_HERO_YAW + (s > 0 ? +PI/2 : -PI/2)!
      grp.rotation.y = LA_HERO_YAW + (s > 0 ? Math.PI / 2 : -Math.PI / 2);
      streetGroup.add(grp);

      const clearH = 5.2;
      const width = g.zSpan - 0.6;
      const depth = g.depth;

      // Parked cars inside neighboring stalls (framing the WIDE-OPEN center VIP stall x = 0 cleanly on BOTH sides!)
      const parkedCarSpecs = g.isFull
        ? [
            [-7.2, depth * 0.5 - 3.6, 0, 0xd8dde4, true],
            [-3.6, depth * 0.5 - 3.6, 0, 0x263242, false],
            [0.0,  depth * 0.5 - 3.6, 0, 0x8e867c, false],
            [3.6,  depth * 0.5 - 3.6, 0, 0x1e293b, true],
            [7.2,  depth * 0.5 - 3.6, 0, 0xcbd5e1, false],
          ]
        : g.isLakers
          ? [
              [-10.8, depth * 0.5 - 3.6, 0, 0xd8dde4, true],
              [-7.2,  depth * 0.5 - 3.6, 0, 0x263242, false],
              [-3.6,  depth * 0.5 - 3.6, 0, 0x552583, false],
              [3.6,   depth * 0.5 - 3.6, 0, 0x1e293b, true],
              [7.2,   depth * 0.5 - 3.6, 0, 0xcbd5e1, false],
              [10.8,  depth * 0.5 - 3.6, 0, 0x8e867c, false],
            ]
          : [
              [-10.8, depth * 0.5 - 3.6, 0, 0xd8dde4, true],
              [-7.2,  depth * 0.5 - 3.6, 0, 0x263242, false],
              [7.2,   depth * 0.5 - 3.6, 0, 0x1e293b, true],
              [10.8,  depth * 0.5 - 3.6, 0, 0x8e867c, false],
            ];

      populateGarageInterior({
        grp,
        width,
        depth,
        clearH,
        isFull: g.isFull,
        assets,
        mats,
        openBayLocalPos: g.isLakers ? [0, depth * 0.5 - 3.4] : [0, 0.8], // Exact center painted VIP bay!
        parkedCarSpecs,
      });

      // Flush concrete driveway apron bridging smoothly from South Figueroa curb into portal!
      const apron = new THREE.Mesh(new THREE.BoxGeometry(width + 1.0, 0.14, 7.2), mats.matFloor);
      apron.position.set(0, 0.14, -depth * 0.5 - 3.2);
      apron.receiveShadow = true;
      grp.add(apron);

      // Illuminated Overhead "P  PARKING" Portal Marquee facing South Figueroa St!
      const signTex = createParkingSignTex({ title: g.name, rateText: g.rateText, isFull: g.isFull, isLakers: !!g.isLakers });
      const signBox = new THREE.Mesh(new THREE.BoxGeometry(Math.min(width - 2.0, 18.0), 2.1, 0.45), mats.matDarkSteel);
      signBox.position.set(0, clearH + 0.85, -depth * 0.5 - 0.25);
      const signFace = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(width - 2.4, 17.6), 1.9),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signFace.rotation.y = Math.PI;
      signFace.position.set(0, clearH + 0.85, -depth * 0.5 - 0.50);
      grp.add(signBox, signFace);

      // For Crypto.com Arena Underground P1 (freestanding subterranean portal south of Star Plaza),
      // add a sleek dark granite concrete portal roof & Lakers Purple/Gold architectural accent fascia!
      if (g.isLakers) {
        const capRoof = new THREE.Mesh(createWorldUVBox(width + 1.4, 3.6, depth + 1.4, 6.0), mats.matConcDark);
        capRoof.position.set(0, clearH + 1.95, 0);
        capRoof.castShadow = true;
        capRoof.receiveShadow = true;
        const purpleBand = new THREE.Mesh(new THREE.BoxGeometry(width + 1.6, 0.42, depth + 1.6), new THREE.MeshBasicMaterial({ color: 0x6b21a8 }));
        purpleBand.position.set(0, clearH + 3.5, 0);
        const goldBand = new THREE.Mesh(new THREE.BoxGeometry(width + 1.7, 0.24, depth + 1.7), new THREE.MeshBasicMaterial({ color: 0xfdb927 }));
        goldBand.position.set(0, clearH + 3.15, 0);
        grp.add(capRoof, purpleBand, goldBand);
      }

      // Hanging yellow/black striped "CLEARANCE 7' 6"" beam right inside portal entrance!
      const clrBar = new THREE.Mesh(
        new THREE.BoxGeometry(8.5, 0.48, 0.18),
        new THREE.MeshStandardMaterial({ map: clearanceTex, roughness: 0.45 })
      );
      clrBar.position.set(0, clearH - 0.72, -depth * 0.5 + 1.2);
      grp.add(clrBar);

      // Painted crisp directional ENTER (green) & EXIT (amber) lane divider stripe + ground arrows on apron!
      const divLine = new THREE.Mesh(new THREE.PlaneGeometry(0.18, depth * 0.68), mats.matYellowSafe);
      divLine.rotation.x = -Math.PI / 2;
      divLine.position.set(0, 0.235, -depth * 0.16);
      grp.add(divLine);

      // Automatic Animated Barrier Gate mounted cleanly on the CENTER MEDIAN ISLAND (x = ±1.4)
      // so the driver's left window passes beside the ticket kiosk and right-hand turns have >7m clearance — ZERO gate hits!
      const gate = buildBarrierGate(mats, g.isFull);
      if (s > 0) {
        gate.grp.position.set(2.2, 0.22, -depth * 0.5 + 3.2);
        gate.grp.rotation.y = 0; // Boom arm extends across +X East ENTER lane (+2.2..+6.2)!
      } else {
        gate.grp.position.set(-2.2, 0.22, -depth * 0.5 + 3.2);
        gate.grp.rotation.y = Math.PI; // Boom arm extends across -X West ENTER lane (-2.2..-6.2), housing safely on center median!
      }
      grp.add(gate.grp);

      const gateWorld = heroLocalToWorld(cx + s * 17.4, g.lz - 6.8);
      batchStaticGroup(grp);
      animatedGates.push({ grp, pivot: gate.pivot, worldX: gateWorld[0], worldZ: gateWorld[1], isFull: g.isFull, angle: 0 });
    }
  }

  // =========================================================================
  // 2. STANDALONE 4-STORY OPEN-DECK DRIVE-IN PARKING STRUCTURES
  //    (LA off-corridor POIs #0 & #1 + ALL 7 Houston Parking POIs!)
  // =========================================================================
  const standaloneSpecs = [];
  if (cityData.id === 'la') {
    for (const sg of LA_STANDALONE_GARAGES) {
      standaloneSpecs.push({ ...sg, plan: getStandaloneDrivePlan(sg.poiX, sg.poiZ, sg.roadPt, sg.name, sg.isFull) });
    }
  } else {
    const priceP = [8, 16, 26, 10, 22, 14, 28];
    const spotsP = [48, 0, 32, 64, 0, 19, 14];
    let pc = 0;
    for (const p of (cityData.pois || [])) {
      if (p.cat !== 'parking') continue;
      const pr = priceP[pc % priceP.length];
      const sp = spotsP[pc % spotsP.length];
      pc++;
      const roadPt = findNearestSurfaceRoadPt(cityData, p.x, p.z);
      standaloneSpecs.push({
        name: p.name,
        rateText: sp > 0 ? `$${pr}/HR · ${sp} SPOTS` : `$${pr}/HR · 0 SPOTS`,
        isFull: sp === 0,
        plan: getStandaloneDrivePlan(p.x, p.z, roadPt, p.name, sp === 0),
      });
    }
  }

  for (const sp of standaloneSpecs) {
    const { center, yaw } = sp.plan;
    const width = 32;
    const depth = 24;
    const clearH = 4.8;
    const upperFloors = 3;
    const floorH = 3.2;

    const grp = new THREE.Group();
    grp.position.set(center[0], 0, center[1]);
    grp.rotation.y = yaw;
    streetGroup.add(grp);

    // Ground-floor illuminated drive-in interior!
    const parkedCarSpecs = sp.isFull
      ? [
          [-9.6, depth * 0.5 - 3.6, 0, 0xd8dde4, true],
          [-4.8, depth * 0.5 - 3.6, 0, 0x263242, false],
          [0.0,  depth * 0.5 - 3.6, 0, 0x8e867c, false],
          [4.8,  depth * 0.5 - 3.6, 0, 0x1e293b, true],
          [9.6,  depth * 0.5 - 3.6, 0, 0xcbd5e1, false],
        ]
      : [
          [-9.6, depth * 0.5 - 3.6, 0, 0xd8dde4, true],
          [-5.6, depth * 0.5 - 3.6, 0, 0x263242, false],
          [6.0,  depth * 0.5 - 3.6, 0, 0x1e293b, true],
          [10.0, depth * 0.5 - 3.6, 0, 0x8e867c, false],
        ];

    populateGarageInterior({
      grp, width, depth, clearH, isFull: sp.isFull, assets, mats,
      openBayLocalPos: [0, 2.5], parkedCarSpecs,
    });

    // Multi-level open concrete upper parking decks (visible in BOTH 3D Drive & Aerial White-Model!)
    const upperGrp = new THREE.Group();
    upperGrp.position.set(center[0], 0, center[1]);
    upperGrp.rotation.y = yaw;
    archGroup.add(upperGrp);

    for (let fl = 0; fl < upperFloors; fl++) {
      const yDeck = clearH + fl * floorH;
      const slab = new THREE.Mesh(createWorldUVBox(width + 0.8, 0.52, depth + 0.8, 6.0), mats.matConcLight);
      slab.position.set(0, yDeck + 0.26, 0);
      regArch(slab); upperGrp.add(slab);

      // Perimeter concrete parapet spandrels on all 4 sides of each upper deck
      const pF = new THREE.Mesh(createWorldUVBox(width + 0.8, 1.05, 0.35, 6.0), mats.matConcLight);
      pF.position.set(0, yDeck + 0.95, -depth * 0.5 - 0.2);
      const pB = new THREE.Mesh(createWorldUVBox(width + 0.8, 1.05, 0.35, 6.0), mats.matConcLight);
      pB.position.set(0, yDeck + 0.95, depth * 0.5 + 0.2);
      const pL = new THREE.Mesh(createWorldUVBox(0.35, 1.05, depth + 0.8, 6.0), mats.matConcLight);
      pL.position.set(-width * 0.5 - 0.2, yDeck + 0.95, 0);
      const pR = new THREE.Mesh(createWorldUVBox(0.35, 1.05, depth + 0.8, 6.0), mats.matConcLight);
      pR.position.set(width * 0.5 + 0.2, yDeck + 0.95, 0);
      for (const m of [pF, pB, pL, pR]) { regArch(m); upperGrp.add(m); }

      // Open-deck exterior structural columns
      for (const cx of [-width * 0.46, -width * 0.16, width * 0.16, width * 0.46]) {
        for (const cz of [-depth * 0.46, depth * 0.46]) {
          const cMesh = new THREE.Mesh(createWorldUVBox(0.75, floorH, 0.75, 4.0), mats.matConcMed);
          cMesh.position.set(cx, yDeck + floorH * 0.5, cz);
          regArch(cMesh); upperGrp.add(cMesh);
        }
      }
    }
    // Top roof deck slab + elevator/stair core tower + iconic glowing rooftop "P" cube sign!
    const topY = clearH + upperFloors * floorH;
    const roof = new THREE.Mesh(createWorldUVBox(width + 0.8, 0.55, depth + 0.8, 6.0), mats.matConcMed);
    roof.position.set(0, topY + 0.25, 0);
    regArch(roof); upperGrp.add(roof);

    const stairCore = new THREE.Mesh(createWorldUVBox(5.2, topY + 3.2, 5.2, 5.0), mats.matConcLight);
    stairCore.position.set(-width * 0.5 + 2.8, (topY + 3.2) * 0.5, depth * 0.5 - 2.8);
    regArch(stairCore); upperGrp.add(stairCore);

    // Glowing Rooftop "P PARKING" beacon cube visible from down the avenue!
    const pCube = new THREE.Mesh(
      new THREE.BoxGeometry(3.8, 3.8, 3.8),
      new THREE.MeshBasicMaterial({ map: rooftopPTex })
    );
    pCube.position.set(0, topY + 2.4, -depth * 0.5 + 1.8);
    grp.add(pCube);

    // Flush entrance driveway apron + illuminated portal marquee + barrier gate!
    const apron = new THREE.Mesh(new THREE.BoxGeometry(width - 2, 0.14, 7.5), mats.matFloor);
    apron.position.set(0, 0.14, -depth * 0.5 - 3.6);
    apron.receiveShadow = true;
    grp.add(apron);

    const signTex = createParkingSignTex({ title: sp.name, rateText: sp.rateText, isFull: sp.isFull });
    const signBox = new THREE.Mesh(new THREE.BoxGeometry(16.0, 2.0, 0.45), mats.matDarkSteel);
    signBox.position.set(0, clearH + 0.8, -depth * 0.5 - 0.35);
    const signFace = new THREE.Mesh(new THREE.PlaneGeometry(15.6, 1.8), new THREE.MeshBasicMaterial({ map: signTex }));
    signFace.rotation.y = Math.PI;
    signFace.position.set(0, clearH + 0.8, -depth * 0.5 - 0.60);
    grp.add(signBox, signFace);

    const gate = buildBarrierGate(mats, sp.isFull);
    gate.grp.position.set(-6.8, 0.22, -depth * 0.5 + 1.8); // Right-hand INBOUND lane (-4.8m)!
    grp.add(gate.grp);

    const gwX = center[0] + (-4.8) * Math.cos(yaw) + (-depth * 0.5 + 1.8) * Math.sin(yaw);
    const gwZ = center[1] - (-4.8) * Math.sin(yaw) + (-depth * 0.5 + 1.8) * Math.cos(yaw);
    batchStaticGroup(grp);
    animatedGates.push({ grp, pivot: gate.pivot, worldX: gwX, worldZ: gwZ, isFull: sp.isFull, angle: 0 });
  }

  batchStaticGroup(archGroup, { archSwappables });

  function update(dt, egoX, egoZ) {
    for (let i = 0; i < animatedGates.length; i++) {
      const g = animatedGates[i];
      const d = Math.hypot(egoX - g.worldX, egoZ - g.worldZ);
      // Distance-cull recessed garage interiors & their parked GLB cars when > 240m away (zero pop-in, huge FPS gain!)
      if (g.grp) g.grp.visible = d < 240.0;
      if (g.isFull || d >= 240.0) continue; // Full lots keep their barrier arm lowered!
      const target = d < 46.0 ? 1.48 : 0.0; // Fully lifts to 85° long before Ego Car even begins turning into portal!
      g.angle += (target - g.angle) * Math.min(1, dt * 14.0);
      g.pivot.rotation.z = g.angle;
    }
  }

  function setAerialMode(isAerial) {
    streetGroup.visible = !isAerial;
    for (const item of archSwappables) item.mesh.material = isAerial ? aerialWhiteMat : item.pbrMat;
  }

  return { group: root, colliders, update, setAerialMode };
}
