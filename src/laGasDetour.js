import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createBrutalistConcretePBR,
  createSidewalkConcretePBR,
  createLAAsphaltPBR,
  createWtcFacadePBR,
  createCurtainWallGlassPBR,
  createParkingGaragePBR,
  createStorefrontPBR,
  createPalmFrondTex,
  createAdaYellowTex,
  createLASignTextures,
} from './heroTextures.js';
import { createWorldUVBox } from './laCorridorLandmarks.js';
import { worldToHeroLocal, routeCenterX } from './laHeroBlock.js';
import { batchStaticGroup } from './sceneOptimizer.js';

/**
 * HERO-BLOCK-GRADE PHOTO-RECONSTRUCTED GAS STATION DETOUR DISTRICT (LOS ANGELES)
 * Directly grounded in real Mapillary street photos (ref_georgia_olympic.jpg, ref_jmw_bridge.jpg, ref_olympic_la_live.jpg):
 *  1. James M Wood Blvd: Hotel Indigo Downtown LA (travertine podium + cantilevered glass mezzanine + tower),
 *     terracotta-brick ivy-draped parking structure, Beaux-Arts limestone corner building, SPEED LIMIT 30,
 *     Metro bus shelter, I-110 Harbor Freeway concrete overpass & overhead green 110 gantry sign!
 *  2. Georgia Street + ULTRA-FINE DRIVE-IN 3D SHELL GAS STATION FORECOURT:
 *     Driveway curb-cuts right into the illuminated Shell canopy (16 recessed LED soffits, 6 ultra-detailed fuel
 *     dispensers with crisp octane/price faces, 3D fuel hoses, pump number toppers, yellow bollards, squeegee buckets),
 *     glowing $4.89/$5.09/$5.39 fuel price totem, 24H Food Mart with sliding glass doors & interior glow, ICE freezer,
 *     Air/Water station, refueling SUV, and lush surrounding multi-story DTLA buildings!
 *  3. West Olympic Blvd Return Corridor: 4-lane boulevard + I-110 overpass + tall California fan palms + L.A. LIVE West!
 */

// Exact curved OSM centerlines from la_dtla.json so double-yellow solid lines sit 100% exact on road center!
export const OLYMPIC_OSM_CL = [
  [-344.8, 479.7], [-363.5, 474.9], [-382.3, 470.5], [-394.4, 467.6],
  [-437.8, 457.1], [-455.9, 452.7], [-474.2, 447.6], [-485.9, 444.4],
  [-503.0, 437.9], [-513.1, 434.1], [-526.1, 428.1], [-539.4, 421.6],
  [-551.3, 415.8], [-562.4, 409.4], [-586.1, 396.7], [-605.1, 386.4], [-616.0, 380.5],
];
export const GEORGIA_OSM_CL = [
  [-616.0, 380.5], [-605.9, 369.3], [-593.3, 349.7], [-590.7, 344.9],
  [-579.7, 324.7], [-565.9, 299.2], [-530.2, 233.5], [-517.0, 209.2], [-512.9, 201.7],
];
export const JMW_OSM_CL = [
  [-512.9, 201.7], [-508.1, 204.3], [-499.1, 209.3], [-486.8, 216.0],
  [-481.4, 219.0], [-473.1, 223.6], [-415.8, 255.0], [-396.9, 263.8],
  [-388.8, 267.5], [-382.9, 270.8], [-365.3, 280.7], [-321.8, 304.2],
  [-294.7, 318.8], [-255.1, 340.4], [-241.0, 342.5],
];

const DETOUR_SEGMENTS = [
  { name: 'West Olympic Blvd', cl: OLYMPIC_OSM_CL, a: [-344.8, 479.7], b: [-616.0, 380.5], w: 15.6, isOverpass: true, overpassRange: [0.34, 0.64] },
  { name: 'Georgia Street',    cl: GEORGIA_OSM_CL, a: [-616.0, 380.5], b: [-512.9, 201.7], w: 14.2, isOverpass: false },
  { name: 'James M Wood Blvd', cl: JMW_OSM_CL,     a: [-512.9, 201.7], b: [-241.0, 342.5], w: 14.8, isOverpass: true, overpassRange: [0.36, 0.66] },
];

export const LA_GAS_STATION_POS = { x: -526.5, z: 284.3 };

// Exact Georgia St orientation & 100% LEGAL RIGHT-HAND NORTHBOUND DRIVE-IN / DRIVE-OUT FORECOURT PATH!
// Georgia St centerline sits at local lx = -27.5; Northbound RIGHT lane is at local lx = -24.2 (strictly right of double-yellow!).
// Entering from South (lz = +26) -> Right-turn into South Driveway -> Northbound under Canopy Pump Lane #1 (lx = -10.4) ->
// Refuel at Pump #1 -> Right-turn out North Driveway -> back into Northbound RIGHT lane (lx = -24.2, lz = -26)!
// ZERO crossing of any double-yellow solid line!
const G_DX = -616.0 - (-512.9);
const G_DZ = 380.5 - 201.7;
const G_YAW = Math.atan2(G_DX, G_DZ);
const G_COS = Math.cos(G_YAW);
const G_SIN = Math.sin(G_YAW);

export function gasLocalToWorld(lx, lz) {
  return [
    LA_GAS_STATION_POS.x + lx * G_COS + lz * G_SIN,
    LA_GAS_STATION_POS.z - lx * G_SIN + lz * G_COS,
  ];
}

export const LA_GAS_DRIVEIN_PATH = [
  gasLocalToWorld(-24.2,  26.0), // Northbound RIGHT lane on Georgia St (strictly right of double-yellow!)
  gasLocalToWorld(-18.2,  16.5), // Legal right-hand entry across South Driveway Apron
  gasLocalToWorld(-9.5,    9.2), // Aligned cleanly inside yellow Pump Lane #1 under Shell Canopy!
  gasLocalToWorld(-9.5,    1.6), // Exact Real Refueling Stop directly alongside Shell V-Power Pump #1 dispenser!
  gasLocalToWorld(-9.5,   -9.8), // Pulling smoothly FORWARD out under North Canopy edge
  gasLocalToWorld(-17.8, -17.0), // Legal right-hand exit across North Driveway Apron
  gasLocalToWorld(-24.2, -26.5), // Smooth rejoin into Northbound RIGHT lane of Georgia St!
];
export const LA_GAS_PUMP_STOP_WORLD = LA_GAS_DRIVEIN_PATH[3];

function distPointToSeg2D(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz + 1e-6;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  const cx = ax + dx * t, cz = az + dz * t;
  return { d: Math.hypot(px - cx, pz - cz), t };
}

export function isInsideLAGasDetour(wx, wz, pad = 34) {
  if (Math.hypot(wx - LA_GAS_STATION_POS.x, wz - LA_GAS_STATION_POS.z) < 52) return true;
  for (const s of DETOUR_SEGMENTS) {
    const pts = s.cl;
    for (let i = 0; i < pts.length - 1; i++) {
      const { d } = distPointToSeg2D(wx, wz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < pad) return true;
    }
  }
  return false;
}

