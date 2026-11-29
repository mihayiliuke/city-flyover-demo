import * as THREE from 'three';

/**
 * Hand-Crafted Real Los Angeles Landmark Architecture along South Figueroa St
 * Blocks 2 through 8 (W 6th St -> Wilshire -> W 7th -> W 8th -> W 9th -> Olympic / L.A. LIVE -> Crypto.com Arena / Pico Blvd)
 * Directly grounded in real Mapillary street-level photographs of Downtown Los Angeles!
 */

export function createWorldUVBox(w, h, d, tileSize = 6.0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (ny > 0.5) uv.setXY(i, (x + w * 0.5) / tileSize, (z + d * 0.5) / tileSize);
    else if (nx > 0.5) uv.setXY(i, (z + d * 0.5) / tileSize, (y + h * 0.5) / tileSize);
    else uv.setXY(i, (x + w * 0.5) / tileSize, (y + h * 0.5) / tileSize);
  }
  uv.needsUpdate = true;
  return geo;
}

/**
 * Adds recessed street-level retail storefront facade + cantilevered architectural steel awning
 * + warm soffit lighting + dark sidewalk AO plinth to any building frontage along Figueroa St!
 */
function addStorefrontStrip({
  streetGroup, cx, side, zStart, zEnd, h = 4.6, matStore, matAwning, matDark, matWarm,
}) {
  const len = zEnd - zStart;
  const zMid = (zStart + zEnd) * 0.5;
  const xFace = cx + side * 14.3;

  const shop = new THREE.Mesh(createWorldUVBox(0.45, h, len, 10.5), matStore);
  shop.position.set(xFace, h * 0.5 + 0.30, zMid);
  shop.receiveShadow = true;
  streetGroup.add(shop);

  // Cantilevered steel storefront canopy overhanging the sidewalk by 2.1m!
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.24, len + 0.6), matAwning);
  canopy.position.set(xFace - side * 1.1, h + 0.28, zMid);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  streetGroup.add(canopy);

  // Subtle recessed warm soffit light dots under canopy
  for (let z = zStart + 3.5; z < zEnd - 2.0; z += 7.5) {
    const dot = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.65), matWarm);
    dot.rotation.x = Math.PI / 2;
    dot.position.set(xFace - side * 1.0, h + 0.14, z);
    streetGroup.add(dot);
  }

  // Sidewalk contact AO plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.26, len + 0.4), matDark);
  plinth.position.set(xFace - side * 0.14, 0.43, zMid);
  streetGroup.add(plinth);
}

/**
 * Builds an exhibition-grade Framed Architectural LED Billboard Screen:
 * - Matte charcoal steel bezel housing on all thin edges & back (ZERO stretched/garbled side textures!)
 * - Crisp emissive LED screen plane mounted ONLY on the intended facing side(s)
 * - Optional structural dark-steel support columns so freestanding plaza screens NEVER float in mid-air!
 */
function buildFramedLEDScreen({
  width, height, depth = 0.55, faceDir = 1, doubleSided = false,
  screenMat, frameMat, supportH = 0,
}) {
  const grp = new THREE.Group();
  // Dark architectural steel cabinet + subtle perimeter bezel
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(depth, height + 0.36, width + 0.36), frameMat);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  grp.add(cabinet);

  // Crisp LED Display Screen ONLY on the clean face (+X when faceDir > 0, -X when faceDir < 0)
  const addFace = (dir) => {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), screenMat);
    face.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    face.position.x = dir * (depth * 0.5 + 0.03);
    grp.add(face);
  };
  addFace(faceDir);
  if (doubleSided) addFace(-faceDir);

  // Structural steel pylon legs anchoring freestanding plaza jumbotrons cleanly to the ground!
  if (supportH > 0) {
    const colSpan = Math.max(1.8, width * 0.34);
    for (const cz of [-colSpan, colSpan]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, supportH, 10), frameMat);
      leg.position.set(0, -(height * 0.5 + supportH * 0.5), cz);
      leg.castShadow = true;
      grp.add(leg);
    }
  }
  return grp;
}

/**
 * Builds an iconic L.A. LIVE Open-Lattice Sculptural Steel Media Tower
 * holding stacked glowing full-color LED screens (exact match to ref_la_live_olympic.jpg left!)
 */
function buildLALiveMediaTrussTower(matSteel, matScreenA, matScreenB, matGlowBlue, matDarkFrame) {
  const grp = new THREE.Group();
  const h = 16.5;

  // 4 tapered steel corner chords + horizontal ring collars + diagonal cross-braces
  const pts = [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]];
  for (const [px, pz] of pts) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, h, 8), matSteel);
    leg.position.set(px, h * 0.5, pz);
    leg.castShadow = true;
    grp.add(leg);
  }
  for (let y = 2.0; y <= h; y += 2.8) {
    const ring = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 2.5), matSteel);
    ring.position.y = y;
    grp.add(ring);
  }
  // Crown light halo & top gantry ring
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.45, 1.2, 12, 1, true), matSteel);
  crown.position.y = h + 0.6;
  grp.add(crown);

  // Stacked glowing full-color LED jumbotron cubes facing Figueroa St (framed cleanly, ZERO rim texture stretch!)
  const scr1 = buildFramedLEDScreen({ width: 5.0, height: 3.4, depth: 0.45, faceDir: 1, screenMat: matScreenA, frameMat: matDarkFrame });
  scr1.position.set(1.35, 10.6, 0);
  const scr2 = buildFramedLEDScreen({ width: 4.2, height: 2.6, depth: 0.45, faceDir: 1, screenMat: matScreenB, frameMat: matDarkFrame });
  scr2.position.set(1.35, 6.2, 0);
  const ledTrim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 5.4), matGlowBlue);
  ledTrim.position.set(1.35, 12.6, 0);
  grp.add(scr1, scr2, ledTrim);
  return grp;
}

/**
 * Populates Blocks 2 -> 8 along the entire 1.49 km South Figueroa Street corridor:
 *   Block 1b (116..194m): City National Plaza Twin Charcoal Towers + 333 S Figueroa
 *   Block 2  (210..304m): Figueroa at Wilshire (Octagonal Crown Tower) + CHASE Tower + 600 Wilshire
 *   Block 3  (322..400m): Wilshire Grand Center (335m Sail Tower & Spire!) + 777 Tower
 *   Block 4  (418..602m): FIGat7th Open-Air Mall + 801 Figueroa + The Bloc / Whole Foods
 *   Block 5  (620..842m): 835 S Figueroa Louvered Parking Garage + Level / 888 Figueroa + South Park Apartments
 *   Block 6  (860..1018m): Metropolis Faceted Towers + Oceanwide Giant Curved LED Media Wall + Marriott
 *   Block 7  (1038..1200m): L.A. LIVE Complex + tom's urban + Ritz-Carlton 54F Tower + Open-Truss Media Towers + Circa LA Twin Curved LED Towers
 *   Block 8  (1222..1464m): CRYPTO.COM ARENA (Sweeping Curved Silver Roof + Blue Rotunda Atrium + Star Plaza) + Moxy/AC Hotel + LA Convention Center
 */
