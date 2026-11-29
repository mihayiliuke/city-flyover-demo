import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createBrutalistConcretePBR,
  createSidewalkConcretePBR,
  createLAAsphaltPBR,
  createBonaventureGlassPBR,
  createCurtainWallGlassPBR,
  createWtcFacadePBR,
  createLALiveCladdingPBR,
  createParkingGaragePBR,
  createStorefrontPBR,
  createPalmFrondTex,
  createAdaYellowTex,
  createLASignTextures,
  createLAPavementMarkings,
} from './heroTextures.js';
import { createWorldUVBox, populateFigueroaCorridorLandmarks } from './laCorridorLandmarks.js';
import { batchStaticGroup } from './sceneOptimizer.js';

/**
 * COMPLETE 1.49 KM PHOTO-RECONSTRUCTED LOS ANGELES SOUTH FIGUEROA ST CORRIDOR
 * From W 4th/5th St (The Westin Bonaventure + Skybridge) -> W 6th -> Wilshire Grand ->
 * FIGat7th (W 7th) -> South Park (W 8th / W 9th) -> L.A. LIVE (Olympic / Chick Hearn Ct) ->
 * Crypto.com Arena (W Pico Blvd)!
 *
 * Engineered for BOTH ultra-fine close-up realism AND smooth 65-95+ FPS via InstancedMesh batching
 * for all repeating trees, palms, bike-lane dividers, bollards, fire hydrants, streetlamps & banners!
 */

export const LA_HERO_ORIGIN = { x: 281.6, z: -329.6 };
export const LA_HERO_UX = { x: 0.7803, z: 0.6254 };  // Local +X = East / Left side when driving SW down Figueroa
export const LA_HERO_UZ = { x: -0.6254, z: 0.7803 }; // Local +Z = SW down South Figueroa St
export const LA_HERO_YAW = Math.atan2(-0.6254, 0.7803);

// Exact piecewise South Figueroa Street centerline (lx vs lz) matching la_dtla.json route[1..59]!
const FIGUEROA_CENTERLINE = [
  [-60, 0.0],
  [0, 0.0],
  [202, 0.0],
  [313, 1.5],
  [409, 1.9],
  [611, 5.4],
  [852, 12.5],
  [1029, 17.2],
  [1211, 13.9],
  [1474, 20.4],
  [1540, 22.0],
  [1640, 24.8],
];

export function routeCenterX(lz) {
  if (lz <= FIGUEROA_CENTERLINE[0][0]) return FIGUEROA_CENTERLINE[0][1];
  for (let i = 0; i < FIGUEROA_CENTERLINE.length - 1; i++) {
    const [z0, x0] = FIGUEROA_CENTERLINE[i];
    const [z1, x1] = FIGUEROA_CENTERLINE[i + 1];
    if (lz <= z1) {
      const f = (lz - z0) / (z1 - z0);
      return x0 + (x1 - x0) * f;
    }
  }
  return FIGUEROA_CENTERLINE[FIGUEROA_CENTERLINE.length - 1][1];
}

export function worldToHeroLocal(wx, wz) {
  const dx = wx - LA_HERO_ORIGIN.x;
  const dz = wz - LA_HERO_ORIGIN.z;
  return {
    lx: dx * LA_HERO_UX.x + dz * LA_HERO_UX.z,
    lz: dx * LA_HERO_UZ.x + dz * LA_HERO_UZ.z,
  };
}

export function heroLocalToWorld(lx, lz) {
  return [
    LA_HERO_ORIGIN.x + lx * LA_HERO_UX.x + lz * LA_HERO_UZ.x,
    LA_HERO_ORIGIN.z + lx * LA_HERO_UX.z + lz * LA_HERO_UZ.z,
  ];
}

/**
 * Checks whether a world (wx, wz) point falls inside the 1.56 km photo-reconstructed South Figueroa corridor
 * (used to suppress overlapping generic buildings/lamps/trees so ZERO z-fighting occurs!).
 */
export function isInsideLAHeroBlock(wx, wz, halfWidth = 64) {
  const { lx, lz } = worldToHeroLocal(wx, wz);
  if (lz < -52 || lz > 1815) return false;
  const dx = lx - routeCenterX(lz);
  // Wide footprint covering L.A. LIVE West Campus, Crypto.com Arena & LA Convention Center (West & South Halls)
  // so old generic OSM stubs never poke through our photo-reconstructed sports & convention district!
  if (lz >= 1095 && lz <= 1815 && dx < 0 && dx > -395) return true;
  // Also cover the newly built South Park corridor east of Figueroa (12th St -> Pico -> Venice, between Figueroa & Flower)!
  if (lz >= 1462 && lz <= 1795 && dx > 0 && dx < 126) return true;
  if (lz > 1525) return false;
  return Math.abs(dx) < halfWidth;
}

/**
 * Returns the real-time Downtown Los Angeles district label for the HUD as you drive down Figueroa St!
 */
export function getCorridorDistrictName(wx, wz) {
  const { lx, lz } = worldToHeroLocal(wx, wz);
  if (lz < -48 || lz > 1515 || Math.abs(lx - routeCenterX(lz)) > 55) return null;
  if (lz < 110) return 'LA HERO · WESTIN BONAVENTURE';
  if (lz < 205) return 'LA HERO · CITY NATIONAL PLAZA';
  if (lz < 312) return 'LA HERO · FIGUEROA AT WILSHIRE';
  if (lz < 412) return 'LA HERO · WILSHIRE GRAND';
  if (lz < 612) return 'LA HERO · FIGat7th · W 7TH ST';
  if (lz < 854) return 'LA HERO · SOUTH PARK · W 8TH ST';
  if (lz < 1030) return 'LA HERO · METROPOLIS · OLYMPIC';
  if (lz < 1212) return 'LA HERO · L.A. LIVE · CIRCA';
  return 'LA HERO · CRYPTO.COM ARENA';
}

/**
 * Builds a realistic galvanized-steel Los Angeles Traffic Signal Mast-Arm Assembly
 */
function buildLATrafficSignal({
  galvMat, signalBodyMat, redLedMat, greenLedMat, amberOffMat,
  bladeTex, oneWayTex, noRightTurnTex, isGreen = true, armLen = 8.4,
}) {
  const grp = new THREE.Group();
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.14, 10), galvMat);
  basePlate.position.y = 0.07;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 7.6, 10), galvMat);
  pole.position.y = 3.8;
  pole.castShadow = true;
  grp.add(basePlate, pole);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.105, armLen, 9), galvMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(armLen * 0.5, 6.75, 0);
  arm.castShadow = true;
  grp.add(arm);

  const lensGeo = new THREE.CircleGeometry(0.115, 12);
  const addSignalHead = (x, y, z) => {
    const sh = new THREE.Group();
    sh.position.set(x, y, z);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.10, 0.30), signalBodyMat);
    const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.22, 0.03), signalBodyMat);
    backplate.position.z = -0.15;
    sh.add(housing, backplate);
    const topL = new THREE.Mesh(lensGeo, isGreen ? amberOffMat : redLedMat); topL.position.set(0, 0.32, 0.155);
    const midL = new THREE.Mesh(lensGeo, amberOffMat); midL.position.set(0, 0.0, 0.155);
    const botL = new THREE.Mesh(lensGeo, isGreen ? greenLedMat : amberOffMat); botL.position.set(0, -0.32, 0.155);
    sh.add(topL, midL, botL);
    grp.add(sh);
  };
  addSignalHead(0.34, 3.35, 0);
  addSignalHead(armLen * 0.48, 6.22, 0);
  addSignalHead(armLen * 0.84, 6.22, 0);

  const pedBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.26), signalBodyMat);
  pedBox.position.set(-0.24, 2.55, 0.12);
  const pedHand = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.22), isGreen ? greenLedMat : redLedMat);
  pedHand.position.set(-0.24, 2.55, 0.255);
  grp.add(pedBox, pedHand);

  if (bladeTex) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.46, 0.04), new THREE.MeshStandardMaterial({ map: bladeTex, roughness: 0.36, metalness: 0.12 }));
    blade.position.set(0.35, 4.72, 0.18);
    grp.add(blade);
  }
  if (noRightTurnTex) {
    const nrt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.03), new THREE.MeshStandardMaterial({ map: noRightTurnTex, roughness: 0.35 }));
    nrt.position.set(0.35, 4.10, 0.18);
    grp.add(nrt);
  }
  if (oneWayTex) {
    const ow = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.50, 0.035), new THREE.MeshStandardMaterial({ map: oneWayTex, roughness: 0.32 }));
    ow.position.set(armLen * 0.28, 6.75, 0.14);
    grp.add(ow);
  }
  return grp;
}

/**
 * Builds a sleek, realistic LA Metro Rapid Transit Bus (white & signature LA Metro orange livery,
 * dark tinted passenger windows, glowing LED route header, headlights & taillights) that cruises down Figueroa St!
 */
function buildLAMetroBus(matDarkSteel, matWarmSoffit) {
  const bus = new THREE.Group();
  const matWhite = new THREE.MeshPhysicalMaterial({ color: 0xebeef2, roughness: 0.28, metalness: 0.12, clearcoat: 0.8 });
  const matMetroOrange = new THREE.MeshPhysicalMaterial({ color: 0xe8611a, roughness: 0.26, metalness: 0.14, clearcoat: 0.85 });
  const matGlass = new THREE.MeshPhysicalMaterial({ color: 0x16222c, roughness: 0.08, metalness: 0.72, clearcoat: 1.0 });
  const matTire = new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.9 });
  const matTail = new THREE.MeshBasicMaterial({ color: 0xff2820 });

  // Main chassis + LA Metro orange lower skirt & roof stripe
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.55, 2.75, 12.4), matWhite);
  body.position.y = 1.72;
  body.castShadow = true;
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.78, 12.44), matMetroOrange);
  skirt.position.y = 0.76;
  const roofPod = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 9.6), matWhite);
  roofPod.position.y = 3.22;
  const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.60, 1.15, 11.4), matGlass);
  winBand.position.y = 2.05;
  const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.55, 0.12), matGlass);
  frontGlass.position.set(0, 1.88, 6.2);
  // Glowing amber LED destination sign "720 RAPID"
  const ledHeader = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.28), new THREE.MeshBasicMaterial({ color: 0xffb020 }));
  ledHeader.position.set(0, 2.86, 6.24);
  bus.add(body, skirt, roofPod, winBand, frontGlass, ledHeader);

  // Detailed Spoked Alloy Wheels (visibly spinning as the LA Metro Rapid Bus rolls!) + headlights + taillights
  const matRim = new THREE.MeshStandardMaterial({ color: 0xc2cbd4, roughness: 0.28, metalness: 0.85 });
  const matHub = new THREE.MeshStandardMaterial({ color: 0x262b33, roughness: 0.5, metalness: 0.65 });
  const tireGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 18);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.34, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const spokeGeo = new THREE.BoxGeometry(0.355, 0.46, 0.065);
  const hubGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.37, 10);
  hubGeo.rotateZ(Math.PI / 2);

  const busWheels = [];
  for (const wx of [-1.24, 1.24]) {
    for (const wz of [-3.8, 3.6]) {
      const wGrp = new THREE.Group();
      wGrp.position.set(wx, 0.48, wz);
      const tire = new THREE.Mesh(tireGeo, matTire);
      const rim = new THREE.Mesh(rimGeo, matRim);
      const sp1 = new THREE.Mesh(spokeGeo, matHub);
      const sp2 = new THREE.Mesh(spokeGeo, matHub); sp2.rotation.x = Math.PI / 3;
      const sp3 = new THREE.Mesh(spokeGeo, matHub); sp3.rotation.x = (2 * Math.PI) / 3;
      const hub = new THREE.Mesh(hubGeo, matHub);
      wGrp.add(tire, rim, sp1, sp2, sp3, hub);
      bus.add(wGrp);
      busWheels.push(wGrp);
    }
  }
  bus.userData.wheels = busWheels;
  for (const lx of [-0.92, 0.92]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.08), matWarmSoffit);
    hl.position.set(lx, 0.86, 6.22);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), matTail);
    tl.position.set(lx, 0.92, -6.22);
    bus.add(hl, tl);
  }
  return bus;
}

/**
 * Creates batched merged geometries for high-detail InstancedMesh multi-trunk Ficus trees & California Fan Palms!
 */
