import * as THREE from 'three';

const FONT_SANS = '"Plus Jakarta Sans", "SF Pro Display", "Segoe UI", "PingFang SC", sans-serif';
const FONT_SERIF = 'Georgia, "Times New Roman", serif';

/**
 * Generates an Ultra-HD architectural storefront fascia sign texture (1024x256).
 * Tasteful DTLA boutique / roastery / flagship typography — subtle depth, never garish arcade neon.
 */
function createFasciaSignTexture(shop) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // Rich brushed dark or architectural fascia background
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, shop.signBgTop);
  bg.addColorStop(1, shop.signBgBot);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle architectural trim border
  ctx.strokeStyle = shop.trimHex;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 4;
  ctx.strokeRect(14, 14, 996, 228);
  ctx.globalAlpha = 1.0;

  // Main brand wordmark with subtle backlit halo
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = shop.glowHex;
  ctx.shadowBlur = 18;
  ctx.fillStyle = shop.titleHex;
  const fontFamily = shop.serif ? FONT_SERIF : FONT_SANS;
  ctx.font = `${shop.serif ? '600' : '700'} 76px ${fontFamily}`;
  ctx.fillText(shop.name, 512, 108);

  // Subtitle / category eyebrow
  ctx.shadowBlur = 8;
  ctx.fillStyle = shop.subHex;
  ctx.font = `500 28px ${FONT_SANS}`;
  ctx.fillText(shop.sub, 512, 184);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates a perpendicular projecting street blade-sign texture (512x256)
 * — reads face-on to oncoming drivers & pedestrians down S Figueroa St!
 */
function createBladeSignTexture(shop) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = shop.signBgTop;
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = shop.trimHex;
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, 488, 232);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = shop.glowHex;
  ctx.shadowBlur = 14;
  ctx.fillStyle = shop.titleHex;
  ctx.font = `700 54px ${shop.serif ? FONT_SERIF : FONT_SANS}`;
  ctx.fillText(shop.bladeTitle || shop.name.split(' ')[0], 256, 108);

  ctx.shadowBlur = 4;
  ctx.fillStyle = shop.subHex;
  ctx.font = `600 26px ${FONT_SANS}`;
  ctx.fillText(shop.bladeSub || 'DTLA', 256, 174);
  ctx.shadowBlur = 0;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Generates a woven canvas striped awning texture (512x256).
 */
