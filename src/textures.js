import * as THREE from 'three';

/**
 * Procedural AAA PBR Texture Studio
 * Generates paired Albedo, Roughness, Bump, Metalness, Puddle Masks,
 * Sunset Clouds, Neon Storefront Signs, Feathery Palm Fronds, and Leather Grain.
 */

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Photorealistic California Damp-Sheen Asphalt PBR Set (Albedo + Roughness + Bump + Puddle Mask).
 * Features cracked aggregate, dark polished tire tracks, tar repairs, and organic post-shower
 * damp reflection puddles that mirror neon signs, brake lights, and the golden sunset sky!
 */
export function createAsphaltPBR() {
  const w = 1024;
  const h = 2048;
  const rand = seededRand(4201);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w; albedoCanvas.height = h;
  const actx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w; roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w; bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d');

  const puddleCanvas = document.createElement('canvas');
  puddleCanvas.width = 512; puddleCanvas.height = 1024;
  const pctx = puddleCanvas.getContext('2d');

  // Rich dark damp-weathered LA asphalt base
  actx.fillStyle = '#25282e';
  actx.fillRect(0, 0, w, h);

  rctx.fillStyle = 'rgb(205, 205, 205)';
  rctx.fillRect(0, 0, w, h);

  bctx.fillStyle = 'rgb(128, 128, 128)';
  bctx.fillRect(0, 0, w, h);

  // Puddle mask base: slight damp sheen everywhere (0.12) + bright puddles (0.75-0.95)
  pctx.fillStyle = 'rgb(28, 28, 28)';
  pctx.fillRect(0, 0, 512, 1024);

  // Organic damp patches & shallow reflective puddles
  for (let i = 0; i < 85; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const rx = 50 + rand() * 145;
    const ry = 70 + rand() * 210;

    // Albedo darkens where damp
    const ag = actx.createRadialGradient(px, py, 8, px, py, Math.max(rx, ry));
    const isPuddle = rand() > 0.42;
    ag.addColorStop(0, isPuddle ? 'rgba(12,14,18,0.42)' : 'rgba(54,56,60,0.16)');
    ag.addColorStop(1, 'rgba(37,40,46,0)');
    actx.fillStyle = ag;
    actx.fillRect(px - rx, py - ry, rx * 2, ry * 2);

    if (isPuddle) {
      // Smooth mirror-like roughness in puddles
      const rg = rctx.createRadialGradient(px, py, 6, px, py, Math.max(rx, ry) * 0.85);
      rg.addColorStop(0, 'rgba(28,28,28,0.85)');
      rg.addColorStop(0.65, 'rgba(95,95,95,0.45)');
      rg.addColorStop(1, 'rgba(205,205,205,0)');
      rctx.fillStyle = rg;
      rctx.fillRect(px - rx, py - ry, rx * 2, ry * 2);

      // Puddle reflection mask (512x1024 scaled by 0.5)
      const pg = pctx.createRadialGradient(px * 0.5, py * 0.5, 4, px * 0.5, py * 0.5, Math.max(rx, ry) * 0.44);
      const strength = 155 + Math.floor(rand() * 85);
      pg.addColorStop(0, `rgba(${strength},${strength},${strength},0.85)`);
      pg.addColorStop(0.6, `rgba(${Math.floor(strength * 0.55)},${Math.floor(strength * 0.55)},${Math.floor(strength * 0.55)},0.45)`);
      pg.addColorStop(1, 'rgba(28,28,28,0)');
      pctx.fillStyle = pg;
      pctx.fillRect(px * 0.5 - rx * 0.5, py * 0.5 - ry * 0.5, rx, ry);
    }
  }

  // Fine mineral aggregate stone noise across Albedo & Bump
  for (let i = 0; i < 110000; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const s = 1 + (rand() > 0.82 ? 1.5 : 0);
    const shade = 26 + Math.floor(rand() * 46);
    actx.fillStyle = `rgba(${shade}, ${shade + 1}, ${shade + 3}, 0.34)`;
    actx.fillRect(x, y, s, s);

    const bv = 86 + Math.floor(rand() * 88);
    bctx.fillStyle = `rgba(${bv}, ${bv}, ${bv}, 0.48)`;
    bctx.fillRect(x, y, s, s);
  }

  // Glossy worn tire tracks along both lanes (catch blazing golden sunset & red brake reflections!)
  const trackCenters = [w * 0.20, w * 0.35, w * 0.65, w * 0.80];
  for (const cx of trackCenters) {
    const ag = actx.createLinearGradient(cx - 58, 0, cx + 58, 0);
    ag.addColorStop(0, 'rgba(12,14,18,0)');
    ag.addColorStop(0.5, 'rgba(12,14,18,0.38)');
    ag.addColorStop(1, 'rgba(12,14,18,0)');
    actx.fillStyle = ag;
    actx.fillRect(cx - 58, 0, 116, h);

    const pg = pctx.createLinearGradient(cx * 0.5 - 32, 0, cx * 0.5 + 32, 0);
    pg.addColorStop(0, 'rgba(125,125,125,0)');
    pg.addColorStop(0.5, 'rgba(135,135,135,0.52)');
    pg.addColorStop(1, 'rgba(125,125,125,0)');
    pctx.fillStyle = pg;
    pctx.fillRect(cx * 0.5 - 32, 0, 64, 1024);
  }

  // Authentic glossy black tar crack-sealant seams
  actx.strokeStyle = 'rgba(10, 11, 14, 0.80)';
  rctx.strokeStyle = 'rgb(45, 45, 45)';
  bctx.strokeStyle = 'rgb(172, 172, 172)';
  actx.lineWidth = 3.5;
  rctx.lineWidth = 4.5;
  bctx.lineWidth = 3.5;
  for (let c = 0; c < 18; c++) {
    let cx = 60 + rand() * (w - 120);
    let cy = rand() * h;
    actx.beginPath(); rctx.beginPath(); bctx.beginPath();
    actx.moveTo(cx, cy); rctx.moveTo(cx, cy); bctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (rand() - 0.5) * 75;
      cy += (rand() - 0.35) * 65;
      actx.lineTo(cx, cy); rctx.lineTo(cx, cy); bctx.lineTo(cx, cy);
    }
    actx.stroke(); rctx.stroke(); bctx.stroke();
  }

  // Weathered lane markings
  const paintLine = (x, y, lw, lh, color = 'rgba(232, 228, 218, 0.86)') => {
    actx.fillStyle = color;
    actx.fillRect(x, y, lw, lh);
    for (let k = 0; k < 34; k++) {
      actx.fillStyle = 'rgba(34,37,42,0.42)';
      actx.fillRect(x + rand() * lw, y + rand() * lh, 2 + rand() * 3, 2 + rand() * 5);
    }
    rctx.fillStyle = 'rgb(165, 165, 165)';
    rctx.fillRect(x, y, lw, lh);
    bctx.fillStyle = 'rgb(158, 158, 158)';
    bctx.fillRect(x, y, lw, lh);
  };

  paintLine(24, 0, 12, h, 'rgba(228, 224, 214, 0.78)');
  paintLine(w - 36, 0, 12, h, 'rgba(228, 224, 214, 0.78)');

  const dashLen = 112;
  const gapLen = 132;
  for (let y = 0; y < h; y += dashLen + gapLen) {
    paintLine(w / 2 - 7, y, 14, dashLen);
  }

  const setup = (canvas, isColor = false, repY = 5) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, repY);
    tex.anisotropy = 16;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: setup(albedoCanvas, true, 5),
    roughnessMap: setup(roughCanvas, false, 5),
    bumpMap: setup(bumpCanvas, false, 5),
    puddleMap: setup(puddleCanvas, false, 4),
  };
}

