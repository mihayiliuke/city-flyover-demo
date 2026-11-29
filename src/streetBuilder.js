import * as THREE from 'three';
import { buildStorefrontRowForBuilding } from './storefronts.js';

/**
 * Generates a compact, crisp 512x512 photorealistic limestone/glass mid-rise facade texture
 * (16x lighter VRAM than 2048px 5-map PBR sets -> locked 60 FPS with photoreal near-field clarity!).
 */
function createCompactFacadeTex(style) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  if (style === 'glass') {
    ctx.fillStyle = '#243447';
    ctx.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 4; r++) {
      const y = r * 128;
      // Spandrel band
      ctx.fillStyle = '#384654';
      ctx.fillRect(0, y, 512, 26);
      for (let col = 0; col < 4; col++) {
        const x = col * 128;
        const g = ctx.createLinearGradient(x, y + 26, x + 120, y + 122);
        g.addColorStop(0, '#4f7396');
        g.addColorStop(0.55, '#2b4764');
        g.addColorStop(1, '#1d3147');
        ctx.fillStyle = g;
        ctx.fillRect(x + 6, y + 28, 116, 94);
        // Subtle sunlit interior reflection diagonal
        ctx.fillStyle = 'rgba(220, 238, 255, 0.14)';
        ctx.fillRect(x + 12, y + 32, 34, 86);
      }
    }
  } else if (style === 'limestone') {
    ctx.fillStyle = '#cfc5b4';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle stone masonry courses
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    for (let y = 0; y < 512; y += 32) ctx.fillRect(0, y, 512, 2);
    for (let r = 0; r < 4; r++) {
      const y = r * 128;
      // Stone cornice ledge
      ctx.fillStyle = '#dfd6c7';
      ctx.fillRect(0, y, 512, 16);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(0, y + 16, 512, 5);
      for (let col = 0; col < 4; col++) {
        const x = col * 128;
        // Deep window recess + reflective glass
        ctx.fillStyle = '#4e483f';
        ctx.fillRect(x + 20, y + 28, 88, 86);
        const g = ctx.createLinearGradient(x + 24, y + 32, x + 104, y + 110);
        g.addColorStop(0, '#5a748c');
        g.addColorStop(1, '#263544');
        ctx.fillStyle = g;
        ctx.fillRect(x + 24, y + 32, 80, 78);
        // Mullion cross
        ctx.fillStyle = '#bfb6a6';
        ctx.fillRect(x + 62, y + 32, 4, 78);
        ctx.fillRect(x + 24, y + 72, 80, 4);
      }
    }
  } else {
    // Warm DTLA terracotta brick
    ctx.fillStyle = '#8b513b';
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = 'rgba(255,235,215,0.09)';
    for (let y = 0; y < 512; y += 16) ctx.fillRect(0, y, 512, 2);
    for (let r = 0; r < 4; r++) {
      const y = r * 128;
      ctx.fillStyle = '#c9bca8';
      ctx.fillRect(0, y + 112, 512, 12);
      for (let col = 0; col < 4; col++) {
        const x = col * 128;
        ctx.fillStyle = '#2d241f';
        ctx.fillRect(x + 22, y + 24, 84, 88);
        const g = ctx.createLinearGradient(x + 26, y + 28, x + 102, y + 108);
        g.addColorStop(0, '#4f6475');
        g.addColorStop(1, '#232e38');
        ctx.fillStyle = g;
        ctx.fillRect(x + 26, y + 28, 76, 80);
        ctx.fillStyle = '#ddd4c4';
        ctx.fillRect(x + 22, y + 106, 84, 7);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Creates a photorealistic urban sycamore tree using the real `tree.glb` trunk/branches
 * plus multi-angle alpha-tested `leaf.png` real photographic branch cards (ZERO cartoon green blobs!).
 */
function buildPhotoTreeProto(treeProto, leafTex) {
  const root = new THREE.Group();
  const trunk = treeProto.clone(true);
  root.add(trunk);

  const leafMat = new THREE.MeshLambertMaterial({
    map: leafTex,
    alphaTest: 0.34,
    side: THREE.DoubleSide,
    color: 0xdce6cc,
  });

  const cardGeo = new THREE.PlaneGeometry(2.35, 2.35);
  const placements = [
    [0.0, 4.35, 0.0, 0.2, 0.0, 0.1],
    [0.0, 4.35, 0.0, 0.15, 1.57, -0.1],
    [-0.85, 3.85, 0.55, 0.25, 0.65, 0.2],
    [0.85, 3.95, -0.45, -0.22, -0.75, -0.15],
    [0.55, 4.65, 0.65, 0.18, 2.1, 0.12],
    [-0.65, 4.55, -0.60, -0.18, 1.1, -0.18],
    [0.15, 5.05, -0.10, 0.35, 0.4, 0.05],
    [-0.20, 3.60, -0.85, -0.25, 2.6, 0.15],
  ];
  for (const [x, y, z, rx, ry, rz] of placements) {
    const card = new THREE.Mesh(cardGeo, leafMat);
    card.position.set(x, y, z);
    card.rotation.set(rx, ry, rz);
    root.add(card);
  }
  return root;
}

/**
 * Builds an overhead urban traffic signal gantry spanning across the boulevard (green light ahead!).
 */
function buildTrafficSignalGantry(zPos) {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.45, metalness: 0.72 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.6 });
  const greenMat = new THREE.MeshBasicMaterial({ color: 0x22f58a });
  const dimMat = new THREE.MeshBasicMaterial({ color: 0x2a2520 });

  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 7.6, 8), poleMat);
    post.position.set(side * 9.8, 3.8, zPos);
    g.add(post);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 8.6, 8), poleMat);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(side * 5.6, 7.25, zPos);
    g.add(arm);

    for (const hx of [side * 2.4, side * 6.0]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.12, 0.34), housingMat);
      box.position.set(hx, 6.72, zPos);
      g.add(box);
      const rLight = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), dimMat);
      rLight.position.set(hx, 7.04, zPos + 0.18);
      const yLight = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10), dimMat);
      yLight.position.set(hx, 6.72, zPos + 0.18);
      const gLight = new THREE.Mesh(new THREE.CircleGeometry(0.13, 10), greenMat);
      gLight.position.set(hx, 6.40, zPos + 0.18);
      g.add(rLight, yLight, gLight);
    }
  }
  return g;
}