function createAwningTexture(colA, colB) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const stripes = 12;
  const sw = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colA : colB;
    ctx.fillRect(i * sw, 0, sw + 1, 256);
  }
  // Subtle woven fabric grain + underside shading near valance edge
  ctx.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < 256; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(0,0,0,0.18)');
  grad.addColorStop(0.75, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a rich, richly lit bespoke 1024x512 interior wall & shelving backdrop
 * tailored to each retail archetype (Roastery / Fashion Gallery / Bookstore / Bistro / NIO House).
 */
function createShopInteriorTexture(shop) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Warm ambient interior wall gradient
  const wallG = ctx.createLinearGradient(0, 0, 0, 512);
  wallG.addColorStop(0, shop.intTop);
  wallG.addColorStop(0.65, shop.intMid);
  wallG.addColorStop(1, shop.intBot);
  ctx.fillStyle = wallG;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft warm recessed architectural spotlight cones along the back wall!
  for (const sx of [170, 400, 630, 860]) {
    const spot = ctx.createRadialGradient(sx, 70, 12, sx, 220, 240);
    spot.addColorStop(0, shop.spotHex);
    spot.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, 1024, 512);
  }

  if (shop.type === 'coffee' || shop.type === 'matcha') {
    // Architectural slat wood / tile back wall + glowing menu board + espresso shelf bottles
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let x = 0; x < 1024; x += 28) ctx.fillRect(x, 0, 5, 360);

    // Floating illuminated menu board (center)
    ctx.fillStyle = '#181412';
    ctx.fillRect(280, 96, 464, 178);
    ctx.strokeStyle = '#d4b282';
    ctx.lineWidth = 4;
    ctx.strokeRect(286, 102, 452, 166);

    ctx.fillStyle = '#fde6bd';
    ctx.font = `600 28px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(shop.type === 'coffee' ? 'ESPRESSO · POUR OVER' : 'CEREMONIAL MATCHA', 316, 146);
    ctx.fillStyle = 'rgba(245, 232, 210, 0.72)';
    ctx.font = `400 21px ${FONT_SANS}`;
    ctx.fillText('Single Origin Latte ······· $6.50', 316, 188);
    ctx.fillText('Artisan Croissant ········· $5.75', 316, 222);
    ctx.fillText('Cold Brew Tonic ··········· $6.25', 316, 254);

    // Warm lit floating oak shelves with ceramic cups & coffee bags
    for (const sy of [145, 235]) {
      ctx.fillStyle = '#5c4028';
      ctx.fillRect(46, sy, 195, 12);
      ctx.fillRect(784, sy, 195, 12);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#f5ede0' : '#c08552';
        ctx.fillRect(58 + i * 30, sy - 34, 18, 34);
        ctx.fillStyle = i % 2 === 0 ? '#d6a46c' : '#2e2621';
        ctx.fillRect(796 + i * 30, sy - 38, 20, 38);
      }
    }
  } else if (shop.type === 'books') {
    // Floor-to-ceiling warm walnut bookcases packed with colorful book spines!
    const bookColors = ['#b91c1c', '#1d4ed8', '#d97706', '#047857', '#e5e0d5', '#4b5563', '#7c2d12', '#a16207'];
    for (let row = 0; row < 5; row++) {
      const sy = 96 + row * 72;
      ctx.fillStyle = '#3a2618';
      ctx.fillRect(30, sy, 964, 12);
      let bx = 42;
      let idx = row * 17;
      while (bx < 972) {
        const bw = 12 + ((idx * 7) % 14);
        const bh = 42 + ((idx * 11) % 20);
        ctx.fillStyle = bookColors[idx % bookColors.length];
        ctx.fillRect(bx, sy - bh, bw - 2, bh);
        bx += bw + 1;
        idx++;
      }
    }
  } else if (shop.type === 'boutique' || shop.type === 'gallery') {
    // Sculptural arched luxury gallery niches + warm LED architectural cove lighting!
    for (const ax of [190, 512, 834]) {
      ctx.fillStyle = 'rgba(255, 236, 205, 0.16)';
      ctx.beginPath();
      ctx.arc(ax, 180, 96, Math.PI, 0);
      ctx.lineTo(ax + 96, 420);
      ctx.lineTo(ax - 96, 420);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(236, 212, 176, 0.42)';
      ctx.lineWidth = 3;
      ctx.stroke();

      // Framed luxury artwork / backlit poster inside niche
      ctx.fillStyle = shop.type === 'gallery' ? '#1c2432' : '#2a221d';
      ctx.fillRect(ax - 54, 150, 108, 150);
      ctx.fillStyle = shop.type === 'gallery' ? '#ecd4b0' : '#f3d5a5';
      ctx.beginPath(); ctx.arc(ax, 222, 32, 0, Math.PI * 2); ctx.fill();
    }
    if (shop.type === 'gallery') {
      ctx.fillStyle = 'rgba(255, 245, 225, 0.85)';
      ctx.font = `300 42px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText('LOS ANGELES · DESIGN', 512, 92);
    }
  } else {
    // Upscale DTLA Bistro / Wine Bar: glowing backlit amber bottle shelving + framed botanical art
    ctx.fillStyle = 'rgba(255, 194, 105, 0.18)';
    ctx.fillRect(190, 90, 644, 240);
    for (const sy of [160, 235, 310]) {
      ctx.fillStyle = '#3d281c';
      ctx.fillRect(196, sy, 632, 10);
      for (let bx = 216; bx < 810; bx += 26) {
        ctx.fillStyle = (bx % 52 === 0) ? '#15803d' : '#b45309';
        ctx.fillRect(bx, sy - 46, 13, 46);
        ctx.fillRect(bx + 4, sy - 60, 5, 16);
      }
    }
  }

  // Lower counter / bar wainscot band
  ctx.fillStyle = 'rgba(18, 15, 14, 0.72)';
  ctx.fillRect(0, 396, 1024, 116);
  ctx.fillStyle = 'rgba(236, 212, 176, 0.35)';
  ctx.fillRect(0, 396, 1024, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

/**
 * Generates an A-frame wooden sidewalk menu chalkboard texture.
 */
function createChalkboardTexture(title, line1, line2) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1b1d20';
  ctx.fillRect(0, 0, 256, 384);
  ctx.strokeStyle = '#c49a6c';
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 370);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a';
  ctx.font = `700 30px ${FONT_SANS}`;
  ctx.fillText(title, 128, 76);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(58, 104, 140, 2);

  ctx.fillStyle = '#f1f5f9';
  ctx.font = `500 22px ${FONT_SANS}`;
  ctx.fillText(line1, 128, 164);
  ctx.fillText(line2, 128, 212);

  ctx.fillStyle = '#86efac';
  ctx.font = `600 24px ${FONT_SANS}`;
  ctx.fillText('OPEN DAILY', 128, 302);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Curated Downtown Los Angeles (Figueroa St) Retail Storefront Archetypes.
 */