function createFicusTemplates() {
  const trunkParts = [];
  const mainT = new THREE.CylinderGeometry(0.18, 0.30, 2.7, 8);
  mainT.translate(0, 1.35, 0);
  trunkParts.push(mainT.toNonIndexed());
  const angles = [0.35, 1.95, 3.55, 5.15];
  for (const a of angles) {
    const b = new THREE.CylinderGeometry(0.06, 0.13, 2.35, 6);
    b.rotateZ(-0.42);
    b.rotateY(-a);
    b.translate(Math.cos(a) * 0.48, 3.35, Math.sin(a) * 0.48);
    trunkParts.push(b.toNonIndexed());
  }
  const trunkGeo = mergeGeometries(trunkParts, false);
  trunkParts.forEach((g) => g.dispose());

  // Dense multi-layered mushroom Ficus crown (14 crossed organic alpha-tested foliage planes!)
  const leafParts = [];
  const clusters = [
    [0, 5.1, 0, 1.25], [1.35, 4.4, 0.75, 1.05], [-1.35, 4.45, 0.55, 1.05],
    [0.65, 4.3, -1.3, 1.02], [-0.85, 4.25, -1.2, 1.02], [1.4, 5.4, -0.4, 0.94],
    [-1.4, 5.4, -0.35, 0.94], [0.1, 6.1, 0.65, 0.92], [-0.15, 6.1, -0.65, 0.92],
  ];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  clusters.forEach(([cx, cy, cz, s], idx) => {
    for (let k = 0; k < 2; k++) {
      const p = new THREE.PlaneGeometry(2.75, 2.75);
      e.set((idx % 3 - 1) * 0.25, k * 1.57 + idx * 0.52, (k - 0.5) * 0.22);
      q.setFromEuler(e);
      sc.set(s, s, s);
      m.compose(new THREE.Vector3(cx, cy, cz), q, sc);
      p.applyMatrix4(m);
      leafParts.push(p);
    }
  });
  const leafGeo = mergeGeometries(leafParts, false);
  leafParts.forEach((g) => g.dispose());
  return { trunkGeo, leafGeo };
}

function createPalmTemplates() {
  // Slender ringed tall California Mexican Fan Palm trunk (11.5m tall!)
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 11.5, 8);
  trunkGeo.translate(0, 5.75, 0);

  // Radial 360-degree arching starburst crown of 14 fan-palm fronds at the summit!
  const frondParts = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler(0, 0, 0, 'YXZ'); // Spin around Y first, then tilt outward cleanly!
  const sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const tilt = i % 2 === 0 ? 0.62 : 1.08;
    const p = new THREE.PlaneGeometry(2.65, 3.1);
    p.translate(0, 1.35, 0);
    e.set(tilt, a, 0, 'YXZ');
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(0, 11.15, 0), q, sc);
    p.applyMatrix4(m);
    frondParts.push(p);
  }
  const frondGeo = mergeGeometries(frondParts, false);
  frondParts.forEach((g) => g.dispose());
  return { trunkGeo, frondGeo };
}

/**
 * Builds the ENTIRE 1.49 km Photo-Reconstructed South Figueroa Corridor (Los Angeles)
 */