export function getGasDetourDistrictName(wx, wz) {
  if (Math.hypot(wx - LA_GAS_STATION_POS.x, wz - LA_GAS_STATION_POS.z) < 48) return 'LA HERO · SHELL GAS STATION';
  for (const s of DETOUR_SEGMENTS) {
    const pts = s.cl;
    for (let i = 0; i < pts.length - 1; i++) {
      const { d } = distPointToSeg2D(wx, wz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      if (d < 28) return `LA HERO · ${s.name.toUpperCase()}`;
    }
  }
  return null;
}

function makeCanvasTex(canvas, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

/**
 * High-Resolution Procedural Gas Station & West-of-110 LA Architectural Textures
 */
function createGasAndDistrictTextures() {
  // 1. Glowing Fuel Price Monolith Totem
  const pC = document.createElement('canvas');
  pC.width = 512; pC.height = 1024;
  const pCtx = pC.getContext('2d');
  pCtx.fillStyle = '#181c24'; pCtx.fillRect(0, 0, 512, 1024);
  pCtx.fillStyle = '#facc15'; pCtx.fillRect(16, 16, 480, 210);
  pCtx.fillStyle = '#dc2626'; pCtx.fillRect(16, 206, 480, 24);
  pCtx.fillStyle = '#b91c1c';
  pCtx.font = '900 84px "Plus Jakarta Sans", "Arial Black", sans-serif';
  pCtx.textAlign = 'center'; pCtx.textBaseline = 'middle';
  pCtx.fillText('SHELL', 256, 104);
  pCtx.fillStyle = '#1e1b18'; pCtx.font = '800 32px "Segoe UI", sans-serif';
  pCtx.fillText('DOWNTOWN LA · 24 HRS', 256, 174);
  const rows = [['REGULAR 87', '4.89', '#fde047'], ['PLUS 89', '5.09', '#fde047'], ['V-POWER 91', '5.39', '#fde047'], ['DIESEL', '5.29', '#4ade80']];
  rows.forEach(([lbl, price, col], i) => {
    const y0 = 268 + i * 168;
    pCtx.fillStyle = '#0f131a'; pCtx.fillRect(28, y0, 456, 138);
    pCtx.strokeStyle = 'rgba(255,255,255,0.14)'; pCtx.lineWidth = 4; pCtx.strokeRect(28, y0, 456, 138);
    pCtx.fillStyle = '#e2e8f0'; pCtx.font = '700 34px "Segoe UI", sans-serif'; pCtx.textAlign = 'left';
    pCtx.fillText(lbl, 48, y0 + 70);
    pCtx.fillStyle = col; pCtx.font = '900 72px "JetBrains Mono", monospace'; pCtx.textAlign = 'right';
    pCtx.fillText(price, 462, y0 + 74);
  });
  pCtx.fillStyle = '#facc15'; pCtx.fillRect(16, 956, 480, 52);
  pCtx.fillStyle = '#111827'; pCtx.font = '800 30px "Segoe UI", sans-serif'; pCtx.textAlign = 'center';
  pCtx.fillText('FOOD MART · EV & CAR WASH', 256, 984);

  // 2. Shell Canopy Fascia
  const cC = document.createElement('canvas');
  cC.width = 1024; cC.height = 192;
  const cCtx = cC.getContext('2d');
  cCtx.fillStyle = '#facc15'; cCtx.fillRect(0, 0, 1024, 192);
  cCtx.fillStyle = '#dc2626'; cCtx.fillRect(0, 146, 1024, 46);
  cCtx.fillStyle = '#b91c1c';
  cCtx.font = '900 76px "Plus Jakarta Sans", "Arial Black", sans-serif';
  cCtx.textAlign = 'center'; cCtx.textBaseline = 'middle';
  cCtx.fillText('SHELL  ·  V-POWER  NITRO+', 512, 76);

  // 3. Detailed Fuel Dispenser Pump Faceplate (LED digits, 87/89/91 buttons, Tap-to-Pay!)
  const dC = document.createElement('canvas');
  dC.width = 256; dC.height = 512;
  const dCtx = dC.getContext('2d');
  dCtx.fillStyle = '#e5e7eb'; dCtx.fillRect(0, 0, 256, 512);
  dCtx.fillStyle = '#facc15'; dCtx.fillRect(0, 0, 256, 72);
  dCtx.fillStyle = '#b91c1c'; dCtx.font = '900 34px "Arial Black", sans-serif'; dCtx.textAlign = 'center';
  dCtx.fillText('V-POWER', 128, 46);
  // Digital LCD price & gallon screen
  dCtx.fillStyle = '#0c1522'; dCtx.fillRect(22, 92, 212, 108);
  dCtx.fillStyle = '#38bdf8'; dCtx.font = '700 30px "JetBrains Mono", monospace'; dCtx.textAlign = 'right';
  dCtx.fillText('$ 42.50', 218, 134);
  dCtx.fillStyle = '#4ade80'; dCtx.font = '700 22px "JetBrains Mono", monospace';
  dCtx.fillText('8.691 GAL', 218, 178);
  // Card reader & screen
  dCtx.fillStyle = '#1f2937'; dCtx.fillRect(22, 218, 120, 74);
  dCtx.fillStyle = '#60a5fa'; dCtx.font = '700 16px sans-serif'; dCtx.textAlign = 'center'; dCtx.fillText('TAP PAY', 82, 260);
  // 3 Octane Selection Buttons (87 / 89 / 91)
  [['87', '#facc15'], ['89', '#fb923c'], ['91', '#ef4444']].forEach(([oct, col], i) => {
    const bx = 22 + i * 74;
    dCtx.fillStyle = col; dCtx.fillRect(bx, 314, 62, 68);
    dCtx.fillStyle = '#111827'; dCtx.font = '900 28px sans-serif'; dCtx.fillText(oct, bx + 31, 356);
  });
  dCtx.fillStyle = '#dc2626'; dCtx.fillRect(0, 412, 256, 100);
  dCtx.fillStyle = '#fef08a'; dCtx.font = '800 22px sans-serif'; dCtx.fillText('SHELL REWARDS', 128, 468);

  // 4. Food Mart Marquee
  const mC = document.createElement('canvas');
  mC.width = 1024; mC.height = 192;
  const mCtx = mC.getContext('2d');
  mCtx.fillStyle = '#1a202c'; mCtx.fillRect(0, 0, 1024, 192);
  mCtx.fillStyle = '#facc15'; mCtx.fillRect(0, 0, 1024, 24);
  mCtx.fillStyle = '#dc2626'; mCtx.fillRect(0, 168, 1024, 24);
  mCtx.fillStyle = '#ffffff'; mCtx.font = '800 72px "Segoe UI", Arial, sans-serif';
  mCtx.textAlign = 'center'; mCtx.textBaseline = 'middle';
  mCtx.fillText('FOOD MART  ·  COFFEE  ·  24 HRS', 512, 98);

  // 5. Overhead Green I-110 Harbor Freeway Sign
  const fC = document.createElement('canvas');
  fC.width = 1024; fC.height = 256;
  const fCtx = fC.getContext('2d');
  fCtx.fillStyle = '#14623c'; fCtx.fillRect(0, 0, 1024, 256);
  fCtx.strokeStyle = '#f8fafc'; fCtx.lineWidth = 10; fCtx.strokeRect(12, 12, 1000, 232);
  fCtx.fillStyle = '#1d4ed8'; fCtx.fillRect(46, 46, 160, 110);
  fCtx.fillStyle = '#dc2626'; fCtx.fillRect(46, 46, 160, 34);
  fCtx.fillStyle = '#ffffff'; fCtx.font = '900 54px "Segoe UI", Arial, sans-serif'; fCtx.textAlign = 'center';
  fCtx.fillText('110', 126, 134);
  fCtx.textAlign = 'left'; fCtx.font = '800 62px "Segoe UI", Arial, sans-serif';
  fCtx.fillText('Harbor Freeway', 240, 102);
  fCtx.font = '700 44px "Segoe UI", Arial, sans-serif'; fCtx.fillStyle = '#fde047';
  fCtx.fillText('↓  Georgia St  ·  Shell Gas Station  ·  L.A. LIVE West', 240, 184);

  // 6. "Hotel INDIGO" Architectural Bronze Wordmark (exact ref_georgia_olympic.jpg!)
  const hiC = document.createElement('canvas');
  hiC.width = 1024; hiC.height = 256;
  const hiCtx = hiC.getContext('2d');
  hiCtx.clearRect(0, 0, 1024, 256);
  hiCtx.fillStyle = '#383024';
  hiCtx.font = '600 64px "Georgia", serif'; hiCtx.textAlign = 'center';
  hiCtx.fillText('Hotel', 512, 92);
  hiCtx.font = '800 108px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  hiCtx.fillText('INDIGO', 512, 188);

  // 7. MUTCD "SPEED LIMIT 30" Sign (exact ref_jmw_bridge.jpg!)
  const slC = document.createElement('canvas');
  slC.width = 256; slC.height = 320;
  const slCtx = slC.getContext('2d');
  slCtx.fillStyle = '#f4f6f8'; slCtx.fillRect(0, 0, 256, 320);
  slCtx.strokeStyle = '#111827'; slCtx.lineWidth = 10; slCtx.strokeRect(12, 12, 232, 296);
  slCtx.fillStyle = '#111827'; slCtx.textAlign = 'center';
  slCtx.font = '800 42px "Segoe UI", Arial, sans-serif'; slCtx.fillText('SPEED', 128, 72);
  slCtx.fillText('LIMIT', 128, 122);
  slCtx.font = '900 124px "Arial Black", sans-serif'; slCtx.fillText('30', 128, 256);

  // 8. Street Blades for James M Wood Blvd & Georgia St
  const makeBlade = (lbl) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 144;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#184794'; ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = '#eef4ff'; ctx.lineWidth = 8; ctx.strokeRect(10, 10, 492, 124);
    ctx.fillStyle = '#ffffff'; ctx.font = lbl.length > 11 ? '700 54px "Segoe UI", Arial, sans-serif' : '700 72px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lbl, 256, 74);
    return makeCanvasTex(c, true);
  };

  return {
    priceTotem: makeCanvasTex(pC, true),
    canopyFascia: makeCanvasTex(cC, true),
    pumpFace: makeCanvasTex(dC, true),
    martMarquee: makeCanvasTex(mC, true),
    i110Sign: makeCanvasTex(fC, true),
    hotelIndigo: makeCanvasTex(hiC, true),
    speedLimit30: makeCanvasTex(slC, true),
    jmwBlade: makeBlade('James M Wood'),
    georgiaBlade: makeBlade('Georgia St'),
  };
}

/**
 * Helper: Builds a realistic LA Traffic Signal Mast-Arm for the Detour Intersections!
 */
function buildDetourSignal(galvMat, darkMat, bladeTex, oneWayTex, isGreen = true) {
  const grp = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.6, 10), galvMat);
  pole.position.y = 3.8; pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.105, 8.2, 8), galvMat);
  arm.rotation.z = Math.PI / 2; arm.position.set(4.1, 6.75, 0); arm.castShadow = true;
  grp.add(pole, arm);

  const ledOn = new THREE.MeshBasicMaterial({ color: isGreen ? 0x1ef584 : 0xff2b2b });
  const ledOff = new THREE.MeshStandardMaterial({ color: 0x24282e, roughness: 0.4 });
  const lGeo = new THREE.CircleGeometry(0.11, 10);
  for (const [hx, hy] of [[0.34, 3.35], [4.0, 6.22], [6.8, 6.22]]) {
    const sh = new THREE.Group(); sh.position.set(hx, hy, 0);
    sh.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.08, 0.28), darkMat));
    const topL = new THREE.Mesh(lGeo, isGreen ? ledOff : ledOn); topL.position.set(0, 0.30, 0.15);
    const botL = new THREE.Mesh(lGeo, isGreen ? ledOn : ledOff); botL.position.set(0, -0.30, 0.15);
    sh.add(topL, botL);
    grp.add(sh);
  }
  if (bladeTex) {
    const bl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.46, 0.04), new THREE.MeshStandardMaterial({ map: bladeTex, roughness: 0.36 }));
    bl.position.set(0.38, 4.72, 0.16); grp.add(bl);
  }
  if (oneWayTex) {
    const ow = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.48, 0.035), new THREE.MeshStandardMaterial({ map: oneWayTex, roughness: 0.34 }));
    ow.position.set(2.3, 6.75, 0.14); grp.add(ow);
  }
  return grp;
}