const DTLA_SHOPS = [
  {
    type: 'coffee',
    name: 'VERVE COFFEE',
    sub: 'ROASTERY · ESPRESSO BAR · DTLA',
    bladeTitle: 'VERVE',
    bladeSub: 'COFFEE',
    signBgTop: '#1a1512',
    signBgBot: '#100d0b',
    titleHex: '#fff5e4',
    subHex: '#d8b482',
    trimHex: '#c89f68',
    glowHex: '#ffba66',
    intTop: '#3e2918',
    intMid: '#6b4728',
    intBot: '#291b12',
    spotHex: 'rgba(255, 206, 134, 0.52)',
    frameHex: 0x1e1d1c,
    pierHex: 0x3a342e,
    awningA: '#2c221e',
    awningB: '#d8cbb8',
    hasPatio: true,
    serif: false,
  },
  {
    type: 'gallery',
    name: 'STUDIO 700',
    sub: 'ARCHITECTURE · DESIGN PAVILION',
    bladeTitle: 'STUDIO',
    bladeSub: '700 LA',
    signBgTop: '#141923',
    signBgBot: '#0b0f17',
    titleHex: '#f8fafc',
    subHex: '#ecd4b0',
    trimHex: '#ecd4b0',
    glowHex: '#38bdf8',
    intTop: '#2a3342',
    intMid: '#4c5460',
    intBot: '#1d222b',
    spotHex: 'rgba(255, 240, 215, 0.48)',
    frameHex: 0x26292f,
    pierHex: 0xbcb5a8,
    awningA: null,
    awningB: null,
    hasPatio: false,
    serif: false,
  },
  {
    type: 'bistro',
    name: 'OSTERIA 7TH',
    sub: 'WOOD-FIRED BISTRO · NATURAL WINE',
    bladeTitle: 'BISTRO',
    bladeSub: 'WINE BAR',
    signBgTop: '#1f1215',
    signBgBot: '#120a0c',
    titleHex: '#fde8c8',
    subHex: '#e59a72',
    trimHex: '#c47b54',
    glowHex: '#ff944d',
    intTop: '#3b1e16',
    intMid: '#6e3a22',
    intBot: '#21110d',
    spotHex: 'rgba(255, 182, 102, 0.56)',
    frameHex: 0x211b19,
    pierHex: 0x453a35,
    awningA: '#5c1f24',
    awningB: '#211819',
    hasPatio: true,
    serif: true,
  },
  {
    type: 'boutique',
    name: 'ATELIER FIG',
    sub: 'DESIGN OBJECTS · CONTEMPORARY',
    bladeTitle: 'ATELIER',
    bladeSub: 'GALLERY',
    signBgTop: '#16181c',
    signBgBot: '#0d0f12',
    titleHex: '#ffffff',
    subHex: '#cbd5e1',
    trimHex: '#d4c3a3',
    glowHex: '#ffe5bd',
    intTop: '#36332f',
    intMid: '#686055',
    intBot: '#25221f',
    spotHex: 'rgba(255, 238, 210, 0.54)',
    frameHex: 0x242220,
    pierHex: 0x9c9284,
    awningA: null,
    awningB: null,
    hasPatio: false,
    serif: true,
  },
  {
    type: 'books',
    name: 'KINFOLK BOOKS',
    sub: 'INDEPENDENT BOOKSHOP · VINYL',
    bladeTitle: 'BOOKS',
    bladeSub: '& VINYL',
    signBgTop: '#12211c',
    signBgBot: '#0b1512',
    titleHex: '#f7ead4',
    subHex: '#a7d7b8',
    trimHex: '#c9a96e',
    glowHex: '#ffd285',
    intTop: '#3b2b1d',
    intMid: '#5c4128',
    intBot: '#241810',
    spotHex: 'rgba(255, 212, 138, 0.52)',
    frameHex: 0x162b23,
    pierHex: 0x2f3b35,
    awningA: '#17382b',
    awningB: '#e8dfcf',
    hasPatio: false,
    serif: true,
  },
  {
    type: 'matcha',
    name: 'MARU MATCHA',
    sub: 'TEA HOUSE · ARTISAN PASTRY',
    bladeTitle: 'MARU',
    bladeSub: 'TEA BAR',
    signBgTop: '#1c1b18',
    signBgBot: '#12110e',
    titleHex: '#faf6ee',
    subHex: '#b8d4a8',
    trimHex: '#b89f74',
    glowHex: '#fff0d4',
    intTop: '#4a4338',
    intMid: '#7c705e',
    intBot: '#302b24',
    spotHex: 'rgba(255, 245, 224, 0.50)',
    frameHex: 0x3b3228,
    pierHex: 0xc2b7a5,
    awningA: '#d4cab8',
    awningB: '#4a443c',
    hasPatio: true,
    serif: false,
  },
];

