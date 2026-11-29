import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createDetailedBuildingMaterialSet } from './detailedFacades.js';
import { buildLAFigueroaHeroBlock, isInsideLAHeroBlock } from './laHeroBlock.js';
import { buildLAGasStationDetour, isInsideLAGasDetour } from './laGasDetour.js';
import { buildCityParkingStructures, isInsideStandaloneParking } from './parkingStructures.js';
import { getLAHeroMallVolumes, resolveMallDiningInfo } from './mallDiningCatalog.js';
import { createUrbanBlockGroundPBR } from './heroTextures.js';

function polygonArea(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[(i + 1) % pts.length];
    area += x0 * z1 - x1 * z0;
  }
  return area * 0.5;
}

function pointInPolygon(px, pz, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    const intersect = ((zi > pz) !== (zj > pz)) && (px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Extrudes a real GIS building polygon with:
 * - Exact world-meter UVs (u = perimeter meters, v = height meters) for distortion-free detailed facades & storefronts!
 * - Optional stepped rooftop mechanical penthouse / architectural crown for tall towers (h >= 55m)!
 * - Optional 3D street-level awning/cornice ledge at y = 4.75m!
 */
function createDetailedBuildingGeos(pts, height) {
  if (pts.length < 3) return null;
  const area = polygonArea(pts);
  if (Math.abs(area) < 14) return null;

  const ring = area > 0 ? [...pts].reverse() : pts;
  const n = ring.length;
  const wallPos = new Float32Array(n * 6 * 3);
  const wallNorm = new Float32Array(n * 6 * 3);
  const wallUv = new Float32Array(n * 6 * 2);

  let pIdx = 0, nIdx = 0, uIdx = 0;
  let uAccum = 0;
  let cx = 0, cz = 0;

  for (let i = 0; i < n; i++) {
    cx += ring[i][0];
    cz += ring[i][1];
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % n];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 0.15) continue;

    const nx = dz / segLen;
    const nz = -dx / segLen;
    const u0 = uAccum;
    const u1 = uAccum + segLen;
    uAccum = u1;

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
  cx /= n;
  cz /= n;

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.BufferAttribute(wallPos.subarray(0, pIdx), 3));
  wallGeo.setAttribute('normal', new THREE.BufferAttribute(wallNorm.subarray(0, nIdx), 3));
  wallGeo.setAttribute('uv', new THREE.BufferAttribute(wallUv.subarray(0, uIdx), 2));

  // Flat roof cap (keep UV attribute so mergeGeometries stays uniform!)
  const shape = new THREE.Shape();
  shape.moveTo(ring[0][0], -ring[0][1]);
  for (let i = 1; i < ring.length; i++) shape.lineTo(ring[i][0], -ring[i][1]);
  shape.closePath();
  const roofGeo = new THREE.ShapeGeometry(shape);
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.translate(0, height, 0);
  const roofNonIdx = roofGeo.index ? roofGeo.toNonIndexed() : roofGeo;
  roofGeo.dispose();

  // Stepped 3D architectural mechanical penthouse / crown tier for tall skyscrapers (h >= 55m)!
  let crownGeo = null;
  if (height >= 55 && Math.abs(area) > 320) {
    const crownH = Math.min(12, height * 0.085);
    const shrink = 0.62;
    const innerRing = ring.map(([px, pz]) => [cx + (px - cx) * shrink, cz + (pz - cz) * shrink]);
    const cPos = [];
    const cNorm = [];
    const cUv = [];
    for (let i = 0; i < innerRing.length; i++) {
      const [x0, z0] = innerRing[i];
      const [x1, z1] = innerRing[(i + 1) % innerRing.length];
      const dx = x1 - x0, dz = z1 - z0;
      const sl = Math.hypot(dx, dz);
      if (sl < 0.2) continue;
      const nx = dz / sl, nz = -dx / sl;
      cPos.push(
        x0, height, z0, x1, height, z1, x1, height + crownH, z1,
        x0, height, z0, x1, height + crownH, z1, x0, height + crownH, z0
      );
      for (let k = 0; k < 6; k++) cNorm.push(nx, 0, nz);
      cUv.push(0, 0, sl, 0, sl, crownH, 0, 0, sl, crownH, 0, crownH);
    }
    if (cPos.length) {
      const cWall = new THREE.BufferGeometry();
      cWall.setAttribute('position', new THREE.Float32BufferAttribute(cPos, 3));
      cWall.setAttribute('normal', new THREE.Float32BufferAttribute(cNorm, 3));
      cWall.setAttribute('uv', new THREE.Float32BufferAttribute(cUv, 2));
      const cShape = new THREE.Shape();
      cShape.moveTo(innerRing[0][0], -innerRing[0][1]);
      for (let i = 1; i < innerRing.length; i++) cShape.lineTo(innerRing[i][0], -innerRing[i][1]);
      cShape.closePath();
      const cCapRaw = new THREE.ShapeGeometry(cShape);
      cCapRaw.rotateX(-Math.PI / 2);
      cCapRaw.translate(0, height + crownH, 0);
      const cCap = cCapRaw.index ? cCapRaw.toNonIndexed() : cCapRaw;
      cCapRaw.dispose();
      crownGeo = mergeGeometries([cWall, cCap], false);
      cWall.dispose();
      cCap.dispose();
    }
  }

  return { wallGeo, roofGeo: roofNonIdx, crownGeo };
}

/**
 * Builds a seamless MITERED world-meter UV-mapped road strip along a polyline for Poly Haven PBR asphalt & Free Orbit GIS!
 * Uses clamped mitered vertex normals at every bend so curved avenues & freeway ramps have ZERO triangular wedge gaps!
 */
function createTexturedRoadStripGeo(pts, width, yElev, uvScale = 0.16) {
  if (!pts || pts.length < 2) return null;
  // Filter duplicate/tiny consecutive vertices so miter math stays rock-solid
  const clean = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts[i][0] - prev[0], pts[i][1] - prev[1]) > 0.35) clean.push(pts[i]);
  }
  if (clean.length < 2) return null;

  const hw = width * 0.5;
  const n = clean.length;
  const cum = new Float32Array(n);
  const segU = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = clean[i + 1][0] - clean[i][0];
    const dz = clean[i + 1][1] - clean[i][1];
    const len = Math.hypot(dx, dz) || 1;
    cum[i + 1] = cum[i] + len;
    segU.push([dx / len, dz / len]);
  }

  // Compute clamped mitered right-hand offset vector at every vertex i (Right of (ux, uz) is (-uz, ux))
  const leftVerts = [];
  const rightVerts = [];
  for (let i = 0; i < n; i++) {
    let rx, rz, miterScale = 1.0;
    if (i === 0) {
      rx = -segU[0][1]; rz = segU[0][0];
    } else if (i === n - 1) {
      rx = -segU[n - 2][1]; rz = segU[n - 2][0];
    } else {
      const r0x = -segU[i - 1][1], r0z = segU[i - 1][0];
      const r1x = -segU[i][1],     r1z = segU[i][0];
      const mx = r0x + r1x, mz = r0z + r1z;
      const ml = Math.hypot(mx, mz);
      if (ml < 0.25) {
        rx = r1x; rz = r1z;
      } else {
        rx = mx / ml; rz = mz / ml;
        const cosHalf = rx * r1x + rz * r1z;
        miterScale = Math.min(1.65, 1.0 / Math.max(0.45, cosHalf));
      }
    }
    const ox = rx * hw * miterScale;
    const oz = rz * hw * miterScale;
    leftVerts.push([clean[i][0] - ox, yElev, clean[i][1] - oz]);
    rightVerts.push([clean[i][0] + ox, yElev, clean[i][1] + oz]);
  }

  const positions = [];
  const normals = [];
  const uvs = [];
  const uW = width * uvScale;
  for (let i = 0; i < n - 1; i++) {
    const a = leftVerts[i];
    const b = rightVerts[i];
    const c = rightVerts[i + 1];
    const d = leftVerts[i + 1];
    const v0 = cum[i] * uvScale;
    const v1 = cum[i + 1] * uvScale;
    // Exact +Y UPWARD winding: (a, b, c) and (a, c, d)
    positions.push(...a, ...b, ...c, ...a, ...c, ...d);
    for (let k = 0; k < 6; k++) normals.push(0, 1, 0);
    uvs.push(0, v0, uW, v0, uW, v1, 0, v0, uW, v1, 0, v1);
  }

  if (!positions.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Batches realistic road markings: double-yellow centerlines + dashed white lane dividers + zebra crosswalks!
 * Cleanly skips segments inside LA Hero Corridor & LA Gas Detour (which render their own high-res markings!).
 */
function createRoadMarkingsGeos(roads, intersectionNodes, isLA = false) {
  const yellowPos = [];
  const whitePos = [];
  const yMark = 0.135;

  for (const r of roads) {
    if (r.t === 'residential' || r.t === 'unclassified') continue;
    const isMajor = r.t === 'primary' || r.t === 'secondary' || r.t === 'trunk';
    const pts = r.p;
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];
      if (isLA) {
        const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
        if (isInsideLAHeroBlock(mx, mz, 24) || isInsideLAGasDetour(mx, mz, 22)) continue;
      }
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 6.0) continue;
      const ux = dx / len;
      const uz = dz / len;
      const rx = -uz;
      const rz = ux;

      // Double-yellow center divider on major avenues
      if (isMajor) {
        for (const off of [-0.17, 0.17]) {
          const hw = 0.08;
          const ax = x0 + rx * off, az = z0 + rz * off;
          const bx = x1 + rx * off, bz = z1 + rz * off;
          yellowPos.push(
            ax + rx * hw, yMark, az + rz * hw,  bx - rx * hw, yMark, bz - rz * hw,  ax - rx * hw, yMark, az - rz * hw,
            ax + rx * hw, yMark, az + rz * hw,  bx + rx * hw, yMark, bz + rz * hw,  bx - rx * hw, yMark, bz - rz * hw
          );
        }
      }

      // Dashed white lane dividers flanking the center
      const laneOffsets = isMajor ? [-3.4, 3.4] : [0.0];
      const hw = 0.09;
      for (const lOff of laneOffsets) {
        for (let d = 5.0; d + 3.4 < len - 5.0; d += 9.5) {
          const ax = x0 + ux * d + rx * lOff;
          const az = z0 + uz * d + rz * lOff;
          const bx = x0 + ux * (d + 3.4) + rx * lOff;
          const bz = z0 + uz * (d + 3.4) + rz * lOff;
          whitePos.push(
            ax + rx * hw, yMark, az + rz * hw,  bx - rx * hw, yMark, bz - rz * hw,  ax - rx * hw, yMark, az - rz * hw,
            ax + rx * hw, yMark, az + rz * hw,  bx + rx * hw, yMark, bz + rz * hw,  bx - rx * hw, yMark, bz - rz * hw
          );
        }
      }
    }
  }

  // Zebra crosswalk bars at real OSM 4-way downtown intersections!
  for (const ix of intersectionNodes) {
    const ux = ix.ux, uz = ix.uz;
    const rx = -uz, rz = ux;
    for (const side of [-1, 1]) {
      const cx = ix.x + ux * side * 9.2;
      const cz = ix.z + uz * side * 9.2;
      for (let s = -4.8; s <= 4.8; s += 1.35) {
        const bx = cx + rx * s;
        const bz = cz + rz * s;
        const hw = 0.28, hl = 1.45;
        const p1x = bx + rx * hw - ux * hl, p1z = bz + rz * hw - uz * hl;
        const p2x = bx - rx * hw - ux * hl, p2z = bz - rz * hw - uz * hl;
        const p3x = bx - rx * hw + ux * hl, p3z = bz - rz * hw + uz * hl;
        const p4x = bx + rx * hw + ux * hl, p4z = bz + rz * hw + uz * hl;
        whitePos.push(
          p1x, yMark + 0.005, p1z,  p3x, yMark + 0.005, p3z,  p2x, yMark + 0.005, p2z,
          p1x, yMark + 0.005, p1z,  p4x, yMark + 0.005, p4z,  p3x, yMark + 0.005, p3z
        );
      }
    }
  }

  const yellowGeo = yellowPos.length ? new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(yellowPos, 3)) : null;
  const whiteGeo = whitePos.length ? new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(whitePos, 3)) : null;
  return { yellowGeo, whiteGeo };
}

/**
 * Sleek Semantic-Colored Architectural White-Model Shader for Full-Windshield AR (94%) & Free Orbit GIS!
 * Preserves the luxury architectural white-model aesthetic while color-coding urban building functions:
 *   0 = General / Residential (Cool Mist-Slate White)
 *   1 = Office Towers         (Luminous Ice-Silver White)
 *   2 = Dining & Shopping Mall (Warm Coral-Amber Highlight — unmistakable dining/mall signature!)
 *   3 = Landmark & Arena       (Luminous Periwinkle-Violet)
 *   4 = Parking Structure      (Crisp Slate-Azure matching blue P markers)
 * Supports per-vertex `aZoneId` (for merged OSM buildings with 0 extra draw calls) OR `uOverrideZone >= 0`!
 */
const AERIAL_ROUTE_MAX_PTS = 24;

function createSharedAerialUniforms() {
  const pts = [];
  for (let i = 0; i < AERIAL_ROUTE_MAX_PTS; i++) pts.push(new THREE.Vector2(0, 0));
  return {
    uRoutePts: { value: pts },
    uRouteCount: { value: 0 },
  };
}

