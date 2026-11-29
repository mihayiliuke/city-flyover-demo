import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function polygonArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    area += x0 * z1 - x1 * z0;
  }
  return area * 0.5;
}

function createWhiteModelGeos(pts, height) {
  if (pts.length < 3) return null;
  const area = polygonArea(pts);
  if (Math.abs(area) < 14) return null;

  const ring = area > 0 ? [...pts].reverse() : pts;
  const n = ring.length;
  const wallPos = new Float32Array(n * 6 * 3);
  const wallNorm = new Float32Array(n * 6 * 3);

  let pIdx = 0;
  let nIdx = 0;
  for (let i = 0; i < n; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % n];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.15) continue;

    const nx = dz / segLen;
    const nz = -dx / segLen;
    const verts = [
      x0, 0, z0,
      x1, 0, z1,
      x1, height, z1,
      x0, 0, z0,
      x1, height, z1,
      x0, height, z0,
    ];
    for (let k = 0; k < 18; k++) wallPos[pIdx++] = verts[k];
    for (let k = 0; k < 6; k++) {
      wallNorm[nIdx++] = nx;
      wallNorm[nIdx++] = 0;
      wallNorm[nIdx++] = nz;
    }
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.BufferAttribute(wallPos.subarray(0, pIdx), 3));
  wallGeo.setAttribute('normal', new THREE.BufferAttribute(wallNorm.subarray(0, nIdx), 3));

  const shape = new THREE.Shape();
  shape.moveTo(ring[0][0], -ring[0][1]);
  for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
  shape.closePath();
  const roofGeo = new THREE.ShapeGeometry(shape);
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.translate(0, height, 0);
  roofGeo.deleteAttribute('uv');
  const roofNonIdx = roofGeo.index ? roofGeo.toNonIndexed() : roofGeo;
  roofGeo.dispose();

  return { wallGeo, roofGeo: roofNonIdx };
}