/**
 * Builds the Photorealistic Near-Field Downtown Boulevard ("近距离偏向实拍")!
 * - Wide, spacious 4-lane boulevard (360m corridor) so view never feels cramped
 * - Real Poly Haven PBR asphalt + crisp lane markings + crosswalks + raised sidewalks
 * - Real 3D recessed ground-floor retail storefronts (`storefronts.js`) + crisp compact mid-rise facades
 * - Photorealistic alpha-mapped `leaf.png` street trees + streetlamps + green traffic signals
 * - Smoothly cruising multi-lane GLB traffic (lead SUV, adjacent sedans, oncoming traffic)
 */
export function buildPhotorealStreet(assets) {
  const root = new THREE.Group();
  const ROAD_W = 17.6; // Generous 4-lane downtown avenue!
  const BLOCK_PERIOD = 120; // Exact seamless infinite driving repeat period!
  const CORRIDOR_LEN = 480;

  // Scrolling world group wrapped cleanly every 120m for infinite WASD driving!
  const scrollGroup = new THREE.Group();
  root.add(scrollGroup);

  // --- 1. Real Poly Haven PBR Asphalt Roadway ---
  const asphaltTex = assets.textures.asphaltTex.clone();
  asphaltTex.needsUpdate = true;
  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
  asphaltTex.repeat.set(3, 80);

  const normTex = assets.textures.normTex.clone();
  normTex.needsUpdate = true;
  normTex.wrapS = normTex.wrapT = THREE.RepeatWrapping;
  normTex.repeat.set(3, 80);

  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex,
    normalMap: normTex,
    normalScale: new THREE.Vector2(0.55, 0.55),
    color: 0x3b4048,
    roughness: 0.78,
    metalness: 0.06,
  });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, CORRIDOR_LEN), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.0, -140);
  root.add(road);

  const apron = new THREE.Mesh(
    new THREE.PlaneGeometry(3400, 3400),
    new THREE.MeshBasicMaterial({ color: 0xbcc8d6 })
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.y = -0.14;
  root.add(apron);

  // --- 2. Solid Road Markings (periodic dashes + crosswalks live inside scrollGroup!) ---
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xebb93d });
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xe6ecf2 });

  for (const xOff of [-0.16, 0.16]) {
    const yl = new THREE.Mesh(new THREE.PlaneGeometry(0.13, CORRIDOR_LEN), yellowMat);
    yl.rotation.x = -Math.PI / 2;
    yl.position.set(xOff, 0.015, -140);
    root.add(yl);
  }
  for (const xOff of [-8.2, 8.2]) {
    const el = new THREE.Mesh(new THREE.PlaneGeometry(0.14, CORRIDOR_LEN), whiteMat);
    el.rotation.x = -Math.PI / 2;
    el.position.set(xOff, 0.015, -140);
    root.add(el);
  }

  // --- 3. Raised Textured Concrete Sidewalks & Curbs ---
  const paveTex = assets.textures.paveTex.clone();
  paveTex.needsUpdate = true;
  paveTex.wrapS = paveTex.wrapT = THREE.RepeatWrapping;
  paveTex.repeat.set(3, 86);
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: paveTex,
    color: 0xaab0b8,
    roughness: 0.90,
    metalness: 0.02,
  });
  const curbMat = new THREE.MeshStandardMaterial({ color: 0x8e959e, roughness: 0.88 });

  for (const side of [-1, 1]) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.18, CORRIDOR_LEN), sidewalkMat);
    sw.position.set(side * (ROAD_W * 0.5 + 5.25), 0.09, -140);
    root.add(sw);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.20, CORRIDOR_LEN), curbMat);
    curb.position.set(side * (ROAD_W * 0.5 + 0.14), 0.10, -140);
    root.add(curb);
  }

  // --- 4. Periodic 120m Urban Block (cloned 4x across z = +120, 0, -120, -240 for seamless infinite WASD driving!) ---
  const facadeMats = {
    glass: new THREE.MeshLambertMaterial({ map: createCompactFacadeTex('glass') }),
    limestone: new THREE.MeshLambertMaterial({ map: createCompactFacadeTex('limestone') }),
    brick: new THREE.MeshLambertMaterial({ map: createCompactFacadeTex('brick') }),
  };
  const roofCapMat = new THREE.MeshLambertMaterial({ color: 0x626b78 });
  const groundWallMat = new THREE.MeshLambertMaterial({ color: 0x3a3e46 });
  const beltMat = new THREE.MeshLambertMaterial({ color: 0xbcb5a8 });
  const photoTreeProto = buildPhotoTreeProto(assets.treeProto, assets.textures.leafTex);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x22272f, roughness: 0.42, metalness: 0.78 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3d4 });

  const blockProto = new THREE.Group();

  for (let lz = -5; lz >= -115; lz -= 10) {
    for (const xOff of [-4.2, 4.2]) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 4.4), whiteMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(xOff, 0.016, lz);
      blockProto.add(dash);
    }
  }
  for (let x = -7.2; x <= 7.2; x += 1.45) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 3.6), whiteMat);
    bar.rotation.x = -Math.PI / 2;
    bar.position.set(x, 0.018, -56);
    blockProto.add(bar);
  }
  blockProto.add(buildTrafficSignalGantry(-61.5));

  const blockBldgs = [
    { side: -1, z: -24, len: 36, w: 18, h: 42, style: 'limestone', shopIdx: 0 },
    { side: -1, z: -88, len: 36, w: 18, h: 54, style: 'glass',     shopIdx: 3 },
    { side: 1,  z: -24, len: 36, w: 18, h: 48, style: 'glass',     shopIdx: 6 },
    { side: 1,  z: -88, len: 36, w: 18, h: 36, style: 'brick',     shopIdx: 9 },
  ];
  const emissiveSignMats = [];
  for (const bs of blockBldgs) {
    const cx = bs.side * (14.2 + bs.w * 0.5);
    const baseH = 4.65;
    const upperH = bs.h - baseH;
    const mat = facadeMats[bs.style].clone();
    mat.map = facadeMats[bs.style].map.clone();
    mat.map.needsUpdate = true;
    mat.map.repeat.set(Math.max(2, Math.round(bs.len / 13)), Math.max(2, Math.round(upperH / 14)));

    const podium = new THREE.Mesh(new THREE.BoxGeometry(bs.w, baseH, bs.len), groundWallMat);
    podium.position.set(cx, baseH * 0.5, bs.z);
    blockProto.add(podium);

    const upperMesh = new THREE.Mesh(
      new THREE.BoxGeometry(bs.w, upperH, bs.len),
      [mat, mat, roofCapMat, roofCapMat, mat, mat]
    );
    upperMesh.position.set(cx, baseH + upperH * 0.5, bs.z);
    blockProto.add(upperMesh);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(bs.w + 0.5, 0.48, bs.len + 0.5), beltMat);
    belt.position.set(cx, baseH, bs.z);
    blockProto.add(belt);

    const sfRow = buildStorefrontRowForBuilding(
      { x: cx, z: bs.z, w: bs.w, d: bs.len },
      bs.shopIdx,
      emissiveSignMats
    );
    blockProto.add(sfRow);
  }

  for (const tz of [-12, -36, -74, -102]) {
    for (const side of [-1, 1]) {
      const tree = photoTreeProto.clone(true);
      tree.position.set(side * 10.6, 0.16, tz);
      tree.scale.setScalar(1.04);
      tree.rotation.y = tz * 0.4 + side;
      blockProto.add(tree);

      const lamp = new THREE.Group();
      lamp.position.set(side * 9.5, 0.16, tz - 10);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.10, 6.4, 7), poleMat);
      post.position.y = 3.2;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.08), poleMat);
      arm.position.set(-side * 0.8, 6.3, 0);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.22), bulbMat);
      head.position.set(-side * 1.5, 6.23, 0);
      lamp.add(post, arm, head);
      blockProto.add(lamp);
    }
  }

  for (const offsetZ of [120, 0, -120, -240]) {
    const bClone = blockProto.clone(true);
    bClone.position.z = offsetZ;
    scrollGroup.add(bClone);
  }

  // --- 5. Multi-Lane Real GLB Traffic (TRUE world velocity — same-direction cars ALWAYS move FORWARD!) ---
  const traffic = [];
  const trafficSpecs = [
    // Same-direction vehicles in right lanes (dir = -1 -> driving FORWARD down -Z at 35..46 km/h!)
    { laneX: 2.1,  z0: -32,  speed: 9.8,  dir: -1, isSuv: true,  color: 0xe6ebf0 },
    { laneX: 6.1,  z0: -20,  speed: 12.2, dir: -1, isSuv: false, color: 0x263242 },
    { laneX: 6.1,  z0: -92,  speed: 10.8, dir: -1, isSuv: true,  color: 0x8e867c },
    { laneX: 2.1,  z0: -135, speed: 11.4, dir: -1, isSuv: false, color: 0xd0d8e2 },
    // Oncoming traffic in left lanes (dir = +1 -> driving toward us along +Z!)
    { laneX: -2.2, z0: -52,  speed: 12.5, dir: 1,  isSuv: false, color: 0x1b2e4b },
    { laneX: -6.1, z0: -115, speed: 11.2, dir: 1,  isSuv: true,  color: 0x3b424d },
    { laneX: -2.2, z0: -180, speed: 13.0, dir: 1,  isSuv: false, color: 0xc2cbd4 },
  ];
  for (const ts of trafficSpecs) {
    const car = ts.isSuv ? assets.createSUV(ts.color) : assets.createSedan(ts.color);
    car.rotation.y = ts.dir < 0 ? Math.PI : 0;
    car.position.set(ts.laneX, 0.02, ts.z0);
    root.add(car);
    traffic.push({ mesh: car, z: ts.z0, ...ts });
  }

  // --- 7. REAL-WORLD GROUND AR NAVIGATION LAYER (visible in "Real World AR Nav" mode!) ---
  // Projects:
  //   (a) Primary Recommended Navigation Route (vivid cyan-emerald animated lane carpet)
  //   (b) Softer Pale-Blue Branch -> #1 Best Recommended Parking Garage (right turnoff ahead)
  //   (c) Softer Pale-Blue Branch -> #1 Nearest Recommended Gas Station (next intersection turnoff, reacts to range!)
  const arGroundGroup = new THREE.Group();
  arGroundGroup.visible = false;
  root.add(arGroundGroup);

  function createGroundNavMat({ colorA, colorB, coreAlpha, borderAlpha, chevFreq, chevSpeed }) {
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
          float core = 1.0 - smoothstep(0.60, 1.0, edge);
          float border = smoothstep(0.74, 0.90, edge) * (1.0 - smoothstep(0.95, 1.0, edge));
          float chevCoord = vUv.y * ${chevFreq.toFixed(1)} - uTime * ${chevSpeed.toFixed(1)};
          float chev = smoothstep(0.20, 0.0, abs(fract(chevCoord + abs(vUv.x - 0.5) * 0.72) - 0.5));
          float fadeEnds = smoothstep(0.0, 0.05, vUv.y) * (1.0 - smoothstep(0.88, 1.0, vUv.y));
          vec3 col = mix(uColorA, uColorB, vUv.y) * (1.0 + chev * 1.15 + border * 1.25);
          float alpha = clamp((core * ${coreAlpha.toFixed(2)} + chev * 0.42 + border * ${borderAlpha.toFixed(2)}) * fadeEnds * uOpacityMul, 0.0, 0.92);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }

  function buildGroundCurveRibbon(pts3, halfW, segments) {
    const curve = new THREE.CatmullRomCurve3(pts3);
    const pts = curve.getPoints(segments);
    const pos = [];
    const uv = [];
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
      pos.push(a.x, a.y, a.z, c.x, c.y, c.z, b.x, b.y, b.z, a.x, a.y, a.z, d.x, d.y, d.z, c.x, c.y, c.z);
      uv.push(0, v0, 1, v1, 1, v0, 0, v0, 0, v1, 1, v1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return geo;
  }

  // (a) Primary Recommended Route Carpet straight down Ego lane (vivid cyan -> emerald!)
  const mainNavMat = createGroundNavMat({
    colorA: 0x00d8ff,
    colorB: 0x34f5a8,
    coreAlpha: 0.48,
    borderAlpha: 0.85,
    chevFreq: 26.0,
    chevSpeed: 3.4,
  });
  const mainNavGeo = buildGroundCurveRibbon([
    new THREE.Vector3(2.1, 0.045, -2.5),
    new THREE.Vector3(2.1, 0.045, -45),
    new THREE.Vector3(2.1, 0.045, -110),
    new THREE.Vector3(2.1, 0.045, -175),
  ], 1.35, 64);
  const mainNavMesh = new THREE.Mesh(mainNavGeo, mainNavMat);
  mainNavMesh.renderOrder = 5;
  arGroundGroup.add(mainNavMesh);

  // (b) Softer Pale-Blue Branch -> #1 Best Recommended Parking Garage (peels right at z = -22..-48m!)
  const parkBranchMat = createGroundNavMat({
    colorA: 0x93c5fd,
    colorB: 0xbae6fd,
    coreAlpha: 0.28,
    borderAlpha: 0.50,
    chevFreq: 10.0,
    chevSpeed: 2.2,
  });
  const parkBranchGeo = buildGroundCurveRibbon([
    new THREE.Vector3(2.5, 0.040, -18),
    new THREE.Vector3(4.2, 0.040, -32),
    new THREE.Vector3(6.8, 0.040, -44),
    new THREE.Vector3(9.4, 0.040, -50),
  ], 0.92, 32);
  const parkBranchMesh = new THREE.Mesh(parkBranchGeo, parkBranchMat);
  parkBranchMesh.renderOrder = 4;
  arGroundGroup.add(parkBranchMesh);

  // (c) Softer Pale-Blue Branch -> #1 Nearest Recommended Gas Station (peels right at z = -54..-92m!)
  const fuelBranchMat = createGroundNavMat({
    colorA: 0x7dd3fc,
    colorB: 0xbfdbfe,
    coreAlpha: 0.26,
    borderAlpha: 0.48,
    chevFreq: 12.0,
    chevSpeed: 2.4,
  });
  const fuelBranchGeo = buildGroundCurveRibbon([
    new THREE.Vector3(2.5, 0.038, -56),
    new THREE.Vector3(4.8, 0.038, -72),
    new THREE.Vector3(7.8, 0.038, -88),
    new THREE.Vector3(10.2, 0.038, -98),
  ], 0.92, 32);
  const fuelBranchMesh = new THREE.Mesh(fuelBranchGeo, fuelBranchMat);
  fuelBranchMesh.renderOrder = 4;
  arGroundGroup.add(fuelBranchMesh);

  // Crisp translucent AR Turnoff Callout Sprites hovering cleanly above the pale-blue branch tips!
  function createRoadCalloutSprite(badge, badgeCol, title, sub) {
    const c = document.createElement('canvas');
    c.width = 520;
    c.height = 112;
    const ctx = c.getContext('2d');
    const r = 42;
    ctx.beginPath();
    ctx.moveTo(r + 8, 12); ctx.lineTo(512 - r, 12);
    ctx.quadraticCurveTo(512, 12, 512, 12 + r); ctx.lineTo(512, 100 - r);
    ctx.quadraticCurveTo(512, 100, 512 - r, 100); ctx.lineTo(r + 8, 100);
    ctx.quadraticCurveTo(8, 100, 8, 100 - r); ctx.lineTo(8, 12 + r);
    ctx.quadraticCurveTo(8, 12, r + 8, 12);
    ctx.closePath();
    ctx.fillStyle = 'rgba(11, 24, 44, 0.84)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = badgeCol;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(54, 56, 28, 0, Math.PI * 2);
    ctx.fillStyle = badgeCol;
    ctx.fill();
    ctx.fillStyle = '#07111e';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badge, 54, 57);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 25px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(title, 96, 44);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText(sub, 96, 78);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
    const spr = new THREE.Sprite(mat);
    spr.renderOrder = 28;
    return { spr, mat, tex };
  }

  let parkCallout = createRoadCalloutSprite('P', '#7dd3fc', 'Best Parking ↗', '$8/hr · 48 spots');
  parkCallout.spr.position.set(8.2, 2.8, -46);
  parkCallout.spr.scale.set(6.8, 1.48, 1);
  arGroundGroup.add(parkCallout.spr);

  let fuelCallout = createRoadCalloutSprite('GAS', '#93c5fd', 'Nearest Fuel ↗', 'Shell · 345m');
  fuelCallout.spr.position.set(8.8, 3.3, -92);
  fuelCallout.spr.scale.set(8.2, 1.78, 1);
  arGroundGroup.add(fuelCallout.spr);

  function updateGroundRecommendations(bestParking, bestFuel) {
    if (bestParking) {
      arGroundGroup.remove(parkCallout.spr);
      parkCallout.tex.dispose();
      parkCallout.mat.dispose();
      const nm = bestParking.name.length > 18 ? `${bestParking.name.slice(0, 17)}…` : bestParking.name;
      parkCallout = createRoadCalloutSprite('P', '#7dd3fc', `${nm} ↗`, `$${bestParking.price}/hr · ${bestParking.spots} spots · ${bestParking.dist}m`);
      parkCallout.spr.position.set(8.2, 2.8, -46);
      parkCallout.spr.scale.set(7.2, 1.56, 1);
      arGroundGroup.add(parkCallout.spr);
    }
    if (bestFuel) {
      arGroundGroup.remove(fuelCallout.spr);
      fuelCallout.tex.dispose();
      fuelCallout.mat.dispose();
      const nm = bestFuel.name.length > 18 ? `${bestFuel.name.slice(0, 17)}…` : bestFuel.name;
      fuelCallout = createRoadCalloutSprite('GAS', '#93c5fd', `${nm} ↗`, `Nearest Fuel · ${bestFuel.dist}m`);
      fuelCallout.spr.position.set(8.8, 3.3, -92);
      fuelCallout.spr.scale.set(8.6, 1.86, 1);
      arGroundGroup.add(fuelCallout.spr);
    }
  }

  function setGroundNavVisible(visible) {
    arGroundGroup.visible = !!visible;
  }

  function setGroundFuelRange(rangeKm) {
    const urgency = Math.max(0, Math.min(1, (320 - rangeKm) / 260));
    fuelBranchMat.uniforms.uOpacityMul.value = 0.45 + urgency * 0.75;
    fuelCallout.mat.opacity = 0.48 + urgency * 0.52;
  }

  let worldScrollZ = 0;
  return {
    root,
    setGroundNavVisible,
    updateGroundRecommendations,
    setGroundFuelRange,
    update(dt, wallTime, egoSpeedMps = 8.0) {
      // Scroll entire 120m periodic urban boulevard + asphalt + sidewalks cleanly at exact Ego Vehicle speed!
      worldScrollZ += egoSpeedMps * dt;
      scrollGroup.position.z = ((worldScrollZ % BLOCK_PERIOD) + BLOCK_PERIOD) % BLOCK_PERIOD;

      // Scroll asphalt & sidewalk UV seamlessly matching exact real-world meters driven!
      const texDelta = (egoSpeedMps * dt) / 6.0;
      asphaltTex.offset.y -= texDelta;
      normTex.offset.y = asphaltTex.offset.y;
      paveTex.offset.y -= texDelta * 1.07;

      mainNavMat.uniforms.uTime.value = wallTime;
      parkBranchMat.uniforms.uTime.value = wallTime;
      fuelBranchMat.uniforms.uTime.value = wallTime;

      // TRUE WORLD-SPACE TRAFFIC MOTION:
      // Each vehicle moves at (tc.dir * tc.speed) in world space; relative to Ego moving at (-egoSpeedMps):
      // relVz = tc.dir * tc.speed + egoSpeedMps.
      // Same-direction cars (dir = -1) ALWAYS drive FORWARD past buildings — NEVER reverse!
      for (const tc of traffic) {
        tc.z += (tc.dir * tc.speed + egoSpeedMps) * dt;
        if (tc.dir < 0) {
          // Wrap cleanly far ahead or behind camera when overtaken or pulling far away
          if (tc.z > 24) tc.z = -175;
          if (tc.z < -200) tc.z = -24;
        } else {
          if (tc.z > 28) tc.z = -210;
          if (tc.z < -220) tc.z = 22;
        }
        tc.mesh.position.z = tc.z;
      }
    },
  };
}