/**
 * Weathered LA Concrete Sidewalk PBR Set (Albedo + Roughness + Bump).
 */
export function createSidewalkPBR() {
  const size = 512;
  const rand = seededRand(8123);

  const aCanvas = document.createElement('canvas'); aCanvas.width = size; aCanvas.height = size;
  const rCanvas = document.createElement('canvas'); rCanvas.width = size; rCanvas.height = size;
  const bCanvas = document.createElement('canvas'); bCanvas.width = size; bCanvas.height = size;

  const actx = aCanvas.getContext('2d');
  const rctx = rCanvas.getContext('2d');
  const bctx = bCanvas.getContext('2d');

  actx.fillStyle = '#aba599';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = 'rgb(218, 218, 218)';
  rctx.fillRect(0, 0, size, size);
  bctx.fillStyle = 'rgb(132, 132, 132)';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 24 + rand() * 72;
    const g = actx.createRadialGradient(x, y, 4, x, y, rad);
    const tone = rand() > 0.5 ? 186 : 138;
    g.addColorStop(0, `rgba(${tone},${tone - 4},${tone - 9},0.26)`);
    g.addColorStop(1, 'rgba(171,165,153,0)');
    actx.fillStyle = g;
    actx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }

  for (let i = 0; i < 28000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = 140 + Math.floor(rand() * 52);
    actx.fillStyle = `rgba(${v},${v - 3},${v - 8},0.28)`;
    actx.fillRect(x, y, 2, 2);

    const bv = 100 + Math.floor(rand() * 58);
    bctx.fillStyle = `rgba(${bv},${bv},${bv},0.38)`;
    bctx.fillRect(x, y, 2, 2);
  }

  // Deep scored concrete expansion joints + curb grime
  actx.strokeStyle = 'rgba(48, 44, 38, 0.65)';
  actx.lineWidth = 3;
  bctx.strokeStyle = 'rgb(30, 30, 30)';
  bctx.lineWidth = 4;
  for (let i = 0; i <= size; i += 128) {
    actx.beginPath(); actx.moveTo(i, 0); actx.lineTo(i, size); actx.stroke();
    actx.beginPath(); actx.moveTo(0, i); actx.lineTo(size, i); actx.stroke();
    bctx.beginPath(); bctx.moveTo(i, 0); bctx.lineTo(i, size); bctx.stroke();
    bctx.beginPath(); bctx.moveTo(0, i); bctx.lineTo(size, i); bctx.stroke();
  }

  const wrap = (c, isColor) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 34);
    t.anisotropy = 16;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: wrap(aCanvas, true),
    roughnessMap: wrap(rCanvas, false),
    bumpMap: wrap(bCanvas, false),
  };
}

