import * as THREE from 'three';

/**
 * Ultra-Fine Procedural PBR Material, LED Media & Los Angeles Municipal Signage Suite
 * Grounded directly in real Mapillary street photography along the entire 1.49 km
 * South Figueroa Street corridor (Westin Bonaventure -> Wilshire Grand -> FIGat7th ->
 * 8th St South Park -> L.A. LIVE -> Crypto.com Arena).
 */

function seededRand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTex(canvas, { isColor = true, repeatX = 1, repeatY = 1, wrap = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1. Architectural Cast-In-Place Brutalist Concrete (Westin Bonaventure Podium & Skybridge)
 */
export function createBrutalistConcretePBR({
  baseRgb = [178, 175, 168],
  panelCols = 4,
  panelRows = 3,
  seed = 101,
  repeatX = 1,
  repeatY = 1,
} = {}) {
  const W = 1024;
  const H = 1024;
  const rng = seededRand(seed);

  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cCtx = colC.getContext('2d');

  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  const roughC = document.createElement('canvas');
  roughC.width = W; roughC.height = H;
  const rCtx = roughC.getContext('2d');

  const pw = W / panelCols;
  const ph = H / panelRows;

  cCtx.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  cCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = 'rgb(142,142,142)';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = 'rgb(218,218,218)';
  rCtx.fillRect(0, 0, W, H);

  for (let py = 0; py < panelRows; py++) {
    for (let px = 0; px < panelCols; px++) {
      const shift = Math.round((rng() - 0.5) * 14);
      const r = Math.max(0, Math.min(255, baseRgb[0] + shift));
      const g = Math.max(0, Math.min(255, baseRgb[1] + shift));
      const b = Math.max(0, Math.min(255, baseRgb[2] + shift - 1));
      cCtx.fillStyle = `rgb(${r},${g},${b})`;
      cCtx.fillRect(px * pw, py * ph, pw, ph);

      for (let s = 0; s < 14; s++) {
        const sx = px * pw + rng() * pw;
        const sw = 10 + rng() * 38;
        const sh = ph * (0.35 + rng() * 0.65);
        const grad = cCtx.createLinearGradient(0, py * ph, 0, py * ph + sh);
        const dark = rng() > 0.4;
        const alpha = 0.025 + rng() * 0.045;
        grad.addColorStop(0, dark ? `rgba(60,58,52,${alpha})` : `rgba(235,232,224,${alpha * 0.8})`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        cCtx.fillStyle = grad;
        cCtx.fillRect(sx, py * ph, sw, sh);
      }

      const rv = 205 + Math.round((rng() - 0.5) * 28);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(px * pw, py * ph, pw, ph);
    }
  }

  for (let i = 0; i < 24000; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const sz = 1 + rng() * 2.2;
    const v = rng() > 0.5 ? 255 : 42;
    const a = 0.03 + rng() * 0.05;
    cCtx.fillStyle = `rgba(${v},${v},${v},${a})`;
    cCtx.fillRect(x, y, sz, sz);
    const bv = rng() > 0.5 ? 175 : 105;
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.22)`;
    bCtx.fillRect(x, y, sz, sz);
  }

  for (let px = 0; px < panelCols; px++) {
    const x = Math.round(px * pw);
    cCtx.fillStyle = 'rgba(54,52,48,0.46)';
    cCtx.fillRect(x, 0, 3, H);
    cCtx.fillStyle = 'rgba(238,235,228,0.22)';
    cCtx.fillRect(x + 3, 0, 2, H);
    bCtx.fillStyle = 'rgb(45,45,45)';
    bCtx.fillRect(x, 0, 4, H);
    rCtx.fillStyle = 'rgb(245,245,245)';
    rCtx.fillRect(x, 0, 4, H);
  }
  for (let py = 0; py < panelRows; py++) {
    const y = Math.round(py * ph);
    cCtx.fillStyle = 'rgba(48,46,42,0.52)';
    cCtx.fillRect(0, y, W, 3);
    cCtx.fillStyle = 'rgba(240,237,230,0.20)';
    cCtx.fillRect(0, y + 3, W, 2);
    bCtx.fillStyle = 'rgb(40,40,40)';
    bCtx.fillRect(0, y, W, 4);
    rCtx.fillStyle = 'rgb(246,246,246)';
    rCtx.fillRect(0, y, W, 4);
  }

  for (let py = 0; py < panelRows; py++) {
    for (let px = 0; px < panelCols; px++) {
      for (const fx of [0.22, 0.78]) {
        for (const fy of [0.25, 0.75]) {
          const cx = px * pw + pw * fx;
          const cy = py * ph + ph * fy;
          cCtx.beginPath();
          cCtx.arc(cx, cy, 4.2, 0, Math.PI * 2);
          cCtx.fillStyle = 'rgba(58,56,52,0.52)';
          cCtx.fill();
          cCtx.beginPath();
          cCtx.arc(cx + 1.1, cy + 1.1, 2.4, 0, Math.PI * 2);
          cCtx.fillStyle = 'rgba(220,218,212,0.22)';
          cCtx.fill();
          bCtx.beginPath();
          bCtx.arc(cx, cy, 4.5, 0, Math.PI * 2);
          bCtx.fillStyle = 'rgb(30,30,30)';
          bCtx.fill();
        }
      }
    }
  }

  return {
    map: makeCanvasTex(colC, { isColor: true, repeatX, repeatY }),
    bumpMap: makeCanvasTex(bumpC, { isColor: false, repeatX, repeatY }),
    roughnessMap: makeCanvasTex(roughC, { isColor: false, repeatX, repeatY }),
  };
}

/**
 * 2. Scored Los Angeles Concrete Sidewalk Slabs (1.5m x 1.5m grid)
 */
export function createSidewalkConcretePBR({ repeatX = 1, repeatY = 1 } = {}) {
  const S = 1024;
  const rng = seededRand(202);
  const colC = document.createElement('canvas');
  colC.width = S; colC.height = S;
  const cCtx = colC.getContext('2d');
  const bumpC = document.createElement('canvas');
  bumpC.width = S; bumpC.height = S;
  const bCtx = bumpC.getContext('2d');

  cCtx.fillStyle = '#c8cac6';
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, S, S);

  const cells = 4;
  const cs = S / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const sh = Math.round((rng() - 0.5) * 14);
      const base = 198 + sh;
      cCtx.fillStyle = `rgb(${base},${base + 1},${base - 2})`;
      cCtx.fillRect(x * cs, y * cs, cs, cs);
    }
  }

  for (let i = 0; i < 18000; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const v = rng() > 0.5 ? 245 : 85;
    cCtx.fillStyle = `rgba(${v},${v},${v},${0.03 + rng() * 0.04})`;
    cCtx.fillRect(x, y, 2 + rng() * 4, 1.2);
    bCtx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    bCtx.fillRect(x, y, 2 + rng() * 3, 1.2);
  }

  for (let i = 0; i < 55; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 4 + rng() * 22;
    const g = cCtx.createRadialGradient(x, y, 1, x, y, rad);
    g.addColorStop(0, `rgba(68,66,60,${0.06 + rng() * 0.08})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  for (let k = 0; k < cells; k++) {
    const p = Math.round(k * cs);
    cCtx.fillStyle = 'rgba(55,54,52,0.52)';
    cCtx.fillRect(p, 0, 3, S);
    cCtx.fillRect(0, p, S, 3);
    cCtx.fillStyle = 'rgba(245,245,242,0.30)';
    cCtx.fillRect(p + 3, 0, 2, S);
    cCtx.fillRect(0, p + 3, S, 2);
    bCtx.fillStyle = '#252525';
    bCtx.fillRect(p, 0, 4, S);
    bCtx.fillRect(0, p, S, 4);
  }

  return {
    map: makeCanvasTex(colC, { isColor: true, repeatX, repeatY }),
    bumpMap: makeCanvasTex(bumpC, { isColor: false, repeatX, repeatY }),
  };
}

/**
 * 3. California Sun-Bleached Multi-Lane Weathered Asphalt (Strict 1:1 DTLA South Figueroa Photo Replication!)
 *    Features authentic warm sun-bleached aggregate (#6e7378), pale concrete curb-gutter channels on both edges,
 *    longitudinal paving cold-joints between lanes, polished tire-track specular sheen, oil-drip lane centers,
 *    hand-poured glossy tar crack-sealer snakes, and darker fresh-asphalt utility trench repair patches!
 */
export function createLAAsphaltPBR({ repeatX = 1, repeatY = 8 } = {}) {
  const W = 1024;
  const H = 1024;
  const rng = seededRand(303);

  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cCtx = colC.getContext('2d');
  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');
  const roughC = document.createElement('canvas');
  roughC.width = W; roughC.height = H;
  const rCtx = roughC.getContext('2d');

  // Authentic sun-bleached Southern California warm-grey asphalt aggregate (matches ref_fig_8th.jpg & ref_georgia_olympic.jpg!)
  cCtx.fillStyle = '#6f7378';
  cCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, W, H);

  // Subtle multi-strip paving tone variation across the 5 lanes (realistic repaving passes!)
  const lanePaveCols = ['#6b6f74', '#72767b', '#6d7278', '#75797e', '#6c7075'];
  const laneW = (W - 96) / 5;
  for (let li = 0; li < 5; li++) {
    const lx = 48 + li * laneW;
    cCtx.fillStyle = lanePaveCols[li];
    cCtx.fillRect(lx, 0, laneW, H);
    // Longitudinal paving cold-joint seam between adjacent asphalt passes
    cCtx.fillStyle = 'rgba(34,37,42,0.44)';
    cCtx.fillRect(lx - 1.5, 0, 3, H);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(lx - 1.5, 0, 3, H);
  }

  // Authentic LA Pale-Concrete Curb Gutter Aprons along BOTH street edges (visible in ref_fig_8th.jpg & ref_wilshire_7th.jpg!)
  for (const gx of [0, W - 46]) {
    cCtx.fillStyle = '#a8acb0';
    cCtx.fillRect(gx, 0, 46, H);
    // Gutter expansion joints every ~3m
    for (let gy = 0; gy < H; gy += 128) {
      cCtx.fillStyle = 'rgba(54,56,60,0.46)';
      cCtx.fillRect(gx, gy, 46, 2);
      bCtx.fillStyle = '#383838';
      bCtx.fillRect(gx, gy, 46, 3);
    }
    // Asphalt-to-concrete gutter lip shadow seam
    const seamX = gx === 0 ? 45 : W - 48;
    cCtx.fillStyle = 'rgba(28,30,34,0.62)';
    cCtx.fillRect(seamX, 0, 4, H);
    bCtx.fillStyle = '#282828';
    bCtx.fillRect(seamX, 0, 4, H);
    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(gx, 0, 46, H);
  }

  // Subtle curb gutter debris AO darkening
  const gL = cCtx.createLinearGradient(0, 0, 74, 0);
  gL.addColorStop(0, 'rgba(30,32,36,0.36)');
  gL.addColorStop(1, 'rgba(30,32,36,0)');
  cCtx.fillStyle = gL;
  cCtx.fillRect(0, 0, 74, H);

  const gR = cCtx.createLinearGradient(W, 0, W - 74, 0);
  gR.addColorStop(0, 'rgba(30,32,36,0.36)');
  gR.addColorStop(1, 'rgba(30,32,36,0)');
  cCtx.fillStyle = gR;
  cCtx.fillRect(W - 74, 0, 74, H);

  // Polished tire-track bands + subtle center oil-drip darkening per lane (matches ref_wilshire_7th.jpg!)
  const laneCenters = [0.16, 0.34, 0.50, 0.67, 0.84];
  for (const lc of laneCenters) {
    // Center oil-drip subtle stain
    const oilGrad = cCtx.createLinearGradient((lc - 0.03) * W, 0, (lc + 0.03) * W, 0);
    oilGrad.addColorStop(0, 'rgba(38,40,44,0)');
    oilGrad.addColorStop(0.5, 'rgba(38,40,44,0.12)');
    oilGrad.addColorStop(1, 'rgba(38,40,44,0)');
    cCtx.fillStyle = oilGrad;
    cCtx.fillRect((lc - 0.03) * W, 0, 0.06 * W, H);

    // Polished twin tire tracks (slightly brighter sun-worn aggregate + smoother specular roughness)
    for (const trackOff of [-0.044, 0.044]) {
      const tx = (lc + trackOff) * W;
      const grad = cCtx.createLinearGradient(tx - 22, 0, tx + 22, 0);
      grad.addColorStop(0, 'rgba(218,220,224,0)');
      grad.addColorStop(0.5, 'rgba(218,220,224,0.11)');
      grad.addColorStop(1, 'rgba(218,220,224,0)');
      cCtx.fillStyle = grad;
      cCtx.fillRect(tx - 22, 0, 44, H);

      const rGrad = rCtx.createLinearGradient(tx - 20, 0, tx + 20, 0);
      rGrad.addColorStop(0, 'rgba(130,130,130,0)');
      rGrad.addColorStop(0.5, 'rgba(115,115,115,0.52)');
      rGrad.addColorStop(1, 'rgba(130,130,130,0)');
      rCtx.fillStyle = rGrad;
      rCtx.fillRect(tx - 20, 0, 40, H);
    }
  }

  // Fine mineral granite/limestone asphalt aggregate speckles (60,000 crisp grains!)
  for (let i = 0; i < 60000; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const light = rng() > 0.45;
    const v = light ? (185 + Math.round(rng() * 52)) : (48 + Math.round(rng() * 42));
    const a = 0.06 + rng() * 0.13;
    const sz = 1.0 + rng() * 1.8;
    cCtx.fillStyle = `rgba(${v},${v},${v - 2},${a})`;
    cCtx.fillRect(x, y, sz, sz);
    const bv = light ? 190 : 66;
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.36)`;
    bCtx.fillRect(x, y, sz, sz);
  }

  // Hand-poured glossy black tar-sealed alligator cracks (authentic DTLA street character!)
  cCtx.strokeStyle = 'rgba(24,26,30,0.62)';
  bCtx.strokeStyle = 'rgba(42,42,42,0.55)';
  rCtx.strokeStyle = 'rgba(82,82,82,0.65)';
  for (let c = 0; c < 13; c++) {
    let x = 70 + rng() * (W - 140);
    let y = rng() * H;
    cCtx.lineWidth = 1.6 + rng() * 1.6;
    bCtx.lineWidth = cCtx.lineWidth + 0.6;
    rCtx.lineWidth = cCtx.lineWidth + 1.2;
    cCtx.beginPath(); bCtx.beginPath(); rCtx.beginPath();
    cCtx.moveTo(x, y); bCtx.moveTo(x, y); rCtx.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      x += (rng() - 0.5) * 32;
      y += 14 + rng() * 34;
      cCtx.lineTo(x, y); bCtx.lineTo(x, y); rCtx.lineTo(x, y);
    }
    cCtx.stroke(); bCtx.stroke(); rCtx.stroke();
  }

  // Darker fresh-asphalt utility trench repair patches (matches ref_georgia_olympic.jpg!)
  for (let p = 0; p < 5; p++) {
    const px = 72 + rng() * (W - 220);
    const py = rng() * (H - 180);
    const pw = 56 + rng() * 130;
    const ph = 65 + rng() * 170;
    cCtx.fillStyle = `rgba(42,45,50,${0.22 + rng() * 0.14})`;
    cCtx.fillRect(px, py, pw, ph);
    cCtx.strokeStyle = 'rgba(22,24,28,0.54)';
    cCtx.lineWidth = 2.5;
    cCtx.strokeRect(px, py, pw, ph);
    rCtx.fillStyle = 'rgba(155,155,155,0.35)';
    rCtx.fillRect(px, py, pw, ph);
  }

  return {
    map: makeCanvasTex(colC, { isColor: true, repeatX, repeatY }),
    bumpMap: makeCanvasTex(bumpC, { isColor: false, repeatX, repeatY }),
    roughnessMap: makeCanvasTex(roughC, { isColor: false, repeatX, repeatY }),
  };
}

/**
 * 3a-2. City-Wide Scored Concrete & Urban Block Ground PBR (for surrounding DTLA ground plane in 3D Drive!)
 */
export function createUrbanBlockGroundPBR({ repeatX = 160, repeatY = 160 } = {}) {
  const S = 512;
  const rng = seededRand(309);
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#b4b8bc';
  ctx.fillRect(0, 0, S, S);
  const cells = 4, cs = S / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const sh = Math.round((rng() - 0.5) * 14);
      ctx.fillStyle = `rgb(${180 + sh},${183 + sh},${186 + sh})`;
      ctx.fillRect(x * cs, y * cs, cs, cs);
    }
  }
  for (let i = 0; i < 6500; i++) {
    const v = rng() > 0.5 ? 230 : 105;
    ctx.fillStyle = `rgba(${v},${v},${v},0.06)`;
    ctx.fillRect(rng() * S, rng() * S, 2, 2);
  }
  ctx.fillStyle = 'rgba(72,76,82,0.38)';
  for (let k = 0; k < cells; k++) {
    ctx.fillRect(Math.round(k * cs), 0, 2, S);
    ctx.fillRect(0, Math.round(k * cs), S, 2);
  }
  return makeCanvasTex(c, { isColor: true, repeatX, repeatY });
}

/**
 * 3a-3. Authentic California MUTCD Painted Road Markings, Traffic Sensor Loops, Manholes & Ground Plaques!
 *       Every thermoplastic stencil carries micro tire-scuff weathering so it looks 100% painted on LA asphalt!
 */
export function createLAPavementMarkings() {
  const addWeatheredDistress = (ctx, w, h, seed) => {
    const rng = seededRand(seed);
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 2200; i++) {
      const x = rng() * w, y = rng() * h;
      ctx.fillStyle = `rgba(0,0,0,${0.06 + rng() * 0.20})`;
      ctx.fillRect(x, y, 1.5 + rng() * 4.5, 1.5 + rng() * 6.5);
    }
    ctx.restore();
  };

  // Elongated California MUTCD Directional Arrows (exact ref_georgia_olympic.jpg proportions!)
  const makeArrowTex = (kind, seed) => {
    const W = 512, H = 1024;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(242,245,248,0.92)';

    const drawStraight = (cx, shaftTop = 260, shaftBot = 940) => {
      ctx.beginPath();
      ctx.moveTo(cx, 72);
      ctx.lineTo(cx + 128, 305);
      ctx.lineTo(cx + 50, 280);
      ctx.lineTo(cx + 42, shaftBot);
      ctx.lineTo(cx - 42, shaftBot);
      ctx.lineTo(cx - 50, 280);
      ctx.lineTo(cx - 128, 305);
      ctx.closePath();
      ctx.fill();
    };
    const drawTurnBranch = (dir, startY = 940) => {
      // dir = -1 (left), +1 (right)
      ctx.beginPath();
      ctx.moveTo(256 - dir * 40, startY);
      ctx.lineTo(256 + dir * 40, startY);
      ctx.lineTo(256 + dir * 40, 560);
      ctx.quadraticCurveTo(256 + dir * 40, 410, 256 + dir * 135, 360);
      ctx.lineTo(256 + dir * 112, 435);
      ctx.lineTo(256 + dir * 238, 290);
      ctx.lineTo(256 + dir * 92, 220);
      ctx.lineTo(256 + dir * 120, 290);
      ctx.quadraticCurveTo(256 - dir * 40, 360, 256 - dir * 40, 560);
      ctx.closePath();
      ctx.fill();
    };

    if (kind === 'straight') {
      drawStraight(256);
    } else if (kind === 'left') {
      drawTurnBranch(-1);
    } else if (kind === 'right') {
      drawTurnBranch(1);
    } else if (kind === 'straight_right') {
      drawStraight(192);
      ctx.save();
      ctx.translate(-30, 60);
      drawTurnBranch(1, 880);
      ctx.restore();
    } else if (kind === 'straight_left') {
      drawStraight(320);
      ctx.save();
      ctx.translate(30, 60);
      drawTurnBranch(-1, 880);
      ctx.restore();
    }
    addWeatheredDistress(ctx, W, H, seed);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Elongated California MUTCD Pavement Text Stencils ("ONLY", "STOP", "KEEP CLEAR")
  const makeRoadTextTex = (lines, seed, color = 'rgba(242,245,248,0.92)') => {
    const W = 512, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (lines.length === 1) {
      ctx.save();
      ctx.translate(256, 256);
      ctx.scale(0.86, 1.85);
      ctx.font = '900 176px "Arial Narrow", "Arial Black", sans-serif';
      ctx.fillText(lines[0], 0, 0);
      ctx.restore();
    } else {
      lines.forEach((ln, idx) => {
        ctx.save();
        ctx.translate(256, idx === 0 ? 148 : 368);
        ctx.scale(0.76, 1.48);
        ctx.font = '900 132px "Arial Narrow", "Arial Black", sans-serif';
        ctx.fillText(ln, 0, 0);
        ctx.restore();
      });
    }
    addWeatheredDistress(ctx, W, H, seed);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Authentic Green Bike-Lane Cyclist + Forward Arrow Stencil (matches ref_wilshire_7th.jpg far right!)
  const makeBikeLaneStencil = () => {
    const W = 512, H = 1024;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(246,249,252,0.92)';
    ctx.fillStyle = 'rgba(246,249,252,0.92)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Top forward chevron arrow
    ctx.beginPath();
    ctx.moveTo(256, 75);
    ctx.lineTo(356, 220);
    ctx.lineTo(296, 205);
    ctx.lineTo(296, 330);
    ctx.lineTo(216, 330);
    ctx.lineTo(216, 205);
    ctx.lineTo(156, 220);
    ctx.closePath();
    ctx.fill();

    // MUTCD Bicycle Symbol (side view facing right, stretched vertically for perspective clarity!)
    ctx.lineWidth = 22;
    ctx.beginPath(); ctx.arc(150, 740, 76, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(362, 740, 76, 0, Math.PI * 2); ctx.stroke();
    // Diamond frame + fork + handlebars + seat
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(150, 740); ctx.lineTo(246, 740); ctx.lineTo(322, 608); ctx.lineTo(202, 608); ctx.closePath();
    ctx.moveTo(246, 740); ctx.lineTo(202, 570);
    ctx.moveTo(172, 566); ctx.lineTo(226, 566); // saddle
    ctx.moveTo(362, 740); ctx.lineTo(312, 558); ctx.lineTo(356, 548); // fork & bar
    ctx.stroke();

    // "BIKE LANE" caption underneath
    ctx.font = '900 68px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BIKE LANE', 256, 926);

    addWeatheredDistress(ctx, W, H, 911);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Authentic LA Octagonal Tar-Sealed Inductive Traffic-Loop Sensor Cut (behind every STOP bar!)
  const makeLoopCutTex = () => {
    const S = 512;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(18,20,24,0.82)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(136, 48); ctx.lineTo(376, 48); ctx.lineTo(444, 116);
    ctx.lineTo(444, 396); ctx.lineTo(376, 464); ctx.lineTo(136, 464);
    ctx.lineTo(68, 396); ctx.lineTo(68, 116); ctx.closePath();
    ctx.stroke();
    // Diagonal lead-in tar cut to curb junction box
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(410, 256); ctx.lineTo(508, 256); ctx.stroke();
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Cast-Iron LADWP / City of LA Circular Manhole Cover
  const makeManholeTex = () => {
    const S = 256;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const ctx = c.getContext('2d');
    ctx.beginPath(); ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fillStyle = '#3b3e42'; ctx.fill();
    ctx.lineWidth = 10; ctx.strokeStyle = '#24272b'; ctx.stroke();
    ctx.beginPath(); ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.fillStyle = '#524e49'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#2d3035'; ctx.stroke();
    // Waffle grip grid + concentric rings
    ctx.strokeStyle = 'rgba(26,28,32,0.55)'; ctx.lineWidth = 3;
    for (let r = 34; r <= 90; r += 26) {
      ctx.beginPath(); ctx.arc(128, 128, r, 0, Math.PI * 2); ctx.stroke();
    }
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * 34, 128 + Math.sin(a) * 34);
      ctx.lineTo(128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96);
      ctx.stroke();
    }
    ctx.fillStyle = '#78746e';
    ctx.font = '900 22px "Arial Black", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LADWP', 128, 128);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Slotted Cast-Iron Curb Storm-Drain Catch Basin Grate
  const makeStormDrainTex = () => {
    const W = 256, H = 512;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5e6267'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#2b2e33'; ctx.lineWidth = 12; ctx.strokeRect(8, 8, W - 16, H - 16);
    ctx.fillStyle = '#181a1e';
    for (let y = 32; y < H - 32; y += 34) {
      ctx.fillRect(28, y, W - 56, 18);
    }
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Architectural Ground-Embedded Plaza / Landmark Identification Strip (for 3D Digital Twin Drive!)
  const makeGroundPlaque = (title, sub, accent = '#38bdf8') => {
    const W = 1024, H = 256;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(12, 20, 34, 0.86)';
    ctx.fillRect(16, 16, W - 32, H - 32);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(16, 16, W - 32, H - 32);
    ctx.fillStyle = accent;
    ctx.fillRect(16, 16, 24, H - 32);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 66px "Plus Jakarta Sans", "Segoe UI", sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(title, 66, 102);
    ctx.fillStyle = accent;
    ctx.font = '700 38px "JetBrains Mono", monospace';
    ctx.fillText(sub, 66, 182);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  return {
    arrowStraight: makeArrowTex('straight', 401),
    arrowLeft: makeArrowTex('left', 402),
    arrowRight: makeArrowTex('right', 403),
    arrowStraightRight: makeArrowTex('straight_right', 404),
    arrowStraightLeft: makeArrowTex('straight_left', 405),
    textOnly: makeRoadTextTex(['ONLY'], 411),
    textStop: makeRoadTextTex(['STOP'], 412),
    textKeepClear: makeRoadTextTex(['KEEP', 'CLEAR'], 413),
    bikeLaneStencil: makeBikeLaneStencil(),
    loopCut: makeLoopCutTex(),
    manhole: makeManholeTex(),
    stormDrain: makeStormDrainTex(),
    makeGroundPlaque,
  };
}

/**
 * 3b. Crisp Procedural California Daylight Sky + Urban Horizon Studio Reflection Map
 *     Replaces blurry park-tree HDRI reflections so glass curtain-wall skyscrapers reflect
 *     authentic sunlit Southern California azure sky, crisp clouds, and clean architectural horizon bands!
 */
export function createCaliforniaUrbanEnvTex() {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  // Zenith -> Mid Sky -> Bright Sunlit Horizon -> Subtle Urban Reflection -> Street Ground
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.00, '#1f5396');
  g.addColorStop(0.24, '#4c88cc');
  g.addColorStop(0.42, '#9bc5eb');
  g.addColorStop(0.495, '#e8f1fa');
  g.addColorStop(0.505, '#7e8fa3');
  g.addColorStop(0.60, '#465466');
  g.addColorStop(0.76, '#363f4c');
  g.addColorStop(1.00, '#2a303a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal high-altitude cirrus cloud wisps in the upper sky
  const rng = seededRand(808);
  for (let i = 0; i < 28; i++) {
    const cx = rng() * W;
    const cy = 65 + rng() * 155;
    const rw = 65 + rng() * 160;
    const rh = 6 + rng() * 16;
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rw);
    cg.addColorStop(0, 'rgba(255,255,255,0.22)');
    cg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(cx - rw, cy - rh, rw * 2, rh * 2);
  }

  // Crisp subtle downtown skyline silhouettes right along the horizon reflection band (y = 225..285)
  for (let x = 0; x < W; x += 22) {
    const bw = 12 + rng() * 20;
    const bh = 18 + rng() * 48;
    const shade = Math.round(72 + rng() * 48);
    ctx.fillStyle = `rgba(${shade},${shade + 12},${shade + 26},0.46)`;
    ctx.fillRect(x, 256 - bh * 0.55, bw, bh);
  }

  // Crisp warm California afternoon sun disc & halo
  const sunX = W * 0.24;
  const sunY = H * 0.27;
  const sg = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  sg.addColorStop(0.00, 'rgba(255,252,238,1.0)');
  sg.addColorStop(0.14, 'rgba(255,244,214,0.82)');
  sg.addColorStop(0.45, 'rgba(235,244,255,0.22)');
  sg.addColorStop(1.00, 'rgba(255,255,255,0.0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 4. High-Precision 1024x1024 Architectural Curtain-Wall Glass PBR
 *    (Realistic Double-Glazed Low-E Panes + Interior Office Ceilings/Blinds/Troffers +
 *     Ceramic-Frit Spandrel Shadow-Boxes + Raised Anodized Aluminum Pressure-Plate Mullions!)
 */
export function createCurtainWallGlassPBR({
  tint = 'bronze', // 'bronze' | 'silver_blue' | 'emerald'
  repeatX = 1,
  repeatY = 1,
  seed = 404,
} = {}) {
  const W = 1024;
  const H = 1024;
  const rng = seededRand(seed);

  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cCtx = colC.getContext('2d');
  const roughC = document.createElement('canvas');
  roughC.width = W; roughC.height = H;
  const rCtx = roughC.getContext('2d');
  const metalC = document.createElement('canvas');
  metalC.width = W; metalC.height = H;
  const mCtx = metalC.getContext('2d');
  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');

  const pal = tint === 'silver_blue'
    ? { base: '#2c4660', spandrel: '#1d2d3d', spandrelHi: '#344c63', mullion: '#9fb0c2', mullionDark: '#3c4a58', glassTop: [96, 140, 178], glassBot: [34, 58, 84], warmLit: 'rgba(255,244,218,0.28)', coolLit: 'rgba(208,236,255,0.24)' }
    : tint === 'emerald'
      ? { base: '#214542', spandrel: '#162c2b', spandrelHi: '#294846', mullion: '#7d9693', mullionDark: '#2a3d3b', glassTop: [68, 124, 118], glassBot: [26, 56, 54], warmLit: 'rgba(248,242,216,0.24)', coolLit: 'rgba(196,244,236,0.22)' }
      : { base: '#3d352b', spandrel: '#241f1a', spandrelHi: '#42392f', mullion: '#5c5246', mullionDark: '#1c1814', glassTop: [108, 96, 80], glassBot: [44, 38, 30], warmLit: 'rgba(255,232,188,0.26)', coolLit: 'rgba(218,214,200,0.18)' };

  cCtx.fillStyle = pal.base; cCtx.fillRect(0, 0, W, H);
  // Glass panes = glossy low roughness (#181818), low-E dielectric metalness (#585858)
  rCtx.fillStyle = '#181818'; rCtx.fillRect(0, 0, W, H);
  mCtx.fillStyle = '#606060'; mCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#707070'; bCtx.fillRect(0, 0, W, H);

  const cols = 8; // Realistic 1.8m architectural glass bays across 14.5m!
  const rows = 4; // Realistic 3.6m office floor-to-floor height!
  const cw = W / cols;
  const ch = H / rows;
  const spandrelH = Math.round(ch * 0.27);

  for (let y = 0; y < rows; y++) {
    const y0 = y * ch;
    const visionY = y0 + spandrelH;
    const visionH = ch - spandrelH;

    // Continuous subtle floor-level tenant luminance variation
    const floorLitBias = rng();

    for (let x = 0; x < cols; x++) {
      const x0 = x * cw;
      const v = rng();
      const px = x0 + 5;
      const pw = cw - 10;

      // 1. Vision Glass Pane: crisp architectural low-E sky-to-interior depth gradient
      const g = cCtx.createLinearGradient(0, visionY, 0, visionY + visionH);
      const jitter = Math.round((v - 0.5) * 18);
      const rt = Math.max(0, Math.min(255, pal.glassTop[0] + jitter));
      const gt = Math.max(0, Math.min(255, pal.glassTop[1] + jitter));
      const bt = Math.max(0, Math.min(255, pal.glassTop[2] + jitter));
      const rb = Math.max(0, Math.min(255, pal.glassBot[0] + Math.round(jitter * 0.6)));
      const gb = Math.max(0, Math.min(255, pal.glassBot[1] + Math.round(jitter * 0.6)));
      const bb = Math.max(0, Math.min(255, pal.glassBot[2] + Math.round(jitter * 0.6)));
      g.addColorStop(0.0, `rgb(${rt},${gt},${bt})`);
      g.addColorStop(0.45, `rgb(${Math.round((rt + rb) * 0.52)},${Math.round((gt + gb) * 0.52)},${Math.round((bt + bb) * 0.52)})`);
      g.addColorStop(1.0, `rgb(${rb},${gb},${bb})`);
      cCtx.fillStyle = g;
      cCtx.fillRect(px, visionY + 3, pw, visionH - 6);

      // Subtle interior room ceiling slab & linear LED office troffer lights!
      const isLit = (v * 0.6 + floorLitBias * 0.4) > 0.54;
      if (isLit) {
        cCtx.fillStyle = v > 0.72 ? pal.warmLit : pal.coolLit;
        cCtx.fillRect(px + 6, visionY + 12, pw - 12, 10);
        cCtx.fillStyle = 'rgba(255,250,238,0.10)';
        cCtx.fillRect(px + 4, visionY + 22, pw - 8, visionH * 0.42);
      }

      // Realistic partial horizontal Venetian blinds drawn to varied heights in ~48% of offices
      if (rng() > 0.52) {
        const blindH = Math.round(visionH * (0.14 + rng() * 0.40));
        cCtx.fillStyle = 'rgba(218,224,230,0.18)';
        cCtx.fillRect(px + 2, visionY + 4, pw - 4, blindH);
        cCtx.fillStyle = 'rgba(20,26,34,0.16)';
        for (let by = visionY + 8; by < visionY + 4 + blindH; by += 6) {
          cCtx.fillRect(px + 2, by, pw - 4, 2);
        }
      }

      // Subtle interior structural column or furniture shadow near bottom of vision pane
      cCtx.fillStyle = 'rgba(10,16,24,0.24)';
      cCtx.fillRect(px, visionY + visionH - 22, pw, 19);

      // Subtle glass pane bowing variation in roughness/bump so reflection gently undulates per pane like real glass!
      const rTone = 18 + Math.round(v * 14);
      rCtx.fillStyle = `rgb(${rTone},${rTone},${rTone})`;
      rCtx.fillRect(px, visionY + 3, pw, visionH - 6);
      const bTone = 104 + Math.round((v - 0.5) * 18);
      bCtx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
      bCtx.fillRect(px, visionY + 3, pw, visionH - 6);

      // 2. Ceramic-Frit Spandrel Band hiding concrete floor slab (matte metallic shadow-box!)
      const sg = cCtx.createLinearGradient(0, y0, 0, visionY);
      sg.addColorStop(0.0, pal.spandrelHi);
      sg.addColorStop(0.25, pal.spandrel);
      sg.addColorStop(1.0, pal.spandrel);
      cCtx.fillStyle = sg;
      cCtx.fillRect(x0, y0, cw, spandrelH);
      rCtx.fillStyle = '#5c5c5c';
      rCtx.fillRect(x0, y0, cw, spandrelH);
      mCtx.fillStyle = '#808080';
      mCtx.fillRect(x0, y0, cw, spandrelH);
      bCtx.fillStyle = '#c8c8c8';
      bCtx.fillRect(x0, y0, cw, spandrelH);
    }

    // Crisp Horizontal Anodized Aluminum Transom Bars (top & bottom of spandrel)
    cCtx.fillStyle = pal.mullion;
    cCtx.fillRect(0, y0, W, 5);
    cCtx.fillRect(0, visionY - 3, W, 5);
    cCtx.fillStyle = pal.mullionDark;
    cCtx.fillRect(0, visionY + 2, W, 3);
    rCtx.fillStyle = '#787878';
    rCtx.fillRect(0, visionY - 3, W, 6);
    mCtx.fillStyle = '#dcdcdc';
    mCtx.fillRect(0, visionY - 3, W, 6);
    bCtx.fillStyle = '#f2f2f2';
    bCtx.fillRect(0, visionY - 3, W, 6);
  }

  // Crisp Vertical Anodized Aluminum Curtain-Wall Mullion Fins (sunlit edge + shadow groove!)
  for (let x = 0; x < cols; x++) {
    const mx = Math.round(x * cw);
    cCtx.fillStyle = pal.mullion;
    cCtx.fillRect(mx, 0, 5, H);
    cCtx.fillStyle = pal.mullionDark;
    cCtx.fillRect(mx + 5, 0, 3, H);
    rCtx.fillStyle = '#727272';
    rCtx.fillRect(mx, 0, 8, H);
    mCtx.fillStyle = '#e0e0e0';
    mCtx.fillRect(mx, 0, 8, H);
    bCtx.fillStyle = '#f8f8f8';
    bCtx.fillRect(mx, 0, 6, H);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(mx + 6, 0, 2, H);
  }

  return {
    map: makeCanvasTex(colC, { isColor: true, repeatX, repeatY }),
    roughnessMap: makeCanvasTex(roughC, { isColor: false, repeatX, repeatY }),
    metalnessMap: makeCanvasTex(metalC, { isColor: false, repeatX, repeatY }),
    bumpMap: makeCanvasTex(bumpC, { isColor: false, repeatX, repeatY }),
  };
}

export function createBonaventureGlassPBR(opts = {}) {
  return createCurtainWallGlassPBR({ tint: 'bronze', ...opts });
}

/**
 * 5. Ribbed Limestone / Granite / White-Band Skyscraper Facade (WTC, Figueroa@Wilshire, City National, Chase)
 */
export function createWtcFacadePBR({
  stoneRgb = [211, 202, 185],
  finRgb = [203, 193, 174],
  windowStyle = 'smoked', // 'smoked' | 'blue' | 'dark'
  repeatX = 1,
  repeatY = 1,
  seed = 505,
} = {}) {
  const W = 512;
  const H = 512;
  const rng = seededRand(seed);

  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cCtx = colC.getContext('2d');
  const bumpC = document.createElement('canvas');
  bumpC.width = W; bumpC.height = H;
  const bCtx = bumpC.getContext('2d');
  const roughC = document.createElement('canvas');
  roughC.width = W; roughC.height = H;
  const rCtx = roughC.getContext('2d');

  cCtx.fillStyle = `rgb(${stoneRgb[0]},${stoneRgb[1]},${stoneRgb[2]})`;
  cCtx.fillRect(0, 0, W, H);
  bCtx.fillStyle = '#e0e0e0';
  bCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#d2d2d2';
  rCtx.fillRect(0, 0, W, H);

  const rows = 4;
  const cols = 8;
  const rh = H / rows;
  const cw = W / cols;

  for (let i = 0; i < 6500; i++) {
    const x = rng() * W;
    const y = rng() * H;
    const v = rng() > 0.5 ? 235 : 140;
    cCtx.fillStyle = `rgba(${v},${v - 4},${v - 8},0.06)`;
    cCtx.fillRect(x, y, 2, 2);
  }

  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    cCtx.fillStyle = 'rgba(34,32,30,0.75)';
    cCtx.fillRect(0, y0 + rh * 0.42, W, 6);
    bCtx.fillStyle = '#202020';
    bCtx.fillRect(0, y0 + rh * 0.42, W, rh * 0.54);

    for (let c = 0; c < cols; c++) {
      const x0 = c * cw;
      const g = cCtx.createLinearGradient(0, y0 + rh * 0.46, 0, y0 + rh * 0.96);
      const tone = 28 + Math.round(rng() * 18);
      if (windowStyle === 'blue') {
        g.addColorStop(0, `rgb(${tone + 32},${tone + 56},${tone + 82})`);
        g.addColorStop(1, `rgb(${tone + 6},${tone + 20},${tone + 36})`);
      } else {
        g.addColorStop(0, `rgb(${tone + 14},${tone + 20},${tone + 28})`);
        g.addColorStop(1, `rgb(${tone},${tone + 5},${tone + 12})`);
      }
      cCtx.fillStyle = g;
      cCtx.fillRect(x0 + 6, y0 + rh * 0.46, cw - 12, rh * 0.50);
      rCtx.fillStyle = '#202020';
      rCtx.fillRect(x0 + 6, y0 + rh * 0.46, cw - 12, rh * 0.50);

      if (rng() > 0.52) {
        const blindH = rh * (0.14 + rng() * 0.24);
        cCtx.fillStyle = 'rgba(195,186,168,0.22)';
        cCtx.fillRect(x0 + 7, y0 + rh * 0.47, cw - 14, blindH);
      }

      cCtx.fillStyle = `rgb(${finRgb[0]},${finRgb[1]},${finRgb[2]})`;
      cCtx.fillRect(x0, y0, 6, rh);
      cCtx.fillRect(x0 + cw - 6, y0, 6, rh);
      bCtx.fillStyle = '#f2f2f2';
      bCtx.fillRect(x0, y0, 6, rh);
      bCtx.fillRect(x0 + cw - 6, y0, 6, rh);
      rCtx.fillStyle = '#d8d8d8';
      rCtx.fillRect(x0, y0, 6, rh);
      rCtx.fillRect(x0 + cw - 6, y0, 6, rh);
    }

    cCtx.fillStyle = 'rgba(65,60,54,0.34)';
    cCtx.fillRect(0, y0, W, 3);
    cCtx.fillStyle = 'rgba(248,244,234,0.40)';
    cCtx.fillRect(0, y0 + rh * 0.96, W, 3);
  }

  return {
    map: makeCanvasTex(colC, { isColor: true, repeatX, repeatY }),
    bumpMap: makeCanvasTex(bumpC, { isColor: false, repeatX, repeatY }),
    roughnessMap: makeCanvasTex(roughC, { isColor: false, repeatX, repeatY }),
  };
}

/**
 * 6. L.A. LIVE Brushed-Silver Aluminum & Matte Charcoal Architectural Cladding (exact ref_la_live_olympic.jpg!)
 */
export function createLALiveCladdingPBR({ dark = false } = {}) {
  const S = 512;
  const rng = seededRand(dark ? 607 : 601);
  const colC = document.createElement('canvas');
  colC.width = S; colC.height = S;
  const cCtx = colC.getContext('2d');
  const bumpC = document.createElement('canvas');
  bumpC.width = S; bumpC.height = S;
  const bCtx = bumpC.getContext('2d');

  const base = dark ? [62, 64, 70] : [172, 178, 186];
  cCtx.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, S, S);

  const cols = 4;
  const rows = 4;
  const cw = S / cols;
  const ch = S / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const sh = Math.round((rng() - 0.5) * 10);
      cCtx.fillStyle = `rgb(${base[0] + sh},${base[1] + sh},${base[2] + sh})`;
      cCtx.fillRect(x * cw + 2, y * ch + 2, cw - 4, ch - 4);
      // Brushed metal horizontal sheen
      for (let l = 0; l < 12; l++) {
        cCtx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.03)';
        cCtx.fillRect(x * cw + 2, y * ch + rng() * ch, cw - 4, 2);
      }
      cCtx.strokeStyle = 'rgba(24,26,30,0.68)';
      cCtx.lineWidth = 3;
      cCtx.strokeRect(x * cw, y * ch, cw, ch);
      bCtx.strokeStyle = '#242424';
      bCtx.lineWidth = 4;
      bCtx.strokeRect(x * cw, y * ch, cw, ch);
    }
  }

  return {
    map: makeCanvasTex(colC, { isColor: true }),
    bumpMap: makeCanvasTex(bumpC, { isColor: false }),
  };
}

/**
 * 7. Multi-Story Louvered Concrete Parking Structure Facade (exact ref_fig_8th.jpg right side!)
 */
export function createParkingGaragePBR() {
  const S = 512;
  const colC = document.createElement('canvas');
  colC.width = S; colC.height = S;
  const cCtx = colC.getContext('2d');
  const bumpC = document.createElement('canvas');
  bumpC.width = S; bumpC.height = S;
  const bCtx = bumpC.getContext('2d');

  cCtx.fillStyle = '#c4bbb0';
  cCtx.fillRect(0, 0, S, S);
  bCtx.fillStyle = '#dcdcdc';
  bCtx.fillRect(0, 0, S, S);

  const decks = 4;
  const dh = S / decks;
  for (let d = 0; d < decks; d++) {
    const y0 = d * dh;
    // Deep shaded open parking deck opening with horizontal metal louvers
    cCtx.fillStyle = '#2b2d30';
    cCtx.fillRect(0, y0 + dh * 0.34, S, dh * 0.62);
    bCtx.fillStyle = '#1e1e1e';
    bCtx.fillRect(0, y0 + dh * 0.34, S, dh * 0.62);
    // Crisp horizontal aluminum screening slats
    for (let ly = y0 + dh * 0.36; ly < y0 + dh * 0.94; ly += 8) {
      cCtx.fillStyle = '#73706a';
      cCtx.fillRect(0, ly, S, 3);
      bCtx.fillStyle = '#a0a0a0';
      bCtx.fillRect(0, ly, S, 3);
    }
    // Concrete structural columns every 128px
    for (let cx = 0; cx < S; cx += 128) {
      cCtx.fillStyle = '#bab0a3';
      cCtx.fillRect(cx, y0, 18, dh);
      bCtx.fillStyle = '#efefef';
      bCtx.fillRect(cx, y0, 18, dh);
    }
    // Warm interior garage ceiling fluorescent strip peek
    cCtx.fillStyle = 'rgba(255,244,210,0.34)';
    cCtx.fillRect(26, y0 + dh * 0.36, 76, 4);
    cCtx.fillRect(282, y0 + dh * 0.36, 76, 4);
  }

  return {
    map: makeCanvasTex(colC, { isColor: true }),
    bumpMap: makeCanvasTex(bumpC, { isColor: false }),
  };
}

/**
 * 8. Contemporary LA Mixed-Use Residential & Retail Storefront Base PBR
 */
export function createStorefrontPBR({ warmTint = 0 } = {}) {
  const W = 1024;
  const H = 512;
  const rng = seededRand(707 + warmTint * 19);
  const colC = document.createElement('canvas');
  colC.width = W; colC.height = H;
  const cCtx = colC.getContext('2d');
  const roughC = document.createElement('canvas');
  roughC.width = W; roughC.height = H;
  const rCtx = roughC.getContext('2d');

  // Granite / slate storefront frame
  cCtx.fillStyle = warmTint ? '#4b453e' : '#353a42';
  cCtx.fillRect(0, 0, W, H);
  rCtx.fillStyle = '#b8b8b8';
  rCtx.fillRect(0, 0, W, H);

  const bays = 4;
  const bw = W / bays;
  for (let b = 0; b < bays; b++) {
    const x0 = b * bw;
    // Warm sunlit café / retail interior depth behind reflective glass
    const g = cCtx.createLinearGradient(0, 56, 0, H - 56);
    if (b % 2 === 0) {
      g.addColorStop(0, '#6a5b44');
      g.addColorStop(0.45, '#463b2d');
      g.addColorStop(1, '#26211c');
    } else {
      g.addColorStop(0, '#4f6274');
      g.addColorStop(0.45, '#33404c');
      g.addColorStop(1, '#1e252c');
    }
    cCtx.fillStyle = g;
    cCtx.fillRect(x0 + 18, 56, bw - 36, H - 108);
    rCtx.fillStyle = '#181818';
    rCtx.fillRect(x0 + 18, 56, bw - 36, H - 108);

    // Subtle hanging interior pendant lights & shelves inside shop
    for (let p = 0; p < 3; p++) {
      const px = x0 + 52 + p * 74;
      cCtx.fillStyle = 'rgba(255,235,190,0.68)';
      cCtx.beginPath();
      cCtx.arc(px, 128, 12, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.fillStyle = 'rgba(255,220,160,0.14)';
      cCtx.beginPath();
      cCtx.arc(px, 140, 44, 0, Math.PI * 2);
      cCtx.fill();
    }

    // Crisp aluminum window mullions + diagonal sky reflection highlight across glass
    cCtx.fillStyle = 'rgba(180,210,240,0.14)';
    cCtx.beginPath();
    cCtx.moveTo(x0 + 22, 60); cCtx.lineTo(x0 + 112, 60);
    cCtx.lineTo(x0 + 56, H - 56); cCtx.lineTo(x0 + 22, H - 56);
    cCtx.closePath();
    cCtx.fill();

    cCtx.fillStyle = '#8b949e';
    cCtx.fillRect(x0 + bw * 0.5 - 3, 56, 6, H - 108);
    cCtx.fillRect(x0 + 18, 178, bw - 36, 6);

    // Dark stone base kickplate at sidewalk contact
    cCtx.fillStyle = '#25272b';
    cCtx.fillRect(x0, H - 52, bw, 52);
  }
  return {
    map: makeCanvasTex(colC, { isColor: true }),
    roughnessMap: makeCanvasTex(roughC, { isColor: false }),
  };
}

/**
 * 9. Alpha-Tested California Mexican Fan Palm Frond Texture (Washingtonia robusta)
 */
export function createPalmFrondTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, S, S);
  // Central stem
  ctx.strokeStyle = '#5c7538';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(S * 0.5, S - 6);
  ctx.lineTo(S * 0.5, S * 0.42);
  ctx.stroke();
  // Radiating sharp fan-palm leaflets
  const rays = 26;
  for (let i = 0; i < rays; i++) {
    const a = -Math.PI * 0.92 + (i / (rays - 1)) * Math.PI * 0.84;
    const len = 92 + Math.sin((i / rays) * Math.PI) * 34;
    ctx.strokeStyle = i % 2 === 0 ? '#4d7330' : '#658c3e';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(S * 0.5, S * 0.52);
    ctx.lineTo(S * 0.5 + Math.cos(a) * len, S * 0.52 + Math.sin(a) * len);
    ctx.stroke();
  }
  return makeCanvasTex(c, { isColor: true, wrap: false });
}

/**
 * 10. ADA Safety-Yellow Truncated-Dome Tactile Ramp Pad
 */
export function createAdaYellowTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#d9c630';
  ctx.fillRect(0, 0, S, S);
  for (let y = 12; y < S; y += 20) {
    for (let x = 12; x < S; x += 20) {
      ctx.beginPath();
      ctx.arc(x + 1, y + 1, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(110,95,12,0.55)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x, y, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = '#efe056';
      ctx.fill();
    }
  }
  return makeCanvasTex(c, { isColor: true, wrap: false });
}

/**
 * 11. Complete Los Angeles Municipal Signage, Architectural Branding & L.A. LIVE / Crypto.com LED Media Suite
 */
export function createLASignTextures() {
  const makeStreetBlade = (label) => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 144;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#184794';
    ctx.fillRect(0, 0, 512, 144);
    ctx.strokeStyle = '#eef4ff';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 124);
    ctx.fillStyle = '#f8fbff';
    ctx.font = label.length > 10 ? '700 60px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif' : '700 76px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 75);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  const makeOneWay = (dir = 'left') => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 176;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#12151a';
    ctx.fillRect(0, 0, 512, 176);
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 156);
    ctx.fillStyle = '#f4f7fb';
    ctx.beginPath();
    if (dir === 'left') {
      ctx.moveTo(34, 88); ctx.lineTo(148, 30); ctx.lineTo(148, 56);
      ctx.lineTo(476, 56); ctx.lineTo(476, 120); ctx.lineTo(148, 120);
      ctx.lineTo(148, 146);
    } else {
      ctx.moveTo(478, 88); ctx.lineTo(364, 30); ctx.lineTo(364, 56);
      ctx.lineTo(36, 56); ctx.lineTo(36, 120); ctx.lineTo(364, 120);
      ctx.lineTo(364, 146);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#111418';
    ctx.font = '800 54px "Arial Black", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ONE WAY', dir === 'left' ? 286 : 226, 90);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  const makeNoRightTurn = () => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2f4f7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#1b1f26';
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.strokeStyle = '#111418';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(96, 198); ctx.lineTo(96, 108);
    ctx.quadraticCurveTo(96, 78, 128, 78); ctx.lineTo(168, 78);
    ctx.stroke();
    ctx.fillStyle = '#111418';
    ctx.beginPath();
    ctx.moveTo(192, 78); ctx.lineTo(154, 48); ctx.lineTo(154, 108); ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#c81e1e';
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(68, 68); ctx.lineTo(188, 188);
    ctx.stroke();
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  const makeTowAway = () => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 384;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f3f4f6';
    ctx.fillRect(0, 0, 256, 384);
    ctx.strokeStyle = '#be1e2d';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, 236, 364);
    ctx.fillStyle = '#be1e2d';
    ctx.fillRect(10, 10, 236, 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TOW-AWAY', 128, 54);
    ctx.fillStyle = '#be1e2d';
    ctx.font = '900 54px "Segoe UI", Arial, sans-serif';
    ctx.fillText('NO', 128, 146);
    ctx.font = '800 38px "Segoe UI", Arial, sans-serif';
    ctx.fillText('STOPPING', 128, 206);
    ctx.font = '800 40px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ANY TIME', 128, 272);
    ctx.fillRect(58, 326, 140, 10);
    ctx.beginPath(); ctx.moveTo(36, 331); ctx.lineTo(66, 314); ctx.lineTo(66, 348); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(220, 331); ctx.lineTo(190, 314); ctx.lineTo(190, 348); ctx.closePath(); ctx.fill();
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Green LA District Wayfinding Sign (exact detail from ref_fig_8th.jpg!)
  const makeWayfindingGreen = () => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#18633e';
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#f2f7f4';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 42px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('↓  South Park', 44, 76);
    ctx.fillText('↓  L.A. LIVE', 44, 142);
    ctx.fillText('↓  Crypto.com Arena', 44, 208);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Crisp Alpha-Cutout Architectural Building Wordmarks
  const makeWordmark = (text, { color = '#24221f', font = '700 116px "Georgia", serif', bg = null } = {}) => {
    const c = document.createElement('canvas');
    c.width = 2048; c.height = 256;
    const ctx = c.getContext('2d');
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, 2048, 256); }
    else ctx.clearRect(0, 0, 2048, 256);
    ctx.shadowColor = 'rgba(12,14,18,0.68)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetX = 5;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = color;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 1024, 132);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Glowing Full-Color LED Digital Jumbotron Billboards (L.A. LIVE, Circa LA, Crypto.com Arena!)
  const makeLEDMedia = (headline, subline, palA, palB, accent) => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 1024, 512);
    g.addColorStop(0, palA);
    g.addColorStop(1, palB);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1024, 512);

    // Dynamic geometric light waves
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.28;
    ctx.beginPath(); ctx.arc(820, 110, 260, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(160, 420, 220, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1.0;

    // LED subtle scanline matrix for realistic screen look
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let y = 0; y < 512; y += 6) ctx.fillRect(0, y, 1024, 2);

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, 984, 472);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 108px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(headline, 512, 210);

    ctx.fillStyle = accent;
    ctx.font = '700 46px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
    ctx.fillText(subline, 512, 338);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Streetlamp Vertical Festival Banner ("DTLA / L.A. LIVE")
  const makePoleBanner = (topTxt, botTxt, bg1, bg2) => {
    const c = document.createElement('canvas');
    c.width = 192; c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, bg1); g.addColorStop(1, bg2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 192, 512);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, 172, 492);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 46px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(topTxt, 96, 195);
    ctx.font = '700 32px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(botTxt, 96, 290);
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  // Transparent Weathered White "BUS ONLY" Road Stencil Texture (blends seamlessly onto red transit lane!)
  const makeBusOnlyStencil = () => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(246,248,252,0.92)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.save();
    ctx.translate(256, 152);
    ctx.scale(0.84, 1.38);
    ctx.font = '900 132px "Arial Black", sans-serif';
    ctx.fillText('BUS', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(256, 360);
    ctx.scale(0.76, 1.38);
    ctx.font = '900 128px "Arial Black", sans-serif';
    ctx.fillText('ONLY', 0, 0);
    ctx.restore();
    const rng = seededRand(923);
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.06 + rng() * 0.18})`;
      ctx.fillRect(rng() * 512, rng() * 512, 2 + rng() * 4, 2 + rng() * 6);
    }
    return makeCanvasTex(c, { isColor: true, wrap: false });
  };

  return {
    figueroaBlade: makeStreetBlade('Figueroa'),
    fifthBlade: makeStreetBlade('W 5th St'),
    sixthBlade: makeStreetBlade('W 6th St'),
    wilshireBlade: makeStreetBlade('Wilshire Blvd'),
    seventhBlade: makeStreetBlade('W 7th St'),
    eighthBlade: makeStreetBlade('W 8th St'),
    ninthBlade: makeStreetBlade('W 9th St'),
    olympicBlade: makeStreetBlade('W Olympic Blvd'),
    eleventhBlade: makeStreetBlade('Chick Hearn Ct'),
    picoBlade: makeStreetBlade('W Pico Blvd'),
    oneWayLeft: makeOneWay('left'),
    oneWayRight: makeOneWay('right'),
    noRightTurn: makeNoRightTurn(),
    towAway: makeTowAway(),
    wayfindingGreen: makeWayfindingGreen(),
    busOnlyStencil: makeBusOnlyStencil(),
    bonaventureSign: makeWordmark('THE WESTIN BONAVENTURE', { color: '#24221f', font: '700 116px "Georgia", serif' }),
    chaseSign: makeWordmark('CHASE  ◈', { color: '#1b57a8', font: '800 148px "Segoe UI", Arial, sans-serif', bg: '#eef2f6' }),
    fig7Sign: makeWordmark('FIGat7th', { color: '#ffffff', font: '900 150px "Segoe UI", Arial, sans-serif', bg: '#d95428' }),
    tomsUrbanSign: makeWordmark("tom's urban", { color: '#f5f2eb', font: '800 148px "Segoe UI", Arial, sans-serif' }),
    ritzSign: makeWordmark('THE RITZ-CARLTON', { color: '#e6edf6', font: '700 120px "Georgia", serif' }),
    cryptoArenaSign: makeWordmark('crypto.com  ARENA', { color: '#ffffff', font: '800 132px "Plus Jakarta Sans", "Segoe UI", sans-serif', bg: '#0c234b' }),
    ledLaLive: makeLEDMedia('L.A. LIVE', 'CONCERTS · DINING · ENTERTAINMENT', '#12082e', '#0c2856', '#38bdf8'),
    ledCirca: makeLEDMedia('DOWNTOWN LA', 'SOUTH PARK · FIGUEROA CORRIDOR', '#240b36', '#6b1236', '#fbbf24'),
    ledArena: makeLEDMedia('GAME NIGHT', 'LIVE AT CRYPTO.COM ARENA', '#071b40', '#1e1042', '#facc15'),
    bannerDTLA: makePoleBanner('DTLA', 'FIGUEROA', '#1d4ed8', '#0f172a'),
    bannerLALive: makePoleBanner('L.A.', 'LIVE', '#7e22ce', '#1e1b4b'),
  };
}