/**
 * Builds a single sidewalk Parisian Café Bistro Table + 2 Chairs set.
 */
function createBistroSet(ironMat, marbleMat, woodMat) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 14), ironMat);
  base.position.y = 0.02;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.72, 10), ironMat);
  stem.position.y = 0.38;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.035, 18), marbleMat);
  top.position.y = 0.75;
  top.castShadow = true;
  top.receiveShadow = true;

  // Tiny ceramic espresso cup & saucer on table!
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.06, 10), marbleMat);
  cup.position.set(0.10, 0.795, 0.05);
  g.add(base, stem, top, cup);

  for (const s of [-1, 1]) {
    const ch = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.19, 0.035, 14), woodMat);
    seat.position.y = 0.45;
    seat.castShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.035), woodMat);
    back.position.set(0, 0.68, -0.17);
    back.castShadow = true;
    for (const [lx, lz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.45, 6), ironMat);
      leg.position.set(lx, 0.225, lz);
      ch.add(leg);
    }
    ch.add(seat, back);
    ch.position.set(0, 0, s * 0.56);
    ch.rotation.y = s > 0 ? Math.PI : 0;
    g.add(ch);
  }
  return g;
}

/**
 * Builds a sleek architectural potted olive/ficus shrub planter for shop entrances.
 */