function createAerialWhiteModelMat(overrideZoneId = -1.0, shared = null, isFrostedGlass = false) {
  const s = shared || createSharedAerialUniforms();
  return new THREE.ShaderMaterial({
    transparent: isFrostedGlass,
    depthWrite: !isFrostedGlass,
    side: THREE.FrontSide,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.52, 0.78, -0.36).normalize() },
      uFogColor: { value: new THREE.Color(0x162438) },
      uFogDensity: { value: 0.00050 },
      uShadowTint: { value: new THREE.Color(0x5e7694) },
      uSunTint: { value: new THREE.Color(0xf8fbff) },
      uOverrideZone: { value: overrideZoneId },
      uIsFrosted: { value: isFrostedGlass ? 1.0 : 0.0 },
      uRoutePts: s.uRoutePts,
      uRouteCount: s.uRouteCount,
    },
    vertexShader: `
      ${overrideZoneId < 0 ? 'attribute float aZoneId;' : ''}
      uniform float uOverrideZone;
      uniform vec2 uRoutePts[${AERIAL_ROUTE_MAX_PTS}];
      uniform int uRouteCount;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vDist;
      varying float vZone;
      varying float vDistToRoute;

      float calcRouteDistXZ(vec2 p) {
        if (uRouteCount < 2) return 9999.0;
        float minD = 9999.0;
        for (int i = 0; i < ${AERIAL_ROUTE_MAX_PTS - 1}; i++) {
          if (i >= uRouteCount - 1) break;
          vec2 a = uRoutePts[i];
          vec2 b = uRoutePts[i + 1];
          vec2 ab = b - a;
          float l2 = dot(ab, ab) + 0.0001;
          float t = clamp(dot(p - a, ab) / l2, 0.0, 1.0);
          float d = length(p - (a + ab * t));
          minD = min(minD, d);
        }
        return minD;
      }

      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float zId = ${overrideZoneId < 0 ? 'aZoneId' : 'uOverrideZone'};
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vDistToRoute = ${isFrostedGlass ? 'calcRouteDistXZ(wp.xz)' : '9999.0'};
        vec4 mv = viewMatrix * wp;
        vDist = length(mv.xyz);
        vZone = zId;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uShadowTint;
      uniform vec3 uSunTint;
      uniform float uIsFrosted;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vDist;
      varying float vZone;
      varying float vDistToRoute;

      void main() {
        vec3 N = normalize(vNormalW);
        float ndl = max(dot(N, uSunDir), 0.0);
        float skyBounce = 0.5 + 0.5 * N.y;
        float hAO = smoothstep(0.0, 20.0, vWorldPos.y);
        float hCrown = smoothstep(32.0, 200.0, vWorldPos.y);

        // 0: General / Residential — Soft Mist-Slate White
        vec3 baseCol  = vec3(0.49, 0.57, 0.67);
        vec3 midCol   = vec3(0.73, 0.80, 0.88);
        vec3 crownCol = vec3(0.90, 0.94, 0.98);
        vec3 rimGlow  = vec3(0.0);

        if (vZone > 0.5 && vZone < 1.5) {
          // 1: Commercial Office Towers — Luminous Ice-Silver Architectural White
          baseCol  = vec3(0.58, 0.69, 0.81);
          midCol   = vec3(0.85, 0.91, 0.97);
          crownCol = vec3(0.98, 0.99, 1.00);
        } else if (vZone > 1.5 && vZone < 2.5) {
          // 2: DINING & COMPREHENSIVE SHOPPING MALL — Vibrant Warm Coral-Amber Signature!
          baseCol  = vec3(0.82, 0.36, 0.20);
          midCol   = vec3(0.99, 0.56, 0.30);
          crownCol = vec3(1.00, 0.84, 0.65);
          rimGlow  = vec3(0.11, 0.04, 0.01);
        } else if (vZone > 2.5 && vZone < 3.5) {
          // 3: Landmarks, Arenas & Cultural Venues — Luminous Periwinkle-Violet
          baseCol  = vec3(0.45, 0.43, 0.72);
          midCol   = vec3(0.68, 0.65, 0.93);
          crownCol = vec3(0.90, 0.89, 1.00);
          rimGlow  = vec3(0.03, 0.02, 0.07);
        } else if (vZone > 3.5) {
          // 4: Drive-In Parking Structures — Crisp Slate-Azure
          baseCol  = vec3(0.24, 0.46, 0.68);
          midCol   = vec3(0.42, 0.68, 0.90);
          crownCol = vec3(0.76, 0.90, 1.00);
          rimGlow  = vec3(0.01, 0.03, 0.06);
        }

        vec3 albedo = mix(baseCol, midCol, hAO);
        albedo = mix(albedo, crownCol, hCrown * 0.62);

        float isRoof = step(0.85, N.y);
        float isWall = 1.0 - step(0.85, abs(N.y));
        float storyLine = sin(vWorldPos.y * 1.55) * 0.5 + 0.5;
        albedo *= 1.0 - isWall * (1.0 - smoothstep(0.08, 0.24, storyLine)) * 0.06;
        albedo = mix(albedo, crownCol, isRoof * 0.26);

        vec3 lighting = mix(uShadowTint, uSunTint, ndl * 0.78 + skyBounce * 0.22);
        vec3 col = albedo * lighting * (0.88 + 0.22 * hAO) + rimGlow * (0.55 + 0.45 * isRoof);

        float fogF = 1.0 - exp(-pow(vDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

        // Frosted Architectural Glass (Apple Maps / BMW style): Translucent sapphire-ice corridor towers
        // with crisp Fresnel edge highlights + subtle floor-plate ribs so the real road route shines naturally through!
        if (uIsFrosted > 0.5) {
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.1);
          float floorRib = isWall * (1.0 - smoothstep(0.06, 0.18, storyLine));
          float nearCorridor = 1.0 - smoothstep(46.0, 108.0, vDistToRoute);
          float hGlass = smoothstep(4.0, 14.0, vWorldPos.y);
          vec3 glassCol = mix(col, vec3(0.72, 0.89, 1.0), 0.38 + fresnel * 0.42);
          glassCol += vec3(0.28, 0.62, 0.88) * (fresnel * 0.42 + floorRib * 0.18 + isRoof * 0.10);
          float alphaCorridor = clamp(0.18 + fresnel * 0.38 + floorRib * 0.14 + isRoof * 0.12, 0.16, 0.68);
          float alphaOuter = clamp(0.66 + fresnel * 0.24, 0.62, 0.92);
          float finalAlpha = mix(alphaOuter, alphaCorridor, nearCorridor * hGlass);
          gl_FragColor = vec4(glassCol, finalAlpha);
          return;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createAerialMaterialPalette(shared) {
  return {
    vertexColored: createAerialWhiteModelMat(-1.0, shared, false),
    urban: createAerialWhiteModelMat(0.0, shared, false),
    office: createAerialWhiteModelMat(1.0, shared, false),
    officeFrosted: createAerialWhiteModelMat(1.0, shared, true),
    mall_dining: createAerialWhiteModelMat(2.0, shared, false),
    landmark: createAerialWhiteModelMat(3.0, shared, false),
    parking: createAerialWhiteModelMat(4.0, shared, false),
  };
}

function attachZoneAttribute(geo, zoneId) {
  if (!geo) return;
  const count = geo.attributes.position.count;
  const arr = new Float32Array(count);
  arr.fill(zoneId);
  geo.setAttribute('aZoneId', new THREE.BufferAttribute(arr, 1));
}

const HOUSTON_MALL_DINING_RE = /post houston|shops at|greenstreet|bayou place|market|food park|restaurant|grill|cafe|coffee|bakery|brewing|chicken|lemon|tumble|pub\b|saloon|lounge|refreshments|house of blues|the grove|supermarket|grocery|randalls|spec's|coney island|dipper|lake house|shop\b|mall\b|dining|mcintyre|la carafe|cvs pharmacy/i;
const HOUSTON_LANDMARK_RE = /toyota center|daikin park|convention center|aquarium|theatre|theater|jones hall|hobby center|city hall|library|union station|museum|courthouse|cathedral|church|stage|bandstand|playhouse/i;
const HOUSTON_PARKING_RE = /garage|parking/i;
const HOUSTON_OFFICE_RE = /tower|plaza|center|centre|building|bank|chase|wells fargo|chevron|energy|morgan|fulbright|hess|kbr|at&t|esp|annex|commerce/i;

// Real Downtown LA Dining & Comprehensive Shopping Mall Hubs (for generic OSM polygons in la_dtla.json):
// The Bloc (700 S Flower), Whole Foods & 8th St Dining (Grand/8th), 7th St Restaurant Row (Bottega Louie/Sugarfish),
// Grand Central / Bunker Hill Dining, South Park Dining Row, Olympic/L.A. LIVE West Dining!
const LA_DINING_MALL_HUBS = [
  [120, 22, 115],   // The Bloc (Macy's Plaza) & 7th/Flower Dining
  [255, 55, 110],   // 7th St Restaurant Row (Bottega Louie / Sugarfish)
  [135, 295, 105],  // Whole Foods Market & 8th/Grand Dining
  [450, -150, 125], // Grand Central Market / Bunker Hill Dining
  [-75, 445, 105],  // South Park Restaurant & Cafe Row (Hope/Grand/Olympic)
  [-470, 415, 95],  // L.A. LIVE West / Olympic Dining Plazas
];

function classifyBuildingZone(isLA, b, bx, bz, area, idx) {
  if (!isLA) {
    const nm = b.n || '';
    if (nm) {
      if (HOUSTON_MALL_DINING_RE.test(nm)) return 2; // Dining & Mall
      if (HOUSTON_PARKING_RE.test(nm)) return 4;     // Parking
      if (HOUSTON_LANDMARK_RE.test(nm)) return 3;    // Landmark / Arena
      if (HOUSTON_OFFICE_RE.test(nm)) return 1;      // Office Tower
    }
    if (b.h >= 55) return 1;
    // Highlight select downtown Main St / Avenida street-level retail/dining plazas (h <= 26m, wide footprint)
    if (b.h <= 26 && area >= 1500 && (idx % 4 === 0)) return 2;
    return 0;
  }

  // Los Angeles DTLA semantic zoning
  if (b.h >= 68) return 1; // Downtown Financial District Skyscrapers (Office)
  // Real-world DTLA Dining & Comprehensive Shopping Mall clusters!
  for (let k = 0; k < LA_DINING_MALL_HUBS.length; k++) {
    const [hx, hz, hr] = LA_DINING_MALL_HUBS[k];
    if (b.h <= 42 && Math.hypot(bx - hx, bz - hz) <= hr && (area >= 600 || (idx % 2 === 0))) {
      return 2; // Dining & Mall!
    }
  }
  // Wide commercial shopping/dining podiums scattered naturally across downtown blocks
  if (b.h <= 28 && area >= 2400 && (idx % 3 === 0)) return 2;
  // Large civic / cultural halls
  if (b.h >= 24 && b.h <= 66 && area >= 6800) return 3;
  return 0;
}

function createRouteRibbonShader({
  colorA = 0x00e5ff,
  colorB = 0x34f5a8,
  chevFreq = 48.0,
  routeLenM = 1200.0,
  enableProgressTrim = true,
  role = 0, // 0 = Main Destination, 1 = Best Parking, 2 = Nearest Gas Station
  styleMode = 0, // 0 = Optical Chevron, 1 = Laser Rails, 2 = Ceramic Ribbon, 3 = Tactical Nodes
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uFlowPhase: { value: 0 },
      uProgress: { value: 0 },
      uNextTurnU: { value: -1.0 },
      uRouteLen: { value: Math.max(30.0, routeLenM) },
      uTrimOn: { value: enableProgressTrim ? 1.0 : 0.0 },
      uRole: { value: role },
      uStyleMode: { value: styleMode },
      uFuelUrgency: { value: 0.75 },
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
      uniform float uFlowPhase;
      uniform float uProgress;
      uniform float uNextTurnU;
      uniform float uRouteLen;
      uniform float uTrimOn;
      uniform float uRole;
      uniform float uStyleMode;
      uniform float uFuelUrgency;
      uniform float uOpacityMul;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        // Real-time path consumption behind Ego Car
        float distFromCarM = (vUv.y - uProgress) * uRouteLen;
        float behindFade = mix(1.0, smoothstep(-3.0, 2.2, distFromCarM), uTrimOn);
        if (behindFade < 0.01) discard;

        // Smooth distance taper so lines stay crisp near & subtle far away
        float frontWave = uTrimOn * exp(-pow((distFromCarM - 10.0) / 15.0, 2.0)) * 0.36;
        float turnDistM = abs(vUv.y - uNextTurnU) * uRouteLen;
        float turnGlow = (uNextTurnU > 0.0 ? exp(-pow(turnDistM / 18.0, 2.0)) : 0.0) * (0.55 + 0.45 * sin(uTime * 5.2));

        // Normalized across-ribbon coordinate x in [-1, +1], ax in [0, 1]
        float x = (vUv.x - 0.5) * 2.0;
        float ax = abs(x);
        // Exact meters along the ribbon for crisp aspect-correct geometric patterns!
        float sM = vUv.y * uRouteLen;

        // Role-specific high-contrast Forza Horizon palettes (Destination = Cyan-Emerald, Parking = Sky-Blue, Fuel = BRIGHT YELLOW!)
        vec3 mainCol = mix(uColorA, uColorB, smoothstep(uProgress, 1.0, vUv.y));
        // Forza Horizon corner braking/turn shift: glows vivid racing orange-amber right before sharp turns!
        mainCol = mix(mainCol, vec3(1.0, 0.56, 0.08), turnGlow * 0.85);
        vec3 parkCol = mix(vec3(0.22, 0.66, 1.0), vec3(0.62, 0.88, 1.0), 0.5 + 0.5 * sin(sM * 0.14 - uTime * 2.4));
        vec3 fuelBase = mix(vec3(0.98, 0.78, 0.06), vec3(1.0, 0.88, 0.20), 0.5 + 0.5 * sin(sM * 0.16 - uTime * 3.0));
        vec3 fuelCore = vec3(1.0, 0.97, 0.68);
        vec3 darkBackdrop = vec3(0.03, 0.06, 0.11);

        vec3 col = mainCol;
        float alpha = 0.0;

        // =========================================================================
        // STYLE 0: FORZA HORIZON OPTICAL CHEVRON (High-Contrast Dark-Backed Racing Chevrons!)
        // =========================================================================
        if (uStyleMode < 0.5) {
          if (uRole < 0.5) {
            // Main: Bold Forza Horizon high-contrast double-rail + sharp nested luminous V-chevrons with dark contrast rim!
            float railCore = exp(-pow((ax - 0.78) / 0.058, 2.0));
            float railShadow = exp(-pow((ax - 0.78) / 0.125, 2.0));
            float chevSpacing = 6.2;
            float p = fract((sM - uFlowPhase * 4.6) / chevSpacing);
            float vDist = abs((p - 0.5) * chevSpacing - (0.62 - ax) * 2.55);
            float chevMask = smoothstep(0.68, 0.50, ax);
            float chevCore = smoothstep(0.66, 0.18, vDist) * chevMask;
            float chevHalo = smoothstep(1.08, 0.52, vDist) * smoothstep(0.74, 0.52, ax);
            float chase = 0.78 + 0.22 * sin(sM * 0.28 - uFlowPhase * 4.0);
            float neonAmt = clamp(railCore * 0.95 + chevCore * 1.15, 0.0, 1.0);
            float shadowAmt = clamp(railShadow * 0.45 + chevHalo * 0.48, 0.0, 0.68);
            vec3 brightCol = mix(mainCol, vec3(0.95, 1.0, 1.0), chevCore * 0.52 + railCore * 0.28) * (1.12 + frontWave + turnGlow * 0.55);
            col = mix(darkBackdrop, brightCol, neonAmt);
            alpha = clamp(max(shadowAmt, neonAmt * 0.96) * chase, 0.0, 0.97);
          } else if (uRole < 1.5) {
            // Parking (Sky-Blue): High-contrast Forza-style bright sky-blue racing chevrons with dark shadow backing!
            float sp = 5.0;
            float p = fract((sM - uFlowPhase * 3.0) / sp);
            float vDist = abs((p - 0.5) * sp - (0.62 - ax) * 2.1);
            float chevMask = smoothstep(0.72, 0.46, ax);
            float chevCore = smoothstep(0.64, 0.18, vDist) * chevMask;
            float chevShadow = smoothstep(1.05, 0.50, vDist) * smoothstep(0.80, 0.48, ax);
            float rail = exp(-pow((ax - 0.78) / 0.075, 2.0)) * 0.65;
            float neon = clamp(chevCore * 1.1 + rail, 0.0, 1.0);
            vec3 brightCol = mix(parkCol, vec3(0.92, 0.98, 1.0), chevCore * 0.48);
            col = mix(darkBackdrop, brightCol, neon);
            alpha = clamp(max(chevShadow * 0.42, neon * 0.90), 0.0, 0.94);
          } else {
            // Gas Station (BRIGHT FUEL YELLOW!): Unmistakable Forza-style luminous yellow chevrons + dark backing!
            float sp = 5.0;
            float p = fract((sM - uFlowPhase * 3.4) / sp);
            float vDist = abs((p - 0.5) * sp - (0.62 - ax) * 2.1);
            float chevMask = smoothstep(0.72, 0.46, ax);
            float chevCore = smoothstep(0.66, 0.18, vDist) * chevMask;
            float chevShadow = smoothstep(1.08, 0.50, vDist) * smoothstep(0.80, 0.48, ax);
            float rail = exp(-pow((ax - 0.78) / 0.075, 2.0)) * 0.70;
            float neon = clamp(chevCore * 1.15 + rail, 0.0, 1.0);
            vec3 brightCol = mix(fuelBase, fuelCore, chevCore * 0.48);
            col = mix(darkBackdrop, brightCol, neon);
            alpha = clamp(max(chevShadow * 0.46, neon * 0.94) * (0.68 + uFuelUrgency * 0.36), 0.0, 0.96);
          }
        }
        // =========================================================================
        // STYLE 1: LASER RAILS (Minimalist Sci-Fi Corridor — Zero Middle Clutter!)
        // =========================================================================
        else if (uStyleMode < 1.5) {
          if (uRole < 0.5) {
            // Main: Razor-sharp dual laser corridor rails + soft outer optical bloom + delicate moving scanlines
            float railCore = exp(-pow((ax - 0.78) / 0.036, 2.0));
            float railGlow = exp(-pow((ax - 0.78) / 0.12, 2.0)) * 0.38;
            float scanP = fract((sM - uFlowPhase * 5.2) / 9.5);
            float scanBar = smoothstep(0.10, 0.0, abs(scanP - 0.5)) * (1.0 - smoothstep(0.68, 0.78, ax)) * 0.35;
            float floorGlass = (1.0 - smoothstep(0.0, 0.78, ax)) * 0.05;
            col = mix(mainCol, vec3(0.96, 1.0, 1.0), railCore * 0.65);
            col *= (1.1 + frontWave + turnGlow * 0.6);
            alpha = clamp(railCore * 0.95 + railGlow + scanBar + floorGlass, 0.0, 0.96);
          } else if (uRole < 1.5) {
            // Parking: Single slim glowing sky-blue fiber-optic rail with racing light-beads!
            float fiber = exp(-pow(ax / 0.13, 2.0));
            float beadP = fract((sM - uFlowPhase * 3.4) / 8.5);
            float bead = exp(-pow((beadP - 0.5) / 0.09, 2.0)) * exp(-pow(ax / 0.24, 2.0));
            col = mix(parkCol, vec3(0.95, 0.99, 1.0), bead * 0.8 + fiber * 0.25);
            alpha = clamp(fiber * 0.68 + bead * 0.92, 0.0, 0.92);
          } else {
            // Fuel: Single slim segmented energy wire (high-contrast dashed laser!)
            float seg = smoothstep(0.08, 0.14, fract((sM - uFlowPhase * 3.6) / 6.2))
                      * (1.0 - smoothstep(0.50, 0.58, fract((sM - uFlowPhase * 3.6) / 6.2)));
            float wire = exp(-pow(ax / 0.14, 2.0)) * seg;
            float halo = exp(-pow(ax / 0.34, 2.0)) * seg * 0.35;
            col = mix(fuelBase, fuelCore, wire * 0.65);
            alpha = clamp((wire * 0.88 + halo) * (0.60 + uFuelUrgency * 0.45), 0.0, 0.92);
          }
        }
        // =========================================================================
        // STYLE 2: CERAMIC RIBBON (Refined Li Auto / Apple Maps 3D Frosted Ribbon!)
        // =========================================================================
        else if (uStyleMode < 2.5) {
          if (uRole < 0.5) {
            // Main: Slim sculpted frosted emerald-cyan ribbon (60% narrower than old tarp!) + crisp spine & edges
            float body = 1.0 - smoothstep(0.50, 0.62, ax);
            float rim = exp(-pow((ax - 0.56) / 0.042, 2.0));
            float spine = exp(-pow(ax / 0.05, 2.0)) * 0.45;
            float chevP = fract((sM - uFlowPhase * 4.2) / 7.5);
            float chev = smoothstep(0.18, 0.0, abs(chevP - 0.5 + ax * 0.34)) * body;
            col = mix(mainCol, vec3(0.95, 1.0, 1.0), rim * 0.55 + chev * 0.45 + spine * 0.4);
            col *= (1.05 + frontWave + turnGlow * 0.5);
            alpha = clamp(body * 0.36 + rim * 0.85 + chev * 0.46 + spine * 0.35, 0.0, 0.92);
          } else if (uRole < 1.5) {
            // Parking: Slim frosted royal-sky ribbon + rounded center ticks (clean gap from main!)
            float body = 1.0 - smoothstep(0.38, 0.50, ax);
            float rim = exp(-pow((ax - 0.44) / 0.055, 2.0));
            float tick = smoothstep(0.18, 0.0, abs(fract((sM - uFlowPhase * 2.5) / 5.5) - 0.5)) * smoothstep(0.22, 0.06, ax);
            col = mix(parkCol, vec3(0.92, 0.97, 1.0), rim * 0.45 + tick * 0.6);
            alpha = clamp(body * 0.30 + rim * 0.65 + tick * 0.55, 0.0, 0.84);
          } else {
            // Fuel: Slim frosted glacier ribbon with warm coral-rose edge rim (distinct from Parking!)
            float body = 1.0 - smoothstep(0.36, 0.48, ax);
            float rim = exp(-pow((ax - 0.42) / 0.06, 2.0));
            float tick = smoothstep(0.16, 0.0, abs(fract((sM - uFlowPhase * 2.8) / 5.0) - 0.5)) * smoothstep(0.20, 0.05, ax);
            col = mix(vec3(0.52, 0.78, 1.0), fuelBase, rim * 0.85 + tick * 0.45);
            alpha = clamp((body * 0.26 + rim * 0.78 + tick * 0.55) * (0.58 + uFuelUrgency * 0.48), 0.0, 0.88);
          }
        }
        // =========================================================================
        // STYLE 3: TACTICAL NODES (Waymo / Autonomous Perception Geometric Studs!)
        // =========================================================================
        else {
          if (uRole < 0.5) {
            // Main: Crisp hollow luminous chevron beacons every 5.8m + ultra-thin axis hairline
            float sp = 5.8;
            float p = fract((sM - uFlowPhase * 4.5) / sp);
            float dOuter = abs((p - 0.5) * sp - (0.58 - ax) * 2.1);
            float chev = smoothstep(0.46, 0.12, dOuter) * smoothstep(0.64, 0.52, ax);
            float hairline = exp(-pow(ax / 0.028, 2.0)) * 0.32;
            float wave = 0.55 + 0.45 * sin(sM * 0.42 - uFlowPhase * 4.2);
            col = mix(mainCol, vec3(1.0), chev * 0.52);
            col *= (1.08 + frontWave + turnGlow * 0.65);
            alpha = clamp(chev * 0.94 * wave + hairline, 0.0, 0.96);
          } else if (uRole < 1.5) {
            // Parking: Crisp glowing sky-blue diamond road studs!
            float sp = 4.4;
            float dz = abs((fract((sM - uFlowPhase * 2.6) / sp) - 0.5) * sp);
            float diamond = smoothstep(0.72, 0.24, ax * 1.15 + dz * 0.52);
            float ring = smoothstep(0.88, 0.68, ax * 1.15 + dz * 0.52) * (1.0 - smoothstep(0.60, 0.42, ax * 1.15 + dz * 0.52));
            col = mix(parkCol, vec3(0.95, 0.99, 1.0), diamond * 0.6);
            alpha = clamp(diamond * 0.75 + ring * 0.85, 0.0, 0.90);
          } else {
            // Fuel: Twin parallel coral-ice tactical pulse bars (instant silhouette distinction!)
            float sp = 4.8;
            float dz = abs((fract((sM - uFlowPhase * 3.0) / sp) - 0.5) * sp);
            float twinRails = exp(-pow((ax - 0.28) / 0.09, 2.0));
            float bar = twinRails * smoothstep(1.15, 0.65, dz);
            col = mix(fuelBase, fuelCore, bar * 0.55);
            alpha = clamp(bar * 0.90 * (0.58 + uFuelUrgency * 0.48), 0.0, 0.92);
          }
        }

        alpha *= behindFade * uOpacityMul;
        if (alpha < 0.015) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Dedicated High-Altitude Bird's-Eye / Full-Windshield AR Route Shader:
 * - Strictly respects 3D depth (`depthTest: true` — zero ugly X-Ray paste-on-wall artifacts!)
 * - Wide, smooth, alias-free luminous cyan-emerald ribbon with dark-navy edge framing and
 *   FORWARD-POINTING (`^`) directional chevrons marching smoothly toward the destination!
 */
function createAerialRouteShader({
  colorA = 0x00e5ff,
  colorB = 0x22f5a8,
  routeLenM = 1200.0,
  opacityMul = 0.96,
  chevronSpacingM = 30.0,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uFlowPhase: { value: 0 },
      uProgress: { value: 0 },
      uRouteLen: { value: Math.max(30.0, routeLenM) },
      uOpacityMul: { value: opacityMul },
      uChevStep: { value: chevronSpacingM },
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
      uniform float uFlowPhase;
      uniform float uProgress;
      uniform float uRouteLen;
      uniform float uOpacityMul;
      uniform float uChevStep;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying vec2 vUv;

      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float ax = abs(x);
        float sM = vUv.y * uRouteLen;

        // Clean contrast-framed outer border + luminous neon core + crisp FORWARD-pointing (^) chevrons!
        float outerMask = 1.0 - smoothstep(0.84, 1.0, ax);
        float darkRim = smoothstep(0.68, 0.84, ax) * outerMask;
        float rail = smoothstep(0.14, 0.0, abs(ax - 0.66));
        float core = 1.0 - smoothstep(0.66, 0.82, ax);

        // NOTE: "+ ax * ..." puts the chevron tip at center (ax=0) FURTHER FORWARD (+sM) than edges -> points strictly FORWARD!
        float chevS = mod(sM - uFlowPhase * 16.0 + ax * (uChevStep * 0.28), uChevStep) / uChevStep;
        float chev = (1.0 - smoothstep(0.56, 0.66, ax)) * smoothstep(0.24, 0.06, abs(chevS - 0.5));

        vec3 baseCol = mix(uColorA, uColorB, smoothstep(0.0, 1.0, vUv.y));
        float pulse = 0.88 + 0.12 * sin(sM * 0.035 - uTime * 3.2);
        vec3 col = baseCol * pulse;
        col = mix(col, vec3(0.96, 1.0, 0.98), clamp(chev * 0.90 + rail * 0.68, 0.0, 1.0));
        col = mix(col, vec3(0.03, 0.14, 0.24), darkRim * 0.62);

        float drivenDim = mix(0.42, 1.0, smoothstep(-10.0, 8.0, (vUv.y - uProgress) * uRouteLen));
        float alpha = (core * 0.90 + darkRim * 0.88 + chev * 0.24 + rail * 0.20) * outerMask * uOpacityMul * drivenDim;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
      }
    `,
  });
}