export function populateFigueroaCorridorLandmarks({
  routeCenterX,
  regArch,
  addCollider,
  streetGroup,
  mats,
  signs,
}) {
  const {
    matConcLight, matConcMed, matConcDark, matWtcFacade,
    matGraniteDark, matWhiteBand, matMirrorBlue, matEmeraldGlass,
    matTerracotta, matSilverMetal, matCharcoalMetal, matParkingGarage,
    matStoreWarm, matStoreCool, matDarkSteel, matGalvSteel, matWarmSoffit,
    matLedLaLive, matLedCirca, matLedArena, matGlowCyan, matGlowGold, matRedAccent,
  } = mats;

  // =========================================================================
  // BLOCK 1b (W 5th -> W 6th, lz = 118..194m): City National Plaza & 555 W 5th
  // =========================================================================
  {
    const cx = routeCenterX(156);
    // East: City National Plaza (Iconic Twin Dark Charcoal-Granite Miesian Skyscrapers + Travertine Plaza!)
    const cnPodium = new THREE.Mesh(createWorldUVBox(44, 8.5, 74, 8.0), matConcLight);
    cnPodium.position.set(cx + 36.5, 4.25, 156);
    regArch(cnPodium);

    const cnTowerA = new THREE.Mesh(createWorldUVBox(28, 128, 28, 14.5), matGraniteDark);
    cnTowerA.position.set(cx + 35, 8.5 + 64, 136);
    regArch(cnTowerA);
    const cnTowerB = new THREE.Mesh(createWorldUVBox(28, 128, 28, 14.5), matGraniteDark);
    cnTowerB.position.set(cx + 35, 8.5 + 64, 174);
    regArch(cnTowerB);
    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 122, zEnd: 190, matStore: matStoreCool, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx + 14.2, cx + 58, 119, 193);

    // West: 550 S Figueroa / Sunlit Travertine & Blue-Glass High-Rise (trimmed south edge to z=186 clear of W 6th St!)
    const w550Pod = new THREE.Mesh(createWorldUVBox(40, 10.0, 66, 7.5), matConcMed);
    w550Pod.position.set(cx - 34.5, 5.0, 153);
    regArch(w550Pod);
    const w550Tow = new THREE.Mesh(createWorldUVBox(30, 94, 46, 15.2), matWtcFacade);
    w550Tow.position.set(cx - 34, 10.0 + 47, 153);
    regArch(w550Tow);
    addStorefrontStrip({ streetGroup, cx, side: -1, zStart: 124, zEnd: 184, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx - 56, cx - 14.2, 120, 186);
  }

  // =========================================================================
  // BLOCK 2 (W 6th -> Wilshire Blvd, lz = 212..302m):
  //   Figueroa at Wilshire (601 S Figueroa Octagonal Crown) + CHASE Tower (ref_wilshire_7th.jpg!)
  // =========================================================================
  {
    const cx = routeCenterX(257);
    // East: 601 S Figueroa ("Figueroa at Wilshire") with CARVED DRIVE-IN PARKING GARAGE PORTAL (lz = 248..282, $10/hr · 64 spots!)
    // Split podium ground floor (0..5.4m) cleanly around the 34m garage entrance while upper podium (5.4..11.5m) & tower rise above!
    const fawPodN = new THREE.Mesh(createWorldUVBox(44, 11.5, 33, 8.0), matConcLight);
    fawPodN.position.set(cx + 36.5, 5.75, 231.5);
    regArch(fawPodN);
    const fawPodS = new THREE.Mesh(createWorldUVBox(44, 11.5, 17, 8.0), matConcLight);
    fawPodS.position.set(cx + 36.5, 5.75, 290.5);
    regArch(fawPodS);
    const fawPodTop = new THREE.Mesh(createWorldUVBox(44, 6.1, 34, 8.0), matConcLight);
    fawPodTop.position.set(cx + 36.5, 8.45, 265.0);
    regArch(fawPodTop);
    const fawPodBack = new THREE.Mesh(createWorldUVBox(14, 5.4, 34, 8.0), matConcLight);
    fawPodBack.position.set(cx + 51.5, 2.7, 265.0);
    regArch(fawPodBack);

    const fawTower = new THREE.Mesh(new THREE.CylinderGeometry(18.5, 19.2, 146, 8), matWhiteBand);
    fawTower.rotation.y = Math.PI / 8;
    fawTower.position.set(cx + 36, 11.5 + 73, 257);
    regArch(fawTower);

    // Iconic glowing chamfered crown ring atop Figueroa at Wilshire
    const fawCrown = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 18.2, 14, 8), matMirrorBlue);
    fawCrown.rotation.y = Math.PI / 8;
    fawCrown.position.set(cx + 36, 157.5 + 7, 257);
    regArch(fawCrown);
    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 218, zEnd: 247, matStore: matStoreCool, matAwning: matSilverMetal, matDark: matConcDark, matWarm: matWarmSoffit });
    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 283, zEnd: 296, matStore: matStoreCool, matAwning: matSilverMetal, matDark: matConcDark, matWarm: matWarmSoffit });
    // Split colliders cleanly around the open drive-in parking garage bay (x = cx+14.2..cx+44, z = 248..282)!
    addCollider(cx + 14.2, cx + 58, 215, 248);
    addCollider(cx + 14.2, cx + 58, 282, 299);
    addCollider(cx + 44.5, cx + 58, 248, 282);

    // West: CHASE Horizontal White-Band Office Tower (exact white horizontal-band CHASE tower in ref_wilshire_7th.jpg!)
    const chasePod = new THREE.Mesh(createWorldUVBox(42, 9.5, 82, 7.5), matConcLight);
    chasePod.position.set(cx - 35.5, 4.75, 257);
    regArch(chasePod);

    const chaseTower = new THREE.Mesh(createWorldUVBox(34, 78, 56, 15.0), matWhiteBand);
    chaseTower.position.set(cx - 34, 9.5 + 39, 257);
    regArch(chaseTower);
    // Authentic 3D protruding white precast horizontal ribbon bands on CHASE Tower (exact ref_wilshire_7th.jpg center!)
    for (let cy = 14.5; cy <= 84; cy += 5.5) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(34.8, 0.72, 56.8), matConcLight);
      band.position.set(cx - 34, cy, 257);
      streetGroup.add(band);
    }

    // Crisp "CHASE" rooftop brand fascia facing North/East toward approaching Figueroa traffic!
    const chaseSignMat = new THREE.MeshStandardMaterial({ map: signs.chaseSign, roughness: 0.32, metalness: 0.1 });
    const chaseSign = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.6), chaseSignMat);
    chaseSign.rotation.y = Math.PI;
    chaseSign.position.set(cx - 26, 83.5, 228.9);
    streetGroup.add(chaseSign);
    const chaseSignSide = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.6), chaseSignMat);
    chaseSignSide.rotation.y = Math.PI / 2;
    chaseSignSide.position.set(cx - 16.9, 83.5, 245);
    streetGroup.add(chaseSignSide);

    addStorefrontStrip({ streetGroup, cx, side: -1, zStart: 220, zEnd: 294, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx - 56, cx - 14.2, 216, 298);
  }

  // =========================================================================
  // BLOCK 3 (Wilshire Blvd -> W 7th St, lz = 322..400m):
  //   WILSHIRE GRAND CENTER (Tallest Building in California — Curved Mirror-Glass Sail + Spire!)
  //   & 777 Tower / Ernst & Young Plaza (ref_wilshire_7th.jpg!)
  // =========================================================================
  {
    const cx = routeCenterX(361);
    // East: WILSHIRE GRAND CENTER (900 Wilshire / 700 S Figueroa — AC Martin 73-story curved sail + glass waterfall + LED crown!)
    const wgPodium = new THREE.Mesh(createWorldUVBox(48, 16.0, 74, 8.5), matMirrorBlue);
    wgPodium.position.set(cx + 38.5, 8.0, 361);
    regArch(wgPodium, 'landmark');

    // True AC Martin sleek elliptical silver-blue curtain-wall glass sail slab (slim X, sweeping curved Z profile!)
    const wgShaftGeo = new THREE.CylinderGeometry(15.5, 17.5, 192, 32);
    wgShaftGeo.scale(1.0, 1.0, 1.78);
    const wgShaft = new THREE.Mesh(wgShaftGeo, matMirrorBlue);
    wgShaft.position.set(cx + 38, 16.0 + 96.0, 361);
    regArch(wgShaft, 'landmark');
    // Subtle brushed-aluminum vertical sail-spine ribs flanking the curved glass shaft!
    for (const fz of [-24, -12, 0, 12, 24]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 192, 0.55), matSilverMetal);
      fin.position.set(cx + 21.8, 112, 361 + fz);
      streetGroup.add(fin);
    }

    // Sculpted arched glass-enclosed sail crown + 5 programmable StandardVision LED light-canvas ribs + asymmetric white needle spire!
    const wgCrownGeo = new THREE.CylinderGeometry(9.5, 15.2, 28, 28);
    wgCrownGeo.scale(0.85, 1.0, 1.85);
    const wgCrownSail = new THREE.Mesh(wgCrownGeo, matSilverMetal);
    wgCrownSail.position.set(cx + 38, 218, 361);
    wgCrownSail.rotation.x = 0.16;
    regArch(wgCrownSail, 'landmark');
    const wgSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.15, 56, 12), matGalvSteel);
    wgSpire.position.set(cx + 38, 250, 351);
    regArch(wgSpire, 'landmark');
    for (let li = 0; li < 5; li++) {
      const by = 204 + li * 5.2;
      const wgBeacon = new THREE.Mesh(new THREE.BoxGeometry(11.5 - li * 0.9, 0.55, 44 - li * 3.5), li % 2 === 0 ? matGlowCyan : matWarmSoffit);
      wgBeacon.position.set(cx + 38, by, 361 - li * 1.1);
      wgBeacon.rotation.x = 0.16;
      streetGroup.add(wgBeacon);
    }
    // Signature Wilshire Grand multi-story "Glass Waterfall" diagonal steel-truss skylight canopy over Figueroa plaza!
    const wgCanopy = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.45, 62), matMirrorBlue);
    wgCanopy.position.set(cx + 15.2, 11.4, 361);
    wgCanopy.rotation.z = -0.14;
    streetGroup.add(wgCanopy);
    for (let kz = 334; kz <= 388; kz += 9) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.35, 0.38), matSilverMetal);
      rib.position.set(cx + 15.2, 11.2, kz);
      rib.rotation.z = -0.14;
      streetGroup.add(rib);
    }

    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 326, zEnd: 396, h: 5.2, matStore: matStoreCool, matAwning: matSilverMetal, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx + 14.2, cx + 62, 324, 398);

    // West: 777 Tower / Brookfield Plaza (sculpted white-aluminum & blue-glass tower + sunlit colonnade)
    const t777Pod = new THREE.Mesh(createWorldUVBox(44, 12.0, 74, 8.0), matConcLight);
    t777Pod.position.set(cx - 36.5, 6.0, 361);
    regArch(t777Pod);
    const t777Shaft = new THREE.Mesh(createWorldUVBox(34, 138, 48, 15.0), matWhiteBand);
    t777Shaft.position.set(cx - 36, 12.0 + 69, 361);
    regArch(t777Shaft);
    const t777Cap = new THREE.Mesh(createWorldUVBox(26, 10, 36, 8.0), matSilverMetal);
    t777Cap.position.set(cx - 36, 155, 361);
    regArch(t777Cap);
    addStorefrontStrip({ streetGroup, cx, side: -1, zStart: 326, zEnd: 396, h: 5.0, matStore: matStoreWarm, matAwning: matSilverMetal, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx - 58, cx - 14.2, 324, 398);
  }

  // =========================================================================
  // BLOCK 4 (W 7th St -> W 8th St, lz = 420..600m):
  //   FIGat7th Open-Air Shopping Mall + 801 S Figueroa Emerald Tower + The Bloc / Whole Foods
  // =========================================================================
  {
    // Sub-block 4A (lz = 420..506m): FIGat7th Open-Air Plaza (West) + 777/801 Tower (East)
    const cxA = routeCenterX(463);
    // West: FIGat7th Open-Air Terraced Retail Mall (strict open-air industrial-chic courtyard + exposed trusses + escalators!)
    // Split North & South wings around an inviting recessed open-air central courtyard promenade!
    const fig7WingN = new THREE.Mesh(createWorldUVBox(42, 15.0, 22, 8.0), matConcLight);
    fig7WingN.position.set(cxA - 36, 7.5, 445);
    regArch(fig7WingN, 'mall_dining');
    const fig7WingS = new THREE.Mesh(createWorldUVBox(42, 15.0, 22, 8.0), matConcLight);
    fig7WingS.position.set(cxA - 36, 7.5, 495);
    regArch(fig7WingS, 'mall_dining');
    const fig7Back = new THREE.Mesh(createWorldUVBox(26, 15.0, 28, 8.0), matConcMed);
    fig7Back.position.set(cxA - 44, 7.5, 470);
    regArch(fig7Back, 'mall_dining');
    // Open-air upper terrace pedestrian bridge & glass balustrades overlooking the courtyard!
    const fig7Bridge = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.65, 28), matSilverMetal);
    fig7Bridge.position.set(cxA - 22, 7.2, 470);
    const fig7GlassRail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.3, 28), matMirrorBlue);
    fig7GlassRail.position.set(cxA - 18.8, 8.15, 470);
    // Exposed diagonal open-air escalator truss connecting street promenade to upper retail deck!
    const fig7Esc = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 14.5), matGalvSteel);
    fig7Esc.position.set(cxA - 24, 3.8, 470);
    fig7Esc.rotation.x = 0.42;
    streetGroup.add(fig7Bridge, fig7GlassRail, fig7Esc);
    // Exposed galvanized roof truss beams spanning across the open-air courtyard + warm soffit lights!
    for (let tz = 456; tz <= 484; tz += 7) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(16, 0.42, 0.42), matGalvSteel);
      truss.position.set(cxA - 23, 14.4, tz);
      const glow = new THREE.Mesh(new THREE.BoxGeometry(14, 0.14, 0.18), matWarmSoffit);
      glow.position.set(cxA - 23, 14.1, tz);
      streetGroup.add(truss, glow);
    }

    // Iconic bold terracotta-orange sculptural sunshade louvers framing FIGat7th!
    for (let z = 440; z <= 500; z += 10.0) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(2.8, 11.4, 0.95), matTerracotta);
      fin.position.set(cxA - 15.2, 9.2, z);
      regArch(fin, 'mall_dining');
    }
    const fig7Canopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.55, 68), matTerracotta);
    fig7Canopy.position.set(cxA - 15.8, 14.9, 470);
    regArch(fig7Canopy, 'mall_dining');
    const fig7Sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 2.4, 12.2),
      new THREE.MeshStandardMaterial({ map: signs.fig7Sign, roughness: 0.35 })
    );
    fig7Sign.position.set(cxA - 14.0, 12.4, 444);
    // Iconic vibrant red TARGET tenant blade medallion on FIGat7th South wing!
    const targetDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.35, 24), matRedAccent);
    targetDisc.rotation.z = Math.PI / 2;
    targetDisc.position.set(cxA - 14.0, 11.6, 495);
    const targetRing = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.42, 24), matWarmSoffit);
    targetRing.rotation.z = Math.PI / 2;
    targetRing.position.set(cxA - 13.98, 11.6, 495);
    const targetCore = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.48, 24), matRedAccent);
    targetCore.rotation.z = Math.PI / 2;
    targetCore.position.set(cxA - 13.95, 11.6, 495);
    streetGroup.add(fig7Sign, targetDisc, targetRing, targetCore);
    addStorefrontStrip({ streetGroup, cx: cxA, side: -1, zStart: 436, zEnd: 504, h: 5.0, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxA - 56, cxA - 14.2, 434, 506);

    // East: 801 S Figueroa (Postmodern Stepped Limestone & Emerald Reflective Glass Skyscraper!)
    const f801Pod = new THREE.Mesh(createWorldUVBox(44, 10.5, 82, 7.5), matConcLight);
    f801Pod.position.set(cxA + 36.5, 5.25, 463);
    regArch(f801Pod);
    const f801Shaft = new THREE.Mesh(createWorldUVBox(32, 96, 52, 14.5), matEmeraldGlass);
    f801Shaft.position.set(cxA + 36, 10.5 + 48, 463);
    regArch(f801Shaft);
    const f801Crown = new THREE.Mesh(new THREE.CylinderGeometry(11, 15, 12, 8), matConcLight);
    f801Crown.position.set(cxA + 36, 112.5, 463);
    regArch(f801Crown);
    addStorefrontStrip({ streetGroup, cx: cxA, side: 1, zStart: 424, zEnd: 502, matStore: matStoreCool, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxA + 14.2, cxA + 58, 422, 504);

    // Sub-block 4B (lz = 512..598m): Contemporary Mixed-Use Urban Retail + Glass High-Rises
    const cxB = routeCenterX(555);
    const b4EastPod = new THREE.Mesh(createWorldUVBox(42, 12.0, 80, 8.0), matConcMed);
    b4EastPod.position.set(cxB + 35.5, 6.0, 555);
    regArch(b4EastPod, 'mall_dining');
    const b4EastTow = new THREE.Mesh(createWorldUVBox(32, 78, 52, 14.5), matMirrorBlue);
    b4EastTow.position.set(cxB + 35, 12.0 + 39, 555);
    regArch(b4EastTow, 'office');
    addStorefrontStrip({ streetGroup, cx: cxB, side: 1, zStart: 518, zEnd: 592, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxB + 14.2, cxB + 56, 515, 595);

    const b4WestPod = new THREE.Mesh(createWorldUVBox(40, 14.0, 80, 8.0), matTerracotta);
    b4WestPod.position.set(cxB - 34.5, 7.0, 555);
    regArch(b4WestPod, 'mall_dining');
    const b4WestTow = new THREE.Mesh(createWorldUVBox(30, 62, 48, 15.0), matWtcFacade);
    b4WestTow.position.set(cxB - 34, 14.0 + 31, 555);
    regArch(b4WestTow, 'office');
    addStorefrontStrip({ streetGroup, cx: cxB, side: -1, zStart: 518, zEnd: 592, matStore: matStoreCool, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxB - 55, cxB - 14.2, 515, 595);
  }

  // =========================================================================
  // BLOCK 5 (W 8th St -> W 9th St / James M Wood Blvd, lz = 622..840m):
  //   Directly reconstructed from ref_fig_8th.jpg!
  //   - West: 835 S Figueroa Multi-Story Louvered Concrete Parking Structure + Green Wayfinding Sign!
  //   - East: Warm Terracotta-Orange & White Balcony Residential Apartments + Level / 888 Figueroa!
  // =========================================================================
  {
    const cxA = routeCenterX(680);
    // West (exact match to ref_fig_8th.jpg right side!): Multi-story Louvered Concrete Parking Structure!
    const garage = new THREE.Mesh(createWorldUVBox(38, 22.0, 96, 12.0), matParkingGarage);
    garage.position.set(cxA - 33.5, 11.0, 680);
    regArch(garage, 'parking');
    const garageCap = new THREE.Mesh(createWorldUVBox(39, 1.1, 97, 8.0), matConcLight);
    garageCap.position.set(cxA - 33.5, 22.55, 680);
    regArch(garageCap, 'parking');
    // Iconic Green LA District Wayfinding Sign mounted cleanly along right sidewalk (ref_fig_8th.jpg!)
    const wfPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8), matGalvSteel);
    wfPole.position.set(cxA - 8.8, 2.5, 650);
    wfPole.castShadow = true;
    const wfSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 1.15, 0.05),
      new THREE.MeshStandardMaterial({ map: signs.wayfindingGreen, roughness: 0.35 })
    );
    wfSign.position.set(cxA - 9.4, 3.85, 650);
    streetGroup.add(wfPole, wfSign);
    addCollider(cxA - 52, cxA - 14.2, 632, 728);

    // East (exact match to ref_fig_8th.jpg left side!): Warm Ochre/Terracotta Balcony Mixed-Use Apartments
    const aptBase = new THREE.Mesh(createWorldUVBox(40, 26.0, 96, 11.0), matTerracotta);
    aptBase.position.set(cxA + 34.5, 13.0, 680);
    regArch(aptBase);
    // 3D protruding white concrete apartment balconies!
    for (let y = 7.5; y <= 23.0; y += 4.2) {
      for (let z = 642; z <= 718; z += 15.0) {
        const bal = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 8.5), matConcLight);
        bal.position.set(cxA + 14.2, y, z);
        bal.castShadow = true;
        streetGroup.add(bal);
      }
    }
    addStorefrontStrip({ streetGroup, cx: cxA, side: 1, zStart: 634, zEnd: 724, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxA + 14.2, cxA + 54, 632, 728);

    // Sub-block 5B: East 888 Figueroa trimmed south edge to z=802 (clear of diagonal W 9th St!),
    // West B5B trimmed north edge to z=778 (clear of West 8th Place!)
    const cxB = routeCenterX(772);
    const lvlPod = new THREE.Mesh(createWorldUVBox(42, 11.0, 60, 8.0), matConcLight);
    lvlPod.position.set(cxB + 35.5, 5.5, 772);
    regArch(lvlPod);
    const lvlTow = new THREE.Mesh(createWorldUVBox(32, 104, 46, 14.0), matMirrorBlue);
    lvlTow.position.set(cxB + 35, 11.0 + 52, 772);
    regArch(lvlTow);
    // Crisp horizontal white wrap-around architectural balcony slabs on 888 Figueroa!
    for (let y = 18; y <= 108; y += 12) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(34.2, 0.75, 48.2), matConcLight);
      slab.position.set(cxB + 35, y, 772);
      regArch(slab);
    }
    addStorefrontStrip({ streetGroup, cx: cxB, side: 1, zStart: 744, zEnd: 800, matStore: matStoreCool, matAwning: matSilverMetal, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxB + 14.2, cxB + 56, 742, 802);

    const cxBW = routeCenterX(806);
    const w8B = new THREE.Mesh(createWorldUVBox(38, 52, 56, 15.0), matWtcFacade);
    w8B.position.set(cxBW - 33.5, 26, 806);
    regArch(w8B);
    addStorefrontStrip({ streetGroup, cx: cxBW, side: -1, zStart: 780, zEnd: 832, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxBW - 52, cxBW - 14.2, 778, 834);
  }

  // =========================================================================
  // BLOCK 6 (W 9th St / James M Wood -> W Olympic Blvd):
  //   Metropolis Downtown LA Faceted Glass Towers (East, z=868..1004 clear of W Olympic!)
  //   & Oceanwide Giant Curved LED Wall (West, z=882..1010 clear of JMW!)
  // =========================================================================
  {
    const cx = routeCenterX(936);
    // East: Metropolis & Hotel Indigo — Twin Sculptural Faceted Blue-Silver Glass Skyscrapers!
    const metPod = new THREE.Mesh(createWorldUVBox(44, 13.0, 136, 8.5), matSilverMetal);
    metPod.position.set(cx + 36.5, 6.5, 936);
    regArch(metPod);

    const metT1 = new THREE.Mesh(createWorldUVBox(30, 136, 42, 14.5), matMirrorBlue);
    metT1.position.set(cx + 36, 13.0 + 68, 900);
    regArch(metT1);
    const metT2 = new THREE.Mesh(createWorldUVBox(30, 118, 42, 14.5), matMirrorBlue);
    metT2.position.set(cx + 36, 13.0 + 59, 972);
    regArch(metT2);
    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 872, zEnd: 1002, h: 5.0, matStore: matStoreCool, matAwning: matSilverMetal, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx + 14.2, cx + 58, 868, 1004);

    // West: Oceanwide Plaza with CARVED DRIVE-IN UNDERGROUND GARAGE PORTAL (lz = 910..944, $26/hr · 32 spots!)
    const owPodN = new THREE.Mesh(createWorldUVBox(42, 19.0, 28, 8.5), matCharcoalMetal);
    owPodN.position.set(cx - 35.5, 9.5, 896);
    regArch(owPodN, 'mall_dining');
    const owPodS = new THREE.Mesh(createWorldUVBox(42, 19.0, 67, 8.5), matCharcoalMetal);
    owPodS.position.set(cx - 35.5, 9.5, 977.5);
    regArch(owPodS, 'mall_dining');
    const owPodTop = new THREE.Mesh(createWorldUVBox(42, 13.6, 34, 8.5), matCharcoalMetal);
    owPodTop.position.set(cx - 35.5, 12.2, 927);
    regArch(owPodTop, 'mall_dining');
    const owPodBack = new THREE.Mesh(createWorldUVBox(12, 5.4, 34, 8.5), matCharcoalMetal);
    owPodBack.position.set(cx - 50.5, 2.7, 927);
    regArch(owPodBack, 'mall_dining');

    const owTow1 = new THREE.Mesh(createWorldUVBox(30, 126, 42, 14.5), matMirrorBlue);
    owTow1.position.set(cx - 36, 19.0 + 63, 916);
    regArch(owTow1);
    const owTow2 = new THREE.Mesh(createWorldUVBox(30, 102, 44, 15.0), matWtcFacade);
    owTow2.position.set(cx - 36, 19.0 + 51, 978);
    regArch(owTow2);

    // Giant Glowing Panoramic LED Media Ribbon wrapping the Figueroa podium (framed cleanly, ZERO rim stretch!)
    const owLed = buildFramedLEDScreen({ width: 42, height: 7.4, depth: 0.45, faceDir: 1, screenMat: matLedCirca, frameMat: matDarkSteel });
    owLed.position.set(cx - 14.3, 13.2, 982);
    streetGroup.add(owLed);
    addStorefrontStrip({ streetGroup, cx, side: -1, zStart: 886, zEnd: 909, h: 5.0, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addStorefrontStrip({ streetGroup, cx, side: -1, zStart: 945, zEnd: 1006, h: 5.0, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    // Split colliders cleanly around Oceanwide Garage drive-in bay (z = 910..944)!
    addCollider(cx - 56, cx - 14.2, 882, 910);
    addCollider(cx - 56, cx - 14.2, 944, 1011);
    addCollider(cx - 56, cx - 44.5, 910, 944);
  }

  // =========================================================================
  // BLOCK 7 (W Olympic Blvd -> W 11th St / Chick Hearn Ct, lz = 1042..1198m):
  //   L.A. LIVE ENTERTAINMENT COMPLEX (West — EXACT 1:1 from ref_la_live_olympic.jpg!)
  //   & CIRCA LA TWIN CURVED LED GLASS TOWERS (East)!
  // =========================================================================
  {
    const cx = routeCenterX(1120);

    // --- WEST SIDE: L.A. LIVE COMPLEX (north edge trimmed to z=1064 cleanly clear of diagonal W Olympic Blvd!) ---
    const laLiveMain = new THREE.Mesh(createWorldUVBox(44, 21.0, 128, 7.5), matCharcoalMetal);
    laLiveMain.position.set(cx - 36.5, 10.5, 1128);
    regArch(laLiveMain, 'mall_dining');

    // Brushed silver upper curved crown fascia wrapping L.A. LIVE (exact light-silver band at top in ref_la_live_olympic.jpg!)
    const laLiveCrown = new THREE.Mesh(createWorldUVBox(45.2, 4.4, 130, 7.0), matSilverMetal);
    laLiveCrown.position.set(cx - 36.2, 19.2, 1128);
    regArch(laLiveCrown, 'mall_dining');

    // Sweeping rounded corner drum at Olympic & Figueroa with fluted silver architectural louver bands (exact ref_la_live_olympic.jpg!)
    const laLiveCornerDrum = new THREE.Mesh(new THREE.CylinderGeometry(12.5, 12.5, 21.4, 24, 1, false, 0, Math.PI * 0.5), matSilverMetal);
    laLiveCornerDrum.position.set(cx - 26.8, 10.7, 1076);
    regArch(laLiveCornerDrum, 'mall_dining');
    for (const ry of [6.5, 10.5, 14.5, 18.2]) {
      const drumBand = new THREE.Mesh(new THREE.CylinderGeometry(12.75, 12.75, 0.36, 24, 1, true, 0, Math.PI * 0.5), matDarkSteel);
      drumBand.position.set(cx - 26.8, ry, 1076);
      streetGroup.add(drumBand);
    }
    // Crisp horizontal silver reveal trim stripes across L.A. LIVE charcoal facade (exact ref_la_live_olympic.jpg!)
    for (const sy of [7.2, 12.8, 16.8]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.34, 126), matSilverMetal);
      strip.position.set(cx - 14.35, sy, 1128);
      streetGroup.add(strip);
    }

    // Cantilevered rectangular glass window-box jutting from the dark charcoal wall (exact ref_la_live_olympic.jpg right!)
    const laLiveGlassBox = new THREE.Mesh(createWorldUVBox(3.4, 8.6, 18.0, 6.0), matMirrorBlue);
    laLiveGlassBox.position.set(cx - 14.5, 11.4, 1080);
    regArch(laLiveGlassBox, 'mall_dining');
    const laLiveGlassFrame = new THREE.Mesh(createWorldUVBox(3.7, 9.2, 18.8, 6.0), matSilverMetal);
    laLiveGlassFrame.position.set(cx - 14.8, 11.4, 1080);
    regArch(laLiveGlassFrame, 'mall_dining');

    // Giant Glowing Vertical L.A. LIVE Digital LED Jumbotrons mounted cleanly on the Figueroa facade!
    const laLiveJumbotron = buildFramedLEDScreen({ width: 16.0, height: 8.8, depth: 0.55, faceDir: 1, screenMat: matLedLaLive, frameMat: matDarkSteel });
    laLiveJumbotron.position.set(cx - 14.2, 12.2, 1110);
    streetGroup.add(laLiveJumbotron);
    const laLiveJumbotron2 = buildFramedLEDScreen({ width: 14.5, height: 8.2, depth: 0.55, faceDir: 1, screenMat: matLedArena, frameMat: matDarkSteel });
    laLiveJumbotron2.position.set(cx - 14.2, 12.0, 1152);
    streetGroup.add(laLiveJumbotron2);

    // Illuminated "tom's urban" architectural fascia sign right over the continuous dark steel awning!
    const tomsSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 1.55),
      new THREE.MeshBasicMaterial({ map: signs.tomsUrbanSign, transparent: true, alphaTest: 0.08 })
    );
    tomsSign.rotation.y = Math.PI / 2;
    tomsSign.position.set(cx - 14.1, 6.4, 1072);
    streetGroup.add(tomsSign);

    // Iconic 54-Story THE RITZ-CARLTON / JW MARRIOTT Faceted Blue-Silver Glass Skyscraper rising behind L.A. LIVE!
    const ritzTower = new THREE.Mesh(createWorldUVBox(32, 162, 48, 15.0), matMirrorBlue);
    ritzTower.position.set(cx - 46, 21.0 + 81, 1102);
    regArch(ritzTower);
    const ritzOvalCrown = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 11.5, 4.5, 24), matSilverMetal);
    ritzOvalCrown.position.set(cx - 46, 185, 1102);
    regArch(ritzOvalCrown);
    const ritzWordmark = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 3.0),
      new THREE.MeshBasicMaterial({ map: signs.ritzSign, transparent: true, alphaTest: 0.08 })
    );
    ritzWordmark.rotation.y = Math.PI / 2;
    ritzWordmark.position.set(cx - 29.8, 174, 1102);
    streetGroup.add(ritzWordmark);

    // Iconic L.A. LIVE Open-Lattice Steel Sculptural LED Media Truss Towers flanking W 11th St plaza!
    const truss1 = buildLALiveMediaTrussTower(matGalvSteel, matLedLaLive, matLedArena, matGlowCyan, matDarkSteel);
    truss1.position.set(cx - 12.6, 0.30, 1184);
    streetGroup.add(truss1);
    const truss2 = buildLALiveMediaTrussTower(matGalvSteel, matLedCirca, matLedLaLive, matGlowCyan, matDarkSteel);
    truss2.position.set(cx - 12.6, 0.30, 1128);
    streetGroup.add(truss2);

    addStorefrontStrip({ streetGroup, cx, side: -1, zStart: 1066, zEnd: 1188, h: 4.8, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx - 62, cx - 14.2, 1064, 1192);

    // --- EAST SIDE: CIRCA LA with 2 CARVED DRIVE-IN GARAGE PORTALS (North Olympic Lot FULL z=1054..1078 + South L.A. LIVE Garage z=1130..1164!) ---
    const circaPodMid = new THREE.Mesh(createWorldUVBox(46, 18.0, 52, 8.5), matSilverMetal);
    circaPodMid.position.set(cx + 37.5, 9.0, 1104);
    regArch(circaPodMid, 'mall_dining');
    const circaPodS = new THREE.Mesh(createWorldUVBox(46, 18.0, 28, 8.5), matSilverMetal);
    circaPodS.position.set(cx + 37.5, 9.0, 1178);
    regArch(circaPodS, 'mall_dining');
    // Overhead silver podium bridges above BOTH carved drive-in garage portals!
    const circaTopN = new THREE.Mesh(createWorldUVBox(46, 12.6, 30, 8.5), matSilverMetal);
    circaTopN.position.set(cx + 37.5, 11.7, 1063);
    regArch(circaTopN, 'mall_dining');
    const circaTopS = new THREE.Mesh(createWorldUVBox(46, 12.6, 34, 8.5), matSilverMetal);
    circaTopS.position.set(cx + 37.5, 11.7, 1147);
    regArch(circaTopS, 'mall_dining');
    const circaBackS = new THREE.Mesh(createWorldUVBox(16, 5.4, 34, 8.5), matSilverMetal);
    circaBackS.position.set(cx + 52.5, 2.7, 1147);
    regArch(circaBackS, 'mall_dining');

    // Twin elliptical sweeping curved glass towers of Circa LA!
    const c1Geo = new THREE.CylinderGeometry(16, 16, 114, 28); c1Geo.scale(0.85, 1, 1.35);
    const circaT1 = new THREE.Mesh(c1Geo, matMirrorBlue);
    circaT1.position.set(cx + 36, 18.0 + 57, 1084);
    regArch(circaT1);

    const c2Geo = new THREE.CylinderGeometry(16, 16, 114, 28); c2Geo.scale(0.85, 1, 1.35);
    const circaT2 = new THREE.Mesh(c2Geo, matMirrorBlue);
    circaT2.position.set(cx + 36, 18.0 + 57, 1156);
    regArch(circaT2);

    // Massive glowing digital LED media screens wrapping Circa LA facing L.A. LIVE across Figueroa St!
    const circaLed1 = buildFramedLEDScreen({ width: 34, height: 8.4, depth: 0.55, faceDir: -1, screenMat: matLedCirca, frameMat: matDarkSteel });
    circaLed1.position.set(cx + 14.3, 12.2, 1088);
    const circaLed2 = buildFramedLEDScreen({ width: 34, height: 8.4, depth: 0.55, faceDir: -1, screenMat: matLedLaLive, frameMat: matDarkSteel });
    circaLed2.position.set(cx + 14.3, 12.2, 1154);
    streetGroup.add(circaLed1, circaLed2);

    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 1080, zEnd: 1129, h: 5.0, matStore: matStoreCool, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 1165, zEnd: 1188, h: 5.0, matStore: matStoreCool, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    // Split colliders cleanly around L.A. LIVE Garage drive-in bay (z = 1130..1164)!
    addCollider(cx + 14.2, cx + 62, 1048, 1130);
    addCollider(cx + 14.2, cx + 62, 1164, 1192);
    addCollider(cx + 44.5, cx + 62, 1130, 1164);
  }

  // =========================================================================
  // BLOCK 8 (W 11th St / Chick Hearn Ct -> W Pico Blvd, lz = 1226..1464m):
  //   DESTINATION: CRYPTO.COM ARENA (West — Sweeping Curved Silver Roof + Blue Glass Rotunda + Star Plaza!)
  //   & MOXY / AC HOTEL + LA CONVENTION CENTER CANOPY (East)!
  // =========================================================================
  {
    const cx = routeCenterX(1345);

    // --- WEST SIDE: CRYPTO.COM ARENA (Home of the Lakers — 100% SOLID 360° CLOSED NBBJ ARCHITECTURAL REPLICATION!) ---
    // Centered at (ax = cx - 72, az = 1345) with elliptical footprint 96m (X) x 124m (Z), leaving a grand Star Plaza apron clear of streetlamps!
    const ax = cx - 72;
    const az = 1345;
    const zScale = 1.26; // Elongated real NBA arena oval (rx = 48m, rz = 60.5m)

    // 1. Dark Granite Star Plaza Ground Apron bridging cleanly from South Figueroa sidewalk all the way under & around the arena!
    const starPlazaFloor = new THREE.Mesh(createWorldUVBox(118, 0.24, 152, 8.0), matConcDark);
    starPlazaFloor.position.set(cx - 73, 0.16, az);
    streetGroup.add(starPlazaFloor);

    // 2. 100% CLOSED 360° Lower Architectural Stone Concourse Plinth (0..8.5m — ZERO open/hollow back faces from ANY angle!)
    const arenaPlinthGeo = new THREE.CylinderGeometry(47.5, 49.0, 8.5, 40);
    arenaPlinthGeo.scale(1.0, 1.0, zScale);
    const arenaPlinth = new THREE.Mesh(arenaPlinthGeo, matConcDark);
    arenaPlinth.position.set(ax, 4.25, az);
    regArch(arenaPlinth, 'landmark');

    // 3. 100% CLOSED 360° Main Metallic Silver Stadium Bowl (8.5..26.5m — completely solid from North, South, East, West & Aerial!)
    const arenaBodyGeo = new THREE.CylinderGeometry(46.0, 48.2, 18.2, 40);
    arenaBodyGeo.scale(1.0, 1.0, zScale);
    const arenaBody = new THREE.Mesh(arenaBodyGeo, matSilverMetal);
    arenaBody.position.set(ax, 17.5, az);
    regArch(arenaBody, 'landmark');

    // 28 Vertical Exterior Structural Steel Rib Fins wrapping all 360° around the entire arena bowl!
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const rx = Math.sin(a) * 47.4;
      const rz = Math.cos(a) * 47.4 * zScale;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.85, 25.5, 1.45), matGalvSteel);
      fin.position.set(ax + rx, 13.5, az + rz);
      fin.rotation.y = a;
      streetGroup.add(fin);
    }

    // 4. Monumental Star Plaza Curved Blue-Tinted Structural Glass Rotunda Atrium
    //    Centered DEAD-ON +X (East facing South Figueroa St & North-East approaching drivers: theta = 0.08*PI .. 0.92*PI)!
    const atriumGeo = new THREE.CylinderGeometry(48.8, 49.6, 20.5, 36, 1, true, Math.PI * 0.08, Math.PI * 0.84);
    atriumGeo.scale(1.0, 1.0, zScale);
    const arenaAtrium = new THREE.Mesh(atriumGeo, matMirrorBlue);
    arenaAtrium.position.set(ax, 11.2, az);
    regArch(arenaAtrium, 'landmark');

    // Glowing warm interior concourse floor-slab bands shining through the curved glass Star Plaza rotunda!
    for (const fy of [6.5, 13.0, 19.5]) {
      const slabGeo = new THREE.CylinderGeometry(49.1, 49.1, 0.65, 32, 1, true, Math.PI * 0.10, Math.PI * 0.80);
      slabGeo.scale(1.0, 1.0, zScale);
      const slab = new THREE.Mesh(slabGeo, matWarmSoffit);
      slab.position.set(ax, fy, az);
      streetGroup.add(slab);
    }

    // 13 Tall Structural Silver Rotunda Columns + External Diagonal Steel X-Brace Trusses ringing Star Plaza (+X East curve!)
    for (let i = 0; i <= 12; i++) {
      const theta = Math.PI * (0.10 + (i / 12) * 0.80); // 18°..162° centered dead-on +X (East toward Figueroa St!)
      const colX = ax + Math.sin(theta) * 50.2;
      const colZ = az + Math.cos(theta) * 50.2 * zScale;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.56, 26.2, 10), matSilverMetal);
      col.position.set(colX, 13.1, colZ);
      regArch(col, 'landmark');
      if (i < 12) {
        const tMid = theta + (Math.PI * 0.80) / 24;
        const bx = ax + Math.sin(tMid) * 50.3;
        const bz = az + Math.cos(tMid) * 50.3 * zScale;
        for (const tilt of [-0.58, 0.58]) {
          const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 12.2, 6), matGalvSteel);
          brace.position.set(bx, 13.5, bz);
          brace.rotation.set(tilt, tMid, 0);
          streetGroup.add(brace);
        }
      }
    }

    // 5. ICONIC NBBJ TWO-TIER SWEEPING CANTILEVERED SILVER "WING" ROOF (100% CLOSED 360° ELLIPTICAL FLANGE!)
    //    Extends boldly outward over the Star Plaza glass atrium (+5.5m cantilever!) with zero hollow gaps!
    const roofWingGeo = new THREE.CylinderGeometry(54.5, 51.8, 3.2, 40);
    roofWingGeo.scale(1.0, 1.0, zScale);
    const roofWing = new THREE.Mesh(roofWingGeo, matSilverMetal);
    roofWing.position.set(ax + 2.2, 27.8, az);
    regArch(roofWing, 'landmark');

    const roofWingUpperGeo = new THREE.CylinderGeometry(48.5, 52.0, 2.6, 40);
    roofWingUpperGeo.scale(1.0, 1.0, zScale);
    const roofWingUpper = new THREE.Mesh(roofWingUpperGeo, matSilverMetal);
    roofWingUpper.position.set(ax + 1.0, 30.8, az);
    regArch(roofWingUpper, 'landmark');

    // Glowing Cyan & Lakers-Gold Perimeter Roof Halo + Curved Star Plaza Digital LED Concourse Media Ribbon (facing +X East!)
    const roofHaloGeo = new THREE.CylinderGeometry(54.9, 54.9, 0.78, 40, 1, true);
    roofHaloGeo.scale(1.0, 1.0, zScale);
    const roofHalo = new THREE.Mesh(roofHaloGeo, matGlowCyan);
    roofHalo.position.set(ax + 2.2, 26.6, az);
    const goldHaloGeo = new THREE.CylinderGeometry(54.95, 54.95, 0.45, 40, 1, true);
    goldHaloGeo.scale(1.0, 1.0, zScale);
    const goldHalo = new THREE.Mesh(goldHaloGeo, matGlowGold);
    goldHalo.position.set(ax + 2.2, 29.0, az);

    const mediaRibbonGeo = new THREE.CylinderGeometry(49.9, 49.9, 4.2, 32, 1, true, Math.PI * 0.16, Math.PI * 0.68);
    mediaRibbonGeo.scale(1.0, 1.0, zScale);
    const arenaMediaRibbon = new THREE.Mesh(mediaRibbonGeo, matLedArena);
    arenaMediaRibbon.position.set(ax, 18.2, az);
    streetGroup.add(roofHalo, goldHalo, arenaMediaRibbon);

    // 6. 100% CLOSED 360° Stepped Charcoal-Metallic Upper Arena Roof Dome + Tapered Crown Cap!
    const arenaDrumGeo = new THREE.CylinderGeometry(39.0, 46.5, 9.5, 36);
    arenaDrumGeo.scale(1.0, 1.0, zScale);
    const arenaDrum = new THREE.Mesh(arenaDrumGeo, matCharcoalMetal);
    arenaDrum.position.set(ax - 1.5, 36.2, az);
    regArch(arenaDrum, 'landmark');

    const arenaCrownCapGeo = new THREE.CylinderGeometry(28.0, 38.0, 3.6, 36);
    arenaCrownCapGeo.scale(1.0, 1.0, zScale);
    const arenaCrownCap = new THREE.Mesh(arenaCrownCapGeo, matSilverMetal);
    arenaCrownCap.position.set(ax - 1.5, 42.5, az);
    regArch(arenaCrownCap, 'landmark');

    // 7. Signature Glowing "crypto.com ARENA" Monumental Roof-Edge Fascia Signs
    //    Mounted BOTH on the North-East approaching curve (facing drivers coming from L.A. LIVE!) AND East Star Plaza center!
    const cryptoSignMat = new THREE.MeshBasicMaterial({ map: signs.cryptoArenaSign });
    const arenaSignEast = buildFramedLEDScreen({ width: 28.0, height: 4.0, depth: 0.75, faceDir: 1, screenMat: cryptoSignMat, frameMat: matDarkSteel });
    arenaSignEast.position.set(ax + 51.8, 23.6, az);
    const arenaSignNE = buildFramedLEDScreen({ width: 26.0, height: 3.8, depth: 0.75, faceDir: 1, screenMat: cryptoSignMat, frameMat: matDarkSteel });
    arenaSignNE.position.set(ax + 38.5, 23.8, az - 41.5);
    arenaSignNE.rotation.y = 0.68; // Angled straight toward approaching South Figueroa traffic!
    streetGroup.add(arenaSignEast, arenaSignNE);

    // Giant Game-Night Outdoor LED Marquee Pylons flanking Star Plaza (grounded on twin steel columns!)
    const arenaLedN = buildFramedLEDScreen({
      width: 14.0, height: 7.0, depth: 0.65, faceDir: 1, doubleSided: true,
      screenMat: matLedArena, frameMat: matDarkSteel, supportH: 7.4,
    });
    arenaLedN.position.set(cx - 17.5, 11.2, 1290);
    arenaLedN.rotation.y = 0.28;
    const arenaLedS = buildFramedLEDScreen({
      width: 14.0, height: 7.0, depth: 0.65, faceDir: 1, doubleSided: true,
      screenMat: matLedLaLive, frameMat: matDarkSteel, supportH: 7.4,
    });
    arenaLedS.position.set(cx - 17.5, 11.2, 1394);
    arenaLedS.rotation.y = -0.24;
    streetGroup.add(arenaLedN, arenaLedS);

    // Star Plaza illuminated sports-legend bronze statue plinths!
    for (const sz of [1316, 1335, 1355, 1374]) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.35, 1.45, 12), matConcDark);
      plinth.position.set(cx - 13.8, 1.02, sz);
      plinth.castShadow = true;
      const stat = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 2.35, 10), matGlowGold);
      stat.position.set(cx - 13.8, 2.9, sz);
      stat.castShadow = true;
      streetGroup.add(plinth, stat);
    }
    addCollider(cx - 95, cx - 14.2, 1265, 1418);

    // --- EAST SIDE: MOXY & AC HOTEL DOWNTOWN LA + LA CONVENTION CENTER SPACE-FRAME CANOPY ---
    const moxyPod = new THREE.Mesh(createWorldUVBox(44, 15.0, 98, 8.0), matTerracotta);
    moxyPod.position.set(cx + 36.5, 7.5, 1292);
    regArch(moxyPod, 'mall_dining');
    const moxyTower = new THREE.Mesh(createWorldUVBox(32, 118, 54, 14.5), matMirrorBlue);
    moxyTower.position.set(cx + 36, 15.0 + 59, 1292);
    regArch(moxyTower);
    // Framed LED billboard mounted cleanly flush on the Moxy podium wall behind streetlamps (ZERO pole clipping!)
    const moxySign = buildFramedLEDScreen({
      width: 24, height: 6.8, depth: 0.45, faceDir: -1,
      screenMat: matLedCirca, frameMat: matDarkSteel,
    });
    moxySign.position.set(cx + 14.3, 11.2, 1292);
    streetGroup.add(moxySign);
    addStorefrontStrip({ streetGroup, cx, side: 1, zStart: 1246, zEnd: 1338, h: 4.8, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cx + 14.2, cx + 60, 1243, 1341);

    // South-East Corner near Pico Blvd: Contemporary Glass & Steel Space-Frame Pavilion (trimmed south to z=1426 clear of W 12th St!)
    const picoPav = new THREE.Mesh(createWorldUVBox(42, 19.0, 68, 8.5), matSilverMetal);
    picoPav.position.set(cx + 36.0, 9.5, 1392);
    regArch(picoPav);
    const picoGlass = new THREE.Mesh(createWorldUVBox(1.5, 14.0, 60, 12.0), matMirrorBlue);
    picoGlass.position.set(cx + 14.6, 8.0, 1392);
    regArch(picoGlass);
    const picoAwning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 64), matRedAccent);
    picoAwning.position.set(cx + 13.4, 15.6, 1392);
    regArch(picoAwning);
    addCollider(cx + 14.2, cx + 58, 1358, 1426);
  }

  // =========================================================================
  // BLOCK 8B: REAL-PHOTO CRYPTO.COM ARENA SURROUNDINGS
  //   1. L.A. LIVE West Campus (Peacock Theater, Xbox Plaza, Regal Cinema / GRAMMY Museum, Courtyard/Residence Inn)
  //   2. Crypto.com Arena West Garage (Lot W) & Gilbert Lindsay Plaza
  //   3. LOS ANGELES CONVENTION CENTER (Pei Cobb Freed West Hall, Concourse Skybridge over Pico Blvd, & South Hall!)
  //   4. Dense South Park Skyline & Dining/Retail Corridor East of Figueroa (11th -> 12th -> Pico -> Venice!)
  // =========================================================================
  {
    // Helper: Pei Cobb Freed signature teal-emerald glass pyramidal pavilion (exact LA Convention Center silhouette!)
    const addConventionGlassPyramid = (px, pz, baseW = 36, baseH = 22, pyrH = 16) => {
      const glassCube = new THREE.Mesh(createWorldUVBox(baseW, baseH, baseW, 8.0), matEmeraldGlass);
      glassCube.position.set(px, baseH * 0.5, pz);
      regArch(glassCube, 'landmark');
      // Corner white steel structural frame columns
      const hw = baseW * 0.5 - 0.6;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, baseH + 1.2, 1.5), matWhiteBand);
          pier.position.set(px + sx * hw, baseH * 0.5 + 0.4, pz + sz * hw);
          regArch(pier, 'landmark');
        }
      }
      // Horizontal white space-frame cornice collar
      const collar = new THREE.Mesh(createWorldUVBox(baseW + 3.2, 1.6, baseW + 3.2, 6.0), matWhiteBand);
      collar.position.set(px, baseH + 0.8, pz);
      regArch(collar, 'landmark');
      // Iconic 4-sided faceted emerald-teal structural glass skylight pyramid!
      const pyrGeo = new THREE.CylinderGeometry(1.6, baseW * 0.70, pyrH, 4);
      pyrGeo.rotateY(Math.PI / 4);
      const pyr = new THREE.Mesh(pyrGeo, matEmeraldGlass);
      pyr.position.set(px, baseH + 1.4 + pyrH * 0.5, pz);
      regArch(pyr, 'landmark');
      // Crisp white architectural skylight apex cap
      const apex = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 2.2, 1.2, 4), matWhiteBand);
      apex.rotation.y = Math.PI / 4;
      apex.position.set(px, baseH + 1.4 + pyrH + 0.5, pz);
      regArch(apex, 'landmark');
    };

    // --- 1. L.A. LIVE WEST CAMPUS (Peacock Theater + Xbox Plaza + Regal Cinema / GRAMMY Museum + Courtyard Hotel!) ---
    // Granite Xbox Plaza & Chick Hearn Ct Event Boulevard paving linking L.A. LIVE directly to Crypto.com Arena!
    const chickHearnPlaza = new THREE.Mesh(createWorldUVBox(222, 0.22, 24, 6.0), matConcDark);
    chickHearnPlaza.position.set(-106, 0.16, 1211);
    streetGroup.add(chickHearnPlaza);
    const xboxPlazaFloor = new THREE.Mesh(createWorldUVBox(152, 0.22, 68, 6.0), matConcMed);
    xboxPlazaFloor.position.set(-142, 0.15, 1166);
    streetGroup.add(xboxPlazaFloor);

    // Peacock Theater (777 Chick Hearn Ct — Stepped dark-charcoal & silver 7,100-seat auditorium facing Chick Hearn Ct!)
    const peacockBody = new THREE.Mesh(createWorldUVBox(66, 25.0, 56, 8.5), matCharcoalMetal);
    peacockBody.position.set(-100, 12.5, 1168);
    regArch(peacockBody, 'landmark');
    const peacockFlyTower = new THREE.Mesh(createWorldUVBox(44, 11.0, 26, 8.0), matSilverMetal);
    peacockFlyTower.position.set(-100, 30.5, 1156);
    regArch(peacockFlyTower, 'landmark');
    const peacockCanopy = new THREE.Mesh(createWorldUVBox(68, 2.4, 14, 6.0), matSilverMetal);
    peacockCanopy.position.set(-100, 21.5, 1196);
    regArch(peacockCanopy, 'landmark');
    const peacockLobbyGlass = new THREE.Mesh(createWorldUVBox(58, 17.5, 4.5, 9.0), matMirrorBlue);
    peacockLobbyGlass.position.set(-100, 9.2, 1195.5);
    regArch(peacockLobbyGlass, 'landmark');
    const peacockLed = buildFramedLEDScreen({ width: 18, height: 6.4, depth: 0.55, faceDir: 1, screenMat: matLedLaLive, frameMat: matDarkSteel });
    peacockLed.rotation.y = -Math.PI / 2; // Face +Z toward Chick Hearn Ct & Crypto.com Arena!
    peacockLed.position.set(-100, 16.5, 1198.2);
    streetGroup.add(peacockLed);
    addCollider(-134, -66, 1138, 1198);

    // Regal L.A. LIVE Cinema, The Novo & GRAMMY Museum Complex flanking Xbox Plaza (cleanly South of W Olympic Blvd!)
    const regalComplex = new THREE.Mesh(createWorldUVBox(64, 22.5, 54, 8.0), matCharcoalMetal);
    regalComplex.position.set(-182, 11.25, 1171);
    regArch(regalComplex, 'mall_dining');
    const regalCrown = new THREE.Mesh(createWorldUVBox(66, 3.4, 56, 7.0), matSilverMetal);
    regalCrown.position.set(-182, 23.2, 1171);
    regArch(regalCrown, 'mall_dining');
    const regalGlass = new THREE.Mesh(createWorldUVBox(4.0, 14.5, 42, 8.0), matMirrorBlue);
    regalGlass.position.set(-149.2, 9.5, 1171);
    regArch(regalGlass, 'mall_dining');
    const regalLed = buildFramedLEDScreen({ width: 16, height: 7.2, depth: 0.55, faceDir: 1, screenMat: matLedCirca, frameMat: matDarkSteel });
    regalLed.position.set(-149.0, 13.8, 1171);
    streetGroup.add(regalLed);
    // Twin L.A. LIVE Steel Media Truss Towers ringing Xbox Plaza & Chick Hearn Ct!
    const xboxTruss1 = buildLALiveMediaTrussTower(matGalvSteel, matLedLaLive, matLedArena, matGlowCyan, matDarkSteel);
    xboxTruss1.position.set(-142, 0.28, 1195);
    const xboxTruss2 = buildLALiveMediaTrussTower(matGalvSteel, matLedCirca, matLedArena, matGlowCyan, matDarkSteel);
    xboxTruss2.position.set(-64, 0.28, 1200);
    streetGroup.add(xboxTruss1, xboxTruss2);
    addCollider(-215, -148, 1142, 1198);

    // Courtyard & Residence Inn L.A. LIVE (positioned cleanly >= 18m South of W Olympic Blvd so ZERO road encroachment!)
    const cyPod = new THREE.Mesh(createWorldUVBox(48, 14.0, 22, 7.5), matConcLight);
    cyPod.position.set(-124, 7.0, 1130);
    regArch(cyPod, 'mall_dining');
    const cyTower = new THREE.Mesh(createWorldUVBox(40, 64.0, 18, 12.0), matWtcFacade);
    cyTower.position.set(-124, 14.0 + 32.0, 1130);
    regArch(cyTower, 'office');
    const cyGlassWing = new THREE.Mesh(createWorldUVBox(16, 68.0, 18, 12.0), matMirrorBlue);
    cyGlassWing.position.set(-140, 14.0 + 34.0, 1130);
    regArch(cyGlassWing, 'office');
    addCollider(-150, -98, 1118, 1142);

    // --- 2. CRYPTO.COM ARENA WEST GARAGE (LOT W) & GILBERT LINDSAY PLAZA ANNEX ---
    // Multi-level precast stadium parking deck immediately west of Crypto.com Arena!
    const lotW = new THREE.Mesh(createWorldUVBox(66, 20.5, 84, 7.5), matParkingGarage);
    lotW.position.set(-182, 10.25, 1280);
    regArch(lotW, 'parking');
    const lotWCore = new THREE.Mesh(createWorldUVBox(12, 24.5, 14, 6.0), matConcMed);
    lotWCore.position.set(-152, 12.25, 1280);
    regArch(lotWCore, 'parking');
    addCollider(-216, -148, 1236, 1324);

    // Arena SW Broadcast / Service Annex & Gilbert Lindsay Plaza connecting cleanly to Convention Center!
    const swAnnex = new THREE.Mesh(createWorldUVBox(68, 14.5, 84, 8.0), matConcMed);
    swAnnex.position.set(-178, 7.25, 1410);
    regArch(swAnnex, 'urban');
    const swRoofBand = new THREE.Mesh(createWorldUVBox(70, 2.2, 86, 7.0), matSilverMetal);
    swRoofBand.position.set(-178, 15.2, 1410);
    regArch(swRoofBand, 'urban');
    addCollider(-214, -142, 1366, 1454);

    // --- 3. LOS ANGELES CONVENTION CENTER (Pei Cobb Freed — West Hall, Concourse Skybridge & South Hall!) ---
    // 3A. WEST HALL (West of L.A. LIVE Way, lx = -376..-252, lz = 1248..1478 — massive white exhibition hall + twin emerald pyramids!)
    const ccWestPlinth = new THREE.Mesh(createWorldUVBox(134, 0.26, 244, 8.0), matConcLight);
    ccWestPlinth.position.set(-314, 0.16, 1364);
    streetGroup.add(ccWestPlinth);
    const ccWestHall = new THREE.Mesh(createWorldUVBox(118, 21.5, 224, 9.5), matWhiteBand);
    ccWestHall.position.set(-314, 10.75, 1364);
    regArch(ccWestHall, 'landmark');
    // Architectural white concrete buttress piers & cantilevered space-frame fascia along West Hall!
    const ccWestRoof = new THREE.Mesh(createWorldUVBox(124, 2.8, 230, 8.0), matSilverMetal);
    ccWestRoof.position.set(-314, 22.8, 1364);
    regArch(ccWestRoof, 'landmark');
    for (let pz = 1264; pz <= 1464; pz += 25) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 23.5, 2.2), matConcLight);
      pier.position.set(-253.5, 11.75, pz);
      regArch(pier, 'landmark');
    }
    // Signature Pei Cobb Freed Twin Teal-Glass Pyramidal Atrium Towers crowning West Hall!
    addConventionGlassPyramid(-274, 1308, 34, 22, 16);
    addConventionGlassPyramid(-274, 1418, 34, 22, 16);
    addCollider(-376, -252, 1248, 1480);

    // 3B. SOUTH HALL NORTH GATEWAY (Directly South of Crypto.com Arena along South Figueroa St, lz = 1480..1612!)
    const ccSouthApron = new THREE.Mesh(createWorldUVBox(246, 0.24, 326, 8.0), matConcLight);
    ccSouthApron.position.set(-124, 0.15, 1640);
    streetGroup.add(ccSouthApron);

    const ccNorthWing = new THREE.Mesh(createWorldUVBox(184, 21.5, 126, 9.5), matWhiteBand);
    ccNorthWing.position.set(-116, 10.75, 1546);
    regArch(ccNorthWing, 'landmark');
    const ccNorthCanopy = new THREE.Mesh(createWorldUVBox(194, 3.0, 134, 8.0), matSilverMetal);
    ccNorthCanopy.position.set(-112, 22.8, 1546);
    regArch(ccNorthCanopy, 'landmark');
    // Continuous Figueroa glass lobby curtain wall & exterior white columns facing South Figueroa St!
    const ccFigGlass = new THREE.Mesh(createWorldUVBox(3.6, 17.5, 112, 9.0), matEmeraldGlass);
    ccFigGlass.position.set(-22.5, 9.2, 1546);
    regArch(ccFigGlass, 'landmark');
    for (let pz = 1492; pz <= 1600; pz += 18) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 22.5, 10), matWhiteBand);
      col.position.set(-16.5, 11.25, pz);
      regArch(col, 'landmark');
    }
    // Iconic soaring Emerald-Teal Glass Pyramid Lobby facing Crypto.com Arena & Figueroa St!
    addConventionGlassPyramid(-36, 1546, 36, 22, 17);
    addCollider(-212, -16, 1480, 1612);

    // 3C. ICONIC CONCOURSE HALL SKYBRIDGE spanning cleanly OVER W Pico Blvd (y = 10..24m, lz = 1612..1658)!
    const skybridgeDeck = new THREE.Mesh(createWorldUVBox(142, 13.5, 48, 8.0), matEmeraldGlass);
    skybridgeDeck.position.set(-118, 17.2, 1635);
    regArch(skybridgeDeck, 'landmark');
    const skybridgeRoof = new THREE.Mesh(createWorldUVBox(146, 2.6, 52, 8.0), matWhiteBand);
    skybridgeRoof.position.set(-118, 25.0, 1635);
    regArch(skybridgeRoof, 'landmark');
    const skybridgeSoffit = new THREE.Mesh(createWorldUVBox(144, 1.8, 50, 8.0), matWhiteBand);
    skybridgeSoffit.position.set(-118, 10.2, 1635);
    regArch(skybridgeSoffit, 'landmark');
    // Sculpted white concrete bridge piers flanking Pico Blvd (cleanly clear of road lanes!)
    for (const bx of [-182, -118, -54]) {
      for (const bz of [1612, 1658]) {
        const bp = new THREE.Mesh(createWorldUVBox(5.5, 11.5, 4.5, 5.0), matConcLight);
        bp.position.set(bx, 5.75, bz);
        regArch(bp, 'landmark');
      }
    }

    // 3D. SOUTH HALL MAIN EXHIBITION WING (South of W Pico Blvd, lx = -255..-14, lz = 1658..1805!)
    const ccSouthWing = new THREE.Mesh(createWorldUVBox(226, 22.5, 142, 10.0), matWhiteBand);
    ccSouthWing.position.set(-132, 11.25, 1732);
    regArch(ccSouthWing, 'landmark');
    const ccSouthRoof = new THREE.Mesh(createWorldUVBox(236, 3.0, 150, 8.5), matSilverMetal);
    ccSouthRoof.position.set(-128, 23.8, 1732);
    regArch(ccSouthRoof, 'landmark');
    const ccSouthGlass = new THREE.Mesh(createWorldUVBox(3.6, 18.0, 126, 9.0), matEmeraldGlass);
    ccSouthGlass.position.set(-17.8, 9.5, 1732);
    regArch(ccSouthGlass, 'landmark');
    for (let pz = 1672; pz <= 1792; pz += 20) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 23.5, 10), matWhiteBand);
      col.position.set(-12.2, 11.75, pz);
      regArch(col, 'landmark');
    }
    // Second matching Emerald-Teal Glass Pyramid Lobby at Figueroa & Pico SW corner!
    addConventionGlassPyramid(-42, 1704, 36, 23, 17);
    addCollider(-248, -14, 1658, 1805);

    // --- 4. EAST OF FIGUEROA ST — DENSE SOUTH PARK SKYLINE & DINING CORRIDOR (11th -> 12th -> Pico -> Venice!) ---
    // 4A. Behind Moxy & AC Hotel (between Moxy lx=+60 and S Flower St lx=+144, lz = 1226..1404):
    //     E-Central Downtown LA Hotel + South Park Dining Terrace & Courtyard Lofts!
    const eCentralPod = new THREE.Mesh(createWorldUVBox(58, 11.0, 82, 7.5), matTerracotta);
    eCentralPod.position.set(102, 5.5, 1268);
    regArch(eCentralPod, 'mall_dining');
    const eCentralTower = new THREE.Mesh(createWorldUVBox(44, 46.0, 52, 12.0), matWtcFacade);
    eCentralTower.position.set(102, 11.0 + 23.0, 1268);
    regArch(eCentralTower, 'office');
    addCollider(72, 132, 1226, 1310);

    const spLoftsN = new THREE.Mesh(createWorldUVBox(58, 28.0, 80, 8.5), matConcLight);
    spLoftsN.position.set(102, 14.0, 1362);
    regArch(spLoftsN, 'urban');
    const spLoftsCap = new THREE.Mesh(createWorldUVBox(60, 2.2, 82, 7.0), matCharcoalMetal);
    spLoftsCap.position.set(102, 28.8, 1362);
    regArch(spLoftsCap, 'urban');
    addCollider(72, 132, 1320, 1404);

    // 4B. Block South of W 12th St to W Pico Blvd, East of Figueroa (lx = +36..+134, lz = 1472..1612):
    //     1212 S Figueroa / Avant South Park Luxury High-Rise + Pico & Figueroa Corner Retail + Flower St Lofts & Metro Pico Station!
    const cxSouth = routeCenterX(1540);
    const avantPod = new THREE.Mesh(createWorldUVBox(44, 11.0, 82, 8.0), matTerracotta);
    avantPod.position.set(cxSouth + 38, 5.5, 1514);
    regArch(avantPod, 'mall_dining');
    const avantTower = new THREE.Mesh(createWorldUVBox(30, 64.0, 48, 13.5), matMirrorBlue);
    avantTower.position.set(cxSouth + 38, 11.0 + 32.0, 1514);
    regArch(avantTower, 'office');
    const avantCrown = new THREE.Mesh(createWorldUVBox(31, 3.2, 49, 8.0), matSilverMetal);
    avantCrown.position.set(cxSouth + 38, 76.5, 1514);
    regArch(avantCrown, 'office');
    const avantLed = buildFramedLEDScreen({ width: 20, height: 6.0, depth: 0.45, faceDir: -1, screenMat: matLedCirca, frameMat: matDarkSteel });
    avantLed.position.set(cxSouth + 15.8, 9.8, 1514);
    streetGroup.add(avantLed);
    addStorefrontStrip({ streetGroup, cx: cxSouth + 1.5, side: 1, zStart: 1476, zEnd: 1552, h: 4.6, matStore: matStoreWarm, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxSouth + 16, cxSouth + 62, 1472, 1556);

    const picoCornerPod = new THREE.Mesh(createWorldUVBox(44, 10.0, 46, 8.0), matConcMed);
    picoCornerPod.position.set(cxSouth + 38, 5.0, 1585);
    regArch(picoCornerPod, 'mall_dining');
    const picoCornerMid = new THREE.Mesh(createWorldUVBox(40, 26.0, 42, 9.5), matWhiteBand);
    picoCornerMid.position.set(cxSouth + 38, 10.0 + 13.0, 1585);
    regArch(picoCornerMid, 'urban');
    addStorefrontStrip({ streetGroup, cx: cxSouth + 1.5, side: 1, zStart: 1564, zEnd: 1606, h: 4.6, matStore: matStoreCool, matAwning: matDarkSteel, matDark: matConcDark, matWarm: matWarmSoffit });
    addCollider(cxSouth + 16, cxSouth + 62, 1560, 1610);

    // Flower St / Pico Station Residential Mid-Rise + LA Metro Pico Station Transit Canopy!
    const flowerLofts = new THREE.Mesh(createWorldUVBox(44, 38.0, 126, 10.0), matGraniteDark);
    flowerLofts.position.set(110, 19.0, 1540);
    regArch(flowerLofts, 'urban');
    const metroCanopy = new THREE.Mesh(createWorldUVBox(6.5, 0.45, 56, 5.0), matSilverMetal);
    metroCanopy.position.set(136, 4.8, 1548);
    regArch(metroCanopy, 'landmark');
    const metroStripe = new THREE.Mesh(new THREE.BoxGeometry(6.7, 0.35, 56), matGlowCyan);
    metroStripe.position.set(136, 4.45, 1548);
    streetGroup.add(metroStripe);
    addCollider(88, 134, 1474, 1606);

    // 4C. South of W Pico Blvd, East of Figueroa (lx = +42..+136, lz = 1658..1784 — continuous urban horizon!):
    const southFigBlock1 = new THREE.Mesh(createWorldUVBox(44, 24.0, 58, 9.0), matWtcFacade);
    southFigBlock1.position.set(64, 12.0, 1688);
    regArch(southFigBlock1, 'urban');
    const southFigBlock2 = new THREE.Mesh(createWorldUVBox(44, 30.0, 56, 9.0), matTerracotta);
    southFigBlock2.position.set(64, 15.0, 1754);
    regArch(southFigBlock2, 'mall_dining');
    const southFlowerBlock = new THREE.Mesh(createWorldUVBox(44, 38.0, 118, 10.5), matConcLight);
    southFlowerBlock.position.set(114, 19.0, 1720);
    regArch(southFlowerBlock, 'urban');
    addCollider(42, 136, 1658, 1784);

    // 4D. South Park High-Rise Backdrop between S Flower St (lx=145) & S Hope St (lx=275) filling open skyline gaps!
    //     Aven South Park Tower (38-story luxury glass tower at 11th/Grand-Flower) + Onyx/Wren/South Park Commons!
    const avenPod = new THREE.Mesh(createWorldUVBox(42, 11.0, 42, 8.0), matTerracotta);
    avenPod.position.set(186, 5.5, 1248);
    regArch(avenPod, 'mall_dining');
    const avenTower = new THREE.Mesh(createWorldUVBox(32, 106.0, 32, 14.5), matMirrorBlue);
    avenTower.position.set(186, 11.0 + 53.0, 1248);
    regArch(avenTower, 'office');
    addCollider(164, 208, 1226, 1270);

    const onyxMid = new THREE.Mesh(createWorldUVBox(44, 35.0, 34, 9.0), matWtcFacade);
    onyxMid.position.set(186, 17.5, 1386);
    regArch(onyxMid, 'urban');
    addCollider(164, 210, 1368, 1404);

    const wrenTower = new THREE.Mesh(createWorldUVBox(46, 44.0, 46, 10.0), matWhiteBand);
    wrenTower.position.set(188, 22.0, 1488);
    regArch(wrenTower, 'urban');
    addCollider(164, 212, 1464, 1512);

    const spPlazaTower = new THREE.Mesh(createWorldUVBox(38, 72.0, 40, 13.0), matEmeraldGlass);
    spPlazaTower.position.set(238, 36.0, 1330);
    regArch(spPlazaTower, 'office');
    addCollider(218, 258, 1308, 1352);
  }
}