/**
 * Sunset Skyscraper Facade PBR Set (Albedo + Roughness + Metalness + Bump + Emissive Warm Interior Windows!).
 * Emissive map lights up selected golden-hour office interiors so the DTLA skyline glows like GTA 6!
 */
export function createFacadePBR({
  frameHex = '#4b5563',
  glassHex = '#2c4663',
  warmHex = '#ffcb7d',
  cols = 8,
  rows = 16,
  glassRough = 16,
  frameRough = 195,
  seed = 101,
}) {
  const w = 512;
  const h = 1024;
  const rand = seededRand(seed);

  const aC = document.createElement('canvas'); aC.width = w; aC.height = h;
  const rC = document.createElement('canvas'); rC.width = w; rC.height = h;
  const mC = document.createElement('canvas'); mC.width = w; mC.height = h;
  const bC = document.createElement('canvas'); bC.width = w; bC.height = h;
  const eC = document.createElement('canvas'); eC.width = w; eC.height = h;

  const actx = aC.getContext('2d');
  const rctx = rC.getContext('2d');
  const mctx = mC.getContext('2d');
  const bctx = bC.getContext('2d');
  const ectx = eC.getContext('2d');

  actx.fillStyle = frameHex; actx.fillRect(0, 0, w, h);
  rctx.fillStyle = `rgb(${frameRough},${frameRough},${frameRough})`; rctx.fillRect(0, 0, w, h);
  mctx.fillStyle = 'rgb(42, 42, 42)'; mctx.fillRect(0, 0, w, h);
  bctx.fillStyle = 'rgb(205, 205, 205)'; bctx.fillRect(0, 0, w, h);
  ectx.fillStyle = '#000000'; ectx.fillRect(0, 0, w, h);

  const cellW = w / cols;
  const cellH = h / rows;
  const padX = cellW * 0.12;
  const padY = cellH * 0.18;

  for (let r = 0; r < rows; r++) {
    // Cluster lit floors realistically (entire office suite floors stay lit together!)
    const floorLitProb = rand() > 0.55 ? 0.55 : 0.14;
    for (let c = 0; c < cols; c++) {
      const gx = c * cellW + padX;
      const gy = r * cellH + padY;
      const gw = cellW - padX * 2;
      const gh = cellH - padY * 2;

      const isLit = rand() < floorLitProb;
      const grad = actx.createLinearGradient(gx, gy, gx, gy + gh);
      if (isLit) {
        grad.addColorStop(0, warmHex);
        grad.addColorStop(0.55, '#c48d56');
        grad.addColorStop(1, '#3b3332');
        // Warm glowing interior office ceiling light in emissive map!
        const eg = ectx.createLinearGradient(gx, gy, gx, gy + gh);
        eg.addColorStop(0, rand() > 0.25 ? '#ffb866' : '#ffe4b5');
        eg.addColorStop(0.45, '#8f592c');
        eg.addColorStop(1, '#1c1410');
        ectx.fillStyle = eg;
        ectx.fillRect(gx, gy, gw, gh);
      } else {
        grad.addColorStop(0, '#506f90');
        grad.addColorStop(0.45, glassHex);
        grad.addColorStop(1, '#141d28');
      }
      actx.fillStyle = grad;
      actx.fillRect(gx, gy, gw, gh);

      // Subtle interior blinds / columns
      if (rand() > 0.5) {
        actx.fillStyle = 'rgba(20, 26, 36, 0.28)';
        actx.fillRect(gx, gy, gw, gh * (0.2 + rand() * 0.3));
      }

      const gr = glassRough + Math.floor(rand() * 14);
      rctx.fillStyle = `rgb(${gr},${gr},${gr})`; rctx.fillRect(gx, gy, gw, gh);
      mctx.fillStyle = 'rgb(218, 218, 218)'; mctx.fillRect(gx, gy, gw, gh);
      bctx.fillStyle = 'rgb(65, 65, 65)'; bctx.fillRect(gx, gy, gw, gh);
    }
  }

  actx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let r = 0; r < rows; r++) {
    actx.fillRect(0, r * cellH, w, 4);
  }

  const wrap = (c, isColor) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: wrap(aC, true),
    roughnessMap: wrap(rC, false),
    metalnessMap: wrap(mC, false),
    bumpMap: wrap(bC, false),
    emissiveMap: wrap(eC, true),
  };
}

