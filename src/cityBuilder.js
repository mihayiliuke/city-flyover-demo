import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createDTLAFacadeLibrary } from './facades.js';

/**
 * Computes signed area of a 2D polygon [[x, z], ...] so winding is normalized.
 */
function polygonArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    area += x0 * z1 - x1 * z0;
  }
  return area * 0.5;
}

/**
 * Checks minimum distance from point (px, pz) to a polyline segment array.
 */
function distToRoute(px, pz, routePts) {
  let best = 1e9;
  for (let i = 0; i < routePts.length - 1; i++) {
    const [ax, az] = routePts[i];
    const [bx, bz] = routePts[i + 1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz + 1e-6;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
    const cx = ax + dx * t, cz = az + dz * t;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Builds an extruded vertical wall + flat roof geometry for a real GIS building polygon [[x, z], ...]
 * with exact world-meter UVs (`u = wall perimeter in meters`, `v = height in meters`)
 * so world-scale PBR architectural facades map onto ALL 1,000+ real polygons with ZERO stretching!
 */
function createGISBuildingGeos(pts, height) {
  if (pts.length < 3) return null;
  const area = polygonArea(pts);
  if (Math.abs(area) < 12) return null; // Skip tiny shed noise

  // Normalize winding to CCW in (x, -z) shape coordinates so outward wall normals point OUT!
  const ring = area > 0 ? [...pts].reverse() : pts;

  // 1) Vertical wall quads with world-meter UVs
  const n = ring.length;
  const wallPos = new Float32Array(n * 6 * 3);
  const wallNorm = new Float32Array(n * 6 * 3);
  const wallUv = new Float32Array(n * 6 * 2);

  let pIdx = 0, nIdx = 0, uIdx = 0;
  let uAccum = 0;

  for (let i = 0; i < n; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % n];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.1) continue;

    // Outward normal for CW/CCW ring in XZ (with Y up)
    const nx = dz / segLen;
    const nz = -dx / segLen;

    const u0 = uAccum;
    const u1 = uAccum + segLen;
    uAccum = u1;

    // Tri 1: (x0,0,z0) -> (x1,0,z1) -> (x1,h,z1)
    // Tri 2: (x0,0,z0) -> (x1,h,z1) -> (x0,h,z0)
    const verts = [
      x0, 0, z0,
      x1, 0, z1,
      x1, height, z1,
      x0, 0, z0,
      x1, height, z1,
      x0, height, z0,
    ];
    const uvs = [
      u0, 0,
      u1, 0,
      u1, height,
      u0, 0,
      u1, height,
      u0, height,
    ];
    for (let k = 0; k < 18; k++) wallPos[pIdx++] = verts[k];
    for (let k = 0; k < 6; k++) {
      wallNorm[nIdx++] = nx;
      wallNorm[nIdx++] = 0;
      wallNorm[nIdx++] = nz;
    }
    for (let k = 0; k < 12; k++) wallUv[uIdx++] = uvs[k];
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.BufferAttribute(wallPos.subarray(0, pIdx), 3));
  wallGeo.setAttribute('normal', new THREE.BufferAttribute(wallNorm.subarray(0, nIdx), 3));
  wallGeo.setAttribute('uv', new THREE.BufferAttribute(wallUv.subarray(0, uIdx), 2));

  // 2) Flat rooftop cap via ShapeGeometry
  const shape = new THREE.Shape();
  shape.moveTo(ring[0][0], -ring[0][1]);
  for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
  shape.closePath();
  const roofGeo = new THREE.ShapeGeometry(shape);
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.translate(0, height, 0);

  // Convert indexed ShapeGeometry to non-indexed so mergeGeometries combines seamlessly
  const roofNonIdx = roofGeo.index ? roofGeo.toNonIndexed() : roofGeo;
  roofGeo.dispose();

  return { wallGeo, roofGeo: roofNonIdx };
}

/**
 * Builds a flat ribbon strip along a polyline [[x, z], ...] for real OpenStreetMap roads!
 */
function createRoadRibbonGeo(pts, width, yElev) {
  if (pts.length < 2) return null;
  const hw = width * 0.5;
  const positions = [];
  const normals = [];
  const uvs = [];
  let vAccum = 0;

  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const dx = x1 - x0, dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) continue;

    const px = (-dz / len) * hw;
    const pz = (dx / len) * hw;

    const a = [x0 + px, yElev, z0 + pz];
    const b = [x0 - px, yElev, z0 - pz];
    const c = [x1 - px, yElev, z1 - pz];
    const d = [x1 + px, yElev, z1 + pz];

    const v0 = vAccum * 0.08;
    const v1 = (vAccum + len) * 0.08;
    vAccum += len;

    positions.push(...a, ...c, ...b, ...a, ...d, ...c);
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
    uvs.push(0, v0, 1, v1, 1, v0, 0, v0, 0, v1, 1, v1);
  }

  if (positions.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Animated Luminous 3D Navigation Route Ribbon Shader (Apple Maps / Waymo aerial corridor look!)
 */
function createRouteRibbonShader() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x0ea5e9) },
      uColorB: { value: new THREE.Color(0x34d399) },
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
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;
      void main() {
        // Cross-ribbon edge highlight
        float edge = abs(vUv.x - 0.5) * 2.0;
        float core = 1.0 - smoothstep(0.68, 1.0, edge);
        float border = smoothstep(0.76, 0.92, edge) * (1.0 - smoothstep(0.95, 1.0, edge));

        // Flowing forward directional chevrons along the real 1km city route!
        float chevCoord = vUv.y * 46.0 - uTime * 3.8;
        float chevron = smoothstep(0.16, 0.0, abs(fract(chevCoord + abs(vUv.x - 0.5) * 0.72) - 0.5));

        vec3 baseCol = mix(uColorA, uColorB, smoothstep(0.0, 1.0, vUv.y));
        vec3 col = baseCol * (0.95 + chevron * 1.25 + border * 1.4);
        float alpha = clamp((core * 0.44 + chevron * 0.52 + border * 0.82), 0.0, 0.94);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Builds a complete REAL-GIS 3D City World (LA GeoHub LARIAC or Houston OSM 3D) with:
 *   - 1,000+ batched real-footprint, real-height buildings in ONLY 5 GPU draw calls!
 *   - Instant toggle between PBR Architectural Facades vs Raw Clay GIS LOD1 Massing!
 *   - 900+ real OpenStreetMap roads merged in 2 draw calls!
 *   - High-detail Street-Level Hero Zone right around the Ego Car (trees, streetlamps, retail awnings, moving traffic!)
 *   - Glowing 3D navigation route ribbon + Origin/Destination holographic beacons!
 */
export function buildRealGISCity(cityData, assets) {
  const root = new THREE.Group();

  // --- 1. Base Urban Ground Plane (clean matte urban block tone so dark OSM streets pop cleanly!) ---
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x5c636e,
    roughness: 0.94,
    metalness: 0.03,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3600, 3600), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // --- 2. Build Real OpenStreetMap Road Network (dark asphalt + light sidewalk curbs in 3 batched draw calls!) ---
  const curbRoadGeos = [];
  const primaryRoadGeos = [];
  const localRoadGeos = [];
  for (const r of cityData.roads) {
    const isMajor = r.t === 'motorway' || r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary';
    const geo = createRoadRibbonGeo(r.p, r.w, isMajor ? 0.075 : 0.055);
    if (!geo) continue;
    if (isMajor) {
      primaryRoadGeos.push(geo);
      const curbGeo = createRoadRibbonGeo(r.p, r.w + 3.2, 0.032);
      if (curbGeo) curbRoadGeos.push(curbGeo);
    } else {
      localRoadGeos.push(geo);
    }
  }

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0x828a96,
    roughness: 0.92,
    metalness: 0.02,
  });
  const asphaltMat = new THREE.MeshStandardMaterial({
    map: assets.textures.asphaltTex,
    normalMap: assets.textures.normTex,
    normalScale: new THREE.Vector2(0.75, 0.75),
    color: 0x2a2f38,
    roughness: 0.85,
    metalness: 0.06,
  });
  const localRoadMat = new THREE.MeshStandardMaterial({
    color: 0x333944,
    roughness: 0.88,
    metalness: 0.04,
  });

  if (curbRoadGeos.length) {
    const m = new THREE.Mesh(mergeGeometries(curbRoadGeos, false), curbMat);
    m.receiveShadow = true;
    root.add(m);
    curbRoadGeos.forEach((g) => g.dispose());
  }
  if (primaryRoadGeos.length) {
    const m = new THREE.Mesh(mergeGeometries(primaryRoadGeos, false), asphaltMat);
    m.receiveShadow = true;
    root.add(m);
    primaryRoadGeos.forEach((g) => g.dispose());
  }
  if (localRoadGeos.length) {
    const m = new THREE.Mesh(mergeGeometries(localRoadGeos, false), localRoadMat);
    m.receiveShadow = true;
    root.add(m);
    localRoadGeos.forEach((g) => g.dispose());
  }

  // --- 3. Extrude ALL 1,000+ Real GIS Buildings into 4 World-Scale PBR Style Buckets + 1 Roof Mesh! ---
  const facadeLib = createDTLAFacadeLibrary();
  // Create 4 world-meter PBR materials (`repeat = (1/14.4, 1/15.2)` maps meters directly to 4-bay / 4-story tiles!)
  const pbrMats = [0, 1, 2, 3].map((styleIdx) => {
    const mat = facadeLib.getTowerMaterial(styleIdx, 14.4, 15.2);
    for (const k of ['map', 'roughnessMap', 'metalnessMap', 'normalMap', 'emissiveMap']) {
      if (mat[k]) {
        mat[k].repeat.set(1 / 14.4, 1 / 15.2);
        mat[k].needsUpdate = true;
      }
    }
    mat.emissiveIntensity = 0.20;
    return mat;
  });

  // Raw LOD1 Architectural Clay Material (for 1-click Raw GIS vs PBR Enhanced comparison!)
  const rawClayMats = [
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.82, metalness: 0.05 }),
    new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.85, metalness: 0.04 }),
    new THREE.MeshStandardMaterial({ color: 0xb8c4d4, roughness: 0.80, metalness: 0.08 }),
    new THREE.MeshStandardMaterial({ color: 0xc9c2b8, roughness: 0.86, metalness: 0.04 }),
  ];

  const wallBuckets = [[], [], [], []];
  const roofBucket = [];

  const [startX, startZ] = cityData.route[0];
  for (let i = 0; i < cityData.buildings.length; i++) {
    const b = cityData.buildings[i];
    // Compute centroid to keep the Ego Car starting road spot cleanly clear!
    let cx = 0, cz = 0;
    for (const [px, pz] of b.p) { cx += px; cz += pz; }
    cx /= b.p.length; cz /= b.p.length;
    if (Math.hypot(cx - startX, cz - startZ) < 11.5) continue;

    const geos = createGISBuildingGeos(b.p, b.h);
    if (!geos) continue;

    // Assign realistic architectural style based on real measured height!
    let styleIdx = 1;
    if (b.h >= 90) styleIdx = i % 2 === 0 ? 0 : 2;       // Glass curtain-wall / Dark steel skyscrapers!
    else if (b.h >= 38) styleIdx = i % 3 === 0 ? 0 : 1;  // Limestone Beaux-Arts / Modern mid-rise!
    else styleIdx = i % 2 === 0 ? 3 : 1;                 // Terracotta brick / Classic low-rise commercial!

    wallBuckets[styleIdx].push(geos.wallGeo);
    roofBucket.push(geos.roofGeo);
  }

  const wallMeshes = [];
  for (let s = 0; s < 4; s++) {
    if (!wallBuckets[s].length) continue;
    const merged = mergeGeometries(wallBuckets[s], false);
    const mesh = new THREE.Mesh(merged, pbrMats[s]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    wallMeshes.push({ mesh, styleIdx: s });
    wallBuckets[s].forEach((g) => g.dispose());
  }

  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.90, metalness: 0.08 });
  const rawRoofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.84, metalness: 0.04 });
  let roofMesh = null;
  if (roofBucket.length) {
    roofMesh = new THREE.Mesh(mergeGeometries(roofBucket, false), roofMat);
    roofMesh.receiveShadow = true;
    root.add(roofMesh);
    roofBucket.forEach((g) => g.dispose());
  }

  // --- 4. Real 3D Route Curve (snapped 100% to OSM road network!), Glowing Corridor Ribbon & Beacons ---
  const routeVecs = cityData.route.map(([x, z]) => new THREE.Vector3(x, 0.28, z));
  const routeCurve = new THREE.CatmullRomCurve3(routeVecs, false, 'centripetal', 0.12);
  const routeSampleCount = 180;
  const routePts = routeCurve.getPoints(routeSampleCount);

  // Build sleek luminous route ribbon (width 4.0m) with normalized [0..1] V UV along full route!
  const rPos = [], rUv = [];
  const halfRW = 2.0;
  for (let i = 0; i < routePts.length - 1; i++) {
    const p0 = routePts[i], p1 = routePts[i + 1];
    const dir = new THREE.Vector3().subVectors(p1, p0);
    const len = dir.length();
    if (len < 0.01) continue;
    const perp = new THREE.Vector3(-dir.z / len, 0, dir.x / len).multiplyScalar(halfRW);
    const v0 = i / (routePts.length - 1);
    const v1 = (i + 1) / (routePts.length - 1);

    const a = p0.clone().add(perp), b = p0.clone().sub(perp);
    const c = p1.clone().sub(perp), d = p1.clone().add(perp);
    rPos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
    rUv.push(0, v0, 1, v1, 1, v0, 0, v0, 0, v1, 1, v1);
  }
  const routeGeo = new THREE.BufferGeometry();
  routeGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  routeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  const routeShaderMat = createRouteRibbonShader();
  const routeRibbon = new THREE.Mesh(routeGeo, routeShaderMat);
  routeRibbon.renderOrder = 10;
  root.add(routeRibbon);

  // --- 5. High-Detail Street-Level Hero Zone Around Ego Car (Trees, Streetlamps, Sidewalk Awnings, Traffic!) ---
  const heroGroup = new THREE.Group();
  root.add(heroGroup);

  // Compute real heading of route[0] -> route[1] so Ego Car & street furniture align 100% with the real avenue!
  const startPos = routeCurve.getPoint(0);
  const startTan = routeCurve.getTangent(0).normalize();
  const startHeading = Math.atan2(startTan.x, startTan.z); // Three.js Y-rotation facing along startTan!
  const rightVec = new THREE.Vector3(-startTan.z, 0, startTan.x).normalize();

  // Ego Executive Sedan positioned on the real downtown street!
  const egoCar = assets.createSedan(0xdce3ec);
  egoCar.position.set(startPos.x, 0.06, startPos.z);
  egoCar.rotation.y = startHeading;
  heroGroup.add(egoCar);

  // Subtle glowing Ego Origin Halo Ring around Ego Car (visible both at street level and from 230m aerial view!)
  const egoRingMat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const egoRing = new THREE.Mesh(new THREE.RingGeometry(2.6, 3.4, 36), egoRingMat);
  egoRing.rotation.x = -Math.PI / 2;
  egoRing.position.set(startPos.x, 0.22, startPos.z);
  heroGroup.add(egoRing);

  // Destination Beacon Pillar + Pulsing Emerald Rings at route end!
  const destPos = routeCurve.getPoint(1);
  const destRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const destRing = new THREE.Mesh(new THREE.RingGeometry(5.5, 8.2, 42), destRingMat);
  destRing.rotation.x = -Math.PI / 2;
  destRing.position.set(destPos.x, 0.40, destPos.z);
  const destBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 4.2, 115, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34d399, transparent: true, opacity: 0.24, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  destBeam.position.set(destPos.x, 58, destPos.z);
  root.add(destRing, destBeam);

  // Street-level Real Poly Haven 3D Trees (with lush canopy clusters) + Streetlamps + Crisp Lane Markings!
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.42, metalness: 0.82 });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff5db, emissive: 0xffd28a, emissiveIntensity: 2.2 });
  const laneMarkMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.72, depthWrite: false });
  const foliageMats = [
    new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.90, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: 0x4d8042, roughness: 0.88, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: 0x2f5a2c, roughness: 0.92, metalness: 0.02 }),
  ];
  const crownGeo = new THREE.IcosahedronGeometry(1.15, 1);

  for (let d = -24; d <= 168; d += 12) {
    const u = Math.max(0, Math.min(0.95, d / (cityData.routeKm * 1000)));
    const pt = d < 0
      ? startPos.clone().addScaledVector(startTan, d)
      : routeCurve.getPoint(u);
    const tan = d < 0 ? startTan : routeCurve.getTangent(u).normalize();
    const sideR = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const hdg = Math.atan2(tan.x, tan.z);

    // Crisp dashed lane markings running PARALLEL to the real boulevard!
    for (const laneOff of [-3.6, 3.6]) {
      const mp = pt.clone().addScaledVector(sideR, laneOff);
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 4.2), laneMarkMat);
      dash.rotation.order = 'YXZ';
      dash.rotation.y = hdg;
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(mp.x, 0.11, mp.z);
      heroGroup.add(dash);
    }

    if (Math.abs(d) % 24 !== 0) continue;

    for (const side of [-1, 1]) {
      // Poly Haven 3D Branched Street Tree + refined botanical canopy clusters!
      const tree = assets.treeProto.clone(true);
      const tp = pt.clone().addScaledVector(sideR, side * 8.6);
      tree.position.set(tp.x, 0.08, tp.z);
      const sc = 1.05 + (Math.abs(d) % 3) * 0.10;
      tree.scale.setScalar(sc);
      tree.rotation.y = d * 0.7 + side;

      const puffOffsets = [
        [0.0, 4.35, 0.0, 0.78],
        [-0.75, 3.95, 0.45, 0.62],
        [0.72, 4.05, -0.40, 0.65],
        [0.25, 4.80, 0.35, 0.58],
        [-0.42, 4.15, -0.68, 0.56],
        [0.52, 3.70, 0.58, 0.52],
        [-0.58, 4.55, 0.12, 0.54],
      ];
      for (let pi = 0; pi < puffOffsets.length; pi++) {
        const [ox, oy, oz, ps] = puffOffsets[pi];
        const puff = new THREE.Mesh(crownGeo, foliageMats[(pi + Math.abs(d)) % foliageMats.length]);
        puff.position.set(ox, oy, oz);
        puff.scale.set(ps * 1.12, ps * 0.76, ps * 1.06);
        puff.rotation.set(pi * 0.6, pi * 1.1, 0);
        puff.castShadow = true;
        puff.receiveShadow = true;
        tree.add(puff);
      }
      heroGroup.add(tree);

      // Sleek architectural streetlamp positioned cleanly on the sidewalk curb
      const lp = pt.clone().addScaledVector(sideR, side * 7.2);
      const lamp = new THREE.Group();
      lamp.position.set(lp.x, 0.08, lp.z);
      lamp.rotation.y = hdg;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8), poleMat);
      post.position.y = 3.1;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.09), poleMat);
      arm.position.set(-side * 0.75, 6.1, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.22), bulbMat);
      head.position.set(-side * 1.4, 6.03, 0);
      lamp.add(post, arm, head);
      heroGroup.add(lamp);
    }
  }

  // Animated Traffic Vehicles cruising smoothly along the real city route!
  const traffic = [];
  const trafficConfigs = [
    { u0: 0.04, laneOff: -3.2, speed: 0.011, isSuv: true,  color: 0xe6ebf0 },
    { u0: 0.11, laneOff:  3.0, speed: 0.013, isSuv: false, color: 0x263242 },
    { u0: 0.24, laneOff: -3.2, speed: 0.012, isSuv: false, color: 0x8b8278 },
    { u0: 0.42, laneOff:  3.0, speed: 0.014, isSuv: true,  color: 0x1b2e4b },
    { u0: 0.65, laneOff: -3.2, speed: 0.011, isSuv: false, color: 0xdce3ec },
    { u0: 0.82, laneOff:  3.0, speed: 0.013, isSuv: false, color: 0x3b424d },
  ];
  for (const tc of trafficConfigs) {
    const car = tc.isSuv ? assets.createSUV(tc.color) : assets.createSedan(tc.color);
    root.add(car);
    traffic.push({ mesh: car, ...tc });
  }

  // Toggle between PBR Textured Architectural Facades & Raw Clay GIS Massing!
  function setRenderMode(isRawGIS) {
    for (const { mesh, styleIdx } of wallMeshes) {
      mesh.material = isRawGIS ? rawClayMats[styleIdx] : pbrMats[styleIdx];
    }
    if (roofMesh) roofMesh.material = isRawGIS ? rawRoofMat : roofMat;
    heroGroup.visible = true; // Keep ego car & street scale reference!
  }

  return {
    root,
    routeCurve,
    startPos,
    startTan,
    destPos,
    setRenderMode,
    update(wallTime) {
      routeShaderMat.uniforms.uTime.value = wallTime;
      const pulse = 1.0 + 0.22 * Math.sin(wallTime * 3.2);
      egoRing.scale.setScalar(pulse);
      destRing.scale.setScalar(0.92 + 0.26 * ((wallTime * 0.75) % 1));
      destRingMat.opacity = 0.85 * (1.0 - ((wallTime * 0.75) % 1) * 0.75);

      for (const tc of traffic) {
        const u = (tc.u0 + wallTime * tc.speed) % 0.96;
        const pt = routeCurve.getPoint(u);
        const tan = routeCurve.getTangent(u).normalize();
        const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
        tc.mesh.position.copy(pt).addScaledVector(right, tc.laneOff);
        tc.mesh.position.y = 0.06;
        tc.mesh.rotation.y = Math.atan2(tan.x, tan.z);
      }
    },
  };
}