/**
 * Builds our ULTRA-FINE DRIVE-IN 3D SHELL GAS STATION FORECOURT at (-526.5, 284.3)
 * Arranged cleanly with OPEN DRIVE-THROUGH PUMP LANE #1 at local x = -10.4 (100% collision-free!)
 * so the player's car literally drives in off Georgia St, stops right beside Pump #1 under the lit canopy,
 * refuels, and pulls cleanly forward out the South driveway!
 */
function buildUltraFineShellGasStation({ mats, gasTex, assets, streetGroup }) {
  const {
    matConcLight, matConcMed, matConcDark, matSidewalk, matGalvSteel, matDarkSteel,
    matWarmSoffit, matStoreWarm, matRedAccent, matYellowSafe,
  } = mats;

  const grp = new THREE.Group();
  grp.position.set(LA_GAS_STATION_POS.x, 0, LA_GAS_STATION_POS.z);
  grp.rotation.y = G_YAW;
  streetGroup.add(grp);

  // 1. Wide Smooth Concrete Forecourt Pad extending flush to Georgia St East curb (lx = -20.6 .. +14.5!)
  const pad = new THREE.Mesh(createWorldUVBox(36, 0.14, 42, 4.8), matSidewalk);
  pad.position.set(-3.0, 0.13, 0);
  pad.receiveShadow = true;
  grp.add(pad);

  // Painted yellow directional forecourt drive-lane guide stripes under the canopy!
  const matStripe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72 });
  for (const sx of [-12.6, -8.2]) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 24.0), matStripe);
    st.rotation.x = -Math.PI / 2;
    st.position.set(sx, 0.21, 0);
    grp.add(st);
  }

  // 2. Sculpted Two-Tone Illuminated Shell Fuel Canopy (centered at x = -4.8, clear headroom 5.3m!)
  const canopyRoof = new THREE.Mesh(createWorldUVBox(17.5, 0.92, 22.0, 5.8), matConcLight);
  canopyRoof.position.set(-4.8, 5.65, 0);
  canopyRoof.castShadow = true; canopyRoof.receiveShadow = true;
  grp.add(canopyRoof);

  // Crisp bright white ribbed underside ceiling soffit + 16 framed LED downlight panels!
  const soffitBase = new THREE.Mesh(new THREE.PlaneGeometry(17.2, 21.6), new THREE.MeshStandardMaterial({ color: 0xdce2e8, roughness: 0.55 }));
  soffitBase.rotation.x = Math.PI / 2;
  soffitBase.position.set(-4.8, 5.18, 0);
  grp.add(soffitBase);

  for (const lx of [-10.8, -6.8, -2.8, 1.2]) {
    for (const lz of [-7.5, -2.5, 2.5, 7.5]) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 1.35), matDarkSteel);
      frame.position.set(lx, 5.15, lz);
      const bulb = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), matWarmSoffit);
      bulb.rotation.x = Math.PI / 2; bulb.position.set(lx, 5.10, lz);
      grp.add(frame, bulb);
    }
  }

  // Glowing Yellow & Red Brand Fascia wrapping all 4 canopy faces
  const fasciaMat = new THREE.MeshStandardMaterial({ map: gasTex.canopyFascia, emissive: 0x5c4200, emissiveIntensity: 0.28, roughness: 0.28 });
  const fWest  = new THREE.Mesh(new THREE.PlaneGeometry(22.0, 1.12), fasciaMat); fWest.rotation.y = -Math.PI / 2; fWest.position.set(-13.60, 5.65, 0);
  const fEast  = new THREE.Mesh(new THREE.PlaneGeometry(22.0, 1.12), fasciaMat); fEast.rotation.y = Math.PI / 2;  fEast.position.set(4.00, 5.65, 0);
  const fNorth = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 1.12), fasciaMat); fNorth.rotation.y = Math.PI;      fNorth.position.set(-4.8, 5.65, -11.05);
  const fSouth = new THREE.Mesh(new THREE.PlaneGeometry(17.5, 1.12), fasciaMat);                                   fSouth.position.set(-4.8, 5.65, 11.05);
  grp.add(fWest, fEast, fNorth, fSouth);

  // 4 Structural Silver-Steel Canopy Columns positioned cleanly ON the pump islands (leaving x = -10.4 Lane 1 wide open!)
  for (const cx of [-6.8, 0.2]) {
    for (const cz of [-5.8, 5.8]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.54, 5.2, 0.54), matGalvSteel);
      col.position.set(cx, 2.75, cz); col.castShadow = true;
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.92, 0.76), matYellowSafe);
      base.position.set(cx, 0.62, cz);
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.68), matRedAccent);
      collar.position.set(cx, 1.14, cz);
      grp.add(col, base, collar);
    }
  }

  // 3. 2 Parallel Long Raised Concrete Pump Islands (at x = -6.8 and x = +0.2 -> wide 5.6m drive-through lanes at x = -10.4 & x = -3.3!)
  const matPumpFace = new THREE.MeshStandardMaterial({ map: gasTex.pumpFace, roughness: 0.30, metalness: 0.18 });
  const matPumpSide = new THREE.MeshStandardMaterial({ color: 0xdbe0e6, roughness: 0.35, metalness: 0.35 });
  const matHose = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.85 });
  const matBlueBucket = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45 });

  let pumpNum = 1;
  for (const ix of [-6.8, 0.2]) {
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.22, 16.5), matConcMed);
    island.position.set(ix, 0.28, 0); island.receiveShadow = true; island.castShadow = true;
    grp.add(island);

    // 3 Ultra-Detailed Multi-Nozzle Fuel Dispensers per island (total 6 pumps!)
    for (const pz of [-5.4, 0.0, 5.4]) {
      const pGrp = new THREE.Group();
      pGrp.position.set(ix, 0.38, pz);
      // Main dispenser body with crisp high-res LED/octane faceplate facing both drive lanes!
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.92, 1.02), matPumpSide);
      body.position.y = 0.96; body.castShadow = true;
      const faceL = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.84), matPumpFace);
      faceL.rotation.y = -Math.PI / 2; faceL.position.set(-0.385, 0.96, 0);
      const faceR = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 1.84), matPumpFace);
      faceR.rotation.y = Math.PI / 2; faceR.position.set(0.385, 0.96, 0);
      // Top yellow/red canopy cap + illuminated pump number badge
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.26, 1.14), matYellowSafe);
      cap.position.y = 2.04;
      const numPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), matGalvSteel);
      numPost.position.y = 2.34;
      const numBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.08), matRedAccent);
      numBox.position.y = 2.62;
      // 3D curved black rubber fuel hose hanging on both sides
      const hoseL = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.028, 6, 12, Math.PI), matHose);
      hoseL.rotation.y = Math.PI / 2; hoseL.rotation.z = Math.PI;
      hoseL.position.set(-0.41, 1.15, 0.35);
      const hoseR = hoseL.clone(); hoseR.position.set(0.41, 1.15, -0.35);
      // Windshield-wash squeegee station & trash bin beside pump
      const squeegee = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.36), matBlueBucket);
      squeegee.position.set(0, 0.36, 0.84);
      pGrp.add(body, faceL, faceR, cap, numPost, numBox, hoseL, hoseR, squeegee);
      grp.add(pGrp);
      pumpNum++;
    }
    // Bright yellow steel crash bollards at north & south ends of each island
    for (const bz of [-8.0, 8.0]) {
      const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 1.08, 8), matYellowSafe);
      bol.position.set(ix, 0.74, bz); bol.castShadow = true;
      grp.add(bol);
    }
  }

  // 4. Ultra-Detailed 24-Hr Food Mart Convenience Store behind the canopy (x = +9.8)
  const martBody = new THREE.Mesh(createWorldUVBox(8.6, 5.4, 24.0, 6.0), matConcLight);
  martBody.position.set(10.2, 2.85, 0); martBody.castShadow = true; martBody.receiveShadow = true;
  grp.add(martBody);
  const martStore = new THREE.Mesh(createWorldUVBox(0.35, 3.6, 20.0, 9.0), matStoreWarm);
  martStore.position.set(5.85, 2.05, 0);
  const martMarquee = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 1.25, 21.6),
    new THREE.MeshStandardMaterial({ map: gasTex.martMarquee, emissive: 0x332200, emissiveIntensity: 0.28, roughness: 0.32 })
  );
  martMarquee.position.set(5.72, 4.55, 0);
  const martCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 22.8), matRedAccent);
  martCanopy.position.set(4.8, 3.92, 0);
  // Exterior ICE merchandiser freezer & Air/Water vacuum dispenser outside the Food Mart!
  const iceBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.65, 2.1), new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 0.35 }));
  iceBox.position.set(5.35, 1.02, -7.2); iceBox.castShadow = true;
  const airUnit = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.55), matYellowSafe);
  airUnit.position.set(5.35, 0.92, 8.8);
  grp.add(martStore, martMarquee, martCanopy, iceBox, airUnit);

  // 5. Tall Glowing Roadside Shell Fuel Price Monolith Totem standing cleanly at the South-West entrance corner!
  const totemPole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.8, 10), matDarkSteel);
  totemPole.position.set(-15.6, 1.5, 22.8);
  const totemSign = new THREE.Mesh(new THREE.BoxGeometry(2.7, 5.4, 0.48), new THREE.MeshBasicMaterial({ map: gasTex.priceTotem }));
  totemSign.position.set(-15.6, 5.4, 22.8); totemSign.castShadow = true;
  grp.add(totemPole, totemSign);

  // 6. Refueling SUV parked cleanly in Lane 2 (x = -3.3) facing NORTHBOUND (-Z = Math.PI) matching legal right-in traffic!
  const refuelCar = assets.createSUV(0xdbe2ea);
  refuelCar.position.set(-3.3, 0.22, -0.8);
  refuelCar.rotation.y = Math.PI; // Facing Northbound (same legal direction as Ego Car entering from South!)
  grp.add(refuelCar);

  const martSedan = assets.createSedan(0x28364a);
  martSedan.position.set(3.4, 0.22, 9.2);
  martSedan.rotation.y = Math.PI / 2;
  grp.add(martSedan);

  return grp;
}