/**
 * Glowing Downtown LA Neon / Backlit Storefront Sign Texture.
 */
export function createNeonSignTexture(title, subTitle, bgHex, neonHex, accentHex = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);

  // Outer glowing neon border
  ctx.strokeStyle = neonHex;
  ctx.lineWidth = 7;
  ctx.strokeRect(10, 10, 492, 140);

  // Main headline
  ctx.fillStyle = neonHex;
  ctx.shadowColor = neonHex;
  ctx.shadowBlur = 18;
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subTitle ? 66 : 82);

  if (subTitle) {
    ctx.shadowBlur = 8;
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 22px monospace';
    ctx.fillText(subTitle, 256, 118);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Soft Backlit Pink-Gold California Sunset Cloud Puff Texture.
 */
export function createSunsetCloudTexture() {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  const puffs = [
    { x: 160, y: 145, rx: 115, ry: 55 },
    { x: 255, y: 118, rx: 145, ry: 72 },
    { x: 350, y: 142, rx: 110, ry: 52 },
    { x: 225, y: 155, rx: 130, ry: 46 },
    { x: 305, y: 152, rx: 120, ry: 44 },
  ];

  for (const p of puffs) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, p.ry / p.rx);
    const g = ctx.createRadialGradient(0, 14, 10, 0, 0, p.rx);
    g.addColorStop(0, 'rgba(255, 198, 148, 0.72)');
    g.addColorStop(0.45, 'rgba(232, 136, 128, 0.42)');
    g.addColorStop(0.78, 'rgba(135, 92, 134, 0.16)');
    g.addColorStop(1, 'rgba(90, 68, 110, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, p.rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Feathery California Palm Frond Alpha-Cutout Texture.
 */
export function createPalmFrondTextures() {
  const w = 256;
  const h = 512;
  const cCanvas = document.createElement('canvas');
  cCanvas.width = w; cCanvas.height = h;
  const ctx = cCanvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = '#4e6b2d';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.lineTo(w / 2, 22);
  ctx.stroke();

  const leaflets = 36;
  for (let i = 0; i < leaflets; i++) {
    const t = i / (leaflets - 1);
    const sy = h * (0.94 - t * 0.88);
    const widthEnvelope = Math.sin(Math.pow(t, 0.72) * Math.PI);
    const len = 24 + widthEnvelope * 104;

    for (const side of [-1, 1]) {
      const tipX = w / 2 + side * len;
      const tipY = sy - (18 + t * 38);
      const ctrlX = w / 2 + side * len * 0.55;
      const ctrlY = sy - (14 + t * 20);

      const g = ctx.createLinearGradient(w / 2, sy, tipX, tipY);
      g.addColorStop(0, '#2e4d1e');
      g.addColorStop(0.55, '#446a29');
      g.addColorStop(1, '#6f8c3d');

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(w / 2, sy - 3);
      ctx.quadraticCurveTo(ctrlX, ctrlY - 5, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX, ctrlY + 4, w / 2, sy + 4);
      ctx.closePath();
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(cCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Ringed Fibrous California Palm Bark PBR Texture.
 */
export function createPalmBarkPBR() {
  const w = 256;
  const h = 512;
  const rand = seededRand(9901);

  const aC = document.createElement('canvas'); aC.width = w; aC.height = h;
  const bC = document.createElement('canvas'); bC.width = w; bC.height = h;
  const actx = aC.getContext('2d');
  const bctx = bC.getContext('2d');

  actx.fillStyle = '#6c5a4a';
  actx.fillRect(0, 0, w, h);
  bctx.fillStyle = 'rgb(128,128,128)';
  bctx.fillRect(0, 0, w, h);

  for (let y = 0; y < h; y += 14) {
    const shade = 74 + Math.floor(rand() * 32);
    actx.fillStyle = `rgb(${shade},${shade - 14},${shade - 25})`;
    actx.fillRect(0, y, w, 4);
    bctx.fillStyle = 'rgb(60,60,60)';
    bctx.fillRect(0, y, w, 4);

    actx.fillStyle = 'rgba(142, 122, 102, 0.35)';
    actx.fillRect(0, y + 4, w, 3);
    bctx.fillStyle = 'rgb(192,192,192)';
    bctx.fillRect(0, y + 4, w, 3);
  }

  for (let i = 0; i < 1800; i++) {
    const x = rand() * w;
    const y = rand() * h;
    actx.fillStyle = rand() > 0.5 ? 'rgba(48,38,28,0.3)' : 'rgba(145,128,110,0.22)';
    actx.fillRect(x, y, 2, 8 + rand() * 14);
  }

  const wrap = (c, isColor) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 4);
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return { map: wrap(aC, true), bumpMap: wrap(bC, false) };
}

export function createSoftShadowTexture() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 18, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(4, 6, 10, 0.78)');
  g.addColorStop(0.55, 'rgba(4, 6, 10, 0.42)');
  g.addColorStop(0.82, 'rgba(4, 6, 10, 0.12)');
  g.addColorStop(1, 'rgba(4, 6, 10, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export function createLeatherBumpTexture() {
  const size = 256;
  const rand = seededRand(5151);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 16000; i++) {
    const v = 94 + Math.floor(rand() * 68);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(rand() * size, rand() * size, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

/**
 * Converts a grayscale heightfield Float32Array into a true tangent-space RGB Normal Map Texture
 * using a 3x3 Sobel filter for razor-sharp automotive micro-surface lighting!
 */
function heightfieldToNormalTexture(height, size, strength = 2.4, repeatX = 6, repeatY = 6) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const at = (x, y) => {
    const wx = ((x % size) + size) % size;
    const wy = ((y % size) + size) % size;
    return height[wy * size + wx];
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = at(x - 1, y - 1), t = at(x, y - 1), tr = at(x + 1, y - 1);
      const l = at(x - 1, y), r = at(x + 1, y);
      const bl = at(x - 1, y + 1), b = at(x, y + 1), br = at(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 16;
  return tex;
}

/**
 * True Tangent-Space Pebbled Nappa Leather PBR Set (Normal + Roughness) for luxury car dashboard & steering wheel.
 */
export function createNappaLeatherPBR() {
  const size = 256;
  const rand = seededRand(7721);
  const h = new Float32Array(size * size);

  // Soft cellular pebble grain via layered random Voronoi-like bumps
  const pts = [];
  for (let i = 0; i < 420; i++) {
    pts.push({ x: rand() * size, y: rand() * size });
  }
  // Quick periodic grid acceleration for smooth organic leather cells
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Multi-frequency trigonometric pseudo-Voronoi grain (fast & seamless!)
      const fx = (x / size) * Math.PI * 2;
      const fy = (y / size) * Math.PI * 2;
      let v =
        Math.sin(fx * 18 + Math.cos(fy * 16) * 1.4) *
        Math.cos(fy * 18 + Math.sin(fx * 14) * 1.4) * 0.35;
      v += Math.sin(fx * 34 - fy * 28) * 0.18;
      v += (rand() - 0.5) * 0.22;
      h[y * size + x] = v;
    }
  }

  const normalMap = heightfieldToNormalTexture(h, size, 1.1, 28, 28);

  const rCanvas = document.createElement('canvas');
  rCanvas.width = size; rCanvas.height = size;
  const rctx = rCanvas.getContext('2d');
  const rImg = rctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const val = Math.max(115, Math.min(205, Math.round(158 - h[i] * 42)));
    rImg.data[i * 4] = val;
    rImg.data[i * 4 + 1] = val;
    rImg.data[i * 4 + 2] = val;
    rImg.data[i * 4 + 3] = 255;
  }
  rctx.putImageData(rImg, 0, 0);
  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(28, 28);

  return { normalMap, roughnessMap };
}

/**
 * Woven 2x2 Twill Carbon Fiber PBR Set (Albedo + Normal + Roughness) for luxury sports interior trim!
 */
export function createCarbonFiberPBR() {
  const size = 128;
  const aCanvas = document.createElement('canvas'); aCanvas.width = size; aCanvas.height = size;
  const actx = aCanvas.getContext('2d');
  const rCanvas = document.createElement('canvas'); rCanvas.width = size; rCanvas.height = size;
  const rctx = rCanvas.getContext('2d');
  const h = new Float32Array(size * size);

  const cell = 8; // 8px per weave strand
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = Math.floor(x / cell);
      const gy = Math.floor(y / cell);
      const lx = (x % cell) / cell;
      const ly = (y % cell) / cell;
      // 2x2 twill weave pattern
      const phase = (gx + gy) % 4;
      const isWarp = phase < 2;
      const arch = isWarp ? Math.sin(lx * Math.PI) : Math.sin(ly * Math.PI);
      const shade = isWarp ? 26 + arch * 30 : 18 + arch * 22;

      actx.fillStyle = `rgb(${Math.round(shade)},${Math.round(shade + 2)},${Math.round(shade + 5)})`;
      actx.fillRect(x, y, 1, 1);

      const rough = Math.round(75 - arch * 38);
      rctx.fillStyle = `rgb(${rough},${rough},${rough})`;
      rctx.fillRect(x, y, 1, 1);

      h[y * size + x] = (isWarp ? 0.3 : -0.3) + arch * 0.7;
    }
  }

  const wrap = (c, isColor) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(12, 3);
    t.anisotropy = 16;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  return {
    map: wrap(aCanvas, true),
    roughnessMap: wrap(rCanvas, false),
    normalMap: heightfieldToNormalTexture(h, size, 1.4, 12, 3),
  };
}

/**
 * Woven Alcantara / Acoustic Headliner Fabric Normal Map + Subtle Speaker Perforation Texture.
 */
export function createHeadlinerFabricPBR() {
  const size = 128;
  const rand = seededRand(3319);
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const weave = Math.sin((x / size) * Math.PI * 64) * Math.sin((y / size) * Math.PI * 64) * 0.25;
      h[y * size + x] = weave + (rand() - 0.5) * 0.25;
    }
  }
  return { normalMap: heightfieldToNormalTexture(h, size, 0.9, 14, 14) };
}

/**
 * Realistic Windshield Ceramic Black Frit Border & Dotted Shade Band Texture (Alpha).
 */
export function createWindshieldFritTexture() {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Solid black ceramic outer perimeter frit
  ctx.fillStyle = 'rgba(8, 10, 14, 0.96)';
  ctx.fillRect(0, 0, w, 16); // Top edge
  ctx.fillRect(0, h - 18, w, 18); // Bottom cowl edge
  ctx.fillRect(0, 0, 14, h); // Left edge
  ctx.fillRect(w - 14, 0, 14, h); // Right edge

  // Center top ADAS camera & rain-sensor blackout trapezoid behind rearview mirror!
  ctx.beginPath();
  ctx.moveTo(w * 0.41, 0);
  ctx.lineTo(w * 0.59, 0);
  ctx.lineTo(w * 0.55, 58);
  ctx.lineTo(w * 0.45, 58);
  ctx.closePath();
  ctx.fill();

  // Authentic halftone ceramic dot-matrix transition fade along top & sensor edge
  ctx.fillStyle = 'rgba(10, 12, 16, 0.78)';
  for (let row = 0; row < 4; row++) {
    const r = 2.0 - row * 0.42;
    const y = 19 + row * 5;
    for (let x = 16; x < w - 16; x += 7) {
      ctx.beginPath();
      ctx.arc(x + (row % 2) * 3.5, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Sculpted Tire Tread & Sidewall Normal Map for close-up wheel realism!
 */
export function createTireTreadNormalMap() {
  const size = 256;
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Circumferential rain grooves + angled sipes
      const u = x / size;
      const v = y / size;
      let val = 0.6;
      // 4 deep longitudinal water channels
      if (Math.abs(u - 0.22) < 0.03 || Math.abs(u - 0.41) < 0.03 || Math.abs(u - 0.59) < 0.03 || Math.abs(u - 0.78) < 0.03) {
        val = 0.0;
      } else {
        // Chevron diagonal sipes
        const sipe = Math.sin((v * 28 + Math.abs(u - 0.5) * 7) * Math.PI * 2);
        if (sipe > 0.72) val = 0.15;
      }
      h[y * size + x] = val;
    }
  }
  return heightfieldToNormalTexture(h, size, 2.2, 1, 5);
}