function buildRibbonGeo(pts2D, halfW, yElev, sampleCount = 160, lateralOffset = 0) {
  if (!pts2D || pts2D.length < 2) return null;
  const clean = [pts2D[0]];
  for (let i = 1; i < pts2D.length; i++) {
    const prev = clean[clean.length - 1];
    if (Math.hypot(pts2D[i][0] - prev[0], pts2D[i][1] - prev[1]) > 0.6) clean.push(pts2D[i]);
  }
  if (clean.length < 2) return null;

  const vecs = clean.map(([x, z]) => new THREE.Vector3(x, yElev, z));
  const curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal', 0.25);
  const pts = curve.getSpacedPoints(Math.min(sampleCount, Math.max(32, clean.length * 5)));
  const rPos = [];
  const rUv = [];

  const leftPts = [];
  const rightPts = [];
  const tmpPrev = new THREE.Vector3();
  const tmpNext = new THREE.Vector3();
  const tmpTan = new THREE.Vector3();
  const tmpPerp = new THREE.Vector3();
  const tmpCenter = new THREE.Vector3();

  for (let i = 0; i < pts.length; i++) {
    if (i === 0) tmpTan.subVectors(pts[1], pts[0]);
    else if (i === pts.length - 1) tmpTan.subVectors(pts[i], pts[i - 1]);
    else {
      tmpPrev.subVectors(pts[i], pts[i - 1]).normalize();
      tmpNext.subVectors(pts[i + 1], pts[i]).normalize();
      tmpTan.addVectors(tmpPrev, tmpNext);
      if (tmpTan.lengthSq() < 1e-4) tmpTan.copy(tmpNext);
    }
    tmpTan.normalize();
    tmpPerp.set(-tmpTan.z, 0, tmpTan.x);
    tmpCenter.copy(pts[i]).addScaledVector(tmpPerp, lateralOffset);
    leftPts.push(tmpCenter.clone().addScaledVector(tmpPerp, halfW));
    rightPts.push(tmpCenter.clone().addScaledVector(tmpPerp, -halfW));
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const v0 = i / (pts.length - 1);
    const v1 = (i + 1) / (pts.length - 1);
    const a = leftPts[i];
    const b = rightPts[i];
    const c = rightPts[i + 1];
    const d = leftPts[i + 1];
    rPos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
    rUv.push(0, v0, 1, v1, 1, v0, 0, v0, 0, v1, 1, v1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  return { geo, curve };
}

function getParkingVisualSpec(price, spots, isBest) {
  if (spots === 0) {
    return { hex: 0x64748b, css: '#94a3b8', bg: 'rgba(20, 28, 42, 0.56)', badgeBg: '#475569', badgeText: '#cbd5e1', tierLabel: 'FULL', isFull: true };
  }
  if (price <= 10) {
    return { hex: 0x7dd3fc, css: '#7dd3fc', bg: 'rgba(14, 52, 86, 0.90)', badgeBg: '#7dd3fc', badgeText: '#082036', tierLabel: isBest ? `$${price}/hr · ★ BEST` : `$${price}/hr · Budget`, isFull: false };
  }
  if (price <= 18) {
    return { hex: 0x2563eb, css: '#60a5fa', bg: 'rgba(18, 42, 98, 0.92)', badgeBg: '#2563eb', badgeText: '#eff6ff', tierLabel: isBest ? `$${price}/hr · ★ BEST` : `$${price}/hr · Standard`, isFull: false };
  }
  return { hex: 0x1e3a8a, css: '#3b82f6', bg: 'rgba(12, 20, 56, 0.94)', badgeBg: '#1e3a8a', badgeText: '#dbeafe', tierLabel: isBest ? `$${price}/hr · ★ BEST` : `$${price}/hr · Premium`, isFull: false };
}

function createPoiLabelSprite(poi, visual, scaleMul = 1.0) {
  const c = document.createElement('canvas');
  c.width = 1120;
  c.height = 240;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2); // 2x HiDPI crisp typography & borders!

  const r = 46;
  ctx.beginPath();
  ctx.moveTo(r + 8, 12); ctx.lineTo(552 - r, 12);
  ctx.quadraticCurveTo(552, 12, 552, 12 + r); ctx.lineTo(552, 108 - r);
  ctx.quadraticCurveTo(552, 108, 552 - r, 108); ctx.lineTo(r + 8, 108);
  ctx.quadraticCurveTo(8, 108, 8, 108 - r); ctx.lineTo(8, 12 + r);
  ctx.quadraticCurveTo(8, 12, r + 8, 12);
  ctx.closePath();
  ctx.fillStyle = visual.bg;
  ctx.fill();
  ctx.lineWidth = poi.isBest ? 6 : 4;
  ctx.strokeStyle = visual.css;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(58, 60, 32, 0, Math.PI * 2);
  ctx.fillStyle = visual.badgeBg || visual.css;
  ctx.fill();
  ctx.fillStyle = visual.badgeText || '#07111e';
  ctx.font = '800 26px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(visual.badge, 58, 61);

  ctx.textAlign = 'left';
  ctx.fillStyle = visual.isFull ? '#94a3b8' : '#f8fafc';
  ctx.font = '700 27px "Plus Jakarta Sans", "Segoe UI", sans-serif';
  const title = poi.name.length > 21 ? `${poi.name.slice(0, 20)}…` : poi.name;
  ctx.fillText(title, 104, 46);

  ctx.fillStyle = visual.css;
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(visual.subText, 104, 82);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  const mat = new THREE.SpriteMaterial({
    map: tex, transparent: true, opacity: visual.initOpacity ?? 1.0, depthTest: false, depthWrite: false,
  });
  const spr = new THREE.Sprite(mat);
  const sc = (visual.isFull ? 0.72 : (poi.isBest ? 1.12 : 0.94)) * scaleMul;
  spr.scale.set(92 * sc, 19.7 * sc, 1);
  spr.renderOrder = poi.isBest ? 35 : (visual.isFull ? 22 : 30);
  return { spr, mat, tex };
}

/**
 * Creates a merged multi-angle alpha-tested `leaf.png` canopy BufferGeometry
 * so 260+ photorealistic sycamore trees across the city render in ONLY 2 InstancedMesh draw calls!
 */
function createLeafCrownGeometry() {
  const planes = [];
  const placements = [
    [0.0, 4.35, 0.0, 0.15, 0.0, 0.08],
    [0.0, 4.35, 0.0, 0.12, 1.57, -0.08],
    [-0.85, 3.85, 0.55, 0.22, 0.65, 0.18],
    [0.85, 3.95, -0.45, -0.20, -0.75, -0.15],
    [0.50, 4.70, 0.60, 0.16, 2.1, 0.12],
    [-0.60, 4.55, -0.58, -0.18, 1.1, -0.16],
  ];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3(1, 1, 1);
  for (const [x, y, z, rx, ry, rz] of placements) {
    const g = new THREE.PlaneGeometry(2.55, 2.55);
    e.set(rx, ry, rz);
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(x, y, z), q, s);
    g.applyMatrix4(m);
    planes.push(g);
  }
  const merged = mergeGeometries(planes, false);
  planes.forEach((g) => g.dispose());
  return merged;
}