function createBoutiquePlanter(potMat, foliageMat) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.54, 16), potMat);
  pot.position.y = 0.27;
  pot.castShadow = true;
  pot.receiveShadow = true;
  g.add(pot);

  const offsets = [
    [0, 0.74, 0, 0.30],
    [-0.14, 0.66, 0.10, 0.22],
    [0.14, 0.68, -0.10, 0.22],
    [0, 0.96, 0, 0.21],
  ];
  for (const [ox, oy, oz, r] of offsets) {
    const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), foliageMat);
    leaf.position.set(ox, oy, oz);
    leaf.castShadow = true;
    g.add(leaf);
  }
  return g;
}

/**
 * Builds a richly detailed, truly 3D-recessed DTLA Retail Storefront Row along the ground floor
 * of a street building, replacing flat single-plane lobbies with authentic multi-shop retail!
 *
 * Local coordinate convention before rotation:
 *   - Storefront faces +Z (outward onto the sidewalk)
 *   - Width spans [-shopW/2, +shopW/2] along X
 *   - Ground is y = 0 (mounted at sidewalk y = 0.16)
 */
export function buildStorefrontRowForBuilding(building, startShopIdx, emissiveSignMats) {
  const rowGroup = new THREE.Group();
  const dir = building.x < 0 ? 1 : -1; // +1 for left buildings (facing +X), -1 for right buildings (facing -X)
  const faceX = building.x + dir * (building.w / 2);

  // Position row flush on the building's street-facing facade, rotated so local +Z points to the street!
  rowGroup.position.set(faceX, 0.16, building.z);
  rowGroup.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;

  // Shared refined hardware materials
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8b982, roughness: 0.24, metalness: 0.92 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.42, metalness: 0.82 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.28, metalness: 0.05 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.65, metalness: 0.04 });
  const potMat = new THREE.MeshStandardMaterial({ color: 0x2f333a, roughness: 0.72, metalness: 0.12 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x355c2e, roughness: 0.80 });
  const pendantMat = new THREE.MeshStandardMaterial({
    color: 0xfff5dc,
    emissive: 0xffc675,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const soffitLedMat = new THREE.MeshStandardMaterial({
    color: 0xfff1d6,
    emissive: 0xffc878,
    emissiveIntensity: 1.7,
  });

  // Subdivide building frontage into 2 or 3 bespoke retail shops
  const usableW = building.d - 1.0;
  const shopCount = building.d >= 22 ? 3 : 2;
  const shopW = usableW / shopCount;
  const shopH = 4.35;
  const recessD = 0.88; // True 3D architectural shop window depth!

  for (let i = 0; i < shopCount; i++) {
    const shop = DTLA_SHOPS[(startShopIdx + i) % DTLA_SHOPS.length];
    const cx = -usableW * 0.5 + (i + 0.5) * shopW;
    const worldZ = building.z + (dir > 0 ? -cx : cx);
    const nearCrosswalk = Math.abs(worldZ) < 4.8;

    const unit = new THREE.Group();
    unit.position.set(cx, 0, 0);
    rowGroup.add(unit);

    const frameMat = new THREE.MeshStandardMaterial({ color: shop.frameHex, roughness: 0.38, metalness: 0.72 });
    const pierMat = new THREE.MeshStandardMaterial({ color: shop.pierHex, roughness: 0.66, metalness: 0.16 });

    // 1. Recessed 3D Interior Room Box (Warm illuminated shop wall + ceiling + floor + 3D props!)
    const intTex = createShopInteriorTexture(shop);
    const intBackMat = new THREE.MeshStandardMaterial({
      map: intTex,
      emissiveMap: intTex,
      emissive: new THREE.Color(0xffe6c4),
      emissiveIntensity: 0.85,
      roughness: 0.78,
    });
    emissiveSignMats.push(intBackMat);

    // Push back wall slightly into facade (+0.12) while framing projects forward (+1.00) so NO Z-fighting with building wall!
    const zBack = 0.08;
    const zGlass = zBack + recessD; // +0.96m proud architectural storefront bay!
    const winW = shopW - 0.72;
    const winH = 2.95;

    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(winW + 0.1, winH + 0.2), intBackMat);
    backWall.position.set(0, 0.58 + winH * 0.5, zBack);
    unit.add(backWall);

    // Interior ceiling & warm wood floor inside the 3D showcase recess
    const intCeil = new THREE.Mesh(
      new THREE.PlaneGeometry(winW + 0.1, recessD + 0.05),
      new THREE.MeshStandardMaterial({ color: 0x261f1a, emissive: 0x5c3e22, emissiveIntensity: 0.35, roughness: 0.8 })
    );
    intCeil.rotation.x = Math.PI / 2;
    intCeil.position.set(0, 0.58 + winH, zBack + recessD * 0.5);
    unit.add(intCeil);

    const intFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(winW + 0.1, recessD + 0.05),
      new THREE.MeshStandardMaterial({ color: 0x3b3129, roughness: 0.45, metalness: 0.1 })
    );
    intFloor.rotation.x = -Math.PI / 2;
    intFloor.position.set(0, 0.58, zBack + recessD * 0.5);
    unit.add(intFloor);

    // Real 3D Hanging Glowing Globe Pendant Lamps inside the storefront window!
    const pendantCount = shopW > 7.5 ? 4 : 3;
    for (let p = 0; p < pendantCount; p++) {
      const px = -winW * 0.36 + (p / Math.max(1, pendantCount - 1)) * (winW * 0.72);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.58, 6), ironMat);
      cord.position.set(px, 0.58 + winH - 0.29, zBack + recessD * 0.48);
      const globe = new THREE.Mesh(new THREE.SphereGeometry(0.115, 14, 12), pendantMat);
      globe.position.set(px, 0.58 + winH - 0.62, zBack + recessD * 0.48);
      unit.add(cord, globe);
    }

    // Real 3D Interior Showcase Counter / Display Pedestals inside the window recess!
    if (shop.type === 'boutique' || shop.type === 'gallery') {
      for (const dx of [-winW * 0.24, winW * 0.24]) {
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 0.46), marbleMat);
        plinth.position.set(dx, 0.58 + 0.36, zBack + 0.40);
        const sculpture = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.42, 14), brassMat);
        sculpture.position.set(dx, 0.58 + 0.93, zBack + 0.40);
        unit.add(plinth, sculpture);
      }
    } else {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(winW * 0.66, 0.56, 0.42), woodMat);
      counter.position.set(-winW * 0.10, 0.58 + 0.28, zBack + 0.36);
      const counterTop = new THREE.Mesh(new THREE.BoxGeometry(winW * 0.68, 0.05, 0.46), marbleMat);
      counterTop.position.set(-winW * 0.10, 0.58 + 0.58, zBack + 0.36);
      unit.add(counter, counterTop);
    }

    // 2. Architectural Stone Piers & Bulkhead Knee-Wall framing the recess
    for (const side of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.56, shopH, recessD + 0.16), pierMat);
      pier.position.set(side * (shopW * 0.5 - 0.24), shopH * 0.5, (recessD + 0.16) * 0.5);
      pier.castShadow = true;
      pier.receiveShadow = true;
      unit.add(pier);
    }

    // Bulkhead knee-wall below the large display glass (leaves right-side doorway open to ground!)
    const doorW = 1.48;
    const doorX = shopW * 0.5 - 0.56 - doorW * 0.5;
    const bulkW = winW - doorW;
    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(bulkW, 0.58, recessD + 0.08), pierMat);
    bulkhead.position.set(-doorW * 0.5, 0.29, (recessD + 0.08) * 0.5);
    bulkhead.castShadow = true;
    bulkhead.receiveShadow = true;
    unit.add(bulkhead);

    // 3. Reflective Low-Iron Storefront Display Glass + Dark Steel Mullions + Double Entry Door!
    const dispGlass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), glassMat);
    dispGlass.position.set(0, 0.58 + winH * 0.5, zGlass);
    unit.add(dispGlass);

    // Horizontal transom bar + sill rail
    const transom = new THREE.Mesh(new THREE.BoxGeometry(winW, 0.075, 0.09), frameMat);
    transom.position.set(0, 0.58 + winH * 0.76, zGlass);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(bulkW, 0.06, 0.12), frameMat);
    sill.position.set(-doorW * 0.5, 0.59, zGlass);
    unit.add(transom, sill);

    // Vertical mullions dividing display glass into crisp bays
    const bayCount = shopW > 7.5 ? 3 : 2;
    for (let m = 0; m <= bayCount; m++) {
      const mx = -winW * 0.5 + (m / bayCount) * bulkW;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.065, winH, 0.09), frameMat);
      mullion.position.set(mx, 0.58 + winH * 0.5, zGlass);
      unit.add(mullion);
    }

    // Recessed Glass Entry Door Frame + Twin Brushed Brass Pull Handles!
    const doorH = 2.42;
    const doorTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.07, 0.09), frameMat);
    doorTop.position.set(doorX, doorH, zGlass - 0.14);
    const doorSplit = new THREE.Mesh(new THREE.BoxGeometry(0.055, doorH, 0.07), frameMat);
    doorSplit.position.set(doorX, doorH * 0.5, zGlass - 0.14);
    const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(doorW - 0.1, doorH - 0.1), glassMat);
    doorGlass.position.set(doorX, doorH * 0.5, zGlass - 0.14);
    unit.add(doorTop, doorSplit, doorGlass);

    for (const hs of [-1, 1]) {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.62, 10), brassMat);
      handle.position.set(doorX + hs * 0.08, 1.12, zGlass - 0.06);
      unit.add(handle);
    }

    // 4. Sculpted Fascia Header Beam + Illuminated Brand Signboard + Recessed Soffit LEDs!
    const fasciaH = 0.86;
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(shopW - 0.06, fasciaH, recessD + 0.24), frameMat);
    fascia.position.set(0, shopH - fasciaH * 0.5, (recessD + 0.24) * 0.5);
    fascia.castShadow = true;
    unit.add(fascia);

    const signTex = createFasciaSignTexture(shop);
    const signMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissiveMap: signTex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.72,
      roughness: 0.28,
      metalness: 0.15,
    });
    emissiveSignMats.push(signMat);

    const signW = Math.min(shopW - 0.9, 4.4);
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(signW, 0.74), signMat);
    signMesh.position.set(0, shopH - fasciaH * 0.5, recessD + 0.26);
    unit.add(signMesh);

    // Warm recessed soffit downlight strip under the storefront canopy!
    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(winW * 0.9, 0.025, 0.06), soffitLedMat);
    ledBar.position.set(0, shopH - fasciaH - 0.01, zGlass + 0.06);
    unit.add(ledBar);

    // 5. 3D Sloped Fabric Awning OR Modern Cantilevered Bronze Canopy
    if (shop.awningA) {
      const awningTex = createAwningTexture(shop.awningA, shop.awningB);
      const awningMat = new THREE.MeshStandardMaterial({
        map: awningTex,
        roughness: 0.92,
        metalness: 0.02,
        side: THREE.DoubleSide,
      });
      const awnW = winW + 0.15;
      const slopePlane = new THREE.Mesh(new THREE.PlaneGeometry(awnW, 1.18), awningMat);
      slopePlane.position.set(0, 3.24, zGlass + 0.48);
      slopePlane.rotation.x = -Math.PI * 0.32;
      slopePlane.castShadow = true;
      unit.add(slopePlane);

      // Front hanging awning valance
      const valance = new THREE.Mesh(new THREE.BoxGeometry(awnW, 0.22, 0.03), awningMat);
      valance.position.set(0, 2.84, zGlass + 0.96);
      valance.castShadow = true;
      unit.add(valance);

      // Steel awning side arms
      for (const sx of [-awnW * 0.46, awnW * 0.46]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.96), ironMat);
        arm.position.set(sx, 2.94, zGlass + 0.48);
        unit.add(arm);
      }
    } else {
      // Modern flagship cantilevered architectural canopy with brass lip
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.35, 0.12, 1.15), frameMat);
      canopy.position.set(0, 3.46, zGlass + 0.52);
      canopy.castShadow = true;
      const lip = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.37, 0.03, 0.04), brassMat);
      lip.position.set(0, 3.46, zGlass + 1.10);
      unit.add(canopy, lip);
    }

    // 6. Perpendicular Hanging Projecting Blade Sign (HIGH IMPACT down Figueroa St from cockpit view!)
    if (i === 0 || i === shopCount - 1) {
      const bladeTex = createBladeSignTexture(shop);
      const bladeMat = new THREE.MeshStandardMaterial({
        map: bladeTex,
        emissiveMap: bladeTex,
        emissive: new THREE.Color(0xffffff),
        emissiveIntensity: 0.78,
        roughness: 0.25,
      });
      emissiveSignMats.push(bladeMat);

      const bladeGroup = new THREE.Group();
      const bx = i === 0 ? -shopW * 0.5 + 0.24 : shopW * 0.5 - 0.24;
      bladeGroup.position.set(bx, 3.68, zGlass + 0.16);

      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.12), ironMat);
      bracket.position.set(0, 0.30, 0.56);
      const bladeBox = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.92), ironMat);
      bladeBox.position.set(0, 0, 0.62);
      bladeBox.castShadow = true;

      // Double-sided illuminated faces (facing BOTH oncoming & receding traffic!)
      const faceL = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.44), bladeMat);
      faceL.rotation.y = -Math.PI / 2;
      faceL.position.set(-0.038, 0, 0.62);
      const faceR = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.44), bladeMat);
      faceR.rotation.y = Math.PI / 2;
      faceR.position.set(0.038, 0, 0.62);

      bladeGroup.add(bracket, bladeBox, faceL, faceR);
      unit.add(bladeGroup);
    }

    // 7. Sidewalk Life: Café Bistro Patios, Potted Entrance Trees & A-Frame Menu Chalkboards!
    // Tucked strictly within zGlass + 0.35 .. +1.55 (leaves wide sidewalk & crosswalk completely clear!)
    const planterL = createBoutiquePlanter(potMat, foliageMat);
    planterL.position.set(-shopW * 0.5 + 0.32, 0, zGlass + 0.42);
    unit.add(planterL);

    if (shop.hasPatio && !nearCrosswalk) {
      const table1 = createBistroSet(ironMat, marbleMat, woodMat);
      table1.position.set(-winW * 0.26, 0, zGlass + 1.08);
      unit.add(table1);

      if (shopW > 7.2) {
        const table2 = createBistroSet(ironMat, marbleMat, woodMat);
        table2.position.set(winW * 0.04, 0, zGlass + 1.08);
        unit.add(table2);
      }

      // Wooden sidewalk A-frame chalkboard menu beside door
      const chalkTex = createChalkboardTexture(
        shop.type === 'bistro' ? 'HAPPY HOUR' : 'FRESH BREW',
        shop.type === 'bistro' ? 'Natural Wines' : 'Single Origin',
        shop.type === 'bistro' ? 'Wood-Fired' : 'Artisan Pastry'
      );
      const chalkMat = new THREE.MeshStandardMaterial({ map: chalkTex, roughness: 0.8 });
      const aFrame = new THREE.Group();
      const boardA = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.88, 0.04), chalkMat);
      boardA.rotation.x = -0.18; boardA.position.set(0, 0.44, 0.08); boardA.castShadow = true;
      const boardB = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.88, 0.04), chalkMat);
      boardB.rotation.x = 0.18; boardB.position.set(0, 0.44, -0.08); boardB.castShadow = true;
      aFrame.add(boardA, boardB);
      aFrame.position.set(doorX - doorW * 0.65, 0, zGlass + 0.92);
      aFrame.rotation.y = 0.35;
      unit.add(aFrame);
    }
  }

  return rowGroup;
}