export function buildLAFigueroaHeroBlock(assets, aerialWhiteMat) {
  const root = new THREE.Group();
  root.position.set(LA_HERO_ORIGIN.x, 0, LA_HERO_ORIGIN.z);
  root.rotation.y = LA_HERO_YAW;

  const archGroup = new THREE.Group();
  const streetGroup = new THREE.Group();
  root.add(archGroup, streetGroup);

  const archSwappables = [];
  const resolveAerialMat = (zone) => {
    if ((zone === 'office' || zone === 'urban') && aerialWhiteMat?.officeFrosted) {
      return aerialWhiteMat.officeFrosted;
    }
    return (aerialWhiteMat && aerialWhiteMat[zone]) || aerialWhiteMat?.office || aerialWhiteMat;
  };
  const regArch = (mesh, zone = 'office') => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    archSwappables.push({ mesh, pbrMat: mesh.material, zone });
    archGroup.add(mesh);
    return mesh;
  };

  // =========================================================================
  // 1. SHARED ULTRA-FINE PBR MATERIAL LIBRARY (generated ONCE for all 1.49 km!)
  // =========================================================================
  const concLight = createBrutalistConcretePBR({ baseRgb: [184, 181, 174], panelCols: 4, panelRows: 3, seed: 101 });
  const concMed = createBrutalistConcretePBR({ baseRgb: [152, 150, 145], panelCols: 4, panelRows: 3, seed: 109 });
  const concDark = createBrutalistConcretePBR({ baseRgb: [56, 58, 63], panelCols: 3, panelRows: 3, seed: 117 });
  const sidewalkPBR = createSidewalkConcretePBR({ repeatX: 1, repeatY: 1 });
  const asphaltSegPBR = createLAAsphaltPBR({ repeatX: 1, repeatY: 11 });
  const asphaltCrossPBR = createLAAsphaltPBR({ repeatX: 1, repeatY: 5 });
  const bonaventureGlassPBR = createBonaventureGlassPBR({ repeatX: 10, repeatY: 8 });
  const mirrorBluePBR = createCurtainWallGlassPBR({ tint: 'silver_blue', repeatX: 1, repeatY: 1, seed: 418 });
  const emeraldGlassPBR = createCurtainWallGlassPBR({ tint: 'emerald', repeatX: 1, repeatY: 1, seed: 432 });
  const wtcFacadePBR = createWtcFacadePBR({ repeatX: 1, repeatY: 1, seed: 505 });
  const graniteDarkPBR = createWtcFacadePBR({ stoneRgb: [54, 58, 64], finRgb: [44, 48, 54], windowStyle: 'dark', seed: 520 });
  const whiteBandPBR = createWtcFacadePBR({ stoneRgb: [228, 229, 226], finRgb: [218, 220, 218], windowStyle: 'blue', seed: 535 });
  const silverMetalPBR = createLALiveCladdingPBR({ dark: false });
  const charcoalMetalPBR = createLALiveCladdingPBR({ dark: true });
  const parkingGaragePBR = createParkingGaragePBR();
  const storeWarmPBR = createStorefrontPBR({ warmTint: 1 });
  const storeCoolPBR = createStorefrontPBR({ warmTint: 0 });
  const palmFrondTex = createPalmFrondTex();
  const adaYellowTex = createAdaYellowTex();
  const signs = createLASignTextures();
  const paveMarks = createLAPavementMarkings();

  const matConcLight = new THREE.MeshStandardMaterial({ map: concLight.map, bumpMap: concLight.bumpMap, bumpScale: 0.08, roughnessMap: concLight.roughnessMap, roughness: 0.88, metalness: 0.04 });
  const matConcMed = new THREE.MeshStandardMaterial({ map: concMed.map, bumpMap: concMed.bumpMap, bumpScale: 0.09, roughnessMap: concMed.roughnessMap, roughness: 0.90, metalness: 0.04 });
  const matConcDark = new THREE.MeshStandardMaterial({ map: concDark.map, bumpMap: concDark.bumpMap, bumpScale: 0.07, roughnessMap: concDark.roughnessMap, roughness: 0.84, metalness: 0.08 });
  const matSidewalk = new THREE.MeshStandardMaterial({ map: sidewalkPBR.map, bumpMap: sidewalkPBR.bumpMap, bumpScale: 0.04, roughness: 0.86, metalness: 0.03 });
  const matRedCurb = new THREE.MeshStandardMaterial({ color: 0xb52424, roughness: 0.72, metalness: 0.05 });
  const matBikeGreen = new THREE.MeshStandardMaterial({ color: 0x267950, roughness: 0.82, metalness: 0.02 });
  const matBusRed = new THREE.MeshStandardMaterial({ color: 0x9e342d, roughness: 0.82, metalness: 0.02 });
  const matBusStencil = new THREE.MeshStandardMaterial({
    map: signs.busOnlyStencil, transparent: true, opacity: 0.94, roughness: 0.78, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const makeRoadDecalMat = (tex, op = 0.94) => new THREE.MeshStandardMaterial({
    map: tex, transparent: true, opacity: op, roughness: 0.78, metalness: 0.02, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const matArrowStr = makeRoadDecalMat(paveMarks.arrowStraight);
  const matArrowLeft = makeRoadDecalMat(paveMarks.arrowLeft);
  const matArrowRight = makeRoadDecalMat(paveMarks.arrowRight);
  const matArrowStrRight = makeRoadDecalMat(paveMarks.arrowStraightRight);
  const matArrowStrLeft = makeRoadDecalMat(paveMarks.arrowStraightLeft);
  const matTextOnly = makeRoadDecalMat(paveMarks.textOnly);
  const matTextStop = makeRoadDecalMat(paveMarks.textStop);
  const matTextKeepClear = makeRoadDecalMat(paveMarks.textKeepClear);
  const matBikeStencil = makeRoadDecalMat(paveMarks.bikeLaneStencil, 0.96);
  const matLoopCut = makeRoadDecalMat(paveMarks.loopCut, 0.88);
  const matManhole = new THREE.MeshStandardMaterial({
    map: paveMarks.manhole, transparent: true, roughness: 0.56, metalness: 0.62, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const matStormDrain = new THREE.MeshStandardMaterial({
    map: paveMarks.stormDrain, roughness: 0.52, metalness: 0.58,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const addRoadDecal = (mat, w, l, x, z, rotY, y = 0.161) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
    m.rotation.order = 'YXZ';
    m.rotation.y = rotY;
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    streetGroup.add(m);
    return m;
  };
  const matAsphaltSeg = new THREE.MeshStandardMaterial({
    map: asphaltSegPBR.map, bumpMap: asphaltSegPBR.bumpMap, bumpScale: 0.04,
    roughnessMap: asphaltSegPBR.roughnessMap, roughness: 0.92, metalness: 0.02,
    color: 0xe6e4de, envMapIntensity: 0.18,
  });
  const matAsphaltCross = new THREE.MeshStandardMaterial({
    map: asphaltCrossPBR.map, bumpMap: asphaltCrossPBR.bumpMap, bumpScale: 0.04,
    roughnessMap: asphaltCrossPBR.roughnessMap, roughness: 0.92, metalness: 0.02,
    color: 0xe6e4de, envMapIntensity: 0.18,
  });

  const matBonaventureGlass = new THREE.MeshStandardMaterial({ map: bonaventureGlassPBR.map, roughnessMap: bonaventureGlassPBR.roughnessMap, metalnessMap: bonaventureGlassPBR.metalnessMap, bumpMap: bonaventureGlassPBR.bumpMap, bumpScale: 0.05, color: 0xe6ddd0, metalness: 0.68, roughness: 0.17, envMapIntensity: 1.15 });
  const matMirrorBlue = new THREE.MeshStandardMaterial({ map: mirrorBluePBR.map, roughnessMap: mirrorBluePBR.roughnessMap, metalnessMap: mirrorBluePBR.metalnessMap, bumpMap: mirrorBluePBR.bumpMap, bumpScale: 0.05, color: 0xdcebf7, metalness: 0.64, roughness: 0.16, envMapIntensity: 1.15 });
  const matEmeraldGlass = new THREE.MeshStandardMaterial({ map: emeraldGlassPBR.map, roughnessMap: emeraldGlassPBR.roughnessMap, metalnessMap: emeraldGlassPBR.metalnessMap, bumpMap: emeraldGlassPBR.bumpMap, bumpScale: 0.05, color: 0xc8e4df, metalness: 0.62, roughness: 0.16, envMapIntensity: 1.10 });
  const matWtcFacade = new THREE.MeshStandardMaterial({ map: wtcFacadePBR.map, bumpMap: wtcFacadePBR.bumpMap, bumpScale: 0.09, roughnessMap: wtcFacadePBR.roughnessMap, roughness: 0.72, metalness: 0.18 });
  const matGraniteDark = new THREE.MeshStandardMaterial({ map: graniteDarkPBR.map, bumpMap: graniteDarkPBR.bumpMap, bumpScale: 0.08, roughnessMap: graniteDarkPBR.roughnessMap, roughness: 0.56, metalness: 0.28 });
  const matWhiteBand = new THREE.MeshStandardMaterial({ map: whiteBandPBR.map, bumpMap: whiteBandPBR.bumpMap, bumpScale: 0.08, roughnessMap: whiteBandPBR.roughnessMap, roughness: 0.62, metalness: 0.22 });
  const matSilverMetal = new THREE.MeshStandardMaterial({ map: silverMetalPBR.map, bumpMap: silverMetalPBR.bumpMap, bumpScale: 0.04, roughness: 0.36, metalness: 0.68 });
  const matCharcoalMetal = new THREE.MeshStandardMaterial({ map: charcoalMetalPBR.map, bumpMap: charcoalMetalPBR.bumpMap, bumpScale: 0.04, roughness: 0.52, metalness: 0.45 });
  const matParkingGarage = new THREE.MeshStandardMaterial({ map: parkingGaragePBR.map, bumpMap: parkingGaragePBR.bumpMap, bumpScale: 0.10, roughness: 0.86, metalness: 0.08 });
  const matTerracotta = new THREE.MeshStandardMaterial({ map: concLight.map, bumpMap: concLight.bumpMap, bumpScale: 0.06, color: 0xcf8454, roughness: 0.78, metalness: 0.04 });
  const matStoreWarm = new THREE.MeshStandardMaterial({ map: storeWarmPBR.map, roughnessMap: storeWarmPBR.roughnessMap, roughness: 0.45, metalness: 0.35 });
  const matStoreCool = new THREE.MeshStandardMaterial({ map: storeCoolPBR.map, roughnessMap: storeCoolPBR.roughnessMap, roughness: 0.42, metalness: 0.42 });

  const matDarkBronze = new THREE.MeshStandardMaterial({ color: 0x2d2925, roughness: 0.36, metalness: 0.78 });
  const matRedPylon = new THREE.MeshStandardMaterial({ color: 0xc8221a, roughness: 0.24, metalness: 0.20 });
  const matRedAccent = new THREE.MeshStandardMaterial({ color: 0xbf2c26, roughness: 0.42, metalness: 0.18 });
  const matGalvSteel = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.36, metalness: 0.82 });
  const matDarkSteel = new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.44, metalness: 0.72 });
  const matWarmSoffit = new THREE.MeshBasicMaterial({ color: 0xffefc9 });
  const matGlowCyan = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const matGlowGold = new THREE.MeshStandardMaterial({ color: 0xb89652, roughness: 0.32, metalness: 0.82 });
  const matRoadPaint = new THREE.MeshStandardMaterial({ color: 0xe6eaef, roughness: 0.78, metalness: 0.02 });
  const matYellowPaint = new THREE.MeshStandardMaterial({ color: 0xe4b83a, roughness: 0.78, metalness: 0.02 });
  const matBark = new THREE.MeshStandardMaterial({ color: 0x564d44, roughness: 0.94, metalness: 0.02 });
  const matPalmBark = new THREE.MeshStandardMaterial({ color: 0x766c62, roughness: 0.94 });
  const matLeaf = new THREE.MeshStandardMaterial({ map: assets.textures.leafTex, alphaTest: 0.36, side: THREE.DoubleSide, color: 0x8ea878, roughness: 0.72, metalness: 0.02 });
  const matPalmFrond = new THREE.MeshStandardMaterial({ map: palmFrondTex, alphaTest: 0.35, side: THREE.DoubleSide, color: 0x9ab878, roughness: 0.68 });
  const matLedLaLive = new THREE.MeshBasicMaterial({ map: signs.ledLaLive });
  const matLedCirca = new THREE.MeshBasicMaterial({ map: signs.ledCirca });
  const matLedArena = new THREE.MeshBasicMaterial({ map: signs.ledArena });
  const adaMat = new THREE.MeshStandardMaterial({ map: adaYellowTex, roughness: 0.65, metalness: 0.05 });

  // World-space collider registry for all buildings along the 1.49 km corridor
  const colliders = [];
  const addCollider = (x0, x1, z0, z1) => {
    const poly = [
      heroLocalToWorld(x0, z0),
      heroLocalToWorld(x1, z0),
      heroLocalToWorld(x1, z1),
      heroLocalToWorld(x0, z1),
    ];
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (const [px, pz] of poly) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    colliders.push({ minX, maxX, minZ, maxZ, poly });
  };

  // =========================================================================
  // 2. FULL 1.56 KM ROUTE-FOLLOWING ROADWAY DECK, CROSS STREETS, SIDEWALKS,
  //    BUS-ONLY RED LANE, PROTECTED GREEN BIKE LANE & MARKINGS!
  // =========================================================================
  const INTERSECTIONS = [
    { z: 0,    blade: signs.figueroaBlade, crossBlade: signs.fifthBlade,   green: false, isStart: true },
    { z: 108,  blade: signs.fifthBlade,    crossBlade: signs.figueroaBlade, green: true },
    { z: 202,  blade: signs.sixthBlade,    crossBlade: signs.figueroaBlade, green: true },
    { z: 313,  blade: signs.wilshireBlade, crossBlade: signs.figueroaBlade, green: true },
    { z: 409,  blade: signs.seventhBlade,  crossBlade: signs.figueroaBlade, green: true },
    { z: 611,  blade: signs.eighthBlade,   crossBlade: signs.figueroaBlade, green: true },
    { z: 852,  blade: signs.ninthBlade,    crossBlade: signs.figueroaBlade, green: true },
    { z: 1029, blade: signs.olympicBlade,  crossBlade: signs.figueroaBlade, green: true },
    { z: 1211, blade: signs.eleventhBlade, crossBlade: signs.figueroaBlade, green: true },
    { z: 1474, blade: signs.picoBlade,     crossBlade: signs.figueroaBlade, green: true },
  ];

  // Batched geometry arrays for crisp road paint & red curbs (1 draw call each across all 1.5 km!)
  const whitePaintPos = [];
  const yellowPaintPos = [];
  const pushQuadXZ = (arr, x, z, w, l, y = 0.158, rotY = 0) => {
    const c = Math.cos(rotY), s = Math.sin(rotY);
    const hw = w * 0.5, hl = l * 0.5;
    const pts = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([px, pz]) => [x + px * c + pz * s, y, z - px * s + pz * c]);
    arr.push(...pts[0], ...pts[2], ...pts[1], ...pts[0], ...pts[3], ...pts[2]);
  };

  // Helper: exact local road angle at any lz along South Figueroa St
  const routeAngleAt = (lz) => Math.atan2(routeCenterX(lz + 4) - routeCenterX(lz - 4), 8);

  // Continuous piecewise South Figueroa St road deck following exact routeCenterX(lz) from -40m to +1638m (W Pico Blvd)!
  const roadZBreaks = [-40, 0, 108, 202, 313, 409, 611, 852, 1029, 1211, 1474, 1638];
  for (let i = 0; i < roadZBreaks.length - 1; i++) {
    const z0 = roadZBreaks[i];
    const z1 = roadZBreaks[i + 1];
    const x0 = routeCenterX(z0);
    const x1 = routeCenterX(z1);
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const segAngle = Math.atan2(dx, dz);
    const cosA = Math.cos(segAngle), sinA = Math.sin(segAngle);
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5;

    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(16.6, len + 1.4), matAsphaltSeg);
    rMesh.rotation.order = 'YXZ';
    rMesh.rotation.y = segAngle;
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(mx, 0.145, mz);
    rMesh.receiveShadow = true;
    streetGroup.add(rMesh);

    // 5-lane one-way dashed white lane dividers + solid curb lines strictly aligned to segAngle!
    const zMin = z0 + (i === 0 ? 4 : 11);
    const zMax = z1 - 11;
    if (zMax > zMin) {
      const stripLen = Math.hypot(routeCenterX(zMax) - routeCenterX(zMin), zMax - zMin);
      const midZ = (zMin + zMax) * 0.5;
      const midX = routeCenterX(midZ);
      for (const laneOff of [-3.65, -0.85, 1.95, 4.75]) {
        for (let z = zMin; z < zMax; z += 7.8) {
          pushQuadXZ(whitePaintPos, routeCenterX(z) + laneOff * cosA, z - laneOff * sinA, 0.13, 3.2, 0.158, segAngle);
        }
      }
      pushQuadXZ(whitePaintPos, midX - 8.05 * cosA, midZ + 8.05 * sinA, 0.13, stripLen, 0.158, segAngle);
      pushQuadXZ(whitePaintPos, midX + 7.75 * cosA, midZ - 7.75 * sinA, 0.13, stripLen, 0.158, segAngle);

      // Authentic LA Red "BUS ONLY" Lane + Double Solid White Buffer Stripes (exact ref_wilshire_7th.jpg!)
      if (z0 >= 202 && z1 <= 1029) {
        const busOff = -5.12;
        const busStrip = new THREE.Mesh(new THREE.PlaneGeometry(2.55, stripLen), matBusRed);
        busStrip.rotation.order = 'YXZ';
        busStrip.rotation.y = segAngle;
        busStrip.rotation.x = -Math.PI / 2;
        busStrip.position.set(midX + busOff * cosA, 0.151, midZ - busOff * sinA);
        busStrip.receiveShadow = true;
        streetGroup.add(busStrip);

        // Twin solid white thermoplastic lines bordering BOTH edges of the red BUS ONLY lane (exact ref_wilshire_7th.jpg!)
        pushQuadXZ(whitePaintPos, midX - 3.74 * cosA, midZ + 3.74 * sinA, 0.15, stripLen, 0.159, segAngle);
        pushQuadXZ(whitePaintPos, midX - 6.46 * cosA, midZ + 6.46 * sinA, 0.15, stripLen, 0.159, segAngle);

        // Crisp white "BUS ONLY" stencils repeated every ~72m along the red transit lane (readable southbound!)
        for (let stZ = zMin + 24; stZ < zMax - 18; stZ += 72) {
          addRoadDecal(matBusStencil, 2.2, 4.1, routeCenterX(stZ) + busOff * cosA, stZ - busOff * sinA, segAngle + Math.PI, 0.157);
        }
      }

      // Authentic LA Protected Green Bike Lane along the West curb + White MUTCD Cyclist+Arrow Stencils (exact ref_wilshire_7th.jpg!)
      if (z0 >= 202 && z1 <= 852) {
        const bikeOff = -7.35;
        const bikeStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.35, stripLen), matBikeGreen);
        bikeStrip.rotation.order = 'YXZ';
        bikeStrip.rotation.y = segAngle;
        bikeStrip.rotation.x = -Math.PI / 2;
        bikeStrip.position.set(midX + bikeOff * cosA, 0.153, midZ - bikeOff * sinA);
        bikeStrip.receiveShadow = true;
        streetGroup.add(bikeStrip);

        // Crisp white MUTCD Bicycle + Forward Arrow ("🚲 ↑ BIKE LANE") painted every 56m on the green strip!
        for (let bkZ = zMin + 18; bkZ < zMax - 14; bkZ += 56) {
          addRoadDecal(matBikeStencil, 1.12, 3.0, routeCenterX(bkZ) + bikeOff * cosA, bkZ - bikeOff * sinA, segAngle + Math.PI, 0.160);
        }
      }

      // Authentic LA East Curbside Parking Stall White 'T'-Ticks (exact ref_olympic_la_live.jpg!)
      for (let pkZ = zMin + 14; pkZ < zMax - 14; pkZ += 6.8) {
        // Skip open garage driveway aprons
        if ((pkZ > 244 && pkZ < 286) || (pkZ > 1050 && pkZ < 1082) || (pkZ > 1126 && pkZ < 1168)) continue;
        const px = routeCenterX(pkZ);
        pushQuadXZ(whitePaintPos, px + 6.95 * cosA, pkZ - 6.95 * sinA, 1.25, 0.11, 0.158, segAngle);
        pushQuadXZ(whitePaintPos, px + 6.32 * cosA, pkZ - 6.32 * sinA, 0.11, 0.65, 0.158, segAngle);
      }
    }

    // Continuous Raised Scored-Concrete Sidewalks ROTATED TO EXACT segAngle so they NEVER slice into BUS ONLY / Bike lanes!
    // Also trimmed cleanly at diagonal cross-street intersections (W 7th W, W 8th Pl W, W 9th E, JMW W, W Olympic E/W, W 12th E)!
    for (const side of [-1, 1]) {
      let swZ0 = i === 0 ? -42 : z0 + 8.5;
      let swZ1 = i === roadZBreaks.length - 2 ? 1626 : z1 - 8.5;
      if (side === -1 && z0 === 108) swZ1 = 188;      // W 6th St West diagonal
      if (side === -1 && z0 === 409) swZ0 = 432;      // W 7th St West diagonal
      if (side ===  1 && z0 === 611) swZ1 = 804;      // W 9th St East diagonal
      if (side === -1 && z0 === 852) swZ0 = 878;      // James M Wood Blvd West diagonal
      if (side ===  1 && z0 === 852) swZ1 = 1006;     // W Olympic Blvd East diagonal
      if (side === -1 && z0 === 1029) swZ0 = 1062;    // W Olympic Blvd West diagonal
      if (side ===  1 && z0 === 1211) swZ1 = 1428;    // W 12th St East diagonal

      // Split sidewalks cleanly around cross streets AND our 4 Drive-In Parking Garage driveway aprons!
      let subRanges = [[swZ0, swZ1]];
      const cutHole = (h0, h1) => {
        const next = [];
        for (const [a, b] of subRanges) {
          if (h1 <= a || h0 >= b) next.push([a, b]);
          else {
            if (h0 > a + 4) next.push([a, h0]);
            if (h1 < b - 4) next.push([h1, b]);
          }
        }
        subRanges = next;
      };
      if (side === -1 && z0 === 611) cutHole(759, 776);      // West 8th Place
      if (side ===  1 && z0 === 202) cutHole(247, 283);      // Garage #3 (Figueroa at Wilshire, $10/hr)
      if (side === -1 && z0 === 852) cutHole(909, 945);      // Garage #2 (Oceanwide Garage, $26/hr)
      if (side ===  1 && z0 === 1029) {
        cutHole(1053, 1079);                                 // Garage #4 (Olympic Lot FULL)
        cutHole(1129, 1165);                                 // Garage #5 (L.A. LIVE Garage, $14/hr)
      }
      if (side === -1 && z0 === 1211) cutHole(1420, 1456);   // Garage #6 (Crypto.com Arena Underground P1!)

      for (const [rz0, rz1] of subRanges) {
        if (rz1 <= rz0 + 6) continue;
        const swLen = Math.hypot(routeCenterX(rz1) - routeCenterX(rz0), rz1 - rz0);
        const swMidZ = (rz0 + rz1) * 0.5;
        const swCx = routeCenterX(swMidZ);
        const swW = 54;
        const lat = side * (8.25 + swW * 0.5);
        const swMesh = new THREE.Mesh(createWorldUVBox(swW, 0.18, swLen, 5.2), matSidewalk);
        swMesh.position.set(swCx + lat * cosA, 0.22, swMidZ - lat * sinA);
        swMesh.rotation.y = segAngle;
        swMesh.receiveShadow = true;
        swMesh.castShadow = false;
        streetGroup.add(swMesh);

        // Red NO PARKING fire-zone curb segments rotated cleanly to segAngle!
        for (const cz of [rz0 + 6.2, rz1 - 6.2]) {
          if (cz < rz0 + 5.5 || cz > rz1 - 5.5) continue;
          const rLat = side * 8.32;
          const rc = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.19, 11.4), matRedCurb);
          rc.position.set(routeCenterX(cz) + rLat * cosA, 0.225, cz - rLat * sinA);
          rc.rotation.y = segAngle;
          rc.receiveShadow = true;
          streetGroup.add(rc);
        }
      }
    }
  }

  // All 10 Cross-Street Intersections: Asphalt apron + Ladder Crosswalks + STOP Bars + ADA Yellow Pads + Galvanized LA Traffic Signals!
  const matRedLed = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const matGreenLed = new THREE.MeshBasicMaterial({ color: 0x1ef584 });
  const matAmberOff = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.4, metalness: 0.3 });

  for (const ix of INTERSECTIONS) {
    const cx = routeCenterX(ix.z);
    const crossRoad = new THREE.Mesh(new THREE.PlaneGeometry(94, 15.2), matAsphaltCross);
    crossRoad.rotation.x = -Math.PI / 2;
    crossRoad.position.set(cx, 0.148, ix.z);
    crossRoad.receiveShadow = true;
    streetGroup.add(crossRoad);

    // Ladder zebra crosswalk bars across Figueroa & cross street
    for (const zOff of [-9.2, 9.2]) {
      for (let ox = -6.6; ox <= 6.6; ox += 1.32) pushQuadXZ(whitePaintPos, cx + ox, ix.z + zOff, 0.46, 2.9);
    }
    for (const xOff of [-9.6, 9.6]) {
      for (let oz = -6.0; oz <= 6.0; oz += 1.32) pushQuadXZ(whitePaintPos, cx + xOff, ix.z + oz, 2.8, 0.46);
    }
    // Thick California MUTCD White LIMIT LINE (STOP bar) approaching intersection (exact ref_georgia_olympic.jpg!)
    pushQuadXZ(whitePaintPos, cx, ix.z - 11.6, 14.8, 0.56);
    // Double-line crosswalk border framing continental ladder bars
    pushQuadXZ(whitePaintPos, cx, ix.z - 10.75, 14.4, 0.14);
    pushQuadXZ(whitePaintPos, cx, ix.z + 10.75, 14.4, 0.14);

    // Authentic LA Intersection Road Surface Markings:
    //  1) Octagonal Dark Tar-Sealed Inductive Traffic-Loop Sensor Cuts right behind the STOP bar in every travel lane!
    //  2) Elongated California MUTCD Directional Lane Arrows (↰ Left / ↑ Center / ↑↱ Right) + "ONLY" stencils!
    //  3) Recessed Cast-Iron LADWP Manhole Cover & Concrete Curb Storm-Drain Catch Basins!
    if (!ix.isStart) {
      const ang = routeAngleAt(ix.z - 18);
      const cA = Math.cos(ang), sA = Math.sin(ang);
      const rotFwd = ang + Math.PI;
      const zLoop = ix.z - 13.6;
      const cxLoop = routeCenterX(zLoop);
      for (const lOff of [-2.25, 0.55, 3.35, 6.10]) {
        addRoadDecal(matLoopCut, 1.95, 2.25, cxLoop + lOff * cA, zLoop - lOff * sA, rotFwd, 0.157);
      }

      // Elongated California MUTCD Directional Arrows 21m upstream of EVERY intersection (exact ref_georgia_olympic.jpg!)
      const zArr = ix.z - 21.5;
      const cxArr = routeCenterX(zArr);
      addRoadDecal(matArrowLeft, 1.75, 4.4, cxArr + 6.05 * cA, zArr - 6.05 * sA, rotFwd, 0.161);
      addRoadDecal(matArrowStr, 1.65, 4.4, cxArr + 3.35 * cA, zArr - 3.35 * sA, rotFwd, 0.161);
      addRoadDecal(matArrowStr, 1.65, 4.4, cxArr + 0.55 * cA, zArr - 0.55 * sA, rotFwd, 0.161);
      addRoadDecal(matArrowStrRight, 1.85, 4.4, cxArr - 2.25 * cA, zArr + 2.25 * sA, rotFwd, 0.161);

      // "ONLY" pavement stencil directly upstream of the dedicated left-turn arrow!
      const zOnly = ix.z - 26.8;
      const cxOnly = routeCenterX(zOnly);
      addRoadDecal(matTextOnly, 1.85, 2.45, cxOnly + 6.05 * cA, zOnly - 6.05 * sA, rotFwd, 0.161);

      // Second set of mid-block straight confirmation arrows 48m upstream on longer blocks!
      if (ix.z >= 300) {
        const zMidA = ix.z - 52;
        const cxMidA = routeCenterX(zMidA);
        addRoadDecal(matArrowStr, 1.55, 4.2, cxMidA + 0.55 * cA, zMidA - 0.55 * sA, rotFwd, 0.161);
        addRoadDecal(matArrowStr, 1.55, 4.2, cxMidA + 3.35 * cA, zMidA - 3.35 * sA, rotFwd, 0.161);
      }

      // Recessed Cast-Iron LADWP Circular Manhole Cover near intersection center + Storm-Drain Grates along curb gutters!
      addRoadDecal(matManhole, 1.05, 1.05, cx + 1.8, ix.z + 2.4, 0, 0.156);
      addRoadDecal(matStormDrain, 0.65, 1.35, cxLoop + 7.85 * cA, zLoop - 7.85 * sA - 4.0, rotFwd, 0.156);
      addRoadDecal(matStormDrain, 0.65, 1.35, cxLoop - 7.85 * cA, zLoop + 7.85 * sA - 4.0, rotFwd, 0.156);
    } else {
      // Opening W 4th St Approach right in front of Ego Car at Spawn!
      // Crisp Right-Turn Arrow + "ONLY" + Thick White STOP Bar + Inductive Loop Cut + Manhole Cover!
      pushQuadXZ(whitePaintPos, -11.4, 2.2, 0.56, 6.2);
      addRoadDecal(matLoopCut, 1.9, 2.2, -13.2, 2.8, -Math.PI / 2, 0.157);
      addRoadDecal(matArrowRight, 1.75, 4.1, -17.0, 2.8, -Math.PI / 2, 0.161);
      addRoadDecal(matTextOnly, 1.7, 2.2, -21.8, 2.8, -Math.PI / 2, 0.161);
      addRoadDecal(matArrowStr, 1.6, 4.1, -17.0, -2.6, Math.PI / 2, 0.161);
      addRoadDecal(matManhole, 1.05, 1.05, -2.4, 1.6, 0, 0.156);
      // Double-yellow solid centerline on W 4th St leading cleanly up to the crosswalk!
      pushQuadXZ(yellowPaintPos, -26.5, -0.17, 29.0, 0.13, 0.160, 0);
      pushQuadXZ(yellowPaintPos, -26.5,  0.17, 29.0, 0.13, 0.160, 0);
    }

    // Yellow ADA Truncated-Dome tactile corner pads
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pad = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.03, 1.05), adaMat);
        pad.position.set(cx + sx * 9.4, 0.315, ix.z + sz * 8.9);
        pad.rotation.y = sx * sz * 0.78;
        pad.receiveShadow = true;
        streetGroup.add(pad);
      }
    }

    // Galvanized LA Traffic Signal Mast-Arms at every intersection!
    if (ix.isStart) {
      // W 4th/5th Starting Corner NE Signal facing -X straight toward driver at route[0] (exact final_step_72.png!)
      const sigNE = buildLATrafficSignal({
        galvMat: matGalvSteel, signalBodyMat: matDarkSteel,
        redLedMat: matRedLed, greenLedMat: matGreenLed, amberOffMat: matAmberOff,
        bladeTex: signs.figueroaBlade, oneWayTex: signs.oneWayLeft, noRightTurnTex: signs.noRightTurn,
        isGreen: false, armLen: 8.4,
      });
      sigNE.position.set(cx + 8.8, 0.30, ix.z - 8.4);
      sigNE.rotation.y = -Math.PI / 2;
      streetGroup.add(sigNE);
    } else {
      // Forward-facing Figueroa intersection mast-arm with blue street name blade!
      const sig = buildLATrafficSignal({
        galvMat: matGalvSteel, signalBodyMat: matDarkSteel,
        redLedMat: matRedLed, greenLedMat: matGreenLed, amberOffMat: matAmberOff,
        bladeTex: ix.blade, oneWayTex: signs.oneWayLeft, noRightTurnTex: null,
        isGreen: ix.green, armLen: 8.8,
      });
      sig.position.set(cx + 8.8, 0.30, ix.z + 8.6);
      sig.rotation.y = Math.PI;
      streetGroup.add(sig);
    }
  }

  // W 4th St starting approach double-yellow & dashed markings
  pushQuadXZ(yellowPaintPos, -29, -0.18, 32, 0.12);
  pushQuadXZ(yellowPaintPos, -29, 0.18, 32, 0.12);
  for (let x = -42; x < -14; x += 7.2) {
    pushQuadXZ(whitePaintPos, x, 3.5, 2.8, 0.12);
    pushQuadXZ(whitePaintPos, x, -3.5, 2.8, 0.12);
  }
  pushQuadXZ(whitePaintPos, -11.8, 3.6, 0.45, 6.8);

  if (whitePaintPos.length) {
    const wpGeo = new THREE.BufferGeometry();
    wpGeo.setAttribute('position', new THREE.Float32BufferAttribute(whitePaintPos, 3));
    wpGeo.computeVertexNormals();
    const wpMesh = new THREE.Mesh(wpGeo, matRoadPaint);
    wpMesh.receiveShadow = true;
    streetGroup.add(wpMesh);
  }
  if (yellowPaintPos.length) {
    const ypGeo = new THREE.BufferGeometry();
    ypGeo.setAttribute('position', new THREE.Float32BufferAttribute(yellowPaintPos, 3));
    ypGeo.computeVertexNormals();
    const ypMesh = new THREE.Mesh(ypGeo, matYellowPaint);
    ypMesh.receiveShadow = true;
    streetGroup.add(ypMesh);
  }

  // =========================================================================
  // 3. BLOCK 1 (0..108m): THE WESTIN BONAVENTURE + SKYBRIDGE + WORLD TRADE CENTER
  //    (Our verified 1:1 reconstruction of final_step_72.png & final_step_78.png!)
  // =========================================================================
  const bonRecess = new THREE.Mesh(createWorldUVBox(54, 5.2, 84, 7.5), matConcMed);
  bonRecess.position.set(43.2, 2.6, 52.0);
  regArch(bonRecess);

  const matLobbyWarm = new THREE.MeshStandardMaterial({ color: 0x3b352c, emissive: 0x6b583a, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.45 });
  for (const lz of [17.5, 36.5, 58.0, 74.0]) {
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 3.5, 4.7), matDarkBronze);
    doorFrame.position.set(16.15, 2.0, lz);
    streetGroup.add(doorFrame);
    const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 3.15), matLobbyWarm);
    doorGlass.rotation.y = -Math.PI / 2;
    doorGlass.position.set(15.92, 2.0, lz);
    streetGroup.add(doorGlass);
    for (const mOff of [-1.1, 0, 1.1]) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 0.07), matGalvSteel);
      mul.position.set(15.88, 2.0, lz + mOff);
      streetGroup.add(mul);
    }
    const transom = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 4.4), matGalvSteel);
    transom.position.set(15.88, 2.65, lz);
    streetGroup.add(transom);
  }
  const aoPlinthBon = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 84), matConcDark);
  aoPlinthBon.position.set(16.18, 0.42, 52.0);
  streetGroup.add(aoPlinthBon);

  for (const lz of [11.5, 25.0, 44.0, 66.0, 86.0]) {
    const pier = new THREE.Mesh(createWorldUVBox(1.4, 5.0, 1.4, 4.0), matConcMed);
    pier.position.set(13.8, 2.5, lz);
    regArch(pier);
  }
  for (let lz = 13; lz <= 89; lz += 6.5) {
    const lp = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), matWarmSoffit);
    lp.rotation.x = Math.PI / 2;
    lp.position.set(14.5, 4.86, lz);
    streetGroup.add(lp);
  }

  const bonPodiumUpper = new THREE.Mesh(createWorldUVBox(57.5, 9.9, 86.0, 8.2), matConcLight);
  bonPodiumUpper.position.set(41.75, 9.85, 52.0);
  regArch(bonPodiumUpper, 'landmark');
  const bonCornice = new THREE.Mesh(createWorldUVBox(58.4, 1.15, 86.8, 8.0), matConcMed);
  bonCornice.position.set(41.75, 15.25, 52.0);
  regArch(bonCornice, 'landmark');

  const bonSignMat = new THREE.MeshStandardMaterial({ map: signs.bonaventureSign, transparent: true, alphaTest: 0.08, roughness: 0.32, metalness: 0.65 });
  const bonSignNorth = new THREE.Mesh(new THREE.PlaneGeometry(18.5, 2.3), bonSignMat);
  bonSignNorth.rotation.y = Math.PI;
  bonSignNorth.position.set(23.5, 7.6, 8.94);
  streetGroup.add(bonSignNorth);
  const bonSignWest = new THREE.Mesh(new THREE.PlaneGeometry(16.2, 2.0), bonSignMat);
  bonSignWest.rotation.y = -Math.PI / 2;
  bonSignWest.position.set(12.94, 7.6, 17.6);
  streetGroup.add(bonSignWest);

  // Monumental Exterior Brutalist Concrete Staircase (exact match to final_step_78.png left!)
  const stairLen = 15.0, stairRise = 5.1, stairAngle = Math.atan2(stairRise, stairLen);
  const balLen = Math.hypot(stairLen, stairRise);
  const balWall = new THREE.Mesh(createWorldUVBox(0.42, 1.55, balLen, 5.5), matConcLight);
  balWall.position.set(12.25, 0.22 + stairRise * 0.5 + 0.55, 22.0);
  balWall.rotation.x = stairAngle;
  regArch(balWall);
  const underBeam = new THREE.Mesh(createWorldUVBox(2.2, 0.55, balLen, 5.5), matConcMed);
  underBeam.position.set(13.35, 0.22 + stairRise * 0.5 - 0.15, 22.0);
  underBeam.rotation.x = stairAngle;
  regArch(underBeam);
  for (let i = 0; i < 22; i++) {
    const f = i / 22;
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.24, stairLen / 22 + 0.08), matConcMed);
    step.position.set(13.35, 0.30 + f * stairRise, 29.3 - f * stairLen);
    step.castShadow = true; step.receiveShadow = true;
    streetGroup.add(step);
  }
  const landing = new THREE.Mesh(createWorldUVBox(3.4, 0.55, 4.2, 5.0), matConcLight);
  landing.position.set(13.8, 5.3, 12.6);
  regArch(landing);
  const stairRail = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, balLen, 8), matGalvSteel);
  stairRail.rotation.x = Math.PI / 2 + stairAngle;
  stairRail.position.set(12.25, 0.22 + stairRise * 0.5 + 1.42, 22.0);
  streetGroup.add(stairRail);

  // Iconic 5 Bronze-Mirror Cylindrical Towers of The Westin Bonaventure (John Portman 1976 — strict real-photo replication!)
  const addBonCyl = (cx, cz, radius, height) => {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 36), matBonaventureGlass);
    cyl.position.set(cx, 15.4 + height * 0.5, cz);
    regArch(cyl, 'landmark');
    // Continuous alternating dark concrete floor-plate spandrel rings wrapping every ~9m (signature Bonaventure silhouette!)
    for (let y = 18; y < 15.4 + height; y += 9.5) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.24, radius + 0.24, 0.85, 36), matDarkBronze);
      band.position.set(cx, y, cz);
      streetGroup.add(band);
    }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.42, radius + 0.42, 1.35, 36), matConcMed);
    cap.position.set(cx, 15.4 + height + 0.65, cz);
    regArch(cap, 'landmark');
  };
  addBonCyl(42.5, 52.0, 13.8, 108.0);
  addBonCyl(26.5, 36.0, 11.4, 88.0);
  addBonCyl(58.5, 36.0, 11.4, 88.0);
  addBonCyl(26.5, 68.0, 11.4, 88.0);
  addBonCyl(58.5, 68.0, 11.4, 88.0);
  const elevShaft = new THREE.Mesh(new THREE.BoxGeometry(3.4, 86, 5.2), matBonaventureGlass);
  elevShaft.position.set(16.2, 58.4, 52.0);
  regArch(elevShaft, 'landmark');
  // Iconic Westin Bonaventure illuminated exterior panoramic glass elevator shafts + animated lit pods!
  const elevTrack = new THREE.Mesh(new THREE.BoxGeometry(0.45, 84, 1.8), matDarkBronze);
  elevTrack.position.set(14.3, 58.4, 52.0);
  const elevPod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.6, 2.2), matWarmSoffit);
  elevPod.position.set(14.0, 44.0, 52.0);
  elevPod.userData.dynamic = true;
  const elevTrackN = new THREE.Mesh(new THREE.BoxGeometry(1.8, 84, 0.45), matDarkBronze);
  elevTrackN.position.set(26.5, 58.4, 24.4);
  const elevPodN = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.6, 1.4), matWarmSoffit);
  elevPodN.position.set(26.5, 52.0, 24.1);
  elevPodN.userData.dynamic = true;
  const bonPoolParapet = new THREE.Mesh(createWorldUVBox(56, 2.2, 82, 8.0), matConcLight);
  bonPoolParapet.position.set(41.75, 16.9, 52.0);
  regArch(bonPoolParapet, 'landmark');
  streetGroup.add(elevTrack, elevPod, elevTrackN, elevPodN);

  // ICONIC U.S. BANK TOWER (Library Tower, 310m — Los Angeles's most recognizable stepped-crown skyline landmark!)
  // Rising majestically behind Bunker Hill & visible directly in the DTLA skyline from Frame #1!
  const usbX = 112, usbZ = 18;
  const usbTiers = [
    [42, 72, 42, 36],
    [34, 54, 34, 99],
    [27, 46, 27, 149],
    [21, 34, 21, 189],
  ];
  for (const [w, h, d, cy] of usbTiers) {
    const tier = new THREE.Mesh(createWorldUVBox(w, h, d, 14.0), matWhiteBand);
    tier.position.set(usbX, cy, usbZ);
    regArch(tier, 'landmark');
  }
  // Signature circular illuminated white-glass architectural crown ring + rooftop helipad!
  const usbCrown = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 12.2, 16, 24), matMirrorBlue);
  usbCrown.position.set(usbX, 214, usbZ);
  regArch(usbCrown, 'landmark');
  const usbGlowRingA = new THREE.Mesh(new THREE.CylinderGeometry(12.3, 12.3, 1.6, 24, 1, true), matWarmSoffit);
  usbGlowRingA.position.set(usbX, 220.5, usbZ);
  const usbGlowRingB = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 1.2, 24, 1, true), matGlowCyan);
  usbGlowRingB.position.set(usbX, 212.0, usbZ);
  const usbHelipad = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 9.6, 1.2, 24), matSilverMetal);
  usbHelipad.position.set(usbX, 222.6, usbZ);
  regArch(usbHelipad, 'landmark');
  streetGroup.add(usbGlowRingA, usbGlowRingB);

  // Elevated Brutalist Concrete Pedestrian Skybridge spanning South Figueroa St (z = 45.5)
  const bridgeZ = 45.5, bridgeClearY = 5.65;
  const bridgeGirder = new THREE.Mesh(createWorldUVBox(28.6, 2.35, 4.9, 5.8), matConcLight);
  bridgeGirder.position.set(0.7, bridgeClearY + 1.18, bridgeZ);
  regArch(bridgeGirder);
  const bridgeSoffitTrim = new THREE.Mesh(createWorldUVBox(28.4, 0.32, 4.65, 6.0), matConcDark);
  bridgeSoffitTrim.position.set(0.7, bridgeClearY + 0.08, bridgeZ);
  regArch(bridgeSoffitTrim);
  const bridgeCap = new THREE.Mesh(createWorldUVBox(28.8, 0.24, 5.1, 6.0), matConcMed);
  bridgeCap.position.set(0.7, bridgeClearY + 2.46, bridgeZ);
  regArch(bridgeCap);
  for (const rOff of [-2.35, 2.35]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(28.2, 0.10, 0.08), matDarkSteel);
    rail.position.set(0.7, bridgeClearY + 3.05, bridgeZ + rOff);
    streetGroup.add(rail);
  }
  for (const lx of [-4.2, 0, 4.2]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.36), matWarmSoffit);
    strip.rotation.x = Math.PI / 2;
    strip.position.set(lx, bridgeClearY - 0.09, bridgeZ);
    streetGroup.add(strip);
  }
  for (const [px, py, pz, w, h, d, rz] of [
    [-10.8, (bridgeClearY + 2.6) * 0.5, bridgeZ - 2.15, 4.8, bridgeClearY + 2.6, 1.35, 0],
    [-10.8, (bridgeClearY + 2.6) * 0.5, bridgeZ + 2.15, 4.8, bridgeClearY + 2.6, 1.35, 0],
    [-12.95, (bridgeClearY + 2.6) * 0.5, bridgeZ, 1.15, bridgeClearY + 2.6, 5.65, 0],
    [-10.8, bridgeClearY + 1.35, bridgeZ, 4.9, 2.4, 5.65, 0],
    [-8.6, bridgeClearY - 0.35, bridgeZ, 1.4, 2.6, 4.8, -0.35],
  ]) {
    const pm = new THREE.Mesh(createWorldUVBox(w, h, d, 4.5), matConcDark);
    pm.position.set(px, py, pz);
    pm.rotation.z = rz;
    regArch(pm);
  }

  // Vermilion-Red Sculptural Monolith + World Trade Center + Bunker Hill Overpass
  const pylonPlinth = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.36, 0.85), matConcDark);
  pylonPlinth.position.set(-11.1, 0.48, 39.2);
  const redPylon = new THREE.Mesh(new THREE.BoxGeometry(1.12, 4.85, 0.52), matRedPylon);
  redPylon.position.set(-11.1, 3.08, 39.2);
  redPylon.castShadow = true;
  streetGroup.add(pylonPlinth, redPylon);

  const wtcPodium = new THREE.Mesh(createWorldUVBox(44, 11.2, 74, 7.5), matConcLight);
  wtcPodium.position.set(-37.5, 5.6, 54.0);
  regArch(wtcPodium, 'mall_dining');
  const wtcTower = new THREE.Mesh(createWorldUVBox(34, 86, 48, 15.2), matWtcFacade);
  wtcTower.position.set(-35.5, 54.2, 55.0);
  regArch(wtcTower);
  const wtcCrown = new THREE.Mesh(createWorldUVBox(24, 9.5, 34, 8.0), matConcMed);
  wtcCrown.position.set(-35.5, 101.95, 55.0);
  regArch(wtcCrown);

  const viaductDeck = new THREE.Mesh(createWorldUVBox(46, 1.35, 9.5, 6.5), matConcMed);
  viaductDeck.position.set(28.0, 6.2, -16.5);
  viaductDeck.rotation.z = 0.09;
  regArch(viaductDeck);
  for (const vx of [13.5, 25.0, 36.5]) {
    const vPier = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 7.2, 14), matConcMed);
    vPier.position.set(vx, 3.6, -16.5);
    regArch(vPier);
  }
  const bunkerTower = new THREE.Mesh(createWorldUVBox(32, 108, 28, 15.2), matWtcFacade);
  bunkerTower.position.set(36.0, 54.0, -34.0);
  regArch(bunkerTower);

  // Foreground W 4th St SE Corner Pole + TOW-AWAY Pole + Orange Safety Cones
  const sePoleGrp = new THREE.Group();
  sePoleGrp.position.set(9.1, 0.30, 9.2);
  const sePole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.12, 7.2, 10), matGalvSteel);
  sePole.position.y = 3.6; sePole.castShadow = true;
  const seOneWay = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.44, 1.32), new THREE.MeshStandardMaterial({ map: signs.oneWayLeft, roughness: 0.34 }));
  seOneWay.position.set(-0.14, 3.65, 0);
  const sePed = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), matDarkSteel);
  sePed.position.set(-0.22, 2.55, 0);
  sePoleGrp.add(sePole, seOneWay, sePed);
  streetGroup.add(sePoleGrp);

  const towGrp = new THREE.Group();
  towGrp.position.set(8.65, 0.30, 15.2);
  const towPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.6, 8), matGalvSteel);
  towPole.position.y = 1.8; towPole.castShadow = true;
  const towPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.68, 0.025), new THREE.MeshStandardMaterial({ map: signs.towAway, roughness: 0.38 }));
  towPlate.position.set(0, 2.52, -0.06);
  towGrp.add(towPole, towPlate);
  streetGroup.add(towGrp);

  const matConeOrange = new THREE.MeshStandardMaterial({ color: 0xf05219, roughness: 0.42 });
  const matConeWhite = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.25 });
  for (const [cx, cz] of [[-7.55, 31.5], [-7.55, 35.8], [-7.55, 40.2], [-8.65, 42.6]]) {
    const cGrp = new THREE.Group();
    cGrp.position.set(cx, cx < -8.0 ? 0.30 : 0.15, cz);
    const cb = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.36), matDarkSteel); cb.position.y = 0.025;
    const cc = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.72, 10), matConeOrange); cc.position.y = 0.39; cc.castShadow = true;
    const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.092, 0.14, 10), matConeWhite); cw.position.y = 0.50;
    cGrp.add(cb, cc, cw);
    streetGroup.add(cGrp);
  }

  addCollider(12.2, 71.0, 9.0, 95.0);
  addCollider(-62.0, -14.8, 13.0, 93.0);
  addCollider(18.0, 56.0, -48.0, -19.0);

  // =========================================================================
  // 4. BLOCKS 2 -> 8 LANDMARK ARCHITECTURE ALL THE WAY TO CRYPTO.COM ARENA!
  // =========================================================================
  populateFigueroaCorridorLandmarks({
    routeCenterX,
    regArch,
    addCollider,
    streetGroup,
    signs,
    mats: {
      matConcLight, matConcMed, matConcDark, matWtcFacade,
      matGraniteDark, matWhiteBand, matMirrorBlue, matEmeraldGlass,
      matTerracotta, matSilverMetal, matCharcoalMetal, matParkingGarage,
      matStoreWarm, matStoreCool, matDarkSteel, matGalvSteel, matWarmSoffit,
      matLedLaLive, matLedCirca, matLedArena, matGlowCyan, matGlowGold, matRedAccent,
    },
  });

  // =========================================================================
  // 5. ULTRA-FINE INSTANCED LOS ANGELES STREETSCAPE ACROSS ALL 1.49 KM!
  //    (Ficus Trees, California Fan Palms, Cobra Streetlamps + DTLA/L.A. LIVE Banners,
  //     Protected Bike-Lane Rubber Curbs, Yellow Fire Hydrants, Security Bollards, Metro Bus Shelters!)
  // =========================================================================
  const dummy = new THREE.Object3D();
  const nearCross = (z) => INTERSECTIONS.some((ix) => Math.abs(z - ix.z) < 15.0);

  const inWestCrossOpening = (z) =>
    (z >= 186 && z <= 210) || (z >= 404 && z <= 434) || (z >= 756 && z <= 778) ||
    (z >= 842 && z <= 882) || (z >= 906 && z <= 948) || (z >= 1020 && z <= 1064) ||
    (z >= 1418 && z <= 1458);
  const inEastCrossOpening = (z) =>
    (z >= 244 && z <= 286) || (z >= 802 && z <= 864) || (z >= 1004 && z <= 1082) ||
    (z >= 1126 && z <= 1168) || (z >= 1424 && z <= 1480);

  // (a) Instanced Sculpted Multi-Trunk Ficus Street Trees (W 4th -> W 9th & Side Groves!)
  const ficusCoords = [
    [9.8, 25.0, 1.18], [9.8, 33.8, 1.16], [9.8, 56.0, 1.10], [9.8, 69.0, 1.14], [9.8, 82.0, 1.08],
    [-9.8, 19.0, 1.05], [-9.8, 55.0, 1.12], [-9.8, 68.5, 1.15], [-9.8, 83.0, 1.08],
    [10.2, -11.5, 1.24], [12.4, -18.0, 1.28], [10.5, -24.5, 1.18], [-10.2, -13.0, 1.10], [-22.0, -10.2, 1.06],
  ];
  for (let z = 126; z <= 990; z += 24) {
    if (nearCross(z)) continue;
    const cx = routeCenterX(z);
    if (!inEastCrossOpening(z)) {
      ficusCoords.push([cx + 9.9, z, 1.04 + ((z * 7) % 5) * 0.04]);
    }
    if (!inWestCrossOpening(z + 8)) {
      ficusCoords.push([routeCenterX(z + 8) - 9.9, z + 8, 1.04 + ((z * 11) % 5) * 0.04]);
    }
  }

  const { trunkGeo, leafGeo } = createFicusTemplates();
  const ficusTrunks = new THREE.InstancedMesh(trunkGeo, matBark, ficusCoords.length);
  const ficusLeaves = new THREE.InstancedMesh(leafGeo, matLeaf, ficusCoords.length);
  const ficusGrates = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 0.04, 1.75), matDarkSteel, ficusCoords.length);
  ficusTrunks.castShadow = true; ficusTrunks.receiveShadow = true;
  ficusLeaves.castShadow = true; ficusLeaves.receiveShadow = true;
  ficusCoords.forEach(([x, z, s], i) => {
    dummy.position.set(x, 0.30, z);
    dummy.rotation.set(0, i * 1.13, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    ficusTrunks.setMatrixAt(i, dummy.matrix);
    ficusLeaves.setMatrixAt(i, dummy.matrix);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    ficusGrates.setMatrixAt(i, dummy.matrix);
  });
  streetGroup.add(ficusTrunks, ficusLeaves, ficusGrates);

  // (b) Instanced Tall California Mexican Fan Palms lining Olympic / L.A. LIVE / Crypto.com Arena / LA Convention Center!
  const palmCoords = [];
  for (let z = 920; z <= 1618; z += 18) {
    if (nearCross(z)) continue;
    const cx = routeCenterX(z);
    if (!inEastCrossOpening(z)) palmCoords.push([cx + 10.2, z, 0.96 + (z % 3) * 0.08]);
    if (!inWestCrossOpening(z + 6)) {
      palmCoords.push([routeCenterX(z + 6) - 10.2, z + 6, 0.98 + ((z + 1) % 3) * 0.08]);
    }
  }
  // Palm-lined Chick Hearn Ct Event Boulevard & Gilbert Lindsay Plaza connecting L.A. LIVE, Crypto.com Arena & Convention Center!
  for (let px = -195; px <= -32; px += 22) {
    palmCoords.push([px, 1200, 1.04], [px, 1222, 1.02]);
  }
  for (let pz = 1255; pz <= 1455; pz += 24) {
    palmCoords.push([-132, pz, 1.06], [-234, pz, 1.02]);
  }
  // Extra palm boulevard grove at Wilshire Grand & FIGat7th!
  for (const z of [336, 356, 376, 434, 456, 478]) {
    const cx = routeCenterX(z);
    palmCoords.push([cx + 10.8, z, 1.05], [cx - 10.8, z, 1.05]);
  }
  const { trunkGeo: pTrunkGeo, frondGeo: pFrondGeo } = createPalmTemplates();
  const palmTrunks = new THREE.InstancedMesh(pTrunkGeo, matPalmBark, palmCoords.length);
  const palmFronds = new THREE.InstancedMesh(pFrondGeo, matPalmFrond, palmCoords.length);
  palmTrunks.castShadow = true; palmFronds.castShadow = true;
  palmCoords.forEach(([x, z, s], i) => {
    dummy.position.set(x, 0.30, z);
    dummy.rotation.set((i % 3 - 1) * 0.03, i * 0.9, (i % 2 - 0.5) * 0.03);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    palmFronds.setMatrixAt(i, dummy.matrix);
  });
  streetGroup.add(palmTrunks, palmFronds);

  // (c) Instanced Galvanized LA Cobra-Head Streetlamps + Vibrant DTLA / L.A. LIVE Pole Banners (all the way to W Pico Blvd!)
  const lampList = [];
  for (let z = 28; z <= 1618; z += 34) {
    if (nearCross(z)) continue;
    const cx = routeCenterX(z);
    if (!inEastCrossOpening(z)) lampList.push([cx + 8.65, z, 1]);
    if (!inWestCrossOpening(z)) lampList.push([cx - 8.65, z, -1]);
  }
  const lpPole = new THREE.CylinderGeometry(0.075, 0.12, 8.2, 8); lpPole.translate(0, 4.1, 0);
  const lpArm = new THREE.CylinderGeometry(0.045, 0.065, 2.3, 7); lpArm.rotateZ(Math.PI / 2); lpArm.translate(-1.15, 8.05, 0);
  const lpHead = new THREE.BoxGeometry(0.58, 0.12, 0.24); lpHead.translate(-2.15, 7.98, 0);
  const lampGeo = mergeGeometries([lpPole.toNonIndexed(), lpArm.toNonIndexed(), lpHead.toNonIndexed()], false);
  lpPole.dispose(); lpArm.dispose(); lpHead.dispose();

  const lampInst = new THREE.InstancedMesh(lampGeo, matGalvSteel, lampList.length);
  lampInst.castShadow = true;
  const matBannerDTLA = new THREE.MeshStandardMaterial({ map: signs.bannerDTLA, roughness: 0.65, side: THREE.DoubleSide });
  const matBannerLALive = new THREE.MeshStandardMaterial({ map: signs.bannerLALive, roughness: 0.65, side: THREE.DoubleSide });
  const bannerGeo = new THREE.PlaneGeometry(0.62, 1.65);
  const dtlaBanners = [];
  const liveBanners = [];
  lampList.forEach(([x, z, side], i) => {
    dummy.position.set(x, 0.30, z);
    dummy.rotation.set(0, side === 1 ? 0 : Math.PI, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    lampInst.setMatrixAt(i, dummy.matrix);
    if (z >= 1000) liveBanners.push([x - side * 0.45, 4.65, z]);
    else if (z >= 220) dtlaBanners.push([x - side * 0.45, 4.65, z]);
  });
  streetGroup.add(lampInst);

  if (dtlaBanners.length) {
    const bInst = new THREE.InstancedMesh(bannerGeo, matBannerDTLA, dtlaBanners.length);
    dtlaBanners.forEach(([x, y, z], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, Math.PI, 0); dummy.updateMatrix(); bInst.setMatrixAt(i, dummy.matrix); });
    streetGroup.add(bInst);
  }
  if (liveBanners.length) {
    const bInst = new THREE.InstancedMesh(bannerGeo, matBannerLALive, liveBanners.length);
    liveBanners.forEach(([x, y, z], i) => { dummy.position.set(x, y, z); dummy.rotation.set(0, Math.PI, 0); dummy.updateMatrix(); bInst.setMatrixAt(i, dummy.matrix); });
    streetGroup.add(bInst);
  }

  // (d) Instanced Protected Bike-Lane Armadillo Black & White Striped Rubber Curbs (exact ref_wilshire_7th.jpg!)
  //     + California Botts' Dots (Raised Reflective Pavement Markers along every dashed lane divider!)
  //     + "KEEP CLEAR" Stencils in front of ALL 4 Drive-In Parking Garages + Ground Architectural Landmark Plaques!
  const bumperCoords = [];
  for (let z = 216; z <= 838; z += 3.2) {
    if (nearCross(z) || (z >= 758 && z <= 776)) continue;
    bumperCoords.push([routeCenterX(z) - 6.56, z, routeAngleAt(z)]);
  }
  const bumpDarkInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.28, 0.14, 1.55), matDarkSteel, bumperCoords.length);
  const bumpWhiteA = new THREE.InstancedMesh(new THREE.BoxGeometry(0.30, 0.09, 0.30), matRoadPaint, bumperCoords.length);
  const bumpWhiteB = new THREE.InstancedMesh(new THREE.BoxGeometry(0.30, 0.09, 0.30), matRoadPaint, bumperCoords.length);
  bumperCoords.forEach(([x, z, ang], i) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    dummy.position.set(x, 0.21, z); dummy.rotation.set(0, ang, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    bumpDarkInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x + s * 0.36, 0.235, z + c * 0.36); dummy.updateMatrix();
    bumpWhiteA.setMatrixAt(i, dummy.matrix);
    dummy.position.set(x - s * 0.36, 0.235, z - c * 0.36); dummy.updateMatrix();
    bumpWhiteB.setMatrixAt(i, dummy.matrix);
  });
  streetGroup.add(bumpDarkInst, bumpWhiteA, bumpWhiteB);

  // Iconic Southern California Botts' Dots (Raised White Reflective Road Studs spaced cleanly between every lane dash!)
  const bottsCoords = [];
  for (let z = 18; z <= 1456; z += 7.8) {
    if (nearCross(z)) continue;
    const cx = routeCenterX(z), ang = routeAngleAt(z), c = Math.cos(ang), s = Math.sin(ang);
    for (const lOff of [-3.65, -0.85, 1.95, 4.75]) {
      bottsCoords.push([cx + lOff * c, z - lOff * s]);
    }
  }
  const bottsInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.11, 0.032, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.22, metalness: 0.15 }),
    bottsCoords.length
  );
  bottsCoords.forEach(([x, z], i) => {
    dummy.position.set(x, 0.165, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    bottsInst.setMatrixAt(i, dummy.matrix);
  });
  streetGroup.add(bottsInst);

  // Crisp White "KEEP CLEAR" Road Stencils directly in front of ALL 4 Drive-In Parking Garage Driveway Aprons!
  for (const [gz, gSide] of [[265, 1], [927, -1], [1066, 1], [1147, 1]]) {
    const cx = routeCenterX(gz), ang = routeAngleAt(gz), c = Math.cos(ang), s = Math.sin(ang);
    const lOff = gSide > 0 ? 5.6 : -2.6;
    addRoadDecal(matTextKeepClear, 2.35, 4.6, cx + lOff * c, gz - lOff * s, ang + Math.PI, 0.161);
  }

  // Architectural Ground-Embedded Landmark & Mall Identification Plaques on Sidewalk Plazas along South Figueroa St!
  const groundPlaques = [
    { lz: 28,   side: 1,  title: 'WESTIN BONAVENTURE',  sub: '404 S FIGUEROA · LANDMARK',        accent: '#a78bfa' },
    { lz: 236,  side: 1,  title: 'FIGUEROA AT WILSHIRE', sub: 'PARKING GARAGE · $10/HR',          accent: '#38bdf8' },
    { lz: 360,  side: 1,  title: 'WILSHIRE GRAND',       sub: '900 WILSHIRE · TALLEST IN CA',     accent: '#a78bfa' },
    { lz: 470,  side: -1, title: 'FIGat7th MALL',        sub: 'OPEN-AIR SHOPPING · TASTE DINING', accent: '#fb923c' },
    { lz: 965,  side: -1, title: 'OCEANWIDE GALLERIA',   sub: 'SHOPPING · DINING · GARAGE',       accent: '#fb923c' },
    { lz: 1122, side: -1, title: 'L.A. LIVE PLAZA',      sub: 'DINING · CONCERTS · ENTERTAINMENT', accent: '#fb923c' },
    { lz: 1112, side: 1,  title: 'CIRCA LA PLAZA',       sub: 'RETAIL · DINING · GARAGE',         accent: '#fb923c' },
    { lz: 1345, side: -1, title: 'CRYPTO.COM ARENA',     sub: 'STAR PLAZA · 1111 S FIGUEROA',     accent: '#a78bfa' },
  ];
  for (const gp of groundPlaques) {
    const cx = routeCenterX(gp.lz), ang = routeAngleAt(gp.lz), c = Math.cos(ang), s = Math.sin(ang);
    const pTex = paveMarks.makeGroundPlaque(gp.title, gp.sub, gp.accent);
    const pMat = new THREE.MeshBasicMaterial({ map: pTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const pLat = gp.side * 11.2;
    // Oriented upright facing the approaching Southbound driver cleanly on the 5.95m concrete sidewalk!
    addRoadDecal(pMat, 4.4, 1.18, cx + pLat * c, gp.lz - pLat * s, ang + Math.PI, 0.325);
  }

  // (e) Instanced Yellow Cast-Iron LA Fire Hydrants + Steel Pedestrian Security Bollards (exact ref_la_live_olympic.jpg!)
  const hydrantCoords = [];
  for (let z = 95; z <= 1455; z += 96) {
    if (!nearCross(z) && !inWestCrossOpening(z)) hydrantCoords.push([routeCenterX(z) - 8.75, z]);
    if (!nearCross(z + 38) && !inEastCrossOpening(z + 38)) hydrantCoords.push([routeCenterX(z + 38) + 8.75, z + 38]);
  }
  const matHydrant = new THREE.MeshStandardMaterial({ color: 0xe6b81c, roughness: 0.42, metalness: 0.35 });
  const hydBody = new THREE.CylinderGeometry(0.14, 0.17, 0.72, 8); hydBody.translate(0, 0.36, 0);
  const hydCap = new THREE.SphereGeometry(0.15, 8, 6); hydCap.translate(0, 0.72, 0);
  const hydGeo = mergeGeometries([hydBody.toNonIndexed(), hydCap.toNonIndexed()], false);
  hydBody.dispose(); hydCap.dispose();
  const hydInst = new THREE.InstancedMesh(hydGeo, matHydrant, hydrantCoords.length);
  hydInst.castShadow = true;
  hydrantCoords.forEach(([x, z], i) => {
    dummy.position.set(x, 0.30, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    hydInst.setMatrixAt(i, dummy.matrix);
  });
  streetGroup.add(hydInst);

  // Security Bollards lining L.A. LIVE & Crypto.com Arena Star Plaza!
  const bollardCoords = [];
  for (let z = 1044; z <= 1458; z += 3.8) {
    if (nearCross(z)) continue;
    const cx = routeCenterX(z);
    if (!inEastCrossOpening(z)) bollardCoords.push([cx + 8.65, z]);
    if (!inWestCrossOpening(z)) bollardCoords.push([cx - 8.65, z]);
  }
  const bolInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.12, 0.96, 8), matSilverMetal, bollardCoords.length);
  bolInst.castShadow = true;
  bollardCoords.forEach(([x, z], i) => {
    dummy.position.set(x, 0.78, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    bolInst.setMatrixAt(i, dummy.matrix);
  });
  streetGroup.add(bolInst);

  // (f) Glass & Steel LA Metro Bus Shelters along South Figueroa St (Wilshire, 7th, 8th, Olympic, Arena!)
  const matShelterGlass = new THREE.MeshPhysicalMaterial({ color: 0xb8d4e8, transparent: true, opacity: 0.38, roughness: 0.1, metalness: 0.2 });
  for (const bz of [282, 444, 656, 988, 1264]) {
    const cx = routeCenterX(bz);
    const sh = new THREE.Group();
    sh.position.set(cx - 10.6, 0.30, bz);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 4.6), matDarkSteel); roof.position.y = 2.65; roof.castShadow = true;
    const backG = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.3, 4.2), matShelterGlass); backG.position.set(-0.85, 1.35, 0);
    const adBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.24), matLedLaLive); adBox.position.set(0, 1.35, -2.15);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 2.6), matGalvSteel); bench.position.set(-0.35, 0.35, 0.3);
    sh.add(roof, backG, adBox, bench);
    streetGroup.add(sh);
  }

  // (g) Parked Curbside Realistic GLB Cars aligned strictly to East curb + exact local road angle!
  //     (West curb lane is reserved exclusively for Green Bike Lane & Red BUS ONLY Rapid Transit Buses!)
  const parkedSpecs = [
    [16.5, -3.4, Math.PI / 2, 0x4a5564, false],
    [routeCenterX(74.0) + 6.45, 74.0, routeAngleAt(74.0), 0xd8dde4, true],
    [routeCenterX(226) + 6.45, 226, routeAngleAt(226), 0x263242, false],
    [routeCenterX(465) + 6.45, 465, routeAngleAt(465), 0x8e867c, true],
    [routeCenterX(676) + 6.45, 676, routeAngleAt(676), 0xe2e8f0, false],
    [routeCenterX(922) + 6.45, 922, routeAngleAt(922), 0x1e293b, true],
    [routeCenterX(1178) + 6.45, 1178, routeAngleAt(1178), 0x334155, false],
    [routeCenterX(1320) + 6.45, 1320, routeAngleAt(1320), 0xcbd5e1, true],
  ];
  for (const [px, pz, ry, col, isSuv] of parkedSpecs) {
    const car = isSuv ? assets.createSUV(col) : assets.createSedan(col);
    car.position.set(px, 0.15, pz);
    car.rotation.y = ry;
    streetGroup.add(car);
  }

  // (h) 3D FLOATING AR LANDMARK BUILDING CALLOUT TAGS FOR `3D Digital Twin Drive`!
  //     Crisp 2x HiDPI glassmorphic badges + vertical glowing leader stems anchored directly to every major DTLA landmark & mall,
  //     smoothly fading in as Ego Car approaches (14m..260m) so the street view stays razor-sharp and clutter-free!
  const makeLandmarkBadgeTex = ({ badge, title, sub, accent, bg }) => {
    const c = document.createElement('canvas');
    c.width = 1080; c.height = 240;
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    const r = 42;
    ctx.beginPath();
    ctx.moveTo(r + 8, 12); ctx.lineTo(532 - r, 12);
    ctx.quadraticCurveTo(532, 12, 532, 12 + r); ctx.lineTo(532, 108 - r);
    ctx.quadraticCurveTo(532, 108, 532 - r, 108); ctx.lineTo(r + 8, 108);
    ctx.quadraticCurveTo(8, 108, 8, 108 - r); ctx.lineTo(8, 12 + r);
    ctx.quadraticCurveTo(8, 12, r + 8, 12); ctx.closePath();
    ctx.fillStyle = bg; ctx.fill();
    ctx.lineWidth = 4.5; ctx.strokeStyle = accent; ctx.stroke();

    ctx.beginPath(); ctx.arc(56, 60, 30, 0, Math.PI * 2);
    ctx.fillStyle = accent; ctx.fill();
    ctx.fillStyle = '#08111f';
    ctx.font = '900 26px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(badge, 56, 61);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.fillText(title, 100, 46);
    ctx.fillStyle = accent;
    ctx.font = '600 19px "Plus Jakarta Sans", "JetBrains Mono", sans-serif';
    ctx.fillText(sub, 100, 81);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    return tex;
  };

  const LANDMARK_PIN_SPECS = [
    { lz: 11.5, lat:  14.2, y: 10.6, aerialZ:   52, aerialLat:  42.5, roofY: 124, aerialY: 162, badge: '★', title: 'The Westin Bonaventure', sub: 'Iconic 5-Cylinder Glass Hotel',     accent: '#c4b5fd', hex: 0xa78bfa, bg: 'rgba(26, 20, 52, 0.90)', maxDist: 280 },
    { lz: -18,  lat:  16.5, y: 12.2, aerialZ:   55, aerialLat: -35.5, roofY: 106, aerialY: 142, badge: 'T', title: 'World Trade Center LA',  sub: 'Financial District Gateway',        accent: '#7dd3fc', hex: 0x38bdf8, bg: 'rgba(12, 26, 46, 0.88)', maxDist: 240 },
    { lz: 14,   lat:  96.0, y: 31.0, aerialZ:   18, aerialLat: 112.0, roofY: 224, aerialY: 266, badge: '★', title: 'U.S. Bank Tower',        sub: '310m Stepped-Crown Landmark',       accent: '#c4b5fd', hex: 0xa78bfa, bg: 'rgba(26, 20, 52, 0.90)', maxDist: 380 },
    { lz: 156,  lat:  21.5, y: 26.0, aerialZ:  156, aerialLat:  35.0, roofY: 136, aerialY: 174, badge: 'T', title: 'City National Plaza',    sub: 'Twin Black-Granite Towers',         accent: '#7dd3fc', hex: 0x38bdf8, bg: 'rgba(12, 26, 46, 0.88)', maxDist: 260 },
    { lz: 257,  lat: -21.5, y: 24.0, aerialZ:  257, aerialLat: -34.0, roofY:  88, aerialY: 126, badge: 'T', title: 'CHASE Tower · 601 Fig',  sub: 'Wilshire Financial Core',           accent: '#7dd3fc', hex: 0x38bdf8, bg: 'rgba(12, 26, 46, 0.88)', maxDist: 260 },
    { lz: 361,  lat:  22.5, y: 29.0, aerialZ:  361, aerialLat:  38.0, roofY: 235, aerialY: 282, badge: '★', title: 'Wilshire Grand Center',  sub: '335m Sail Tower · Tallest in CA',   accent: '#c4b5fd', hex: 0xa78bfa, bg: 'rgba(26, 20, 52, 0.90)', maxDist: 310 },
    { lz: 470,  lat: -19.5, y: 19.5, aerialZ:  470, aerialLat: -36.0, roofY:  16, aerialY:  74, badge: 'M', title: 'FIGat7th Open-Air Mall', sub: 'Shopping Plaza · TASTE Food Hall',  accent: '#fdba74', hex: 0xf97316, bg: 'rgba(48, 22, 10, 0.90)', maxDist: 280 },
    { lz: 944,  lat: -21.0, y: 24.0, aerialZ:  944, aerialLat: -36.0, roofY: 145, aerialY: 186, badge: 'M', title: 'Oceanwide Galleria',     sub: 'Luxury Retail & Dining Podium',     accent: '#fdba74', hex: 0xf97316, bg: 'rgba(48, 22, 10, 0.90)', maxDist: 280 },
    { lz: 1122, lat: -21.0, y: 25.0, aerialZ: 1122, aerialLat: -40.0, roofY:  24, aerialY:  86, badge: 'M', title: 'L.A. LIVE Complex',      sub: 'Flagship Dining & Entertainment',   accent: '#fdba74', hex: 0xf97316, bg: 'rgba(48, 22, 10, 0.90)', maxDist: 290 },
    { lz: 1120, lat:  21.5, y: 24.5, aerialZ: 1120, aerialLat:  36.0, roofY: 132, aerialY: 174, badge: 'M', title: 'Circa LA Towers',        sub: 'South Park · Trendy Dining',        accent: '#fdba74', hex: 0xf97316, bg: 'rgba(48, 22, 10, 0.90)', maxDist: 290 },
    { lz: 1185, lat: -95.0, y: 31.0, aerialZ: 1166, aerialLat: -116.0, roofY: 36, aerialY:  86, badge: '★', title: 'Peacock Theater',        sub: 'L.A. LIVE · 7,100-Seat Venue',      accent: '#c4b5fd', hex: 0xa78bfa, bg: 'rgba(26, 20, 52, 0.90)', maxDist: 290 },
    { lz: 1345, lat: -24.0, y: 31.0, aerialZ: 1345, aerialLat: -76.0, roofY:  42, aerialY: 102, badge: '★', title: 'Crypto.com Arena',       sub: 'Home of the Lakers · Star Plaza',   accent: '#c4b5fd', hex: 0xa78bfa, bg: 'rgba(26, 20, 52, 0.90)', maxDist: 340 },
    { lz: 1546, lat: -48.0, y: 36.0, aerialZ: 1585, aerialLat: -136.0, roofY: 40, aerialY:  98, badge: '★', title: 'LA Convention Center',   sub: 'South & West Halls · Glass Towers', accent: '#5eead4', hex: 0x14b8a6, bg: 'rgba(10, 42, 46, 0.90)', maxDist: 360 },
  ];

  // Attach to `root` (NOT `streetGroup`) so Landmark Building Markers display in BOTH `3D Digital Twin Drive` AND `Free Orbit GIS` / `Full-Windshield AR`!
  const landmarkPinGroup = new THREE.Group();
  root.add(landmarkPinGroup);
  const landmarkPinNodes = [];
  for (const sp of LANDMARK_PIN_SPECS) {
    const cx = routeCenterX(sp.lz);
    const lx = cx + sp.lat;
    const acx = routeCenterX(sp.aerialZ);
    const alx = acx + sp.aerialLat;
    const [wx, wz] = heroLocalToWorld(lx, sp.lz);
    const tex = makeLandmarkBadgeTex(sp);
    const sMat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false });
    const spr = new THREE.Sprite(sMat);
    spr.position.set(lx, sp.y, sp.lz);
    spr.scale.set(16.0, 3.55, 1);
    spr.renderOrder = 32;

    const stemMat = new THREE.MeshBasicMaterial({ color: sp.hex, transparent: true, opacity: 0.65, depthWrite: false });
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 8), stemMat);
    const dotMat = new THREE.MeshBasicMaterial({ color: sp.hex, transparent: true, opacity: 0.92 });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), dotMat);

    landmarkPinGroup.add(spr, stem, dot);
    landmarkPinNodes.push({
      spr, sMat, stem, stemMat, dot, dotMat,
      streetX: lx, streetZ: sp.lz, baseY: sp.y,
      aerialX: alx, aerialZ: sp.aerialZ, roofY: sp.roofY, aerialY: sp.aerialY,
      worldX: wx, worldZ: wz, maxDist: sp.maxDist || 275,
    });
  }
  let landmarksEnabled = true;
  let currentAerialMode = false;
  let lastEgoX = null;
  let lastEgoZ = null;
  let heroAnimT = 0;

  function syncStreetLandmarks(egoX, egoZ) {
    for (let i = 0; i < landmarkPinNodes.length; i++) {
      const lp = landmarkPinNodes[i];
      if (egoX === null || egoZ === null) {
        lp.spr.visible = false;
        lp.stem.visible = false;
        lp.dot.visible = false;
        continue;
      }
      const d = Math.hypot(lp.worldX - egoX, lp.worldZ - egoZ);
      const vis = d > 10 && d < lp.maxDist;
      lp.spr.visible = vis;
      lp.stem.visible = vis;
      lp.dot.visible = vis;
      if (vis) {
        const fadeIn = Math.min(1, (d - 10) / 14);
        const fadeOut = Math.min(1, (lp.maxDist - d) / 65);
        const alpha = fadeIn * fadeOut;
        lp.sMat.opacity = alpha * 0.96;
        lp.stemMat.opacity = alpha * 0.58;
        lp.dotMat.opacity = alpha * 0.92;
        const sc = Math.max(0.55, Math.min(1.55, d / 86));
        lp.spr.scale.set(16.0 * sc, 3.55 * sc, 1);
        lp.spr.position.y = lp.baseY + Math.sin(heroAnimT * 2.0 + i) * 0.28;
      }
    }
  }

  function applyLandmarkLayout(isAerial) {
    currentAerialMode = !!isAerial;
    for (let i = 0; i < landmarkPinNodes.length; i++) {
      const lp = landmarkPinNodes[i];
      if (isAerial) {
        // Bird's-eye Free Orbit GIS / Full-Windshield AR layout: crisp balanced aerial tags above rooftops!
        lp.spr.visible = true;
        lp.stem.visible = true;
        lp.dot.visible = true;
        lp.sMat.opacity = 0.95;
        lp.stemMat.opacity = 0.58;
        lp.dotMat.opacity = 0.94;
        lp.spr.position.set(lp.aerialX, lp.aerialY, lp.aerialZ);
        lp.spr.scale.set(64, 14.2, 1);
        const aStemH = Math.max(16, lp.aerialY - lp.roofY - 8);
        lp.stem.position.set(lp.aerialX, lp.roofY + aStemH * 0.5, lp.aerialZ);
        lp.stem.scale.set(0.55, aStemH, 0.55);
        lp.dot.position.set(lp.aerialX, lp.roofY + 1.5, lp.aerialZ);
        lp.dot.scale.setScalar(2.1);
      } else {
        // Street-level 3D Digital Twin Drive layout (strictly resets scale so aerial sizes NEVER leak to street view!)
        const sStemH = Math.max(5.5, Math.min(22, lp.baseY - 6.5));
        lp.spr.position.set(lp.streetX, lp.baseY, lp.streetZ);
        lp.spr.scale.set(16.0, 3.55, 1);
        lp.stem.position.set(lp.streetX, lp.baseY - 1.8 - sStemH * 0.5, lp.streetZ);
        lp.stem.scale.set(0.11, sStemH, 0.11);
        lp.dot.position.set(lp.streetX, lp.baseY - 1.8 - sStemH, lp.streetZ);
        lp.dot.scale.setScalar(0.42);
      }
    }
    if (!isAerial) syncStreetLandmarks(lastEgoX, lastEgoZ);
  }
  applyLandmarkLayout(false);

  // 2 Animated LA Metro Rapid Transit Buses driving strictly centered inside the Red BUS ONLY lane (z = 218..1010)!
  const metroBuses = [
    { mesh: buildLAMetroBus(matDarkSteel, matWarmSoffit), z: 270, speed: 9.2 },
    { mesh: buildLAMetroBus(matDarkSteel, matWarmSoffit), z: 660, speed: 8.6 },
  ];
  for (const b of metroBuses) {
    b.mesh.userData.dynamic = true;
    streetGroup.add(b.mesh);
  }

  // GPU Draw-Call Batching & Static Matrix Freezing: collapses ~950+ corridor meshes into ~45 draw calls!
  batchStaticGroup(archGroup, { archSwappables });
  batchStaticGroup(streetGroup);

  function update(dt, egoX = null, egoZ = null) {
    heroAnimT += dt;
    if (egoX !== null && egoZ !== null) { lastEgoX = egoX; lastEgoZ = egoZ; }
    // Animate Westin Bonaventure's iconic exterior panoramic glass elevator pods gliding smoothly up & down!
    elevPod.position.y = 48 + Math.sin(heroAnimT * 0.45) * 28;
    elevPodN.position.y = 52 + Math.cos(heroAnimT * 0.38) * 26;

    // Landmark Building Markers:
    // - In Free Orbit GIS / Full-Windshield AR Pass 1: ALL 11 landmark tags remain crisp & gently floating!
    // - In 3D Digital Twin Drive: smart distance-based fade & scale so nearby landmarks read clearly without clutter!
    if (landmarksEnabled) {
      if (currentAerialMode) {
        for (let i = 0; i < landmarkPinNodes.length; i++) {
          const lp = landmarkPinNodes[i];
          lp.spr.position.y = lp.aerialY + Math.sin(heroAnimT * 1.8 + i) * 1.2;
        }
      } else {
        syncStreetLandmarks(lastEgoX, lastEgoZ);
      }
    }

    for (const b of metroBuses) {
      const distStep = b.speed * dt;
      b.z += distStep;
      if (b.z > 1008) b.z = 220;
      const cx = routeCenterX(b.z);
      const ang = routeAngleAt(b.z);
      b.mesh.position.set(cx - 5.12 * Math.cos(ang), 0.15, b.z + 5.12 * Math.sin(ang));
      b.mesh.rotation.y = ang;
      const wheels = b.mesh.userData.wheels;
      if (wheels) {
        const dSpin = distStep / 0.48;
        for (let i = 0; i < wheels.length; i++) wheels[i].rotation.x += dSpin;
      }
    }
  }

  function setAerialMode(isAerial, hideStreetOverlays = false) {
    streetGroup.visible = !isAerial;
    landmarkPinGroup.visible = landmarksEnabled && !hideStreetOverlays;
    if (currentAerialMode !== !!isAerial) applyLandmarkLayout(isAerial);
    for (const item of archSwappables) {
      const isGlass = isAerial && (item.zone === 'office' || item.zone === 'urban');
      item.mesh.material = isAerial ? resolveAerialMat(item.zone) : item.pbrMat;
      item.mesh.renderOrder = isGlass ? 14 : (isAerial ? 2 : 0);
    }
  }

  function setLandmarkVisibility(on) {
    landmarksEnabled = !!on;
    landmarkPinGroup.visible = landmarksEnabled;
  }

  return { group: root, colliders, setAerialMode, setLandmarkVisibility, update };
}