function createRoadStripGeo(pts, width, yElev) {
  if (pts.length < 2) return null;
  const hw = width * 0.5;
  const positions = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.25) continue;
    const px = (-dz / len) * hw;
    const pz = (dx / len) * hw;
    const a = [x0 + px, yElev, z0 + pz];
    const b = [x0 - px, yElev, z0 - pz];
    const c = [x1 - px, yElev, z1 - pz];
    const d = [x1 + px, yElev, z1 + pz];
    positions.push(...a, ...c, ...b, ...a, ...d, ...c);
  }
  if (!positions.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

export function createAestheticWhiteModelMaterial({
  isHudMode = false,
  fogColor = 0xcfe0f2,
  fogDensity = 0.00055,
} = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.55, 0.78, -0.35).normalize() },
      uFogColor: { value: new THREE.Color(fogColor) },
      uFogDensity: { value: fogDensity },
      uBaseColor: { value: new THREE.Color(isHudMode ? 0x9fb3c8 : 0xc5d0dc) },
      uMidColor: { value: new THREE.Color(isHudMode ? 0xdbe7f4 : 0xeef2f7) },
      uCrownColor: { value: new THREE.Color(isHudMode ? 0xf8fbff : 0xffffff) },
      uShadowTint: { value: new THREE.Color(isHudMode ? 0x627c9c : 0x99adc4) },
      uSunTint: { value: new THREE.Color(isHudMode ? 0xf4f9ff : 0xfff8ec) },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vDist;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 mv = viewMatrix * wp;
        vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uBaseColor;
      uniform vec3 uMidColor;
      uniform vec3 uCrownColor;
      uniform vec3 uShadowTint;
      uniform vec3 uSunTint;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vDist;

      void main() {
        vec3 N = normalize(vNormalW);
        float ndl = max(dot(N, uSunDir), 0.0);
        float skyBounce = 0.5 + 0.5 * N.y;

        float hAO = smoothstep(0.0, 22.0, vWorldPos.y);
        float hCrown = smoothstep(35.0, 210.0, vWorldPos.y);
        vec3 albedo = mix(uBaseColor, uMidColor, hAO);
        albedo = mix(albedo, uCrownColor, hCrown * 0.65);

        float isWall = 1.0 - step(0.85, abs(N.y));
        float storyLine = sin(vWorldPos.y * 1.55) * 0.5 + 0.5;
        albedo *= 1.0 - isWall * (1.0 - smoothstep(0.08, 0.24, storyLine)) * 0.055;
        albedo = mix(albedo, uCrownColor, step(0.85, N.y) * 0.22);

        vec3 lighting = mix(uShadowTint, uSunTint, ndl * 0.78 + skyBounce * 0.22);
        vec3 col = albedo * lighting * (0.86 + 0.24 * hAO);

        float fogF = 1.0 - exp(-pow(vDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createAerialRouteShader({
  colorA = 0x00d8ff,
  colorB = 0x34f5a8,
  baseAlpha = 0.62,
  borderAlpha = 0.90,
  chevFreq = 52.0,
  chevSpeed = 4.2,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uOpacityMul: { value: 1.0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacityMul;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        float edge = abs(vUv.x - 0.5) * 2.0;
        float core = 1.0 - smoothstep(0.65, 1.0, edge);
        float border = smoothstep(0.72, 0.90, edge) * (1.0 - smoothstep(0.94, 1.0, edge));
        float chevCoord = vUv.y * ${chevFreq.toFixed(1)} - uTime * ${chevSpeed.toFixed(1)};
        float chev = smoothstep(0.18, 0.0, abs(fract(chevCoord + abs(vUv.x - 0.5) * 0.7) - 0.5));
        vec3 baseCol = mix(uColorA, uColorB, smoothstep(0.0, 1.0, vUv.y));
        vec3 col = baseCol * (1.05 + chev * 1.15 + border * 1.25);
        float alpha = clamp((core * ${baseAlpha.toFixed(2)} + chev * 0.45 + border * ${borderAlpha.toFixed(2)}) * uOpacityMul, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

function buildRibbonGeoFromCurve(curve, halfW, sampleCount) {
  const pts = curve.getPoints(sampleCount);
  const rPos = [];
  const rUv = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.05) continue;
    const perp = new THREE.Vector3(-dir.z / len, 0, dir.x / len).multiplyScalar(halfW);
    const v0 = i / (pts.length - 1);
    const v1 = (i + 1) / (pts.length - 1);
    const a = p0.clone().add(perp);
    const b = p0.clone().sub(perp);
    const c = p1.clone().sub(perp);
    const d = p1.clone().add(perp);
    rPos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
    rUv.push(0, v0, 1, v1, 1, v0, 0, v0, 0, v1, 1, v1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  return geo;
}

/**
 * Maps Parking hourly price ($) -> Blue Color Depth!
 * Light airy sky-blue ($6-10) -> Medium cobalt ($14-18) -> Deep royal navy ($22-28).
 * Full garages (spots === 0) are desaturated & dimmed!
 */
function getParkingVisualSpec(price, spots, isBest) {
  if (spots === 0) {
    return {
      hex: 0x64748b,
      css: '#94a3b8',
      bg: 'rgba(20, 28, 42, 0.56)',
      badgeBg: '#475569',
      badgeText: '#cbd5e1',
      tierLabel: 'FULL',
      isFull: true,
    };
  }
  if (price <= 10) {
    // Low price -> Light bright sky-blue!
    return {
      hex: 0x7dd3fc,
      css: '#7dd3fc',
      bg: 'rgba(14, 52, 86, 0.90)',
      badgeBg: '#7dd3fc',
      badgeText: '#082036',
      tierLabel: isBest ? `$${price}/hr · ★ BEST` : `$${price}/hr · Budget`,
      isFull: false,
    };
  }
  if (price <= 18) {
    // Mid price -> Medium vivid cobalt blue!
    return {
      hex: 0x2563eb,
      css: '#60a5fa',
      bg: 'rgba(18, 42, 98, 0.92)',
      badgeBg: '#2563eb',
      badgeText: '#eff6ff',
      tierLabel: `$${price}/hr · Standard`,
      isFull: false,
    };
  }
  // High price -> Deep dark royal navy-indigo!
  return {
    hex: 0x1e3a8a,
    css: '#3b82f6',
    bg: 'rgba(12, 20, 56, 0.94)',
    badgeBg: '#1e3a8a',
    badgeText: '#dbeafe',
    tierLabel: `$${price}/hr · Premium`,
    isFull: false,
  };
}

/**
 * Enriches real OSM POIs with realistic parking pricing & live occupancy telemetry,
 * and identifies the #1 Recommended Parking (available + best price/distance score)
 * and #1 Recommended Gas Station (nearest to route).
 */
export function analyzeCityPois(cityData) {
  const rawPois = cityData.pois || [];
  const pricePalette = [8, 16, 26, 10, 22, 14, 28];
  const spotsPalette = [48, 0, 32, 64, 0, 19, 12]; // Realistic mix: some available, some FULL (0 spots)!

  let pIdx = 0;
  const enriched = rawPois.map((poi) => {
    if (poi.cat === 'parking') {
      const price = pricePalette[pIdx % pricePalette.length];
      const spots = spotsPalette[pIdx % spotsPalette.length];
      pIdx++;
      return { ...poi, price, spots, isBest: false };
    }
    return { ...poi };
  });

  // Pick #1 Best Recommended Parking (must have spots > 0; balances low price & close distance!)
  let bestParking = null;
  let bestScore = 1e9;
  for (const p of enriched) {
    if (p.cat === 'parking' && p.spots > 0) {
      const score = p.price * 14 + p.dist;
      if (score < bestScore) {
        bestScore = score;
        bestParking = p;
      }
    }
  }
  if (bestParking) bestParking.isBest = true;

  // Pick #1 Nearest Recommended Gas Station
  let bestFuel = null;
  for (const p of enriched) {
    if (p.cat === 'fuel') {
      if (!bestFuel || p.dist < bestFuel.dist) bestFuel = p;
    }
  }
  if (bestFuel) bestFuel.isBest = true;

  return { enriched, bestParking, bestFuel };
}

/**
 * Builds an ultra-fast, aesthetic White-Model 3D GIS City with:
 * - Price-shaded & occupancy-highlighted Parking POIs (Light Blue $ -> Deep Navy $$$; Dimmed when Full!)
 * - Range-reactive Gas Station POIs (brightness & pulse dynamically linked to vehicle remaining range!)
 * - Auto Repair POIs
 * - Soft pale-blue detour branch guidance ribbons to the #1 Recommended Parking & #1 Nearest Gas Station!
 */
export function buildAerialWhiteCity(cityData) {
  const root = new THREE.Group();

  const groundMat = new THREE.MeshBasicMaterial({ color: 0xb9c8d9 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.05;
  root.add(ground);

  const majorGeos = [];
  const localGeos = [];
  for (const r of cityData.roads) {
    const isMajor = r.t === 'motorway' || r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary';
    const g = createRoadStripGeo(r.p, isMajor ? r.w + 1.5 : r.w, isMajor ? 0.14 : 0.08);
    if (!g) continue;
    if (isMajor) majorGeos.push(g);
    else localGeos.push(g);
  }
  if (majorGeos.length) {
    root.add(new THREE.Mesh(mergeGeometries(majorGeos, false), new THREE.MeshBasicMaterial({ color: 0x3b4d63 })));
    majorGeos.forEach((g) => g.dispose());
  }
  if (localGeos.length) {
    root.add(new THREE.Mesh(mergeGeometries(localGeos, false), new THREE.MeshBasicMaterial({ color: 0x627790 })));
    localGeos.forEach((g) => g.dispose());
  }

  const wallList = [];
  const roofList = [];
  for (const b of cityData.buildings) {
    const geos = createWhiteModelGeos(b.p, b.h);
    if (!geos) continue;
    wallList.push(geos.wallGeo);
    roofList.push(geos.roofGeo);
  }

  const whiteMat = createAestheticWhiteModelMaterial({
    isHudMode: true,
    fogColor: 0x162438,
    fogDensity: 0.00052,
  });

  if (wallList.length) {
    root.add(new THREE.Mesh(mergeGeometries(wallList, false), whiteMat));
    wallList.forEach((g) => g.dispose());
  }
  if (roofList.length) {
    root.add(new THREE.Mesh(mergeGeometries(roofList, false), whiteMat));
    roofList.forEach((g) => g.dispose());
  }

  // Primary Recommended Navigation Route
  const routeVecs = cityData.route.map(([x, z]) => new THREE.Vector3(x, 1.3, z));
  const routeCurve = new THREE.CatmullRomCurve3(routeVecs, false, 'centripetal', 0.12);
  const routeGeo = buildRibbonGeoFromCurve(routeCurve, 4.4, 180);
  const routeShaderMat = createAerialRouteShader();
  const routeRibbon = new THREE.Mesh(routeGeo, routeShaderMat);
  routeRibbon.renderOrder = 8;
  root.add(routeRibbon);

  // Moving Ego Vehicle Beacon
  const startPos = routeCurve.getPointAt(0);
  const startTan = routeCurve.getTangentAt(0).normalize();
  const destPos = routeCurve.getPointAt(1);

  const egoMarker = new THREE.Group();
  const egoDot = new THREE.Mesh(new THREE.SphereGeometry(5.2, 16, 12), new THREE.MeshBasicMaterial({ color: 0x38f2ff }));
  egoDot.position.y = 4.5;
  const egoPulseMat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const egoPulse = new THREE.Mesh(new THREE.RingGeometry(7.5, 12.5, 32), egoPulseMat);
  egoPulse.rotation.x = -Math.PI / 2;
  egoPulse.position.y = 2.0;
  const egoBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 3.0, 52, 14, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38f2ff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  egoBeam.position.y = 28;
  egoMarker.add(egoDot, egoPulse, egoBeam);
  egoMarker.position.copy(startPos);
  root.add(egoMarker);

  // Emerald Destination Beacon
  const destRingMat = new THREE.MeshBasicMaterial({
    color: 0x34f5a8, transparent: true, opacity: 0.90, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const destRing = new THREE.Mesh(new THREE.RingGeometry(10, 16, 36), destRingMat);
  destRing.rotation.x = -Math.PI / 2;
  destRing.position.set(destPos.x, 2.2, destPos.z);
  const destBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 7.5, 185, 18, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34f5a8, transparent: true, opacity: 0.30, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  destBeam.position.set(destPos.x, 94, destPos.z);
  const destOrb = new THREE.Mesh(new THREE.OctahedronGeometry(9.5, 0), new THREE.MeshBasicMaterial({ color: 0x6ee7b7 }));
  destOrb.position.set(destPos.x, 128, destPos.z);
  root.add(destRing, destBeam, destOrb);

  // --- Enriched Real POIs + Soft Pale-Blue Detour Branches to Best Parking & Best Gas Station ---
  const { enriched, bestParking, bestFuel } = analyzeCityPois(cityData);

  function nearestRoutePoint(px, pz) {
    let bestPt = startPos;
    let bestD = 1e9;
    for (let i = 0; i <= 80; i++) {
      const pt = routeCurve.getPointAt(i / 80);
      const d = Math.hypot(pt.x - px, pt.z - pz);
      if (d < bestD) { bestD = d; bestPt = pt; }
    }
    return bestPt;
  }

  // Soft pale-blue detour branch ribbons on the 3D GIS map!
  const branchShaders = [];
  let fuelBranchMat = null;
  let parkingBranchMesh = null;
  let fuelBranchMesh = null;

  function addDetourBranch(poi, isFuel) {
    if (!poi) return null;
    const anchor = nearestRoutePoint(poi.x, poi.z);
    const target = new THREE.Vector3(poi.x, 1.35, poi.z);
    // Clean L-shaped urban block turn midpoint
    const mid = new THREE.Vector3((anchor.x + target.x) * 0.5, 1.35, anchor.z + (target.z - anchor.z) * 0.35);
    const bCurve = new THREE.CatmullRomCurve3([anchor.clone().setY(1.35), mid, target]);
    const bGeo = buildRibbonGeoFromCurve(bCurve, 2.8, 36);
    const bMat = createAerialRouteShader({
      colorA: 0x93c5fd,
      colorB: 0xbae6fd,
      baseAlpha: 0.42,
      borderAlpha: 0.58,
      chevFreq: 18.0,
      chevSpeed: 2.8,
    });
    const bMesh = new THREE.Mesh(bGeo, bMat);
    bMesh.renderOrder = 7;
    root.add(bMesh);
    branchShaders.push(bMat);
    if (isFuel) fuelBranchMat = bMat;
    return bMesh;
  }

  parkingBranchMesh = addDetourBranch(bestParking, false);
  fuelBranchMesh = addDetourBranch(bestFuel, true);

  function createPoiLabelSprite(poi, visual) {
    const c = document.createElement('canvas');
    c.width = 560;
    c.height = 120;
    const ctx = c.getContext('2d');

    const r = 46;
    ctx.beginPath();
    ctx.moveTo(r + 8, 12);
    ctx.lineTo(552 - r, 12);
    ctx.quadraticCurveTo(552, 12, 552, 12 + r);
    ctx.lineTo(552, 108 - r);
    ctx.quadraticCurveTo(552, 108, 552 - r, 108);
    ctx.lineTo(r + 8, 108);
    ctx.quadraticCurveTo(8, 108, 8, 108 - r);
    ctx.lineTo(8, 12 + r);
    ctx.quadraticCurveTo(8, 12, r + 8, 12);
    ctx.closePath();
    ctx.fillStyle = visual.bg;
    ctx.fill();
    ctx.lineWidth = poi.isBest ? 6 : 4;
    ctx.strokeStyle = visual.css;
    ctx.stroke();

    // Emblem circle
    ctx.beginPath();
    ctx.arc(58, 60, 32, 0, Math.PI * 2);
    ctx.fillStyle = visual.badgeBg || visual.css;
    ctx.fill();
    ctx.fillStyle = visual.badgeText || '#07111e';
    ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(visual.badge, 58, 61);

    // Title
    ctx.textAlign = 'left';
    ctx.fillStyle = visual.isFull ? '#94a3b8' : '#f8fafc';
    ctx.font = '700 27px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    const title = poi.name.length > 21 ? `${poi.name.slice(0, 20)}…` : poi.name;
    ctx.fillText(title, 104, 46);

    // Subtitle (Parking shows Price & Spots; Fuel/Repair show Category & Distance)
    ctx.fillStyle = visual.css;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.fillText(visual.subText, 104, 82);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      opacity: visual.initOpacity ?? 1.0,
      depthTest: false,
      depthWrite: false,
    });
    const spr = new THREE.Sprite(mat);
    const sc = visual.isFull ? 0.72 : (poi.isBest ? 1.12 : 0.96);
    spr.scale.set(96 * sc, 20.6 * sc, 1);
    spr.renderOrder = poi.isBest ? 35 : (visual.isFull ? 22 : 30);
    return { spr, mat };
  }

  const poiGroups = {
    parking: new THREE.Group(),
    repair: new THREE.Group(),
    fuel: new THREE.Group(),
  };
  root.add(poiGroups.parking, poiGroups.repair, poiGroups.fuel);

  const poiRingGeo = new THREE.RingGeometry(5.5, 9.8, 24);
  const poiDotGeo = new THREE.SphereGeometry(3.6, 12, 10);

  const pulsingParkingRings = [];
  const fuelNodes = []; // Dynamic range-linked gas station handles!

  for (const poi of enriched) {
    const grp = new THREE.Group();
    grp.position.set(poi.x, 0, poi.z);

    if (poi.cat === 'parking') {
      const pv = getParkingVisualSpec(poi.price, poi.spots, poi.isBest);
      const isFull = pv.isFull;
      const stemH = isFull ? 36 : (poi.isBest ? 92 : 76);

      const ringMat = new THREE.MeshBasicMaterial({
        color: pv.hex,
        transparent: true,
        opacity: isFull ? 0.22 : (poi.isBest ? 0.95 : 0.80),
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(poiRingGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.0;

      const stemMat = new THREE.MeshBasicMaterial({
        color: pv.hex,
        transparent: true,
        opacity: isFull ? 0.16 : (poi.isBest ? 0.68 : 0.48),
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(isFull ? 0.6 : 1.1, isFull ? 1.0 : 2.1, stemH, 10, 1, true), stemMat);
      stem.position.y = stemH * 0.5;

      const dotMat = new THREE.MeshBasicMaterial({ color: pv.hex, transparent: true, opacity: isFull ? 0.30 : 1.0 });
      const dot = new THREE.Mesh(poiDotGeo, dotMat);
      dot.position.y = stemH;

      const subText = isFull
        ? `FULL · 0 spots · $${poi.price}/hr`
        : `${pv.tierLabel} · ${poi.spots} spots`;
      const { spr } = createPoiLabelSprite(poi, {
        ...pv,
        badge: isFull ? '0' : 'P',
        subText,
        initOpacity: isFull ? 0.34 : 1.0,
      });
      spr.position.y = stemH + (isFull ? 12 : 18);

      grp.add(ring, stem, dot, spr);
      poiGroups.parking.add(grp);
      if (!isFull) pulsingParkingRings.push({ ring, ringMat, isBest: poi.isBest });
    } else if (poi.cat === 'repair') {
      const hex = 0xf59e0b;
      const ring = new THREE.Mesh(
        poiRingGeo,
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.0;
      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.7, 68, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.36, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      stem.position.y = 34;
      const dot = new THREE.Mesh(poiDotGeo, new THREE.MeshBasicMaterial({ color: hex }));
      dot.position.y = 68;
      const { spr } = createPoiLabelSprite(poi, {
        css: '#fbbf24',
        bg: 'rgba(58, 34, 8, 0.88)',
        badgeBg: '#fbbf24',
        badgeText: '#1c1002',
        badge: 'FIX',
        subText: `AUTO REPAIR · ${poi.dist}m`,
      });
      spr.position.y = 84;
      grp.add(ring, stem, dot, spr);
      poiGroups.repair.add(grp);
    } else if (poi.cat === 'fuel') {
      const hex = 0xf43f5e;
      const ringMat = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const ring = new THREE.Mesh(poiRingGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 2.0;

      const stemMat = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.3, 92, 10, 1, true), stemMat);
      stem.position.y = 46;

      const dotMat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95 });
      const dot = new THREE.Mesh(poiDotGeo, dotMat);
      dot.position.y = 92;

      const { spr, mat: sprMat } = createPoiLabelSprite(poi, {
        css: '#fb7185',
        bg: 'rgba(72, 12, 28, 0.92)',
        badgeBg: '#fb7185',
        badgeText: '#24040d',
        badge: 'GAS',
        subText: poi.isBest ? `★ NEAREST FUEL · ${poi.dist}m` : `GAS STATION · ${poi.dist}m`,
      });
      spr.position.y = 110;
      grp.add(ring, stem, dot, spr);
      poiGroups.fuel.add(grp);
      fuelNodes.push({ ring, ringMat, stem, stemMat, dot, dotMat, spr, sprMat, isBest: poi.isBest });
    }
  }

  let fuelUrgency = 0.75; // 0 = full tank (dimmed), 1 = critical low range (strongly highlighted!)
  function setFuelRange(rangeKm) {
    // 420km -> 0.0 (calm/faded); 180km -> 0.45 (moderate); <= 60km -> 1.0 (high alert highlight!)
    fuelUrgency = Math.max(0, Math.min(1, (320 - rangeKm) / 260));
    const baseOpacity = 0.22 + fuelUrgency * 0.78;
    const stemScaleY = 0.45 + fuelUrgency * 0.75;
    for (const fn of fuelNodes) {
      const boost = fn.isBest ? 1.12 : 0.95;
      fn.stem.scale.set(0.7 + fuelUrgency * 0.65, stemScaleY, 0.7 + fuelUrgency * 0.65);
      fn.stem.position.y = 46 * stemScaleY;
      fn.stemMat.opacity = Math.min(0.88, (0.14 + fuelUrgency * 0.68) * boost);
      fn.dot.position.y = 92 * stemScaleY;
      fn.dotMat.opacity = Math.min(1.0, baseOpacity * boost);
      fn.spr.position.y = 92 * stemScaleY + 18;
      fn.sprMat.opacity = Math.min(1.0, (0.24 + fuelUrgency * 0.76) * boost);
      const s = (0.76 + fuelUrgency * 0.34) * (fn.isBest ? 1.08 : 0.96);
      fn.spr.scale.set(96 * s, 20.6 * s, 1);
    }
    if (fuelBranchMat) {
      fuelBranchMat.uniforms.uOpacityMul.value = 0.35 + fuelUrgency * 0.85;
    }
  }
  setFuelRange(95);

  function setPoiVisibility(filters) {
    poiGroups.parking.visible = !!filters.parking;
    poiGroups.repair.visible = !!filters.repair;
    poiGroups.fuel.visible = !!filters.fuel;
    if (parkingBranchMesh) parkingBranchMesh.visible = !!filters.parking;
    if (fuelBranchMesh) fuelBranchMesh.visible = !!filters.fuel;
  }

  // Single C2 continuous uniform-arc-length Cinema Flyover Spline
  const chordDir = new THREE.Vector3().subVectors(destPos, startPos).setY(0);
  const chordLen = Math.max(750, chordDir.length());
  chordDir.normalize();
  const chordRight = new THREE.Vector3(-chordDir.z, 0, chordDir.x).normalize();
  const midRoute = routeCurve.getPointAt(0.50);

  const p0 = startPos.clone().addScaledVector(startTan, -95).addScaledVector(chordRight, 55).add(new THREE.Vector3(0, 88, 0));
  const p1 = routeCurve.getPointAt(0.18).addScaledVector(chordDir, -195).addScaledVector(chordRight, 185).add(new THREE.Vector3(0, 225, 0));
  const p2 = routeCurve.getPointAt(0.45).addScaledVector(chordDir, -190).addScaledVector(chordRight, 265).add(new THREE.Vector3(0, 295, 0));
  const p3 = routeCurve.getPointAt(0.76).addScaledVector(chordDir, -110).addScaledVector(chordRight, 275).add(new THREE.Vector3(0, 275, 0));
  const p4 = midRoute.clone().addScaledVector(chordDir, chordLen * 0.44).addScaledVector(chordRight, chordLen * 0.58).add(new THREE.Vector3(0, Math.min(410, chordLen * 0.34), 0));

  const l0 = routeCurve.getPointAt(0.10).add(new THREE.Vector3(0, 14, 0));
  const l1 = routeCurve.getPointAt(0.32).add(new THREE.Vector3(0, 20, 0));
  const l2 = routeCurve.getPointAt(0.58).add(new THREE.Vector3(0, 22, 0));
  const l3 = routeCurve.getPointAt(0.86).add(new THREE.Vector3(0, 24, 0));
  const l4 = midRoute.clone().add(new THREE.Vector3(0, 18, 0));

  const camPosCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, p4], false, 'centripetal', 0.5);
  const camLookCurve = new THREE.CatmullRomCurve3([l0, l1, l2, l3, l4], false, 'centripetal', 0.5);

  return {
    root,
    routeCurve,
    camPosCurve,
    camLookCurve,
    startPos,
    startTan,
    destPos,
    bestParking,
    bestFuel,
    setPoiVisibility,
    setFuelRange,
    update(wallTime, drivenRatio = null) {
      routeShaderMat.uniforms.uTime.value = wallTime;
      for (const bm of branchShaders) bm.uniforms.uTime.value = wallTime;

      const egoU = drivenRatio !== null ? Math.max(0, Math.min(0.99, drivenRatio)) : ((wallTime * 0.008) % 0.14);
      const ep = routeCurve.getPointAt(egoU);
      egoMarker.position.set(ep.x, 0, ep.z);

      const p1Scale = 0.85 + 0.55 * ((wallTime * 0.85) % 1);
      egoPulse.scale.setScalar(p1Scale);
      egoPulseMat.opacity = 0.82 * (1.0 - ((wallTime * 0.85) % 1));

      const p2Scale = 0.9 + 0.45 * ((wallTime * 0.72) % 1);
      destRing.scale.setScalar(p2Scale);
      destRingMat.opacity = 0.88 * (1.0 - ((wallTime * 0.72) % 1));
      destOrb.rotation.y = wallTime * 1.4;
      destOrb.position.y = 126 + Math.sin(wallTime * 2.4) * 5.0;

      // Subtle breathing highlight on available parking garages
      const parkPulse = 1.0 + 0.18 * Math.sin(wallTime * 3.0);
      for (const pr of pulsingParkingRings) {
        pr.ring.scale.setScalar(pr.isBest ? parkPulse * 1.18 : parkPulse);
      }

      // Range-dependent Gas Station pulse speed & intensity!
      const pulseSpeed = 0.55 + fuelUrgency * 1.35;
      const ph = (wallTime * pulseSpeed) % 1;
      for (const fn of fuelNodes) {
        const ringSc = 0.85 + ph * (0.25 + fuelUrgency * 1.25);
        fn.ring.scale.setScalar(ringSc);
        fn.ringMat.opacity = (0.16 + fuelUrgency * 0.84) * (1.0 - ph * 0.72);
      }
    },
  };
}

export function buildHorizonWhiteSkyline(cityData) {
  const group = new THREE.Group();
  const [sx, sz] = cityData.route[0];
  const [nx, nz] = cityData.route[Math.min(3, cityData.route.length - 1)];
  const dx = nx - sx;
  const dz = nz - sz;
  const len = Math.hypot(dx, dz) || 1;
  const fx = dx / len;
  const fz = dz / len;
  const rx = -fz;
  const rz = fx;

  const wallList = [];
  const roofList = [];
  for (const b of cityData.buildings) {
    const localPts = b.p.map(([px, pz]) => {
      const vx = px - sx;
      const vz = pz - sz;
      const lx = vx * rx + vz * rz;
      const lz = -(vx * fx + vz * fz);
      return [lx, lz];
    });
    let cx = 0;
    let cz = 0;
    for (const [lx, lz] of localPts) { cx += lx; cz += lz; }
    cx /= localPts.length;
    cz /= localPts.length;
    if (Math.abs(cx) < 42 && cz > -210 && cz < 65) continue;
    if (b.h < 18 && Math.hypot(cx, cz) > 480) continue;

    const geos = createWhiteModelGeos(localPts, b.h);
    if (!geos) continue;
    wallList.push(geos.wallGeo);
    roofList.push(geos.roofGeo);
  }

  const horizonMat = createAestheticWhiteModelMaterial({
    isHudMode: false,
    fogColor: 0xcbe0f5,
    fogDensity: 0.00105,
  });

  if (wallList.length) {
    group.add(new THREE.Mesh(mergeGeometries(wallList, false), horizonMat));
    wallList.forEach((g) => g.dispose());
  }
  if (roofList.length) {
    group.add(new THREE.Mesh(mergeGeometries(roofList, false), horizonMat));
    roofList.forEach((g) => g.dispose());
  }
  return group;
}