/**
 * Builds ONE UNIFIED, 100% DRIVABLE 3D GIS CITY with DUAL-MODE DETAIL:
 * - In `Real 3D City Drive`: Finely detailed photorealistic architecture (4 architectural facade styles +
 *   illuminated ground-floor retail storefronts + stepped skyscraper crowns + Poly Haven PBR asphalt +
 *   textured sidewalks + double-yellow & dashed markings + zebra crosswalks + photorealistic `leaf.png`
 *   sycamore trees + 3-part cantilever glowing streetlamps + real intersection traffic signal gantries + 24 GLB AI cars!)
 * - In `Full-Windshield AR (94%)` & `Free Orbit GIS`: Instantaneous swap to sleek Architectural White-Model massing!
 */
export function buildDrivableWhiteCity(cityData, router, assets) {
  const root = new THREE.Group();

  // --- 1. Clean Sunlit Architectural Urban Ground Plane (Zero muddy dark-brown tint!) ---
  const cityGeoGroup = new THREE.Group();
  root.add(cityGeoGroup);

  const urbanGroundTex = createUrbanBlockGroundPBR({ repeatX: 220, repeatY: 220 });
  const groundDetailedMat = new THREE.MeshStandardMaterial({
    map: urbanGroundTex, color: 0xd0d4d8, roughness: 0.90, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4,
  });
  const groundAerialMat = new THREE.MeshBasicMaterial({ color: 0xb9c8d9, depthWrite: false });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4600, 4600), groundDetailedMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.28;
  ground.renderOrder = -4;
  cityGeoGroup.add(ground);

  // --- 2. Full Drivable Real OSM Street Network (Zero-Flicker Layered Elevations + Micro-Offset per Road!) ---
  const curbGeos = [];
  const majorGeos = [];
  const localGeos = [];
  const drivableSegments = [];

  for (let ri = 0; ri < cityData.roads.length; ri++) {
    const r = cityData.roads[ri];
    const isMajor = r.t === 'motorway' || r.t === 'trunk' || r.t === 'primary' || r.t === 'secondary';
    const w = isMajor ? Math.max(13.5, r.w + 2.2) : Math.max(9.8, r.w + 1.0);
    // Deterministic per-road micro-elevation breaks coplanar Z-fighting at every crossing intersection in Free Orbit GIS!
    const yJitter = (ri % 9) * 0.0028;
    const g = createTexturedRoadStripGeo(r.p, w, (isMajor ? 0.105 : 0.052) + yJitter, 0.14);
    if (!g) continue;
    if (isMajor) {
      majorGeos.push(g);
      const cg = createTexturedRoadStripGeo(r.p, w + 4.2, 0.005 + (ri % 7) * 0.0022, 0.18);
      if (cg) curbGeos.push(cg);
    } else {
      localGeos.push(g);
    }
    if (r.t !== 'motorway' && r.t !== 'trunk' && r.p.length >= 2) {
      for (let i = 0; i < r.p.length - 1; i++) {
        const len = Math.hypot(r.p[i + 1][0] - r.p[i][0], r.p[i + 1][1] - r.p[i][1]);
        if (len > 30) drivableSegments.push({ a: r.p[i], b: r.p[i + 1], len, isMajor });
      }
    }
  }

  const isLA = cityData.id === 'la';

  // Detect real 4-way downtown intersections for zebra crosswalks & overhead traffic signal gantries!
  const intersectionNodes = [];
  for (let i = 0; i < router.nodes.length; i++) {
    const edges = router.adj[i];
    if (!edges || edges.length < 4) continue;
    const nd = router.nodes[i];
    if (Math.hypot(nd.x, nd.z) > 1050) continue;
    if (isLA && (isInsideLAHeroBlock(nd.x, nd.z) || isInsideLAGasDetour(nd.x, nd.z, 26))) continue;
    if (intersectionNodes.some((ix) => Math.hypot(ix.x - nd.x, ix.z - nd.z) < 55)) continue;
    const nb = router.nodes[edges[0].to];
    const dx = nb.x - nd.x, dz = nb.z - nd.z;
    const l = Math.hypot(dx, dz) || 1;
    intersectionNodes.push({ x: nd.x, z: nd.z, ux: dx / l, uz: dz / l });
    if (intersectionNodes.length >= 42) break;
  }

  // Detailed Street-View Road Materials (real Poly Haven PBR asphalt & concrete sidewalks!)
  const asphaltTex = assets.textures.asphaltTex.clone();
  asphaltTex.needsUpdate = true;
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
  const normTex = assets.textures.normTex.clone();
  normTex.needsUpdate = true;
  normTex.wrapS = normTex.wrapT = THREE.RepeatWrapping;
  const sidewalkTex = assets.textures.paveTex.clone();
  sidewalkTex.needsUpdate = true;
  sidewalkTex.wrapS = sidewalkTex.wrapT = THREE.RepeatWrapping;

  const majorRoadDetailedMat = new THREE.MeshStandardMaterial({
    map: asphaltTex, normalMap: normTex, normalScale: new THREE.Vector2(0.45, 0.45),
    color: 0x7c8188, roughness: 0.84, metalness: 0.04,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const localRoadDetailedMat = new THREE.MeshStandardMaterial({
    map: asphaltTex, color: 0x868b92, roughness: 0.88, metalness: 0.03,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
  const curbDetailedMat = new THREE.MeshStandardMaterial({
    map: sidewalkTex, color: 0xd5dce3, roughness: 0.88, metalness: 0.02,
    polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2,
  });

  // Clean Slate Aerial AR Road Materials with strict renderOrder (-4..-1) + depthWrite:false (MATHEMATICALLY ZERO Z-fighting at ANY orbit angle/altitude!)
  const majorRoadAerialMat = new THREE.MeshBasicMaterial({ color: 0x36475c, depthWrite: false });
  const localRoadAerialMat = new THREE.MeshBasicMaterial({ color: 0x5c7088, depthWrite: false });
  const curbAerialMat = new THREE.MeshBasicMaterial({ color: 0x9aa6b5, depthWrite: false });

  let curbMesh = null, majorRoadMesh = null, localRoadMesh = null;
  if (curbGeos.length) {
    curbMesh = new THREE.Mesh(mergeGeometries(curbGeos, false), curbDetailedMat);
    curbMesh.renderOrder = -3;
    cityGeoGroup.add(curbMesh);
    curbGeos.forEach((g) => g.dispose());
  }
  if (majorGeos.length) {
    majorRoadMesh = new THREE.Mesh(mergeGeometries(majorGeos, false), majorRoadDetailedMat);
    majorRoadMesh.renderOrder = -1;
    cityGeoGroup.add(majorRoadMesh);
    majorGeos.forEach((g) => g.dispose());
  }
  if (localGeos.length) {
    localRoadMesh = new THREE.Mesh(mergeGeometries(localGeos, false), localRoadDetailedMat);
    localRoadMesh.renderOrder = -2;
    cityGeoGroup.add(localRoadMesh);
    localGeos.forEach((g) => g.dispose());
  }

  const streetDetailsGroup = new THREE.Group();
  cityGeoGroup.add(streetDetailsGroup);

  const { yellowGeo, whiteGeo } = createRoadMarkingsGeos(cityData.roads, intersectionNodes, isLA);
  if (yellowGeo) streetDetailsGroup.add(new THREE.Mesh(yellowGeo, new THREE.MeshBasicMaterial({ color: 0xebb93d, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  if (whiteGeo) streetDetailsGroup.add(new THREE.Mesh(whiteGeo, new THREE.MeshBasicMaterial({ color: 0xe8eef5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));

  // --- 3. ALL 1,000+ Real GIS Buildings in 4 Detailed Architectural Style Buckets + Roofs + Stepped Crowns! ---
  // Pre-index all surface road segments with their half-widths so ZERO buildings, trees, or poles EVER sit on a road!
  const surfaceRoadSegs = [];
  for (const r of cityData.roads) {
    if (r.t === 'motorway' || r.t === 'trunk' || !r.p || r.p.length < 2) continue;
    const isMajor = r.t === 'primary' || r.t === 'secondary';
    const hw = (isMajor ? Math.max(13.5, r.w + 2.2) : Math.max(9.8, r.w + 1.0)) * 0.5;
    for (let k = 0; k < r.p.length - 1; k++) {
      const a = r.p[k], b = r.p[k + 1];
      const minX = Math.min(a[0], b[0]) - hw - 2, maxX = Math.max(a[0], b[0]) + hw + 2;
      const minZ = Math.min(a[1], b[1]) - hw - 2, maxZ = Math.max(a[1], b[1]) + hw + 2;
      surfaceRoadSegs.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], hw, minX, maxX, minZ, maxZ });
    }
  }
  const distPtSegSq = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz + 1e-8)));
    const ex = px - (ax + dx * t), ez = pz - (az + dz * t);
    return ex * ex + ez * ez;
  };
  const isPointOnAnyRoad = (px, pz, extraPad = 0.0) => {
    for (let i = 0; i < surfaceRoadSegs.length; i++) {
      const s = surfaceRoadSegs[i];
      if (px < s.minX - extraPad || px > s.maxX + extraPad || pz < s.minZ - extraPad || pz > s.maxZ + extraPad) continue;
      const lim = s.hw + extraPad;
      if (distPtSegSq(px, pz, s.ax, s.az, s.bx, s.bz) < lim * lim) return true;
    }
    return false;
  };
  const buildingOverlapsSurfaceRoad = (poly) => {
    let bMinX = 1e9, bMaxX = -1e9, bMinZ = 1e9, bMaxZ = -1e9;
    for (const [px, pz] of poly) {
      if (px < bMinX) bMinX = px;
      if (px > bMaxX) bMaxX = px;
      if (pz < bMinZ) bMinZ = pz;
      if (pz > bMaxZ) bMaxZ = pz;
    }
    for (let i = 0; i < surfaceRoadSegs.length; i++) {
      const s = surfaceRoadSegs[i];
      if (bMaxX < s.minX || bMinX > s.maxX || bMaxZ < s.minZ || bMinZ > s.maxZ) continue;
      // 1. Check if road centerline passes directly through building polygon (e.g. OSM skybridge/underpass box!)
      const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
      const steps = Math.max(2, Math.ceil(len / 5));
      for (let k = 0; k <= steps; k++) {
        const f = k / steps;
        if (pointInPolygon(s.ax + (s.bx - s.ax) * f, s.az + (s.bz - s.az) * f, poly)) return true;
      }
      // 2. Check if any building corner or edge midpoint sits well inside the drivable road deck!
      const clearLim = Math.max(2.0, s.hw - 1.4);
      const clearLim2 = clearLim * clearLim;
      for (let v = 0; v < poly.length; v++) {
        const p0 = poly[v], p1 = poly[(v + 1) % poly.length];
        if (distPtSegSq(p0[0], p0[1], s.ax, s.az, s.bx, s.bz) < clearLim2) return true;
        if (distPtSegSq((p0[0] + p1[0]) * 0.5, (p0[1] + p1[1]) * 0.5, s.ax, s.az, s.bx, s.bz) < clearLim2) return true;
      }
    }
    return false;
  };

  const wallBuckets = [[], [], [], []];
  const roofList = [];
  const crownList = [];
  const colliders = [];
  const mallPickTargets = []; // Clickable 3D bounding volumes for EVERY coral-orange Mall / Dining building!

  for (let i = 0; i < cityData.buildings.length; i++) {
    const b = cityData.buildings[i];
    if (b.p.length < 3) continue;
    if (isLA) {
      let bx = 0, bz = 0;
      for (const [px, pz] of b.p) { bx += px; bz += pz; }
      bx /= b.p.length; bz /= b.p.length;
      // Check BOTH centroid AND every building corner against Hero Corridor, Curved Detour, & Standalone Parking Garages!
      let skipLA = isInsideLAHeroBlock(bx, bz, 62) || isInsideLAGasDetour(bx, bz, 30) || isInsideStandaloneParking(cityData, bx, bz, 26);
      if (!skipLA) {
        for (const [vx, vz] of b.p) {
          if (isInsideLAHeroBlock(vx, vz, 58) || isInsideLAGasDetour(vx, vz, 28) || isInsideStandaloneParking(cityData, vx, vz, 21)) { skipLA = true; break; }
        }
      }
      if (skipLA) continue;
    } else {
      let bx = 0, bz = 0;
      for (const [px, pz] of b.p) { bx += px; bz += pz; }
      bx /= b.p.length; bz /= b.p.length;
      if (isInsideStandaloneParking(cityData, bx, bz, 26)) continue;
      let hitP = false;
      for (const [vx, vz] of b.p) {
        if (isInsideStandaloneParking(cityData, vx, vz, 21)) { hitP = true; break; }
      }
      if (hitP) continue;
    }
    // Universal Road-Building Clearance Guard: NEVER extrude an OSM building polygon that sits on top of any surface road!
    if (buildingOverlapsSurfaceRoad(b.p)) continue;

    const geos = createDetailedBuildingGeos(b.p, b.h);
    if (!geos) continue;

    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    let bxC = 0, bzC = 0;
    for (const [px, pz] of b.p) {
      bxC += px; bzC += pz;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    bxC /= b.p.length; bzC /= b.p.length;
    const area = (maxX - minX) * (maxZ - minZ);
    const zoneId = classifyBuildingZone(isLA, b, bxC, bzC, area, i);
    attachZoneAttribute(geos.wallGeo, zoneId);
    attachZoneAttribute(geos.roofGeo, zoneId);
    attachZoneAttribute(geos.crownGeo, zoneId);

    let styleIdx = 1;
    if (b.h >= 75) styleIdx = i % 3 === 0 ? 3 : 0;      // Reflective glass curtain-wall / Modern bronze skyscrapers!
    else if (b.h >= 34) styleIdx = i % 2 === 0 ? 1 : 3; // Sunlit limestone / Modern mid-rise!
    else styleIdx = i % 2 === 0 ? 2 : 1;                // Historic terracotta brick / Limestone!

    wallBuckets[styleIdx].push(geos.wallGeo);
    roofList.push(geos.roofGeo);
    if (geos.crownGeo) crownList.push(geos.crownGeo);

    colliders.push({ minX, maxX, minZ, maxZ, poly: b.p });
    if (zoneId === 2) {
      const info = resolveMallDiningInfo(cityData.id, b.n || '', bxC, bzC);
      mallPickTargets.push({
        box: new THREE.Box3(
          new THREE.Vector3(minX - 2.5, 0, minZ - 2.5),
          new THREE.Vector3(maxX + 2.5, Math.max(12, b.h + 4), maxZ + 2.5)
        ),
        info: { ...info, height: b.h, radius: Math.max(14, Math.hypot(maxX - minX, maxZ - minZ) * 0.45) },
      });
    }
  }

  const detailedLib = createDetailedBuildingMaterialSet();
  const sharedAerialUniforms = createSharedAerialUniforms();
  const aerialPalette = createAerialMaterialPalette(sharedAerialUniforms);
  const aerialWhiteMat = aerialPalette.vertexColored;

  const wallMeshes = [];
  for (let s = 0; s < 4; s++) {
    if (!wallBuckets[s].length) continue;
    const mesh = new THREE.Mesh(mergeGeometries(wallBuckets[s], false), detailedLib.wallMats[s]);
    cityGeoGroup.add(mesh);
    wallMeshes.push({ mesh, styleIdx: s });
    wallBuckets[s].forEach((g) => g.dispose());
  }

  let roofMesh = null;
  if (roofList.length) {
    roofMesh = new THREE.Mesh(mergeGeometries(roofList, false), detailedLib.detailedRoofMat);
    cityGeoGroup.add(roofMesh);
    roofList.forEach((g) => g.dispose());
  }

  let crownMesh = null;
  if (crownList.length) {
    crownMesh = new THREE.Mesh(mergeGeometries(crownList, false), detailedLib.parapetMat);
    cityGeoGroup.add(crownMesh);
    crownList.forEach((g) => g.dispose());
  }

  // --- 3b. Photo-Reconstructed Los Angeles Hero Corridor + Real-Street Gas Station Detour + ALL 3D Drive-In Parking Garages! ---
  let heroBlock = null;
  let gasDetourBlock = null;
  if (isLA) {
    heroBlock = buildLAFigueroaHeroBlock(assets, aerialPalette);
    cityGeoGroup.add(heroBlock.group);
    for (const hc of heroBlock.colliders) colliders.push(hc);

    gasDetourBlock = buildLAGasStationDetour(assets, aerialPalette);
    cityGeoGroup.add(gasDetourBlock.group);
    for (const gc of gasDetourBlock.colliders) colliders.push(gc);

    // Register all 7 Hero-Corridor flagship Shopping Malls & Dining Podiums (FIGat7th, L.A. LIVE, Oceanwide, Circa, Moxy, WTC, Fig & 8th)!
    for (const hm of getLAHeroMallVolumes()) {
      const r = hm.radius;
      mallPickTargets.push({
        box: new THREE.Box3(
          new THREE.Vector3(hm.worldX - r, 0, hm.worldZ - r),
          new THREE.Vector3(hm.worldX + r, hm.maxY + 4, hm.worldZ + r)
        ),
        info: { ...hm, height: hm.h, radius: r * 0.72 },
      });
    }
  }
  const parkingBlock = buildCityParkingStructures({ cityData, assets, aerialWhiteMat: aerialPalette.parking });

  // Glowing 3D Coral-Amber Selection Ring + Vertical Light Beacon highlighting whichever Mall the user clicks!
  const mallSelectGroup = new THREE.Group();
  mallSelectGroup.visible = false;
  const mallSelRingMat = new THREE.MeshBasicMaterial({
    color: 0xff8c42, transparent: true, opacity: 0.92, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const mallSelRing = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.05, 48), mallSelRingMat);
  mallSelRing.rotation.x = -Math.PI / 2;
  mallSelRing.position.y = 1.2;
  const mallSelPulseMat = new THREE.MeshBasicMaterial({
    color: 0xfdba74, transparent: true, opacity: 0.72, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const mallSelPulse = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.18, 48), mallSelPulseMat);
  mallSelPulse.rotation.x = -Math.PI / 2;
  mallSelPulse.position.y = 1.3;
  const mallSelBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 4.5, 130, 18, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  mallSelBeam.position.y = 65;
  // Wait: add mallSelectGroup after aerialPoiGroup is created (or only show in aerial view!)
  let mallSelectVisibleDesired = false;
  mallSelectGroup.add(mallSelRing, mallSelPulse, mallSelBeam);
  root.add(mallSelectGroup);

  const _rayHit = new THREE.Vector3();
  function pickMallAtRay(ray) {
    let bestInfo = null;
    let bestDistSq = 1e18;
    for (let i = 0; i < mallPickTargets.length; i++) {
      const t = mallPickTargets[i];
      if (ray.intersectBox(t.box, _rayHit)) {
        const d2 = ray.origin.distanceToSquared(_rayHit);
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestInfo = t.info;
        }
      }
    }
    return bestInfo;
  }

  let selectedMallBaseR = 26;
  let isCurrentlyAerial = false;
  function setSelectedMall(info) {
    if (!info) {
      mallSelectVisibleDesired = false;
      mallSelectGroup.visible = false;
      return;
    }
    selectedMallBaseR = Math.max(16, Math.min(54, info.radius || 28));
    mallSelectGroup.position.set(info.worldX, 0, info.worldZ);
    mallSelRing.scale.setScalar(selectedMallBaseR);
    mallSelRing.position.y = (info.height || 18) + 1.4;
    mallSelPulse.position.y = (info.height || 18) + 1.5;
    mallSelectVisibleDesired = true;
    mallSelectGroup.visible = isCurrentlyAerial;
  }
  cityGeoGroup.add(parkingBlock.group);
  for (const pc of parkingBlock.colliders) colliders.push(pc);

  function isInsideBuilding(x, z, pad = 2.0) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (x < c.minX - pad || x > c.maxX + pad || z < c.minZ - pad || z > c.maxZ + pad) continue;
      if (pointInPolygon(x, z, c.poly)) return true;
    }
    return false;
  }

  // --- 4. Fine-Detail Instanced Streetscape: 3-Part Cantilever Streetlamps, Photoreal `leaf.png` Trees & Traffic Signals! ---
  const lampList = [];
  const treeList = [];
  for (let s = 0; s < drivableSegments.length; s++) {
    const seg = drivableSegments[s];
    if (!seg.isMajor && s % 2 === 1) continue;
    const dx = seg.b[0] - seg.a[0];
    const dz = seg.b[1] - seg.a[1];
    const ux = dx / seg.len;
    const uz = dz / seg.len;
    const rx = -uz;
    const rz = ux;
    const hdg = Math.atan2(dx, dz);
    const steps = Math.min(4, Math.floor(seg.len / 28));
    for (let k = 1; k <= steps; k++) {
      const t = k / (steps + 1);
      const bx = seg.a[0] + dx * t;
      const bz = seg.a[1] + dz * t;
      for (const side of [-1, 1]) {
        const lx = bx + rx * side * 7.8;
        const lz = bz + rz * side * 7.8;
        if (isInsideBuilding(lx, lz, 1.6)) continue;
        if (isPointOnAnyRoad(lx, lz, -0.3)) continue;
        if (isLA && (isInsideLAHeroBlock(lx, lz) || isInsideLAGasDetour(lx, lz, 28))) continue;
        if ((s + k) % 2 === 0 && lampList.length < 280) {
          lampList.push([lx, lz, hdg, side, rx, rz]);
        } else if (treeList.length < 280) {
          const tx = lx + rx * side * 1.1, tz = lz + rz * side * 1.1;
          if (!isInsideBuilding(tx, tz, 1.4) && !isPointOnAnyRoad(tx, tz, -0.2)) {
            treeList.push([tx, tz, hdg]);
          }
        }
      }
    }
  }

  const dummy = new THREE.Object3D();

  // (a) Welded 1-Piece Architectural Cantilever Streetlamps (post + arm + glowing LED head — ZERO detached parts!)
  if (lampList.length) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, roughness: 0.42, metalness: 0.78 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });

    const pCyl = new THREE.CylinderGeometry(0.07, 0.11, 6.2, 7);
    pCyl.translate(0, 3.1, 0);
    const aBox = new THREE.BoxGeometry(1.75, 0.08, 0.08);
    aBox.translate(0.875, 6.16, 0);
    const lampMetalGeo = mergeGeometries([pCyl.toNonIndexed(), aBox.toNonIndexed()], false);
    pCyl.dispose();
    aBox.dispose();

    const headGeo = new THREE.BoxGeometry(0.46, 0.07, 0.22);
    headGeo.translate(1.62, 6.08, 0);

    const lampInst = new THREE.InstancedMesh(lampMetalGeo, poleMat, lampList.length);
    const headInst = new THREE.InstancedMesh(headGeo, bulbMat, lampList.length);

    lampList.forEach(([x, z, _hdg, side, rx, rz], i) => {
      // Exact yaw pointing local +X directly INWARD toward the street center: (-rx*side, -rz*side)!
      const inX = -rx * side;
      const inZ = -rz * side;
      const yaw = Math.atan2(-inZ, inX);
      dummy.position.set(x, 0.06, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      lampInst.setMatrixAt(i, dummy.matrix);
      headInst.setMatrixAt(i, dummy.matrix);
    });
    streetDetailsGroup.add(lampInst, headInst);
  }

  // (b) Photorealistic Sycamore Street Trees (branched wooden trunk + multi-angle `leaf.png` foliage cards!)
  if (treeList.length) {
    const barkMat = new THREE.MeshLambertMaterial({ color: 0x564639 });
    const leafMat = new THREE.MeshLambertMaterial({
      map: assets.textures.leafTex,
      alphaTest: 0.34,
      side: THREE.DoubleSide,
      color: 0xdce8cc,
    });
    const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.22, 3.2, 6), barkMat, treeList.length);
    const crownInst = new THREE.InstancedMesh(createLeafCrownGeometry(), leafMat, treeList.length);

    treeList.forEach(([x, z, hdg], i) => {
      const sc = 0.92 + (i % 4) * 0.09;
      dummy.position.set(x, 1.6 * sc, z);
      dummy.rotation.set(0, hdg + i * 0.7, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, 0.15, z);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);
    });
    streetDetailsGroup.add(trunkInst, crownInst);
  }

  // (c) Welded Real Overhead Traffic Signal Gantries at 4-Way Downtown Intersections!
  if (intersectionNodes.length) {
    const sigPoleMat = new THREE.MeshStandardMaterial({ color: 0x242a33, roughness: 0.45, metalness: 0.75 });
    const sigGreenMat = new THREE.MeshBasicMaterial({ color: 0x22f58a });
    const cnt = intersectionNodes.length;

    const pG = new THREE.CylinderGeometry(0.14, 0.18, 7.6, 7); pG.translate(0, 3.8, 0);
    const aG = new THREE.CylinderGeometry(0.09, 0.11, 8.6, 7); aG.rotateZ(Math.PI / 2); aG.translate(4.3, 7.35, 0);
    const b1 = new THREE.BoxGeometry(0.42, 1.15, 0.36); b1.translate(4.6, 6.72, 0);
    const b2 = new THREE.BoxGeometry(0.42, 1.15, 0.36); b2.translate(7.4, 6.72, 0);
    const gantryGeo = mergeGeometries([pG.toNonIndexed(), aG.toNonIndexed(), b1.toNonIndexed(), b2.toNonIndexed()], false);
    pG.dispose(); aG.dispose(); b1.dispose(); b2.dispose();

    const l1 = new THREE.SphereGeometry(0.16, 8, 6); l1.translate(4.6, 6.42, 0);
    const l2 = new THREE.SphereGeometry(0.16, 8, 6); l2.translate(7.4, 6.42, 0);
    const ledGeo = mergeGeometries([l1.toNonIndexed(), l2.toNonIndexed()], false);
    l1.dispose(); l2.dispose();

    const gantryInst = new THREE.InstancedMesh(gantryGeo, sigPoleMat, cnt);
    const ledInst = new THREE.InstancedMesh(ledGeo, sigGreenMat, cnt);

    intersectionNodes.forEach((ix, i) => {
      const rx = -ix.uz, rz = ix.ux;
      const px = ix.x + rx * 8.4 + ix.ux * 5.0;
      const pz = ix.z + rz * 8.4 + ix.uz * 5.0;
      const yaw = Math.atan2(rz, -rx); // Local +X points along (-rx, -rz) across the street!
      dummy.position.set(px, 0.05, pz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      gantryInst.setMatrixAt(i, dummy.matrix);
      ledInst.setMatrixAt(i, dummy.matrix);
    });
    streetDetailsGroup.add(gantryInst, ledInst);
  }

  // --- 5. 24 Real High-Poly GLB AI Traffic Cars Driving Forward on Real OSM Roads! ---
  const trafficCars = [];
  const carColors = [0xe6ebf0, 0x263242, 0x8e867c, 0xd0d8e2, 0x1b2e4b, 0x3b424d, 0xcbd5e1, 0x475569];
  const trafficCount = Math.min(24, drivableSegments.length);
  for (let i = 0; i < trafficCount; i++) {
    const seg = drivableSegments[Math.floor((i * drivableSegments.length) / trafficCount)];
    let nA = router.nearestRoadNode(seg.a[0], seg.a[1]);
    let nB = router.nearestRoadNode(seg.b[0], seg.b[1]);
    if (nA === nB) {
      const edges = router.adj[nA];
      if (edges && edges.length) nB = edges[0].to;
    }
    const na = router.nodes[nA], nb = router.nodes[nB];
    if (!na || !nb || nA === nB) continue;
    // Enforce one-way South-West flow on South Figueroa St right from initial spawn!
    if (isLA && isInsideLAHeroBlock((na.x + nb.x) * 0.5, (na.z + nb.z) * 0.5, 18)) {
      const figDot = (nb.x - na.x) * (-0.6254) + (nb.z - na.z) * (0.7803);
      if (figDot < 0) { const tmp = nA; nA = nB; nB = tmp; }
    }
    const isSuv = i % 3 === 0;
    const car = isSuv ? assets.createSUV(carColors[i % carColors.length]) : assets.createSedan(carColors[i % carColors.length]);
    car.traverse((ch) => {
      if (ch.isMesh) { ch.castShadow = false; ch.receiveShadow = false; }
    });
    const fa = router.nodes[nA], fb = router.nodes[nB];
    car.rotation.y = Math.atan2(fb.x - fa.x, fb.z - fa.z);
    streetDetailsGroup.add(car);
    trafficCars.push({
      mesh: car,
      nodeA: nA,
      nodeB: nB,
      t: (i * 0.17) % 1,
      speed: 8.5 + (i % 5) * 1.4,
    });
  }

  function advanceTrafficCar(tc, dt) {
    const na = router.nodes[tc.nodeA];
    const nb = router.nodes[tc.nodeB];
    if (!na || !nb) return;
    const dx = nb.x - na.x;
    const dz = nb.z - na.z;
    const len = Math.hypot(dx, dz) || 1;
    tc.t += (tc.speed * dt) / len;
    if (tc.t >= 1.0) {
      tc.t = 0;
      const prev = tc.nodeA;
      const curNode = router.nodes[tc.nodeB];
      const inDirX = dx / len;
      const inDirZ = dz / len;
      tc.nodeA = tc.nodeB;
      const edges = router.adj[tc.nodeA] || [];
      // Strongly prefer forward-continuing edges (no 180-deg dead-end flips or wrong-way on one-way S Figueroa!)
      let nextChoices = edges.filter((e) => {
        if (e.to === prev) return false;
        const cand = router.nodes[e.to];
        if (!cand || !curNode) return false;
        const cdx = cand.x - curNode.x, cdz = cand.z - curNode.z;
        const cl = Math.hypot(cdx, cdz) || 1;
        // Enforce one-way South-West flow inside LA South Figueroa Hero Corridor!
        if (isLA && isInsideLAHeroBlock(curNode.x, curNode.z, 18)) {
          const figDot = (cdx / cl) * (-0.6254) + (cdz / cl) * (0.7803);
          if (figDot < -0.35) return false;
        }
        return (cdx / cl) * inDirX + (cdz / cl) * inDirZ > -0.25;
      });
      if (!nextChoices.length) {
        // Dead-end reached -> cleanly relocate onto a fresh forward drivable segment instead of reversing 180 deg!
        const seg = drivableSegments[Math.floor(Math.random() * drivableSegments.length)];
        tc.nodeA = router.nearestRoadNode(seg.a[0], seg.a[1]);
        tc.nodeB = router.nearestRoadNode(seg.b[0], seg.b[1]);
        tc.t = 0;
      } else {
        tc.nodeB = nextChoices[Math.floor(Math.random() * nextChoices.length)].to;
      }
    }
    const a = router.nodes[tc.nodeA];
    const b = router.nodes[tc.nodeB];
    if (!a || !b) return;
    const sdx = b.x - a.x;
    const sdz = b.z - a.z;
    const slen = Math.hypot(sdx, sdz) || 1;
    // Right-hand side lane offset in Three.js (+X east, +Z south): Right = (sdz, -sdx)? Check: facing +Z (south), Right = -X!
    // (-sdz, +sdx) for (0, +1) gives (-1, 0) = -X = RIGHT side of road!
    const rx = -sdz / slen;
    const rz = sdx / slen;
    tc.mesh.position.set(a.x + sdx * tc.t + rx * 2.1, 0.15, a.z + sdz * tc.t + rz * 2.1);
    const targetYaw = Math.atan2(sdx, sdz);
    let dYaw = targetYaw - tc.mesh.rotation.y;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    tc.mesh.rotation.y += dYaw * Math.min(1, dt * 8.0);
    if (tc.mesh.userData.spinWheels) {
      tc.mesh.userData.spinWheels(tc.speed * dt, dYaw * 0.65);
    }
  }

  // --- 6. Live Ego Vehicle Aerial Marker ---
  const egoAerialMarker = new THREE.Group();
  const egoDot = new THREE.Mesh(new THREE.SphereGeometry(4.8, 14, 12), new THREE.MeshBasicMaterial({ color: 0x38f2ff }));
  egoDot.position.y = 4.2;
  const egoPulseMat = new THREE.MeshBasicMaterial({
    color: 0x38f2ff, transparent: true, opacity: 0.82, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const egoPulse = new THREE.Mesh(new THREE.RingGeometry(7.0, 12.2, 30), egoPulseMat);
  egoPulse.rotation.x = -Math.PI / 2;
  egoPulse.position.y = 1.6;
  const egoBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.0, 2.8, 52, 12, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x38f2ff, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  egoBeam.position.y = 28;
  egoAerialMarker.add(egoDot, egoPulse, egoBeam);
  root.add(egoAerialMarker);

  // --- 7. Dynamic Navigation Overlay + Street-Level Highlight Pins + Frosted-Glass Aerial Route & Smart POIs ---
  const navGroup = new THREE.Group();
  const aerialRouteGroup = new THREE.Group();
  const streetPinGroup = new THREE.Group();
  const aerialPoiGroup = new THREE.Group();
  root.add(navGroup, aerialRouteGroup, streetPinGroup, aerialPoiGroup);

  let mainRouteShader = null;
  let parkBranchShader = null;
  let fuelBranchShader = null;
  let parkBranchMesh = null;
  let fuelBranchMesh = null;
  let aerialRouteShaders = [];
  let aerialParkMeshes = [];
  let aerialFuelMeshes = [];
  let destRing = null;
  let destRingMat = null;
  let destOrb = null;
  let turnGateGroup = null;
  let turnGateArrows = [];
  let flowPhaseMain = 0;
  let flowPhaseBranch = 0;

  let poiGroups = { parking: new THREE.Group(), repair: new THREE.Group(), fuel: new THREE.Group() };
  let pulsingParkingRings = [];
  let fuelNodes = [];
  let disposableTextures = [];

  let camPosCurve = null;
  let camLookCurve = null;
  let currentPlan = null;
  let currentRecs = null;
  let fuelUrgency = 0.75;
  let arGroundStyle = 0; // 0 = Optical Chevron, 1 = Laser Rails, 2 = Ceramic Ribbon, 3 = Tactical Nodes
  let poiFilters = { parking: true, repair: true, fuel: true };

  function updateCorridorUniforms(pts2D) {
    const arr = sharedAerialUniforms.uRoutePts.value;
    if (!pts2D || pts2D.length < 2) {
      sharedAerialUniforms.uRouteCount.value = 0;
      return;
    }
    const count = Math.min(AERIAL_ROUTE_MAX_PTS, pts2D.length);
    for (let i = 0; i < count; i++) {
      const idx = Math.round((i / Math.max(1, count - 1)) * (pts2D.length - 1));
      arr[i].set(pts2D[idx][0], pts2D[idx][1]);
    }
    sharedAerialUniforms.uRouteCount.value = count;
  }

  function clearGroup(grp) {
    while (grp.children.length) {
      const ch = grp.children[0];
      grp.remove(ch);
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
  }

  function applyFuelUrgencyToNodes() {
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
      fn.spr.scale.set(92 * s, 19.7 * s, 1);
    }
    if (fuelBranchShader) {
      fuelBranchShader.uniforms.uOpacityMul.value = 0.52 + fuelUrgency * 0.58;
      fuelBranchShader.uniforms.uFuelUrgency.value = fuelUrgency;
    }
  }

  function setArGroundStyle(styleIdx) {
    arGroundStyle = Math.max(0, Math.min(3, Math.round(styleIdx)));
    if (mainRouteShader) mainRouteShader.uniforms.uStyleMode.value = arGroundStyle;
    if (parkBranchShader) parkBranchShader.uniforms.uStyleMode.value = arGroundStyle;
    if (fuelBranchShader) fuelBranchShader.uniforms.uStyleMode.value = arGroundStyle;
  }

  /**
   * Clears ALL ground AR navigation guidance (main route carpet, parking/fuel detour ribbons,
   * turn chevron gates, destination pins & beams) so zero navigation overlays appear before
   * the user has selected a destination, while keeping a clean scenic aerial camera spline ready.
   */
  function clearNavigationPlan(egoX = 0, egoZ = 0, egoHeading = 0) {
    clearGroup(navGroup);
    clearGroup(aerialRouteGroup);
    clearGroup(streetPinGroup);
    clearGroup(aerialPoiGroup);
    updateCorridorUniforms(null);
    for (const t of disposableTextures) t.dispose();
    disposableTextures = [];

    mainRouteShader = null;
    parkBranchShader = null;
    fuelBranchShader = null;
    parkBranchMesh = null;
    fuelBranchMesh = null;
    aerialRouteShaders = [];
    aerialParkMeshes = [];
    aerialFuelMeshes = [];
    destRing = null;
    destRingMat = null;
    destOrb = null;
    turnGateGroup = null;
    turnGateArrows = [];
    pulsingParkingRings = [];
    fuelNodes = [];
    currentPlan = null;
    currentRecs = null;
    flowPhaseMain = 0;
    flowPhaseBranch = 0;

    poiGroups = { parking: new THREE.Group(), repair: new THREE.Group(), fuel: new THREE.Group() };
    aerialPoiGroup.add(poiGroups.parking, poiGroups.repair, poiGroups.fuel);
    setPoiVisibility(poiFilters);

    // Scenic default aerial flyover over Ego Car's starting neighborhood (zero route ribbons!)
    const fwdX = -Math.sin(egoHeading);
    const fwdZ = -Math.cos(egoHeading);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    const p0 = new THREE.Vector3(egoX - fwdX * 110 + rightX * 65, 125, egoZ - fwdZ * 110 + rightZ * 65);
    const p1 = new THREE.Vector3(egoX + fwdX * 60 + rightX * 210, 255, egoZ + fwdZ * 60 + rightZ * 210);
    const p2 = new THREE.Vector3(egoX + fwdX * 260 + rightX * 290, 325, egoZ + fwdZ * 260 + rightZ * 290);
    const p3 = new THREE.Vector3(egoX + fwdX * 480 + rightX * 270, 315, egoZ + fwdZ * 480 + rightZ * 270);
    const l0 = new THREE.Vector3(egoX + fwdX * 60, 14, egoZ + fwdZ * 60);
    const l1 = new THREE.Vector3(egoX + fwdX * 220, 18, egoZ + fwdZ * 220);
    const l2 = new THREE.Vector3(egoX + fwdX * 420, 20, egoZ + fwdZ * 420);
    const l3 = new THREE.Vector3(egoX + fwdX * 560, 18, egoZ + fwdZ * 560);
    camPosCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3], false, 'centripetal', 0.5);
    camLookCurve = new THREE.CatmullRomCurve3([l0, l1, l2, l3], false, 'centripetal', 0.5);
  }

  function applyNavigationPlan(plan, recs, destLabel) {
    clearGroup(navGroup);
    clearGroup(aerialRouteGroup);
    clearGroup(streetPinGroup);
    clearGroup(aerialPoiGroup);
    updateCorridorUniforms(plan?.points || null);
    for (const t of disposableTextures) t.dispose();
    disposableTextures = [];

    pulsingParkingRings = [];
    fuelNodes = [];
    aerialRouteShaders = [];
    aerialParkMeshes = [];
    aerialFuelMeshes = [];
    currentPlan = plan;
    currentRecs = recs;

    // 1. Primary Planned Route Carpet (slim refined 3.3m optical canvas cleanly above asphalt & sidewalks!)
    flowPhaseMain = 0;
    flowPhaseBranch = 0;
    turnGateGroup = null;
    turnGateArrows = [];
    const builtMain = buildRibbonGeo(plan.points, 1.65, 0.37, 220, 0.0);
    if (builtMain) {
      mainRouteShader = createRouteRibbonShader({
        colorA: 0x00e5ff,
        colorB: 0x34f5a8,
        chevFreq: Math.max(18, Math.round(plan.distanceM / 20)),
        routeLenM: plan.distanceM,
        enableProgressTrim: true,
        role: 0,
        styleMode: arGroundStyle,
      });
      const mesh = new THREE.Mesh(builtMain.geo, mainRouteShader);
      mesh.renderOrder = 8;
      navGroup.add(mesh);

      // Build Real-Time 3D Floating Holographic AR Turn-Guidance Chevron Gate (3 staggered pulsing arrows!)
      turnGateGroup = new THREE.Group();
      turnGateGroup.visible = false;
      const chevShape = new THREE.Shape();
      chevShape.moveTo(-0.55, -0.75);
      chevShape.lineTo(0.45, 0.0);
      chevShape.lineTo(-0.55, 0.75);
      chevShape.lineTo(-0.18, 0.75);
      chevShape.lineTo(0.82, 0.0);
      chevShape.lineTo(-0.18, -0.75);
      chevShape.closePath();
      const chevGeo = new THREE.ShapeGeometry(chevShape);
      for (let k = 0; k < 3; k++) {
        const cMat = new THREE.MeshBasicMaterial({
          color: 0x38f2ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const cm = new THREE.Mesh(chevGeo, cMat);
        cm.position.set((k - 1) * 1.15, 0, 0);
        cm.renderOrder = 14;
        turnGateGroup.add(cm);
        turnGateArrows.push({ mesh: cm, mat: cMat, idx: k });
      }
      streetPinGroup.add(turnGateGroup);

      const rc = builtMain.curve;
      const startPos = rc.getPointAt(0);
      const destPos = rc.getPointAt(1);
      const chordDir = new THREE.Vector3().subVectors(destPos, startPos).setY(0);
      const chordLen = Math.max(450, chordDir.length());
      chordDir.normalize();
      const chordRight = new THREE.Vector3(-chordDir.z, 0, chordDir.x).normalize();
      const midRoute = rc.getPointAt(0.50);

      // 1B. Crisp Ground-Locked Aerial Route (shines naturally through Frosted Glass corridor towers with forward ^ chevrons!)
      const builtAerialSurf = buildRibbonGeo(plan.points, 5.6, 1.10, 220, 0.0);
      if (builtAerialSurf) {
        const aSurfMat = createAerialRouteShader({
          colorA: 0x00e5ff,
          colorB: 0x22f5a8,
          routeLenM: plan.distanceM,
          opacityMul: 0.96,
          chevronSpacingM: 32.0,
        });
        const aSurfMesh = new THREE.Mesh(builtAerialSurf.geo, aSurfMat);
        aSurfMesh.renderOrder = 6;
        aerialRouteGroup.add(aSurfMesh);
        aerialRouteShaders.push(aSurfMat);
      }

      // Elevated, Corridor-Aligned Bird's-Eye Flyover Spline:
      const p0 = startPos.clone().addScaledVector(chordDir, -210).addScaledVector(chordRight, 55).add(new THREE.Vector3(0, 240, 0));
      const p1 = rc.getPointAt(0.22).addScaledVector(chordDir, -210).addScaledVector(chordRight, 95).add(new THREE.Vector3(0, 360, 0));
      const p2 = rc.getPointAt(0.48).addScaledVector(chordDir, -175).addScaledVector(chordRight, 130).add(new THREE.Vector3(0, 445, 0));
      const p3 = rc.getPointAt(0.75).addScaledVector(chordDir, -145).addScaledVector(chordRight, 150).add(new THREE.Vector3(0, 470, 0));
      const p4 = midRoute.clone().addScaledVector(chordDir, -Math.max(380, chordLen * 0.36)).addScaledVector(chordRight, Math.max(240, chordLen * 0.24)).add(new THREE.Vector3(0, Math.max(585, Math.min(720, chordLen * 0.48)), 0));

      const l0 = rc.getPointAt(0.24).add(new THREE.Vector3(0, 12, 0));
      const l1 = rc.getPointAt(0.45).add(new THREE.Vector3(0, 16, 0));
      const l2 = rc.getPointAt(0.66).add(new THREE.Vector3(0, 18, 0));
      const l3 = rc.getPointAt(0.84).add(new THREE.Vector3(0, 20, 0));
      const l4 = rc.getPointAt(0.56).add(new THREE.Vector3(0, 14, 0));

      camPosCurve = new THREE.CatmullRomCurve3([p0, p1, p2, p3, p4], false, 'centripetal', 0.5);
      camLookCurve = new THREE.CatmullRomCurve3([l0, l1, l2, l3, l4], false, 'centripetal', 0.5);

      destRingMat = new THREE.MeshBasicMaterial({
        color: 0x34f5a8, transparent: true, opacity: 0.90, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      destRing = new THREE.Mesh(new THREE.RingGeometry(8, 13.5, 32), destRingMat);
      destRing.rotation.x = -Math.PI / 2;
      destRing.position.set(destPos.x, 0.45, destPos.z);
      const destBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(2.0, 6.8, 130, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x34f5a8, transparent: true, opacity: 0.36, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      destBeam.position.set(destPos.x, 66, destPos.z);
      destOrb = new THREE.Mesh(new THREE.OctahedronGeometry(8.5, 0), new THREE.MeshBasicMaterial({ color: 0x6ee7b7 }));
      destOrb.position.set(destPos.x, 96, destPos.z);

      // Crisp Aerial START & DESTINATION floating pins (depthTest: false so both endpoints are instantly unmistakable!)
      const startBeam = new THREE.Mesh(
        new THREE.CylinderGeometry(1.4, 4.8, 90, 14, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x00e5ff, transparent: true, opacity: 0.34, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        })
      );
      startBeam.position.set(startPos.x, 45, startPos.z);
      const startPin = createPoiLabelSprite(
        { name: 'START · Current Position', isBest: true },
        {
          css: '#38f2ff', bg: 'rgba(6, 36, 56, 0.94)', badgeBg: '#38f2ff', badgeText: '#041a26',
          badge: 'A', subText: 'W 4th St & S Figueroa St',
        },
        1.05
      );
      disposableTextures.push(startPin.tex);
      startPin.mat.depthTest = false;
      startPin.spr.renderOrder = 26;
      startPin.spr.position.set(startPos.x, 102, startPos.z);

      const destPin = createPoiLabelSprite(
        { name: destLabel || 'Destination', isBest: true },
        {
          css: '#34d399', bg: 'rgba(6, 58, 44, 0.95)', badgeBg: '#34d399', badgeText: '#03261b',
          badge: '★', subText: `DESTINATION · ${(plan.distanceM / 1000).toFixed(2)} km`,
        },
        1.18
      );
      disposableTextures.push(destPin.tex);
      destPin.mat.depthTest = false;
      destPin.spr.renderOrder = 26;
      destPin.spr.position.set(destPos.x, 114, destPos.z);

      navGroup.add(destRing);
      aerialPoiGroup.add(startBeam, startPin.spr, destBeam, destOrb, destPin.spr);

      // Street-level floating AR Landmarks + Glowing Ground Target Rings for Destination, #1 Best Parking & #1 Nearest Fuel!
      const addStreetPin = (x, z, yH, poiObj, vis, ringHex) => {
        const { spr, tex } = createPoiLabelSprite(poiObj, vis, 0.24);
        disposableTextures.push(tex);
        spr.position.set(x, yH, z);
        streetPinGroup.add(spr);

        if (ringHex !== undefined) {
          const gRing = new THREE.Mesh(
            new THREE.RingGeometry(3.2, 5.4, 24),
            new THREE.MeshBasicMaterial({
              color: ringHex, transparent: true, opacity: 0.85, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
            })
          );
          gRing.rotation.x = -Math.PI / 2;
          gRing.position.set(x, 0.40, z);
          const vStem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.45, yH - 2.0, 10, 1, true),
            new THREE.MeshBasicMaterial({
              color: ringHex, transparent: true, opacity: 0.48, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
            })
          );
          vStem.position.set(x, (yH - 2.0) * 0.5 + 0.4, z);
          streetPinGroup.add(gRing, vStem);
        }
      };
      const isGarageDest = /地下|停车库|P1|Garage|Parking/i.test(destLabel || '');
      if (!isGarageDest) {
        addStreetPin(destPos.x, destPos.z, 19, { name: destLabel, isBest: true }, {
          css: '#34d399', bg: 'rgba(6, 58, 44, 0.92)', badgeBg: '#34d399', badgeText: '#03261b',
          badge: '★', subText: `DESTINATION · ${(plan.distanceM / 1000).toFixed(2)} km`,
        }, 0x34f5a8);
      }

      // Render crisp 3D Street-Level Waypoint Markers for any user-added Stops (Gas Station / Parking Waypoints!)
      if (plan.waypoints && plan.waypoints.length) {
        for (const wp of plan.waypoints) {
          const isFuelWp = wp.cat === 'fuel';
          // For Shell Pump #1 stop, render a clean subtle ground bay highlight (NO blinding 17m pillar blocking the fuel dispenser!)
          if (isFuelWp) {
            const gRing = new THREE.Mesh(
              new THREE.RingGeometry(1.6, 2.35, 24),
              new THREE.MeshBasicMaterial({
                color: 0xfacc15, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
              })
            );
            gRing.rotation.x = -Math.PI / 2;
            gRing.position.set(wp.x, 0.24, wp.z);
            streetPinGroup.add(gRing);
          } else {
            addStreetPin(wp.x, wp.z, 17, { name: wp.name, isBest: true }, {
              css: '#7dd3fc',
              bg: 'rgba(14, 52, 86, 0.94)',
              badgeBg: '#38bdf8',
              badgeText: '#0a1220',
              badge: `①`,
              subText: `WAYPOINT · PARKING STOP · ${wp.atDistM}m`,
            }, 0x38bdf8);
          }
        }
      }

      if (recs.bestParking) {
        const bp = recs.bestParking;
        const pDistLabel = bp.driveDistM ? `${bp.driveDistM}m drive` : `${bp.dist}m`;
        const px = bp.stallWorld ? bp.stallWorld[0] : bp.x;
        const pz = bp.stallWorld ? bp.stallWorld[1] : bp.z;
        addStreetPin(px, pz, 14, bp, {
          css: '#7dd3fc', bg: 'rgba(14, 52, 86, 0.92)', badgeBg: '#38bdf8', badgeText: '#082036',
          badge: 'P', subText: `$${bp.price}/hr · ${bp.spots} spots · ${pDistLabel}`,
        }, 0x38bdf8);
      }
      if (recs.bestFuel) {
        const bf = recs.bestFuel;
        const fDistLabel = bf.driveDistM ? `${bf.driveDistM}m drive` : `${bf.dist}m`;
        addStreetPin(bf.x, bf.z, 16, bf, {
          css: '#fde047', bg: 'rgba(62, 46, 6, 0.92)', badgeBg: '#facc15', badgeText: '#1c1402',
          badge: 'GAS', subText: `★ BEST FUEL · ${fDistLabel}`,
        }, 0xfacc15);
      }
    }

    // 2. Cleanly Separated Softer Pale-Blue Ground Detour Guides to #1 Best Parking & #1 Nearest Gas Station!
    //    Clean physical asphalt gap (-2.75m left for Parking, +2.75m right for Fuel) + distinct geometric grammar per role!
    parkBranchMesh = null;
    parkBranchShader = null;
    if (recs.parkingBranchPts && recs.parkingBranchPts.length >= 2) {
      const pLen = recs.bestParking?.driveDistM || 400;
      const builtP = buildRibbonGeo(recs.parkingBranchPts, 0.82, 0.35, 140, -2.75);
      if (builtP) {
        parkBranchShader = createRouteRibbonShader({
          colorA: 0x7dd3fc, colorB: 0xbae6fd,
          chevFreq: Math.max(12, Math.round(pLen / 22)), routeLenM: pLen,
          enableProgressTrim: false, role: 1, styleMode: arGroundStyle,
        });
        parkBranchMesh = new THREE.Mesh(builtP.geo, parkBranchShader);
        parkBranchMesh.renderOrder = 7;
        parkBranchMesh.visible = !!poiFilters.parking;
        navGroup.add(parkBranchMesh);
      }
      const builtAP = buildRibbonGeo(recs.parkingBranchPts, 2.8, 0.95, 140, -4.6);
      if (builtAP) {
        const aPMat = createAerialRouteShader({
          colorA: 0x38bdf8, colorB: 0x7dd3fc, routeLenM: pLen, opacityMul: 0.88, chevronSpacingM: 34.0,
        });
        const aPMesh = new THREE.Mesh(builtAP.geo, aPMat);
        aPMesh.renderOrder = 5;
        aPMesh.visible = !!poiFilters.parking;
        aerialRouteGroup.add(aPMesh);
        aerialRouteShaders.push(aPMat);
        aerialParkMeshes.push(aPMesh);
      }
    }

    fuelBranchMesh = null;
    fuelBranchShader = null;
    if (recs.fuelBranchPts && recs.fuelBranchPts.length >= 2) {
      const fLen = recs.bestFuel?.driveDistM || 400;
      const builtF = buildRibbonGeo(recs.fuelBranchPts, 0.82, 0.34, 140, 2.75);
      if (builtF) {
        fuelBranchShader = createRouteRibbonShader({
          colorA: 0x93c5fd, colorB: 0xe0f2fe,
          chevFreq: Math.max(12, Math.round(fLen / 22)), routeLenM: fLen,
          enableProgressTrim: false, role: 2, styleMode: arGroundStyle,
        });
        fuelBranchMesh = new THREE.Mesh(builtF.geo, fuelBranchShader);
        fuelBranchMesh.renderOrder = 7;
        fuelBranchMesh.visible = !!poiFilters.fuel;
        navGroup.add(fuelBranchMesh);
      }
      const builtAF = buildRibbonGeo(recs.fuelBranchPts, 2.8, 0.95, 140, 4.6);
      if (builtAF) {
        const aFMat = createAerialRouteShader({
          colorA: 0xfacc15, colorB: 0xfde047, routeLenM: fLen, opacityMul: 0.90, chevronSpacingM: 34.0,
        });
        const aFMesh = new THREE.Mesh(builtAF.geo, aFMat);
        aFMesh.renderOrder = 5;
        aFMesh.visible = !!poiFilters.fuel;
        aerialRouteGroup.add(aFMesh);
        aerialRouteShaders.push(aFMat);
        aerialFuelMeshes.push(aFMesh);
      }
    }

    // 3. Aerial Smart POIs
    poiGroups = { parking: new THREE.Group(), repair: new THREE.Group(), fuel: new THREE.Group() };
    aerialPoiGroup.add(poiGroups.parking, poiGroups.repair, poiGroups.fuel);
    const poiRingGeo = new THREE.RingGeometry(5.5, 9.8, 22);
    const poiDotGeo = new THREE.SphereGeometry(3.4, 12, 10);

    for (const poi of recs.pois) {
      const grp = new THREE.Group();
      grp.position.set(poi.x, 0, poi.z);

      if (poi.cat === 'parking') {
        const pv = getParkingVisualSpec(poi.price, poi.spots, poi.isBest);
        const isFull = pv.isFull;
        const stemH = isFull ? 34 : (poi.isBest ? 92 : 74);

        const ringMat = new THREE.MeshBasicMaterial({
          color: pv.hex, transparent: true, opacity: isFull ? 0.22 : (poi.isBest ? 0.95 : 0.78),
          side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const ring = new THREE.Mesh(poiRingGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.6;

        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(isFull ? 0.6 : 1.0, isFull ? 1.0 : 2.0, stemH, 10, 1, true),
          new THREE.MeshBasicMaterial({
            color: pv.hex, transparent: true, opacity: isFull ? 0.16 : (poi.isBest ? 0.68 : 0.46),
            side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
          })
        );
        stem.position.y = stemH * 0.5;
        const dot = new THREE.Mesh(poiDotGeo, new THREE.MeshBasicMaterial({ color: pv.hex, transparent: true, opacity: isFull ? 0.30 : 1.0 }));
        dot.position.y = stemH;

        const subText = isFull ? `FULL · 0 spots · $${poi.price}/hr` : `${pv.tierLabel} · ${poi.spots} spots`;
        const { spr, tex } = createPoiLabelSprite(poi, { ...pv, badge: isFull ? '0' : 'P', subText, initOpacity: isFull ? 0.34 : 1.0 });
        disposableTextures.push(tex);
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
        ring.position.y = 1.6;
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.9, 1.7, 68, 10, 1, true),
          new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.36, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        stem.position.y = 34;
        const dot = new THREE.Mesh(poiDotGeo, new THREE.MeshBasicMaterial({ color: hex }));
        dot.position.y = 68;
        const { spr, tex } = createPoiLabelSprite(poi, {
          css: '#fbbf24', bg: 'rgba(58, 34, 8, 0.88)', badgeBg: '#fbbf24', badgeText: '#1c1002',
          badge: 'FIX', subText: `AUTO REPAIR · ${poi.dist}m`,
        });
        disposableTextures.push(tex);
        spr.position.y = 84;
        grp.add(ring, stem, dot, spr);
        poiGroups.repair.add(grp);
      } else if (poi.cat === 'fuel') {
        const hex = 0xfacc15;
        const ringMat = new THREE.MeshBasicMaterial({
          color: hex, transparent: true, opacity: 0.88, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const ring = new THREE.Mesh(poiRingGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 1.6;
        const stemMat = new THREE.MeshBasicMaterial({
          color: hex, transparent: true, opacity: 0.58, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.3, 92, 10, 1, true), stemMat);
        stem.position.y = 46;
        const dotMat = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.95 });
        const dot = new THREE.Mesh(poiDotGeo, dotMat);
        dot.position.y = 92;
        const { spr, mat: sprMat, tex } = createPoiLabelSprite(poi, {
          css: '#fde047', bg: 'rgba(64, 48, 6, 0.92)', badgeBg: '#facc15', badgeText: '#1c1402',
          badge: 'GAS', subText: poi.isBest ? `★ NEAREST FUEL · ${poi.dist}m` : `GAS STATION · ${poi.dist}m`,
        });
        disposableTextures.push(tex);
        spr.position.y = 110;
        grp.add(ring, stem, dot, spr);
        poiGroups.fuel.add(grp);
        fuelNodes.push({ ring, ringMat, stem, stemMat, dot, dotMat, spr, sprMat, isBest: poi.isBest });
      }
    }

    setPoiVisibility(poiFilters);
    applyFuelUrgencyToNodes();
  }

  function setPoiVisibility(filters) {
    poiFilters = { ...filters };
    poiGroups.parking.visible = !!filters.parking;
    poiGroups.repair.visible = !!filters.repair;
    poiGroups.fuel.visible = !!filters.fuel;
    if (parkBranchMesh) parkBranchMesh.visible = !!filters.parking;
    if (fuelBranchMesh) fuelBranchMesh.visible = !!filters.fuel;
    for (const m of aerialParkMeshes) m.visible = !!filters.parking;
    for (const m of aerialFuelMeshes) m.visible = !!filters.fuel;
    if (heroBlock && heroBlock.setLandmarkVisibility) {
      heroBlock.setLandmarkVisibility(filters.landmarks !== false);
    }
  }

  function setFuelRange(rangeKm) {
    fuelUrgency = Math.max(0, Math.min(1, (320 - rangeKm) / 260));
    applyFuelUrgencyToNodes();
  }

  /**
   * Instant Dual-Mode Visual Switch (zero re-upload, zero stutter!):
   * - `isAerialPass === false` (`Real 3D City Drive`): Full Detailed Photorealistic 3D City (Facades + Ground Storefronts + PBR Roads + Trees + Signals)!
   * - `isAerialPass === true`  (`Full-Windshield AR 94%` / `Free Orbit GIS`): Sleek Aesthetic Architectural White Model + Smart AR POIs!
   */
  function setRenderPassStyle(isAerialPass, hideStreetOverlays = false) {
    isCurrentlyAerial = !!isAerialPass;
    cityGeoGroup.visible = true;
    navGroup.visible = !isAerialPass;
    aerialRouteGroup.visible = isAerialPass;
    egoAerialMarker.visible = isAerialPass;
    aerialPoiGroup.visible = isAerialPass;
    mallSelectGroup.visible = isAerialPass && mallSelectVisibleDesired;
    // In Full-Windshield AR Pass 2 (`hideStreetOverlays = true`), suppress all depthTest:false street sprites
    // so NO giant foreground labels ever bleed on top of the 94%-opaque AR windshield projection!
    streetPinGroup.visible = !isAerialPass && !hideStreetOverlays;
    streetDetailsGroup.visible = !isAerialPass;

    ground.material = isAerialPass ? groundAerialMat : groundDetailedMat;
    if (curbMesh) curbMesh.material = isAerialPass ? curbAerialMat : curbDetailedMat;
    if (majorRoadMesh) majorRoadMesh.material = isAerialPass ? majorRoadAerialMat : majorRoadDetailedMat;
    if (localRoadMesh) localRoadMesh.material = isAerialPass ? localRoadAerialMat : localRoadDetailedMat;

    for (const { mesh, styleIdx } of wallMeshes) {
      mesh.material = isAerialPass ? aerialWhiteMat : detailedLib.wallMats[styleIdx];
    }
    if (roofMesh) roofMesh.material = isAerialPass ? aerialWhiteMat : detailedLib.detailedRoofMat;
    if (crownMesh) crownMesh.material = isAerialPass ? aerialWhiteMat : detailedLib.parapetMat;
    if (heroBlock) heroBlock.setAerialMode(isAerialPass, hideStreetOverlays);
    if (gasDetourBlock) gasDetourBlock.setAerialMode(isAerialPass);
    if (parkingBlock) parkingBlock.setAerialMode(isAerialPass);
  }

  /**
   * REAL-TIME PER-FRAME NAVIGATION ENGINE:
   * - Projects Ego Car onto active planned polyline -> consumes driven carpet behind car in real time!
   * - Speed-linked chevron flow + dynamic upcoming turn-zone highlight!
   * - Advances Turn-by-Turn instructions in real time & animates 3D Holographic AR Turn Chevron Gate!
   */
  function updateLiveNavigation(egoX, egoZ, egoSpeed, dt, wallTime) {
    if (!currentPlan || !currentPlan.points || currentPlan.points.length < 2) return null;
    const pts = currentPlan.points;
    const cum = currentPlan.cumDists;
    const totalM = Math.max(1, currentPlan.distanceM || (cum ? cum[cum.length - 1] : 1));

    // Exact nearest-point projection along route polyline (O(N), ~60 pts = <0.02ms!)
    let bestD = 1e18;
    let drivenM = 0;
    let segDirX = 0;
    let segDirZ = -1;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0], az = pts[i][1];
      const bx = pts[i + 1][0], bz = pts[i + 1][1];
      const dx = bx - ax, dz = bz - az;
      const segLen2 = dx * dx + dz * dz + 1e-6;
      const t = Math.max(0, Math.min(1, ((egoX - ax) * dx + (egoZ - az) * dz) / segLen2));
      const px = ax + dx * t;
      const pz = az + dz * t;
      const d = Math.hypot(egoX - px, egoZ - pz);
      if (d < bestD) {
        bestD = d;
        const segLen = Math.sqrt(segLen2);
        drivenM = (cum ? cum[i] : 0) + segLen * t;
        segDirX = dx / segLen;
        segDirZ = dz / segLen;
      }
    }

    const progressU = Math.max(0, Math.min(1, drivenM / totalM));
    const remainingM = Math.max(0, totalM - drivenM);

    // Pick first upcoming maneuver ahead of Ego Car (never stuck on instructions[0]!)
    const insts = currentPlan.instructions || [];
    let nextInst = insts[insts.length - 1] || null;
    for (let i = 0; i < insts.length; i++) {
      const atM = insts[i].atDistM ?? totalM;
      if (atM > drivenM + 8 || i === insts.length - 1) {
        nextInst = insts[i];
        break;
      }
    }
    const distToTurnM = nextInst ? Math.max(0, Math.round((nextInst.atDistM ?? totalM) - drivenM)) : Math.round(remainingM);

    // Dynamic speed-linked chevron velocity!
    flowPhaseMain += dt * (1.45 + Math.abs(egoSpeed) * 0.24);
    flowPhaseBranch += dt * 1.9;

    if (mainRouteShader) {
      mainRouteShader.uniforms.uProgress.value = progressU;
      mainRouteShader.uniforms.uFlowPhase.value = flowPhaseMain;
      const showTurnGlow = nextInst && (nextInst.dir === 'left' || nextInst.dir === 'right') && distToTurnM < 150;
      mainRouteShader.uniforms.uNextTurnU.value = showTurnGlow ? (nextInst.atU ?? -1.0) : -1.0;
    }
    if (parkBranchShader) parkBranchShader.uniforms.uFlowPhase.value = flowPhaseBranch;
    if (fuelBranchShader) fuelBranchShader.uniforms.uFlowPhase.value = flowPhaseBranch;
    for (const sh of aerialRouteShaders) {
      sh.uniforms.uFlowPhase.value = flowPhaseMain;
      sh.uniforms.uProgress.value = progressU;
    }

    // Position & pulse 3D Floating Holographic AR Turn Chevron Gate right above upcoming left/right turn!
    if (turnGateGroup) {
      const activeTurn = nextInst && (nextInst.dir === 'left' || nextInst.dir === 'right') && distToTurnM < 110 && distToTurnM > 4;
      turnGateGroup.visible = !!activeTurn;
      if (activeTurn) {
        turnGateGroup.position.set(nextInst.x, 3.2 + Math.sin(wallTime * 3.5) * 0.16, nextInst.z);
        // Face approaching driver & flip chevrons left vs right cleanly!
        const angToCar = Math.atan2(egoX - nextInst.x, egoZ - nextInst.z);
        turnGateGroup.rotation.set(0, angToCar, nextInst.dir === 'left' ? Math.PI : 0);
        const proximityAlpha = Math.min(1.0, (115 - distToTurnM) / 35) * Math.min(1.0, distToTurnM / 12);
        for (const a of turnGateArrows) {
          const wave = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(wallTime * 6.5 - a.idx * 1.35), 2.0);
          a.mat.opacity = proximityAlpha * wave * 0.92;
          a.mat.color.setHex(distToTurnM < 32 ? 0xfbbf24 : 0x38f2ff);
        }
      }
    }

    return {
      progressU,
      drivenM,
      remainingM,
      crossTrackM: bestD,
      segDirX,
      segDirZ,
      nextInst,
      distToTurnM,
    };
  }

  let liveEgoX = 0;
  let liveEgoZ = 0;

  return {
    root,
    isInsideBuilding,
    applyNavigationPlan,
    clearNavigationPlan,
    updateLiveNavigation,
    hasActiveNavigation: () => !!(currentPlan && navGroup.children.length > 0),
    getNavOverlayCount: () => navGroup.children.length + streetPinGroup.children.length,
    setPoiVisibility,
    setFuelRange,
    setArGroundStyle,
    setRenderPassStyle,
    pickMallAtRay,
    setSelectedMall,
    getMallTargets: () => mallPickTargets.map((t) => t.info),
    getCamCurves: () => ({ camPosCurve, camLookCurve }),
    getCurrentPlan: () => currentPlan,
    getCurrentRecs: () => currentRecs,
    setEgoPose(x, z, heading) {
      liveEgoX = x;
      liveEgoZ = z;
      egoAerialMarker.position.set(x, 0, z);
      egoAerialMarker.rotation.y = heading;
    },
    update(dt, wallTime) {
      if (mainRouteShader) mainRouteShader.uniforms.uTime.value = wallTime;
      if (parkBranchShader) parkBranchShader.uniforms.uTime.value = wallTime;
      if (fuelBranchShader) fuelBranchShader.uniforms.uTime.value = wallTime;
      for (const sh of aerialRouteShaders) sh.uniforms.uTime.value = wallTime;

      const p1Scale = 0.85 + 0.55 * ((wallTime * 0.85) % 1);
      egoPulse.scale.setScalar(p1Scale);
      egoPulseMat.opacity = 0.82 * (1.0 - ((wallTime * 0.85) % 1));

      if (destRing && destRingMat && destOrb) {
        const p2Scale = 0.9 + 0.45 * ((wallTime * 0.72) % 1);
        destRing.scale.setScalar(p2Scale);
        destRingMat.opacity = 0.88 * (1.0 - ((wallTime * 0.72) % 1));
        destOrb.rotation.y = wallTime * 1.4;
        destOrb.position.y = 96 + Math.sin(wallTime * 2.4) * 4.5;
      }

      const parkPulse = 1.0 + 0.18 * Math.sin(wallTime * 3.0);
      for (const pr of pulsingParkingRings) {
        pr.ring.scale.setScalar(pr.isBest ? parkPulse * 1.18 : parkPulse);
      }

      const pulseSpeed = 0.55 + fuelUrgency * 1.35;
      const ph = (wallTime * pulseSpeed) % 1;
      for (const fn of fuelNodes) {
        const ringSc = 0.85 + ph * (0.25 + fuelUrgency * 1.25);
        fn.ring.scale.setScalar(ringSc);
        fn.ringMat.opacity = (0.16 + fuelUrgency * 0.84) * (1.0 - ph * 0.72);
      }

      if (mallSelectGroup.visible) {
        const mPh = (wallTime * 0.9) % 1;
        mallSelPulse.scale.setScalar(selectedMallBaseR * (0.95 + mPh * 0.55));
        mallSelPulseMat.opacity = 0.78 * (1.0 - mPh);
      }

      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        advanceTrafficCar(tc, dt);
        const dxC = tc.mesh.position.x - liveEgoX;
        const dzC = tc.mesh.position.z - liveEgoZ;
        tc.mesh.visible = !isCurrentlyAerial && (dxC * dxC + dzC * dzC < 260 * 260);
      }
      if (heroBlock && heroBlock.update) heroBlock.update(dt, liveEgoX, liveEgoZ);
      if (parkingBlock && parkingBlock.update) parkingBlock.update(dt, liveEgoX, liveEgoZ);
    },
  };
}