/**
 * Builds the ENTIRE Hero-Block-Grade Gas Station Detour District (James M Wood Blvd + Georgia St + W Olympic Blvd)
 */
export function buildLAGasStationDetour(assets, aerialWhiteMat) {
  const root = new THREE.Group();
  const archGroup = new THREE.Group();
  const streetGroup = new THREE.Group();
  root.add(archGroup, streetGroup);

  const archSwappables = [];
  const resolveAerialMat = (zone) => (aerialWhiteMat && aerialWhiteMat[zone]) || aerialWhiteMat?.urban || aerialWhiteMat;
  const regArch = (mesh, zone = 'urban') => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    archSwappables.push({ mesh, pbrMat: mesh.material, zone });
    archGroup.add(mesh);
    return mesh;
  };

  const concLight = createBrutalistConcretePBR({ baseRgb: [188, 184, 176], panelCols: 4, panelRows: 3, seed: 211 });
  const concMed = createBrutalistConcretePBR({ baseRgb: [152, 150, 145], panelCols: 4, panelRows: 3, seed: 219 });
  const concDark = createBrutalistConcretePBR({ baseRgb: [56, 58, 63], panelCols: 3, panelRows: 3, seed: 227 });
  const sidewalkPBR = createSidewalkConcretePBR({ repeatX: 1, repeatY: 1 });
  const asphaltPBR = createLAAsphaltPBR({ repeatX: 1, repeatY: 10 });
  const wtcPBR = createWtcFacadePBR({ stoneRgb: [214, 206, 190], finRgb: [204, 196, 178], windowStyle: 'smoked', seed: 545 });
  const brickPBR = createWtcFacadePBR({ stoneRgb: [142, 86, 72], finRgb: [128, 76, 62], windowStyle: 'dark', seed: 552 });
  const whiteStonePBR = createWtcFacadePBR({ stoneRgb: [226, 224, 218], finRgb: [216, 214, 208], windowStyle: 'blue', seed: 558 });
  const glassPBR = createCurtainWallGlassPBR({ tint: 'silver_blue', repeatX: 1, repeatY: 1, seed: 560 });
  const garagePBR = createParkingGaragePBR();
  const storeWarmPBR = createStorefrontPBR({ warmTint: 1 });
  const storeCoolPBR = createStorefrontPBR({ warmTint: 0 });
  const palmFrondTex = createPalmFrondTex();
  const adaYellowTex = createAdaYellowTex();
  const signs = createLASignTextures();
  const gasTex = createGasAndDistrictTextures();

  const matConcLight = new THREE.MeshStandardMaterial({ map: concLight.map, bumpMap: concLight.bumpMap, bumpScale: 0.08, roughness: 0.86 });
  const matConcMed = new THREE.MeshStandardMaterial({ map: concMed.map, bumpMap: concMed.bumpMap, bumpScale: 0.08, roughness: 0.90 });
  const matConcDark = new THREE.MeshStandardMaterial({ map: concDark.map, bumpMap: concDark.bumpMap, bumpScale: 0.07, roughness: 0.84 });
  const matSidewalk = new THREE.MeshStandardMaterial({ map: sidewalkPBR.map, bumpMap: sidewalkPBR.bumpMap, bumpScale: 0.04, roughness: 0.86 });
  const matAsphalt = new THREE.MeshStandardMaterial({ map: asphaltPBR.map, bumpMap: asphaltPBR.bumpMap, bumpScale: 0.035, roughnessMap: asphaltPBR.roughnessMap, roughness: 0.86 });
  const matWtc = new THREE.MeshStandardMaterial({ map: wtcPBR.map, bumpMap: wtcPBR.bumpMap, bumpScale: 0.08, roughness: 0.72, metalness: 0.16 });
  const matBrick = new THREE.MeshStandardMaterial({ map: brickPBR.map, bumpMap: brickPBR.bumpMap, bumpScale: 0.09, roughness: 0.82, metalness: 0.06 });
  const matWhiteStone = new THREE.MeshStandardMaterial({ map: whiteStonePBR.map, bumpMap: whiteStonePBR.bumpMap, bumpScale: 0.08, roughness: 0.68, metalness: 0.18 });
  const matGlass = new THREE.MeshStandardMaterial({ map: glassPBR.map, roughnessMap: glassPBR.roughnessMap, metalnessMap: glassPBR.metalnessMap, bumpMap: glassPBR.bumpMap, bumpScale: 0.05, color: 0xdcebf7, metalness: 0.64, roughness: 0.16, envMapIntensity: 1.15 });
  const matGarage = new THREE.MeshStandardMaterial({ map: garagePBR.map, bumpMap: garagePBR.bumpMap, bumpScale: 0.10, roughness: 0.86 });
  const matStoreWarm = new THREE.MeshStandardMaterial({ map: storeWarmPBR.map, roughnessMap: storeWarmPBR.roughnessMap, roughness: 0.45, metalness: 0.35 });
  const matStoreCool = new THREE.MeshStandardMaterial({ map: storeCoolPBR.map, roughnessMap: storeCoolPBR.roughnessMap, roughness: 0.42, metalness: 0.42 });
  const matGalvSteel = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.36, metalness: 0.82 });
  const matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.44, metalness: 0.72 });
  const matWarmSoffit = new THREE.MeshBasicMaterial({ color: 0xffefc9 });
  const matRoadPaint = new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.78 });
  const matYellowPaint = new THREE.MeshStandardMaterial({ color: 0xe4b83a, roughness: 0.78 });
  const matRedCurb = new THREE.MeshStandardMaterial({ color: 0xb52424, roughness: 0.72 });
  const matRedAccent = new THREE.MeshStandardMaterial({ color: 0xc9261e, roughness: 0.38 });
  const matYellowSafe = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36, metalness: 0.15 });
  const matIvy = new THREE.MeshStandardMaterial({ color: 0x3b632d, roughness: 0.86 });
  const matBark = new THREE.MeshStandardMaterial({ color: 0x564d44, roughness: 0.94 });
  const matLeaf = new THREE.MeshStandardMaterial({ map: assets.textures.leafTex, alphaTest: 0.36, side: THREE.DoubleSide, color: 0x8ea878, roughness: 0.72 });
  const matPalmBark = new THREE.MeshStandardMaterial({ color: 0x766c62, roughness: 0.94 });
  const matPalmFrond = new THREE.MeshStandardMaterial({ map: palmFrondTex, alphaTest: 0.35, side: THREE.DoubleSide, color: 0x9ab878, roughness: 0.68 });
  const adaMat = new THREE.MeshStandardMaterial({ map: adaYellowTex, roughness: 0.65 });

  const mats = {
    matConcLight, matConcMed, matConcDark, matSidewalk, matGalvSteel, matDarkSteel,
    matWarmSoffit, matStoreWarm, matRedAccent, matYellowSafe,
  };

  const palmPositions = [];
  const ficusPositions = [];
  const lampPositions = [];
  const hydrantPositions = [];
  const colliders = [];

  // Helper: adds a multi-tier hero-block building placed in world space directly beside the curved street!
  // side = +1 places building on RIGHT side (+rx) of travel; side = -1 places building on LEFT side (-rx)!
  const addCurvedDetourBuilding = ({
    wx, wz, yaw, side, hw, depth, length, totalH, podH = 9.5, upperMat, storeMat, hasIvy = false, signTex = null,
  }) => {
    const ux = Math.sin(yaw), uz = Math.cos(yaw);
    const rx = -uz, rz = ux; // Right perpendicular in Three.js (+X East, +Z South)
    const offset = hw + 5.2 + depth * 0.5;
    const bx = wx + rx * side * offset;
    const bz = wz + rz * side * offset;
    // Skip any detour building that would clip into South Figueroa St's reconstructed corridor!
    const hl = worldToHeroLocal(bx, bz);
    if (hl.lz > -40 && hl.lz < 1510 && Math.abs(hl.lx - routeCenterX(hl.lz)) < 54) return;

    const bGrp = new THREE.Group();
    bGrp.position.set(bx, 0, bz);
    bGrp.rotation.y = yaw;
    streetGroup.add(bGrp);

    // Inside bGrp (rotation.y = yaw), local +Z = forward (ux, uz) and local -X = RIGHT (+rx, +rz)!
    // So toward-street direction in bGrp local X is +side!
    const toRoadX = side;

    const pod = new THREE.Mesh(createWorldUVBox(depth, podH, length, 7.5), matConcLight);
    pod.position.set(0, podH * 0.5, 0);
    regArch(pod, storeMat ? 'mall_dining' : 'urban');

    const upperH = Math.max(10, totalH - podH);
    const tower = new THREE.Mesh(createWorldUVBox(depth - 2.5, upperH, length - 4.0, 14.5), upperMat);
    tower.position.set(-toRoadX * 1.2, podH + upperH * 0.5, 0);
    regArch(tower, totalH >= 60 ? 'office' : 'urban');

    const crown = new THREE.Mesh(createWorldUVBox(depth * 0.62, 4.8, length * 0.58, 7.0), matConcMed);
    crown.position.set(-toRoadX * 1.2, totalH + 2.4, 0);
    regArch(crown);

    const faceX = toRoadX * (depth * 0.5 + 0.15);
    const shop = new THREE.Mesh(createWorldUVBox(0.38, 4.4, length - 3.0, 10.0), storeMat);
    shop.position.set(faceX, 2.5, 0);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, length - 2.2), matDarkSteel);
    awning.position.set(faceX + toRoadX * 1.0, 4.75, 0);
    awning.castShadow = true;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.24, length - 2.0), matConcDark);
    plinth.position.set(faceX + toRoadX * 0.12, 0.42, 0);
    bGrp.add(pod, tower, crown, shop, awning, plinth);

    if (hasIvy) {
      const ivy = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.35, length - 2.5), matIvy);
      ivy.position.set(faceX + toRoadX * 0.35, podH - 0.35, 0);
      ivy.castShadow = true;
      bGrp.add(ivy);
    }

    if (signTex) {
      const sMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 1.85),
        new THREE.MeshBasicMaterial({ map: signTex, transparent: true, alphaTest: 0.08 })
      );
      sMesh.rotation.y = toRoadX > 0 ? Math.PI / 2 : -Math.PI / 2;
      sMesh.position.set(faceX + toRoadX * 0.25, podH - 2.1, 0);
      bGrp.add(sMesh);
    }
  };

  /**
   * Polyline geometry helpers: computes smooth vertex right-normals & arc-length sampling
   * matching router.js offsetPolylineRight 1:1 so asphalt, double-yellow lines, sidewalks,
   * I-110 parapets, gantries, trees, and buildings ALL hug the EXACT curved OSM centerline!
   */
  const computePolylineMetrics = (clPts) => {
    const cum = [0];
    for (let i = 1; i < clPts.length; i++) {
      cum.push(cum[i - 1] + Math.hypot(clPts[i][0] - clPts[i - 1][0], clPts[i][1] - clPts[i - 1][1]));
    }
    const totalLen = cum[cum.length - 1] || 1;
    const rNorms = clPts.map((_, i) => {
      let tx = 0, tz = 0;
      if (i === 0) {
        tx = clPts[1][0] - clPts[0][0]; tz = clPts[1][1] - clPts[0][1];
      } else if (i === clPts.length - 1) {
        tx = clPts[i][0] - clPts[i - 1][0]; tz = clPts[i][1] - clPts[i - 1][1];
      } else {
        const a1x = clPts[i][0] - clPts[i - 1][0], a1z = clPts[i][1] - clPts[i - 1][1], l1 = Math.hypot(a1x, a1z) || 1;
        const a2x = clPts[i + 1][0] - clPts[i][0], a2z = clPts[i + 1][1] - clPts[i][1], l2 = Math.hypot(a2x, a2z) || 1;
        tx = a1x / l1 + a2x / l2; tz = a1z / l1 + a2z / l2;
      }
      const tl = Math.hypot(tx, tz) || 1;
      return [-tz / tl, tx / tl]; // Right perpendicular
    });
    const sampleAt = (dist) => {
      const d = Math.max(0, Math.min(totalLen, dist));
      for (let i = 0; i < clPts.length - 1; i++) {
        if (d <= cum[i + 1] + 1e-4 || i === clPts.length - 2) {
          const sl = Math.max(1e-4, cum[i + 1] - cum[i]);
          const f = Math.max(0, Math.min(1, (d - cum[i]) / sl));
          const x = clPts[i][0] + (clPts[i + 1][0] - clPts[i][0]) * f;
          const z = clPts[i][1] + (clPts[i + 1][1] - clPts[i][1]) * f;
          const dx = clPts[i + 1][0] - clPts[i][0], dz = clPts[i + 1][1] - clPts[i][1];
          const dl = Math.hypot(dx, dz) || 1;
          const ux = dx / dl, uz = dz / dl;
          return { x, z, ux, uz, rx: -uz, rz: ux, yaw: Math.atan2(ux, uz) };
        }
      }
      const p = clPts[0];
      return { x: p[0], z: p[1], ux: 0, uz: 1, rx: -1, rz: 0, yaw: 0 };
    };
    return { cum, totalLen, rNorms, sampleAt };
  };

  // Upward (+Y) quad pusher for a=left-start, b=right-start, c=right-end, d=left-end:
  // Verified: (b - a) x (c - a) = +Y UP (front-facing to sky/driver camera!)
  const pushUpQuad = (pos, norm, uv, a, b, c, d, u0 = 0, u1 = 1, v0 = 0, v1 = 1) => {
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    if (norm) { for (let k = 0; k < 6; k++) norm.push(0, 1, 0); }
    if (uv) uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
  };

  /**
   * Builds a world-space seamless curved road + bold double-yellow solid centerline + dashed white lane dividers
   * + curved raised sidewalks + curved I-110 bridge parapets strictly hugging the EXACT OSM polyline!
   */
  const buildCurvedDetourStreet = (seg, si) => {
    const clPts = seg.cl;
    const hw = seg.w * 0.5;
    const metrics = computePolylineMetrics(clPts);
    const { cum, totalLen, rNorms, sampleAt } = metrics;

    const roadPos = [], roadNorm = [], roadUv = [];
    const yelPos = [], whtPos = [];
    const swPos = [], swNorm = [], swUv = [];
    const curbPos = [];

    for (let i = 0; i < clPts.length - 1; i++) {
      const [x0, z0] = clPts[i];
      const [x1, z1] = clPts[i + 1];
      const dx = x1 - x0, dz = z1 - z0;
      const sl = Math.hypot(dx, dz);
      if (sl < 0.3) continue;
      const ux = dx / sl, uz = dz / sl;
      const [r0x, r0z] = rNorms[i];
      const [r1x, r1z] = rNorms[i + 1];
      const rx = -uz, rz = ux;
      const v0 = cum[i] * 0.08, v1 = cum[i + 1] * 0.08;

      // 1. Seamless Curved LA Asphalt Road Deck (y = 0.146, exact +Y UP winding!)
      pushUpQuad(
        roadPos, roadNorm, roadUv,
        [x0 - r0x * hw, 0.146, z0 - r0z * hw],
        [x0 + r0x * hw, 0.146, z0 + r0z * hw],
        [x1 + r1x * hw, 0.146, z1 + r1z * hw],
        [x1 - r1x * hw, 0.146, z1 - r1z * hw],
        0, 1, v0, v1
      );

      // 2. Bold Double-Yellow Solid Centerline (±0.17m, each stripe 15cm wide, y = 0.165, +Y UP winding!)
      const segMidDist = (cum[i] + cum[i + 1]) * 0.5;
      if (segMidDist > 10 && segMidDist < totalLen - 10) {
        for (const yOff of [-0.17, 0.17]) {
          const lyw = 0.075;
          pushUpQuad(
            yelPos, null, null,
            [x0 + r0x * (yOff - lyw), 0.165, z0 + r0z * (yOff - lyw)],
            [x0 + r0x * (yOff + lyw), 0.165, z0 + r0z * (yOff + lyw)],
            [x1 + r1x * (yOff + lyw), 0.165, z1 + r1z * (yOff + lyw)],
            [x1 + r1x * (yOff - lyw), 0.165, z1 + r1z * (yOff - lyw)]
          );
        }
        // Dashed white lane dividers at ±3.9m from center
        for (const lOff of [-3.9, 3.9]) {
          for (let d2 = 1.5; d2 + 3.0 < sl; d2 += 7.8) {
            const wx0 = x0 + ux * d2 + rx * lOff, wz0 = z0 + uz * d2 + rz * lOff;
            const wx1 = x0 + ux * (d2 + 3.0) + rx * lOff, wz1 = z0 + uz * (d2 + 3.0) + rz * lOff;
            const ww = 0.065;
            pushUpQuad(
              whtPos, null, null,
              [wx0 - rx * ww, 0.165, wz0 - rz * ww],
              [wx0 + rx * ww, 0.165, wz0 + rz * ww],
              [wx1 + rx * ww, 0.165, wz1 + rz * ww],
              [wx1 - rx * ww, 0.165, wz1 - rz * ww]
            );
          }
        }
      }

      // 3. Curved Raised Scored-Concrete Sidewalks hugging the EXACT curved curb edges!
      // Subdivide each polyline segment into ~12m chunks so driveway/intersection openings stay super crisp!
      const subN = Math.max(1, Math.ceil(sl / 12));
      for (let k = 0; k < subN; k++) {
        const f0 = k / subN, f1 = (k + 1) / subN;
        const dm = cum[i] + sl * (f0 + f1) * 0.5;
        if (dm < 14 || dm > totalLen - 14) continue;
        const ax = x0 + dx * f0, az = z0 + dz * f0;
        const bx = x0 + dx * f1, bz = z0 + dz * f1;
        const nr0x = r0x + (r1x - r0x) * f0, nr0z = r0z + (r1z - r0z) * f0;
        const nr1x = r0x + (r1x - r0x) * f1, nr1z = r0z + (r1z - r0z) * f1;
        const swW = 4.8;

        for (const side of [-1, 1]) {
          const midSwX = (ax + bx) * 0.5 + rx * side * (hw + swW * 0.5);
          const midSwZ = (az + bz) * 0.5 + rz * side * (hw + swW * 0.5);
          // On Georgia St (si === 1) RIGHT/East side (+1), keep a WIDE open drive-in cut for Shell Gas Station!
          if (si === 1 && side === 1 && Math.hypot(midSwX - LA_GAS_STATION_POS.x, midSwZ - LA_GAS_STATION_POS.z) < 28.5) continue;
          // Never draw detour sidewalks over South Figueroa St's main asphalt roadway!
          const hl = worldToHeroLocal(midSwX, midSwZ);
          if (hl.lz > -40 && hl.lz < 1510 && Math.abs(hl.lx - routeCenterX(hl.lz)) < 14.5) continue;

          const innerOff = side > 0 ? hw : -(hw + swW);
          const outerOff = side > 0 ? (hw + swW) : -hw;
          const pA = [ax + nr0x * innerOff, 0.31, az + nr0z * innerOff];
          const pB = [ax + nr0x * outerOff, 0.31, az + nr0z * outerOff];
          const pC = [bx + nr1x * outerOff, 0.31, bz + nr1z * outerOff];
          const pD = [bx + nr1x * innerOff, 0.31, bz + nr1z * innerOff];
          const sv0 = (cum[i] + sl * f0) / 4.8, sv1 = (cum[i] + sl * f1) / 4.8;
          pushUpQuad(swPos, swNorm, swUv, pA, pB, pC, pD, 0, 1, sv0, sv1);

          // Crisp vertical concrete curb lip facing the roadway (y = 0.14 .. 0.31)
          const cOff = side * hw;
          const c0 = [ax + nr0x * cOff, 0.31, az + nr0z * cOff];
          const c1 = [bx + nr1x * cOff, 0.31, bz + nr1z * cOff];
          const c0b = [c0[0], 0.14, c0[2]];
          const c1b = [c1[0], 0.14, c1[2]];
          if (side > 0) {
            curbPos.push(...c0, ...c1, ...c1b, ...c0, ...c1b, ...c0b);
          } else {
            curbPos.push(...c0, ...c1b, ...c1, ...c0, ...c0b, ...c1b);
          }
        }
      }
    }

    if (roadPos.length) {
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute('position', new THREE.Float32BufferAttribute(roadPos, 3));
      rGeo.setAttribute('normal', new THREE.Float32BufferAttribute(roadNorm, 3));
      rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(roadUv, 2));
      const rMesh = new THREE.Mesh(rGeo, matAsphalt);
      rMesh.receiveShadow = true;
      streetGroup.add(rMesh);
    }
    if (yelPos.length) {
      const yGeo = new THREE.BufferGeometry();
      yGeo.setAttribute('position', new THREE.Float32BufferAttribute(yelPos, 3));
      yGeo.computeVertexNormals();
      streetGroup.add(new THREE.Mesh(yGeo, matYellowPaint));
    }
    if (whtPos.length) {
      const wGeo = new THREE.BufferGeometry();
      wGeo.setAttribute('position', new THREE.Float32BufferAttribute(whtPos, 3));
      wGeo.computeVertexNormals();
      streetGroup.add(new THREE.Mesh(wGeo, matRoadPaint));
    }
    if (swPos.length) {
      const sGeo = new THREE.BufferGeometry();
      sGeo.setAttribute('position', new THREE.Float32BufferAttribute(swPos, 3));
      sGeo.setAttribute('normal', new THREE.Float32BufferAttribute(swNorm, 3));
      sGeo.setAttribute('uv', new THREE.Float32BufferAttribute(swUv, 2));
      const sMesh = new THREE.Mesh(sGeo, matSidewalk);
      sMesh.receiveShadow = true;
      streetGroup.add(sMesh);
    }
    if (curbPos.length) {
      const cGeo = new THREE.BufferGeometry();
      cGeo.setAttribute('position', new THREE.Float32BufferAttribute(curbPos, 3));
      cGeo.computeVertexNormals();
      const cMesh = new THREE.Mesh(cGeo, matConcMed);
      cMesh.receiveShadow = true;
      streetGroup.add(cMesh);
    }

    // 4. Curved I-110 Harbor Freeway Concrete Bridge Parapets & Overhead Green 110 Gantry Sign!
    if (seg.isOverpass && seg.overpassRange) {
      const [t0, t1] = seg.overpassRange;
      const dStart = t0 * totalLen;
      const dEnd = t1 * totalLen;
      const step = 12;
      for (let d = dStart; d < dEnd; d += step) {
        const dNext = Math.min(dEnd, d + step);
        const p0 = sampleAt(d);
        const p1 = sampleAt(dNext);
        const bLen = Math.hypot(p1.x - p0.x, p1.z - p0.z) + 0.35;
        const bYaw = Math.atan2(p1.x - p0.x, p1.z - p0.z);
        const bx = (p0.x + p1.x) * 0.5, bz = (p0.z + p1.z) * 0.5;
        const brx = -(p1.z - p0.z) / Math.max(0.1, bLen - 0.35);
        const brz = (p1.x - p0.x) / Math.max(0.1, bLen - 0.35);
        for (const side of [-1, 1]) {
          const px = bx + brx * side * (hw + 4.45);
          const pz = bz + brz * side * (hw + 4.45);
          const parapet = new THREE.Mesh(createWorldUVBox(0.62, 1.38, bLen, 4.5), matConcLight);
          parapet.position.set(px, 0.94, pz); parapet.rotation.y = bYaw; parapet.castShadow = true;
          const railTop = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, bLen), matGalvSteel);
          railTop.position.set(px, 2.42, pz); railTop.rotation.y = bYaw;
          const railMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, bLen), matGalvSteel);
          railMid.position.set(px, 1.92, pz); railMid.rotation.y = bYaw;
          streetGroup.add(parapet, railTop, railMid);
        }
      }

      // Overhead Green I-110 Harbor Freeway Gantry Sign strictly spanning OUTSIDE the curved sidewalks!
      const gp = sampleAt(Math.max(24, dStart - 4));
      const gGrp = new THREE.Group();
      gGrp.position.set(gp.x, 0, gp.z);
      gGrp.rotation.y = gp.yaw;
      const gSpan = seg.w + 9.6;
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 7.6, 10), matGalvSteel);
        post.position.set(side * (gSpan * 0.5), 3.8, 0); post.castShadow = true;
        gGrp.add(post);
      }
      const truss = new THREE.Mesh(new THREE.BoxGeometry(gSpan + 0.5, 0.45, 0.45), matGalvSteel);
      truss.position.set(0, 7.3, 0);
      const signMat = new THREE.MeshStandardMaterial({ map: gasTex.i110Sign, roughness: 0.35 });
      const signBoard = new THREE.Mesh(new THREE.BoxGeometry(10.2, 2.45, 0.14), signMat);
      signBoard.position.set(0, 6.9, -0.28);
      gGrp.add(truss, signBoard);
      streetGroup.add(gGrp);
    }

    // 5. Authentic Galvanized LA Traffic Signal Mast-Arms & Crosswalks aligned to the exact curved ends!
    const endP = sampleAt(totalLen - 11.5);
    const sigGrp = new THREE.Group();
    sigGrp.position.set(endP.x, 0, endP.z);
    sigGrp.rotation.y = endP.yaw;
    // Ladder crosswalk + STOP bar right before intersection
    for (let cx = -hw + 1.4; cx <= hw - 1.4; cx += 1.32) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 2.8), matRoadPaint);
      bar.rotation.x = -Math.PI / 2; bar.position.set(cx, 0.166, 0);
      sigGrp.add(bar);
    }
    const stopBar = new THREE.Mesh(new THREE.PlaneGeometry(hw - 0.8, 0.44), matRoadPaint);
    stopBar.rotation.x = -Math.PI / 2;
    stopBar.position.set(-hw * 0.5, 0.166, -2.6); // Local -X is RIGHT lane!
    sigGrp.add(stopBar);

    if (si === 0) {
      const sigG = buildDetourSignal(matGalvSteel, matDarkSteel, gasTex.georgiaBlade, signs.oneWayRight, true);
      sigG.position.set(hw + 1.1, 0.30, 1.5);
      sigG.rotation.y = Math.PI; // Far-left corner: arm reaches over driver's lane & lights/blade face approaching driver!
      sigGrp.add(sigG);
    } else if (si === 1) {
      const sigJ = buildDetourSignal(matGalvSteel, matDarkSteel, gasTex.jmwBlade, null, true);
      sigJ.position.set(hw + 1.1, 0.30, 1.5);
      sigJ.rotation.y = Math.PI;
      sigGrp.add(sigJ);
    } else if (si === 2) {
      const sigF = buildDetourSignal(matGalvSteel, matDarkSteel, signs.figueroaBlade, signs.oneWayRight, true);
      sigF.position.set(hw + 1.1, 0.30, 1.5);
      sigF.rotation.y = Math.PI;
      sigGrp.add(sigF);

      const slP = sampleAt(44);
      const slGrp = new THREE.Group();
      slGrp.position.set(slP.x + slP.rx * (hw + 1.1), 0.30, slP.z + slP.rz * (hw + 1.1));
      slGrp.rotation.y = slP.yaw;
      const slPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.6, 8), matGalvSteel);
      slPole.position.y = 1.8;
      const slPlate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.03), new THREE.MeshStandardMaterial({ map: gasTex.speedLimit30, roughness: 0.35 }));
      slPlate.position.set(0, 2.8, -0.06);
      slGrp.add(slPole, slPlate);
      streetGroup.add(slGrp);
    }
    streetGroup.add(sigGrp);

    // 6. Hero-Block Architectural Buildings placed along the EXACT curved polyline (ZERO road overlap!)
    if (si === 0) {
      // WEST OLYMPIC BLVD (Westbound from S Figueroa -> Georgia St)
      const pA = sampleAt(62);
      addCurvedDetourBuilding({ wx: pA.x, wz: pA.z, yaw: pA.yaw, side: -1, hw, depth: 24, length: 52, totalH: 64, podH: 11.0, upperMat: matGlass, storeMat: matStoreCool });
      addCurvedDetourBuilding({ wx: pA.x, wz: pA.z, yaw: pA.yaw, side:  1, hw, depth: 24, length: 52, totalH: 48, podH: 10.0, upperMat: matWhiteStone, storeMat: matStoreWarm });
      const pB = sampleAt(totalLen - 54);
      addCurvedDetourBuilding({ wx: pB.x, wz: pB.z, yaw: pB.yaw, side: -1, hw, depth: 24, length: 58, totalH: 52, podH: 10.0, upperMat: matGlass, storeMat: matStoreCool });
      addCurvedDetourBuilding({ wx: pB.x, wz: pB.z, yaw: pB.yaw, side:  1, hw, depth: 24, length: 58, totalH: 38, podH: 9.0, upperMat: matWtc, storeMat: matStoreWarm, hasIvy: true });
    } else if (si === 1) {
      // GEORGIA STREET (Northbound: Left/-1 = West residences; Right/+1 = South corner building, keeping Shell North & South driveways 100% open!)
      const pS = sampleAt(48);
      const pN = sampleAt(totalLen - 48);
      addCurvedDetourBuilding({ wx: pS.x, wz: pS.z, yaw: pS.yaw, side: -1, hw, depth: 24, length: 58, totalH: 44, podH: 9.5, upperMat: matGlass, storeMat: matStoreCool });
      addCurvedDetourBuilding({ wx: pN.x, wz: pN.z, yaw: pN.yaw, side: -1, hw, depth: 24, length: 58, totalH: 34, podH: 8.5, upperMat: matWtc, storeMat: matStoreWarm, hasIvy: true });
      addCurvedDetourBuilding({ wx: pS.x, wz: pS.z, yaw: pS.yaw, side:  1, hw, depth: 22, length: 42, totalH: 32, podH: 9.0, upperMat: matWhiteStone, storeMat: matStoreWarm });
    } else if (si === 2) {
      // JAMES M WOOD BLVD (Eastbound returning to S Figueroa St: Hotel Indigo + Ivy Brick Garage!)
      const pW = sampleAt(56);
      const pE = sampleAt(totalLen - 64);
      addCurvedDetourBuilding({ wx: pW.x, wz: pW.z, yaw: pW.yaw, side: -1, hw, depth: 24, length: 58, totalH: 38, podH: 8.5, upperMat: matWhiteStone, storeMat: matStoreWarm });
      addCurvedDetourBuilding({ wx: pW.x, wz: pW.z, yaw: pW.yaw, side:  1, hw, depth: 24, length: 46, totalH: 46, podH: 9.5, upperMat: matWtc, storeMat: matStoreCool });
      addCurvedDetourBuilding({ wx: pE.x, wz: pE.z, yaw: pE.yaw, side:  1, hw, depth: 24, length: 52, totalH: 64, podH: 11.0, upperMat: matGlass, storeMat: matStoreCool, signTex: gasTex.hotelIndigo });
      addCurvedDetourBuilding({ wx: pE.x, wz: pE.z, yaw: pE.yaw, side: -1, hw, depth: 24, length: 52, totalH: 26, podH: 9.0, upperMat: matBrick, storeMat: matStoreWarm, hasIvy: true });
    }

    // 7. Collect Ficus Trees, 360° California Fan Palms, Cobra Streetlamps & Yellow Hydrants strictly on CURVED sidewalks!
    for (let d = 24; d < totalLen - 24; d += 22) {
      const t = d / totalLen;
      if (seg.isOverpass && t > seg.overpassRange[0] - 0.04 && t < seg.overpassRange[1] + 0.04) continue;
      const p = sampleAt(d);
      for (const side of [-1, 1]) {
        const lx = p.x + p.rx * side * (hw + 2.35);
        const lz = p.z + p.rz * side * (hw + 2.35);
        // Keep Shell Gas Station forecourt & driveways 100% open!
        if (Math.hypot(lx - LA_GAS_STATION_POS.x, lz - LA_GAS_STATION_POS.z) < 31) continue;
        // Keep South Figueroa St hero intersection 100% clear of overlapping detour trees/poles!
        const hl = worldToHeroLocal(lx, lz);
        if (hl.lz > -40 && hl.lz < 1510 && Math.abs(hl.lx - routeCenterX(hl.lz)) < 26) continue;

        const idx = Math.floor(d / 22);
        if (idx % 3 === 0) ficusPositions.push([lx, lz]);
        else if (idx % 3 === 1) palmPositions.push([lx, lz]);
        else lampPositions.push([lx, lz, p.yaw, side]);
        if (idx % 4 === 2) hydrantPositions.push([p.x + p.rx * side * (hw + 0.9), p.z + p.rz * side * (hw + 0.9)]);
      }
    }
  };

  // 1. Reconstruct ALL 3 Detour Streets to Hero-Block Visual Fidelity along EXACT Curved OSM Centerlines!
  for (let si = 0; si < DETOUR_SEGMENTS.length; si++) {
    buildCurvedDetourStreet(DETOUR_SEGMENTS[si], si);
  }

  // 2. Build the ULTRA-FINE DRIVE-IN 3D SHELL GAS STATION right at (-526.5, 284.3)!
  buildUltraFineShellGasStation({ mats, gasTex, assets, streetGroup });

  // 3. Instanced Multi-Trunk Ficus Trees, 360° California Fan Palms, Cobra Streetlamps & Yellow Fire Hydrants!
  const dummy = new THREE.Object3D();

  if (ficusPositions.length) {
    const tParts = [];
    const mainT = new THREE.CylinderGeometry(0.18, 0.30, 2.7, 8); mainT.translate(0, 1.35, 0); tParts.push(mainT.toNonIndexed());
    for (const a of [0.35, 1.95, 3.55, 5.15]) {
      const b = new THREE.CylinderGeometry(0.06, 0.13, 2.35, 6);
      b.rotateZ(-0.42); b.rotateY(-a); b.translate(Math.cos(a) * 0.48, 3.35, Math.sin(a) * 0.48);
      tParts.push(b.toNonIndexed());
    }
    const trunkGeo = mergeGeometries(tParts, false); tParts.forEach((g) => g.dispose());
    const lParts = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3();
    [[0, 5.1, 0, 1.25], [1.35, 4.4, 0.75, 1.05], [-1.35, 4.45, 0.55, 1.05], [0.65, 4.3, -1.3, 1.02], [-0.85, 4.25, -1.2, 1.02], [0.1, 6.1, 0.65, 0.92]].forEach(([cx, cy, cz, s], idx) => {
      for (let k = 0; k < 2; k++) {
        const p = new THREE.PlaneGeometry(2.75, 2.75);
        e.set((idx % 3 - 1) * 0.25, k * 1.57 + idx * 0.52, (k - 0.5) * 0.22); q.setFromEuler(e); sc.set(s, s, s);
        m.compose(new THREE.Vector3(cx, cy, cz), q, sc); p.applyMatrix4(m); lParts.push(p);
      }
    });
    const leafGeo = mergeGeometries(lParts, false); lParts.forEach((g) => g.dispose());
    const fTrunks = new THREE.InstancedMesh(trunkGeo, matBark, ficusPositions.length);
    const fLeaves = new THREE.InstancedMesh(leafGeo, matLeaf, ficusPositions.length);
    fTrunks.castShadow = true; fLeaves.castShadow = true;
    ficusPositions.forEach(([x, z], i) => {
      dummy.position.set(x, 0.30, z); dummy.rotation.set(0, i * 1.1, 0); dummy.scale.setScalar(1.04 + (i % 3) * 0.06); dummy.updateMatrix();
      fTrunks.setMatrixAt(i, dummy.matrix); fLeaves.setMatrixAt(i, dummy.matrix);
    });
    streetGroup.add(fTrunks, fLeaves);
  }

  if (palmPositions.length) {
    const pTrunk = new THREE.CylinderGeometry(0.14, 0.24, 11.5, 8); pTrunk.translate(0, 5.75, 0);
    const frondParts = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), sc = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const p = new THREE.PlaneGeometry(2.65, 3.1); p.translate(0, 1.35, 0);
      e.set(i % 2 === 0 ? 0.62 : 1.08, a, 0, 'YXZ'); q.setFromEuler(e);
      m.compose(new THREE.Vector3(0, 11.15, 0), q, sc); p.applyMatrix4(m);
      frondParts.push(p);
    }
    const pFrond = mergeGeometries(frondParts, false); frondParts.forEach((g) => g.dispose());
    const tInst = new THREE.InstancedMesh(pTrunk, matPalmBark, palmPositions.length);
    const fInst = new THREE.InstancedMesh(pFrond, matPalmFrond, palmPositions.length);
    tInst.castShadow = true; fInst.castShadow = true;
    palmPositions.forEach(([x, z], i) => {
      dummy.position.set(x, 0.28, z); dummy.rotation.set(0, i * 0.85, 0); dummy.scale.setScalar(0.95 + (i % 3) * 0.08); dummy.updateMatrix();
      tInst.setMatrixAt(i, dummy.matrix); fInst.setMatrixAt(i, dummy.matrix);
    });
    streetGroup.add(tInst, fInst);
  }

  if (lampPositions.length) {
    const lpPole = new THREE.CylinderGeometry(0.075, 0.12, 8.2, 8); lpPole.translate(0, 4.1, 0);
    const lpArm = new THREE.CylinderGeometry(0.045, 0.065, 2.3, 7); lpArm.rotateZ(Math.PI / 2); lpArm.translate(-1.15, 8.05, 0);
    const lpHead = new THREE.BoxGeometry(0.58, 0.12, 0.24); lpHead.translate(-2.15, 7.98, 0);
    const lampGeo = mergeGeometries([lpPole.toNonIndexed(), lpArm.toNonIndexed(), lpHead.toNonIndexed()], false);
    lpPole.dispose(); lpArm.dispose(); lpHead.dispose();
    const lInst = new THREE.InstancedMesh(lampGeo, matGalvSteel, lampPositions.length);
    lInst.castShadow = true;
    lampPositions.forEach(([x, z, yaw, side], i) => {
      dummy.position.set(x, 0.28, z); dummy.rotation.set(0, yaw + (side === 1 ? Math.PI : 0), 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      lInst.setMatrixAt(i, dummy.matrix);
    });
    streetGroup.add(lInst);
  }

  if (hydrantPositions.length) {
    const hb = new THREE.CylinderGeometry(0.14, 0.17, 0.72, 8); hb.translate(0, 0.36, 0);
    const hc = new THREE.SphereGeometry(0.15, 8, 6); hc.translate(0, 0.72, 0);
    const hGeo = mergeGeometries([hb.toNonIndexed(), hc.toNonIndexed()], false);
    hb.dispose(); hc.dispose();
    const hInst = new THREE.InstancedMesh(hGeo, matYellowSafe, hydrantPositions.length);
    hInst.castShadow = true;
    hydrantPositions.forEach(([x, z], i) => {
      dummy.position.set(x, 0.30, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      hInst.setMatrixAt(i, dummy.matrix);
    });
    streetGroup.add(hInst);
  }

  // GPU Draw-Call Batching & Static Matrix Freezing for the entire Gas Detour district!
  batchStaticGroup(archGroup, { archSwappables });
  batchStaticGroup(streetGroup);

  function setAerialMode(isAerial) {
    streetGroup.visible = !isAerial;
    for (const item of archSwappables) item.mesh.material = isAerial ? resolveAerialMat(item.zone) : item.pbrMat;
  }

  return { group: root, colliders, setAerialMode };
}
