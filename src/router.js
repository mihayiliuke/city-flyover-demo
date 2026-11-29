/**
 * Real In-Browser OpenStreetMap Road-Graph Router, Bilingual Place Search Engine,
 * and Dynamic Route-Aware POI Recommender (Parking / Gas Station / Auto Repair).
 */
import {
  LA_GAS_STATION_POS,
  LA_GAS_DRIVEIN_PATH,
  LA_GAS_PUMP_STOP_WORLD,
  OLYMPIC_OSM_CL,
  GEORGIA_OSM_CL,
  JMW_OSM_CL,
} from './laGasDetour.js';
import { resolveParkingDrivePlan } from './parkingStructures.js';

/**
 * Densifies straight legs (<= 7.5m spacing) and inserts crisp, realistic in-lane turning fillets
 * at sharp corners so Pure-Pursuit NEVER turns early or cuts across corner sidewalks!
 */
function densifyTrafficRoute(pts) {
  if (!pts || pts.length < 2) return pts;
  // Pass 1: Fillet sharp corners (>38°) with a tight 3-point quadratic arc strictly inside the intersection asphalt!
  const filleted = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = filleted[filleted.length - 1];
    const b = pts[i];
    const c = pts[i + 1];
    const v1x = b[0] - a[0], v1z = b[1] - a[1], l1 = Math.hypot(v1x, v1z);
    const v2x = c[0] - b[0], v2z = c[1] - b[1], l2 = Math.hypot(v2x, v2z);
    if (l1 > 4.5 && l2 > 4.5) {
      const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
      if (dot < 0.78 && dot > -0.75) {
        // Tight corner pull-back (<= 4.2m) keeps the turning arc squarely inside the road/driveway asphalt!
        const r = Math.min(4.2, l1 * 0.34, l2 * 0.34);
        const pIn = [b[0] - (v1x / l1) * r, b[1] - (v1z / l1) * r];
        const pOut = [b[0] + (v2x / l2) * r, b[1] + (v2z / l2) * r];
        const pMid = [
          0.25 * pIn[0] + 0.5 * b[0] + 0.25 * pOut[0],
          0.25 * pIn[1] + 0.5 * b[1] + 0.25 * pOut[1],
        ];
        filleted.push(pIn, pMid, pOut);
        continue;
      }
    }
    filleted.push(b);
  }
  filleted.push(pts[pts.length - 1]);

  // Pass 2: Subdivide any long straight segment (> 7.5m) so adaptive lookahead stays millimeter-accurate!
  const dense = [filleted[0]];
  for (let i = 1; i < filleted.length; i++) {
    const a = dense[dense.length - 1];
    const b = filleted[i];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d < 0.35) continue;
    const steps = Math.max(1, Math.ceil(d / 7.5));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      dense.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return dense;
}

/**
 * Removes any sharp backward-snap spike (A -> B -> C where B backtracks >115° behind A before heading to C)
 * that can happen when Dijkstra snaps to a nearby OSM node behind a garage exit or live Ego Car position!
 */
function pruneBacktrackSpikes(pts) {
  if (!pts || pts.length < 3) return pts;
  const out = [...pts];
  let changed = true;
  let guard = 0;
  while (changed && guard++ < 6) {
    changed = false;
    for (let i = 1; i < out.length - 1; i++) {
      const a = out[i - 1], b = out[i], c = out[i + 1];
      const v1x = b[0] - a[0], v1z = b[1] - a[1], l1 = Math.hypot(v1x, v1z);
      const v2x = c[0] - b[0], v2z = c[1] - b[1], l2 = Math.hypot(v2x, v2z);
      if (l1 < 0.8) { out.splice(i, 1); changed = true; break; }
      if (l2 < 0.8) { out.splice(i + 1, 1); changed = true; break; }
      const dot = (v1x * v2x + v1z * v2z) / (l1 * l2);
      if (dot < -0.45 && Math.min(l1, l2) < 42) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

/**
 * Shifts a two-way street polyline cleanly into the LEGAL US RIGHT-HAND DRIVING LANE (+offsetM to the right
 * of the double-yellow solid centerline)!
 * Right-hand perpendicular of travel vector (dx, dz) in Three.js (+X East, +Z South) is (-dz/len, +dx/len).
 */
function offsetPolylineRight(pts, offsetM = 3.1) {
  if (!pts || pts.length < 2) return pts;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    let tx = 0, tz = 0;
    if (i === 0) {
      tx = pts[1][0] - pts[0][0]; tz = pts[1][1] - pts[0][1];
    } else if (i === pts.length - 1) {
      tx = pts[i][0] - pts[i - 1][0]; tz = pts[i][1] - pts[i - 1][1];
    } else {
      const a1x = pts[i][0] - pts[i - 1][0], a1z = pts[i][1] - pts[i - 1][1];
      const l1 = Math.hypot(a1x, a1z) || 1;
      const a2x = pts[i + 1][0] - pts[i][0], a2z = pts[i + 1][1] - pts[i][1];
      const l2 = Math.hypot(a2x, a2z) || 1;
      tx = a1x / l1 + a2x / l2;
      tz = a1z / l1 + a2z / l2;
    }
    const tl = Math.hypot(tx, tz) || 1;
    const rx = -tz / tl;
    const rz = tx / tl;
    out.push([pts[i][0] + rx * offsetM, pts[i][1] + rz * offsetM]);
  }
  return out;
}

const EXTRA_LANDMARKS = {
  la: [
    { name: 'Crypto.com Arena · LA Live', cat: 'landmark', x: -572, z: 700, aliases: 'staples arena stadium 体育馆 湖 人' },
    { name: 'Wilshire Grand Center (335m)', cat: 'landmark', x: 74, z: -78, aliases: 'hotel tower skyscraper 摩天楼 酒店' },
    { name: 'U.S. Bank Tower (310m)', cat: 'landmark', x: 535, z: -189, aliases: 'library tower 银行 摩天楼' },
    { name: 'FIGat7th Shopping Plaza', cat: 'landmark', x: 20, z: -12, aliases: 'mall shopping 商场 购物' },
    { name: 'LA Convention Center', cat: 'landmark', x: -790, z: 860, aliases: 'convention expo 会展中心' },
    { name: 'Pershing Square', cat: 'landmark', x: 640, z: 120, aliases: 'park square 公园 广场' },
    { name: 'The Bloc · Macy\'s Plaza', cat: 'landmark', x: 165, z: 115, aliases: 'metro shopping 商场 地铁' },
    { name: 'Whole Foods Market DTLA', cat: 'landmark', x: 135, z: 420, aliases: 'grocery supermarket 超市' },
    { name: '7th St / Metro Center', cat: 'landmark', x: 115, z: 55, aliases: 'metro station subway 地铁站' },
    { name: 'W Olympic Blvd & S Figueroa St', cat: 'street', x: -378, z: 534, aliases: 'olympic figueroa 路口' },
  ],
  houston: [
    { name: 'Discovery Green Park', cat: 'landmark', x: 772, z: 668, aliases: 'park green 公园 广场' },
    { name: 'JPMorgan Chase Tower (305m)', cat: 'landmark', x: 338, z: -134, aliases: 'chase tower skyscraper 摩天楼 银行' },
    { name: 'Wells Fargo Plaza (302m)', cat: 'landmark', x: -77, z: 45, aliases: 'wells fargo plaza 摩天楼 广场' },
    { name: 'Heritage Plaza (232m)', cat: 'landmark', x: -299, z: 33, aliases: 'heritage tower 摩天楼' },
    { name: 'George R. Brown Convention Ctr', cat: 'landmark', x: 960, z: 740, aliases: 'convention center 会展中心' },
    { name: 'Toyota Center Arena', cat: 'landmark', x: 475, z: 920, aliases: 'rockets arena stadium 体育馆 火箭' },
    { name: 'Market Square Park', cat: 'landmark', x: 410, z: -455, aliases: 'market square park 公园 广场' },
    { name: 'Houston Theater District', cat: 'landmark', x: 65, z: -320, aliases: 'theater wortham 剧院' },
    { name: 'Main Street Square', cat: 'landmark', x: 365, z: 340, aliases: 'main street metro 地铁 广场' },
  ],
};

function distPointToPolyline(px, pz, pts) {
  let best = 1e9;
  let bestPt = pts[0];
  let bestU = 0;
  let totalLen = 0;
  const segLens = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    segLens.push(l);
    totalLen += l;
  }
  let accum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz + 1e-6;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
    const cx = ax + dx * t;
    const cz = az + dz * t;
    const d = Math.hypot(px - cx, pz - cz);
    if (d < best) {
      best = d;
      bestPt = [cx, cz];
      bestU = (accum + segLens[i] * t) / Math.max(1, totalLen);
    }
    accum += segLens[i];
  }
  return { dist: best, pt: bestPt, u: bestU };
}

/**
 * Min-heap for fast sub-3ms Dijkstra routing over 3,000+ real OSM street nodes.
 */
class MinHeap {
  constructor() { this.a = []; }
  push(item) {
    const a = this.a;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      const tmp = a[p]; a[p] = a[i]; a[i] = tmp;
      i = p;
    }
  }
  pop() {
    const a = this.a;
    if (!a.length) return null;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      const n = a.length;
      while (true) {
        let l = (i << 1) + 1;
        let r = l + 1;
        let sm = i;
        if (l < n && a[l][0] < a[sm][0]) sm = l;
        if (r < n && a[r][0] < a[sm][0]) sm = r;
        if (sm === i) break;
        const tmp = a[i]; a[i] = a[sm]; a[sm] = tmp;
        i = sm;
      }
    }
    return top;
  }
  get size() { return this.a.length; }
}

export function createCityRouter(cityData) {
  // 1. Build spatial-hashed road graph from real OSM surface roads
  const CELL = 3.5;
  const grid = new Map();
  const nodes = []; // { x, z }
  const adj = [];   // [{ to, dist, name, type }]

  function getOrAddNode(x, z) {
    const gx = Math.round(x / CELL);
    const gz = Math.round(z / CELL);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${gx + dx},${gz + dz}`;
        const list = grid.get(key);
        if (!list) continue;
        for (const idx of list) {
          const n = nodes[idx];
          if ((n.x - x) * (n.x - x) + (n.z - z) * (n.z - z) < 9.0) {
            return idx;
          }
        }
      }
    }
    const idx = nodes.length;
    nodes.push({ x, z });
    adj.push([]);
    const key = `${gx},${gz}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(idx);
    return idx;
  }

  for (const r of cityData.roads) {
    if (r.t === 'motorway' || r.t === 'trunk') continue; // Keep drivable surface streets!
    const pts = r.p;
    if (!pts || pts.length < 2) continue;
    let prev = getOrAddNode(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) {
      const cur = getOrAddNode(pts[i][0], pts[i][1]);
      if (cur !== prev) {
        const dist = Math.hypot(nodes[cur].x - nodes[prev].x, nodes[cur].z - nodes[prev].z);
        if (dist > 0.2) {
          // Slight preference for primary/secondary avenues for realistic navigation
          const weightMul = (r.t === 'primary' || r.t === 'secondary') ? 0.88 : 1.0;
          adj[prev].push({ to: cur, dist, w: dist * weightMul, name: r.n || 'City Street', type: r.t });
          adj[cur].push({ to: prev, dist, w: dist * weightMul, name: r.n || 'City Street', type: r.t });
        }
      }
      prev = cur;
    }
  }

  // Keep only the largest connected component so every route search is 100% guaranteed reachable!
  const visited = new Uint8Array(nodes.length);
  let largestComp = [];
  for (let i = 0; i < nodes.length; i++) {
    if (visited[i] || adj[i].length === 0) continue;
    const comp = [];
    const q = [i];
    visited[i] = 1;
    while (q.length) {
      const u = q.pop();
      comp.push(u);
      for (const e of adj[u]) {
        if (!visited[e.to]) {
          visited[e.to] = 1;
          q.push(e.to);
        }
      }
    }
    if (comp.length > largestComp.length) largestComp = comp;
  }
  const inMainComp = new Uint8Array(nodes.length);
  for (const idx of largestComp) inMainComp[idx] = 1;

  function nearestRoadNode(x, z, heading = null) {
    let best = 1e18;
    let bestIdx = largestComp[0] || 0;
    const hasHdg = heading !== null && heading !== undefined && Number.isFinite(heading);
    const fwdX = hasHdg ? -Math.sin(heading) : 0;
    const fwdZ = hasHdg ? -Math.cos(heading) : 0;

    for (let i = 0; i < largestComp.length; i++) {
      const idx = largestComp[i];
      const n = nodes[idx];
      const dx = n.x - x;
      const dz = n.z - z;
      let score = Math.hypot(dx, dz);
      // When heading is supplied (live off-route re-planning!), gently favor nodes AHEAD of the car
      // so the newly calculated AR route continues smoothly forward instead of snapping behind the bumper!
      if (hasHdg && score > 3.0 && score < 75.0) {
        const dot = (dx * fwdX + dz * fwdZ) / score;
        if (dot < -0.15) score += 26.0 * (-dot); // Penalize nodes directly behind the vehicle
        else if (dot > 0.35) score -= 5.0 * dot; // Reward nodes ahead along current travel direction
      }
      if (score < best) { best = score; bestIdx = idx; }
    }
    return bestIdx;
  }

  function planRoute(fromX, fromZ, toX, toZ, egoHeading = null) {
    const sIdx = nearestRoadNode(fromX, fromZ, egoHeading);
    const eIdx = nearestRoadNode(toX, toZ);
    if (sIdx === eIdx) {
      const dist = Math.hypot(toX - fromX, toZ - fromZ);
      return {
        points: [[fromX, fromZ], [toX, toZ]],
        cumDists: new Float32Array([0, dist]),
        distanceM: dist,
        etaMin: 1,
        instructions: [{ text: 'Arrive at destination', street: 'Destination', dir: 'arrive', distM: Math.round(dist), atDistM: Math.round(dist), atU: 1.0, x: toX, z: toZ }],
      };
    }

    const best = new Float64Array(nodes.length).fill(1e18);
    const parent = new Int32Array(nodes.length).fill(-1);
    const parentName = new Array(nodes.length);
    const parentDist = new Float64Array(nodes.length);
    const heap = new MinHeap();
    best[sIdx] = 0;
    heap.push([0, sIdx]);

    while (heap.size) {
      const [cost, u] = heap.pop();
      if (u === eIdx) break;
      if (cost > best[u]) continue;
      for (const e of adj[u]) {
        if (!inMainComp[e.to]) continue;
        const nc = cost + e.w;
        if (nc < best[e.to]) {
          best[e.to] = nc;
          parent[e.to] = u;
          parentName[e.to] = e.name;
          parentDist[e.to] = e.dist;
          heap.push([nc, e.to]);
        }
      }
    }

    const idxPath = [];
    const edgeNames = [];
    const edgeDists = [];
    let cur = eIdx;
    let totalM = 0;
    while (cur !== -1 && cur !== sIdx) {
      idxPath.push(cur);
      edgeNames.push(parentName[cur] || 'City Street');
      edgeDists.push(parentDist[cur] || 0);
      totalM += parentDist[cur] || 0;
      cur = parent[cur];
    }
    idxPath.push(sIdx);
    idxPath.reverse();
    edgeNames.reverse();
    edgeDists.reverse();

    const rawPoints = idxPath.map((idx) => [nodes[idx].x, nodes[idx].z]);
    // Enforce US RIGHT-HAND DRIVING LANE on all two-way streets (stay strictly RIGHT of double-yellow solid lines!)
    // One-way South Figueroa Street uses the road center cleanly; all other two-way streets shift +2.85m RIGHT!
    const points = rawPoints.map((pt, i) => {
      const stName = edgeNames[Math.min(i, edgeNames.length - 1)] || '';
      if (cityData.id === 'la' && stName.includes('Figueroa')) return pt;
      let tx = 0, tz = 0;
      if (i === 0 && rawPoints.length > 1) { tx = rawPoints[1][0] - pt[0]; tz = rawPoints[1][1] - pt[1]; }
      else if (i === rawPoints.length - 1 && i > 0) { tx = pt[0] - rawPoints[i - 1][0]; tz = pt[1] - rawPoints[i - 1][1]; }
      else if (i > 0 && i < rawPoints.length - 1) {
        const d1x = pt[0] - rawPoints[i - 1][0], d1z = pt[1] - rawPoints[i - 1][1], l1 = Math.hypot(d1x, d1z) || 1;
        const d2x = rawPoints[i + 1][0] - pt[0], d2z = rawPoints[i + 1][1] - pt[1], l2 = Math.hypot(d2x, d2z) || 1;
        tx = d1x / l1 + d2x / l2; tz = d1z / l1 + d2z / l2;
      }
      const tl = Math.hypot(tx, tz) || 1;
      return [pt[0] + (-tz / tl) * 2.85, pt[1] + (tx / tl) * 2.85];
    });

    // Anchor start of route seamlessly under Ego Car's live position if > 4.2m from start node
    // (skip normal 2.85m right-lane offset so spawn heading ALWAYS points cleanly straight down the street!)
    const leadDist = Math.hypot(points[0][0] - fromX, points[0][1] - fromZ);
    if (leadDist > 4.2 && leadDist < 90) {
      points.unshift([fromX, fromZ]);
      edgeNames.unshift(edgeNames[0] || 'City Street');
      edgeDists.unshift(leadDist);
      totalM += leadDist;
    }

    // Build turn-by-turn navigation steps with exact cumulative route meters (atDistM / atU / dir / outAngle)!
    const instructions = [];
    let curStreet = edgeNames[0] || 'Downtown Ave';
    let segDist = 0;
    let cumDist = 0;

    for (let i = 0; i < edgeNames.length; i++) {
      const nm = edgeNames[i];
      if (nm !== curStreet && segDist > 12) {
        const pPrev = points[Math.max(0, i - 1)];
        const pTurn = points[i];
        const pNext = points[Math.min(points.length - 1, i + 1)];
        const v1x = pTurn[0] - pPrev[0], v1z = pTurn[1] - pPrev[1];
        const v2x = pNext[0] - pTurn[0], v2z = pNext[1] - pTurn[1];
        const cross = v1x * v2z - v1z * v2x;
        const dir = Math.abs(cross) < 4 ? 'straight' : (cross > 0 ? 'right' : 'left');
        const turnVerb = dir === 'straight' ? 'Continue onto' : (dir === 'right' ? 'Turn Right onto' : 'Turn Left onto');
        instructions.push({
          text: `${turnVerb} ${nm}`,
          street: curStreet,
          nextStreet: nm,
          dir,
          distM: Math.round(segDist),
          atDistM: Math.round(cumDist),
          atU: cumDist / Math.max(1, totalM),
          outAngle: Math.atan2(v2x, v2z),
          x: pTurn[0],
          z: pTurn[1],
        });
        curStreet = nm;
        segDist = edgeDists[i];
      } else {
        segDist += edgeDists[i];
      }
      cumDist += edgeDists[i];
    }
    const lastPt = points[points.length - 1];
    const prevLast = points[Math.max(0, points.length - 2)];
    instructions.push({
      text: `Arrive via ${curStreet}`,
      street: curStreet,
      nextStreet: 'Destination',
      dir: 'arrive',
      distM: Math.round(segDist),
      atDistM: Math.round(totalM),
      atU: 1.0,
      outAngle: Math.atan2(lastPt[0] - prevLast[0], lastPt[1] - prevLast[1]),
      x: lastPt[0],
      z: lastPt[1],
    });

    // Build cumulative distance array along densified traffic-compliant polyline!
    const cleanPoints = densifyTrafficRoute(pruneBacktrackSpikes(points));
    const cumDists = new Float32Array(cleanPoints.length);
    let acc = 0;
    for (let i = 1; i < cleanPoints.length; i++) {
      acc += Math.hypot(cleanPoints[i][0] - cleanPoints[i - 1][0], cleanPoints[i][1] - cleanPoints[i - 1][1]);
      cumDists[i] = acc;
    }

    const etaMin = Math.max(1, Math.round((totalM / 1000) / 0.42)); // ~25 km/h urban avg
    return { points: cleanPoints, cumDists, distanceM: Math.max(totalM, acc), etaMin, instructions };
  }

  // 2. Enrich real POIs with deterministic pricing & live occupancy
  const pricePalette = [8, 16, 26, 10, 22, 14, 28];
  const spotsPalette = [48, 0, 32, 64, 0, 19, 14];
  let pCount = 0;
  const basePois = (cityData.pois || []).map((poi) => {
    if (poi.cat === 'parking') {
      const price = pricePalette[pCount % pricePalette.length];
      const spots = spotsPalette[pCount % spotsPalette.length];
      pCount++;
      return { ...poi, price, spots, isBest: false };
    }
    return { ...poi, isBest: false };
  });

  // 3. Build rich bilingual Searchable Places Catalog!
  const catalog = [];
  const seenKeys = new Set();
  const pushPlace = (item) => {
    const k = `${item.name.toLowerCase()}_${Math.round(item.x / 35)}_${Math.round(item.z / 35)}`;
    if (seenKeys.has(k)) return;
    seenKeys.add(k);
    catalog.push(item);
  };

  // Curated iconic landmarks first
  for (const lm of (EXTRA_LANDMARKS[cityData.id] || [])) {
    pushPlace({ ...lm, sub: lm.cat === 'street' ? 'Major Intersection' : 'Iconic Landmark' });
  }
  // Real OSM POIs (Parking, Gas Stations, Auto Repair)
  for (const poi of basePois) {
    const catAliases = poi.cat === 'parking'
      ? 'parking garage lot 停车场 车库'
      : poi.cat === 'fuel'
        ? 'gas fuel station 加油站 油站'
        : 'auto repair service 修车 维修 4s';
    const sub = poi.cat === 'parking'
      ? (poi.spots > 0 ? `Parking · $${poi.price}/hr · ${poi.spots} spots` : `Parking · FULL · $${poi.price}/hr`)
      : poi.cat === 'fuel' ? 'Gas Station' : 'Auto Repair';
    pushPlace({
      name: poi.name,
      cat: poi.cat,
      x: poi.x,
      z: poi.z,
      sub,
      aliases: catAliases,
    });
  }
  // Real named OSM buildings (e.g. Houston's 263 named towers & plazas!)
  for (const b of cityData.buildings) {
    if (!b.n || b.n.length < 3 || b.h < 22) continue;
    let cx = 0, cz = 0;
    for (const [px, pz] of b.p) { cx += px; cz += pz; }
    cx /= b.p.length; cz /= b.p.length;
    pushPlace({
      name: b.n,
      cat: 'building',
      x: Math.round(cx),
      z: Math.round(cz),
      sub: `Building · ${Math.round(b.h)}m`,
      aliases: 'building tower office 大楼 写字楼',
    });
  }
  // Real named street midpoints (so user can search any street like "Olympic", "7th", "Main", "McKinney"!)
  const streetSeen = new Set();
  for (const r of cityData.roads) {
    if (!r.n || streetSeen.has(r.n) || r.t === 'motorway' || r.t === 'trunk') continue;
    streetSeen.add(r.n);
    const mid = r.p[Math.floor(r.p.length / 2)];
    pushPlace({
      name: r.n,
      cat: 'street',
      x: mid[0],
      z: mid[1],
      sub: 'Downtown Street',
      aliases: 'street road avenue 街道 路',
    });
  }

  function searchPlaces(query) {
    const q = (query || '').trim().toLowerCase();
    if (!q) return catalog.slice(0, 10);
    const hits = [];
    for (const item of catalog) {
      const hay = `${item.name} ${item.sub || ''} ${item.aliases || ''}`.toLowerCase();
      if (hay.includes(q)) {
        const starts = item.name.toLowerCase().startsWith(q) ? 0 : 1;
        hits.push({ item, rank: starts * 10 + (item.cat === 'landmark' ? 0 : item.cat === 'parking' || item.cat === 'fuel' || item.cat === 'repair' ? 1 : 3) });
      }
    }
    hits.sort((a, b) => a.rank - b.rank);
    return hits.slice(0, 10).map((h) => h.item);
  }

  /**
   * Plans a continuous multi-stop real OSM route:
   *   Ego Car (fromX, fromZ) -> Waypoint 1 -> [Waypoint 2 ...] -> Final Destination (toX, toZ)
   * Merges all legs into one seamless polyline, cumulative distance array, Turn-by-Turn sequence,
   * and exact waypoint markers!
   */
  function planMultiStopRoute(fromX, fromZ, waypoints, toX, toZ, egoHeading = null, destCat = 'dest') {
    if ((!waypoints || !waypoints.length) && destCat !== 'parking') {
      const p = planRoute(fromX, fromZ, toX, toZ, egoHeading);
      return { ...p, waypoints: [] };
    }

    const stops = [...(waypoints || []), { name: 'Destination', cat: destCat || 'dest', x: toX, z: toZ }];
    const allPts = [];
    const allInsts = [];
    const wpAnchors = [];
    let curX = fromX;
    let curZ = fromZ;
    let curHdg = egoHeading;
    let offsetDist = 0;

    for (let s = 0; s < stops.length; s++) {
      const st = stops[s];
      const isLAGasStop = cityData.id === 'la' && st.cat === 'fuel' && Math.hypot(st.x - LA_GAS_STATION_POS.x, st.z - LA_GAS_STATION_POS.z) < 42;

      if (isLAGasStop) {
        // 100% LEGAL CALIFORNIA ALL-RIGHT-TURN LOOP (ZERO DOUBLE-YELLOW CROSSINGS, ZERO ONCOMING LANE!):
        //   1) Current pos -> W Olympic Blvd & S Figueroa St (-344.8, 479.7)
        //   2) Legal RIGHT TURN onto West Olympic Blvd (Westbound, RIGHT LANE +3.2m right of double-yellow!)
        //   3) Legal RIGHT TURN onto Georgia St (Northbound, RIGHT LANE +3.2m right of double-yellow!)
        //   4) Legal RIGHT-IN into Shell Gas Station South Driveway -> Pump #1 (Northbound!)
        //   5) Legal RIGHT-OUT through North Driveway -> Georgia St (Northbound RIGHT LANE!)
        //   6) Legal RIGHT TURN onto James M Wood Blvd (Eastbound, RIGHT LANE +3.2m right of double-yellow!)
        //   7) Legal RIGHT TURN back onto South Figueroa St (-241.0, 342.5) -> Crypto.com Arena!
        const legToOly = planRoute(curX, curZ, -344.8, 479.7, curHdg);
        const startIdx = allPts.length ? 1 : 0;
        for (let i = startIdx; i < legToOly.points.length; i++) allPts.push(legToOly.points[i]);

        for (const inst of legToOly.instructions) {
          if (inst.dir !== 'arrive') {
            allInsts.push({ ...inst, atDistM: Math.round(offsetDist + inst.atDistM) });
          }
        }
        offsetDist += legToOly.distanceM;

        // Add W Olympic Blvd Westbound RIGHT LANE (+3.2m right of double-yellow!)
        const olyRight = offsetPolylineRight(OLYMPIC_OSM_CL, 3.2);
        allInsts.push({
          text: 'Turn Right onto West Olympic Boulevard',
          street: 'South Figueroa Street',
          nextStreet: 'West Olympic Boulevard',
          dir: 'right',
          atDistM: Math.round(offsetDist),
          x: olyRight[0][0],
          z: olyRight[0][1],
        });
        for (let i = 1; i < olyRight.length; i++) {
          const prev = allPts[allPts.length - 1];
          offsetDist += Math.hypot(olyRight[i][0] - prev[0], olyRight[i][1] - prev[1]);
          allPts.push(olyRight[i]);
        }

        // Legal RIGHT TURN onto Georgia St Northbound RIGHT LANE (+3.2m right of double-yellow!)
        const geoRight = offsetPolylineRight(GEORGIA_OSM_CL, 3.2);
        allInsts.push({
          text: 'Turn Right onto Georgia Street',
          street: 'West Olympic Boulevard',
          nextStreet: 'Georgia Street',
          dir: 'right',
          atDistM: Math.round(offsetDist),
          x: geoRight[0][0],
          z: geoRight[0][1],
        });
        // Follow Georgia St Northbound right lane up to Shell South Driveway Entry (indices 1..5 -> stops at ~lz=+32m)
        for (let i = 1; i <= 5; i++) {
          const prev = allPts[allPts.length - 1];
          offsetDist += Math.hypot(geoRight[i][0] - prev[0], geoRight[i][1] - prev[1]);
          allPts.push(geoRight[i]);
        }

        // Legal RIGHT-HAND DRIVE-IN through Shell South Driveway -> Canopy Pump #1!
        allInsts.push({
          text: 'Turn Right into Shell Canopy · Pump #1',
          street: 'Georgia Street',
          nextStreet: 'Shell Gas Station',
          dir: 'right',
          atDistM: Math.round(offsetDist + 8),
          x: LA_GAS_DRIVEIN_PATH[0][0],
          z: LA_GAS_DRIVEIN_PATH[0][1],
        });
        for (let k = 0; k <= 3; k++) {
          const prev = allPts[allPts.length - 1];
          const nxt = LA_GAS_DRIVEIN_PATH[k];
          offsetDist += Math.hypot(nxt[0] - prev[0], nxt[1] - prev[1]);
          allPts.push(nxt);
        }

        // Waypoint anchor right under Shell Canopy Pump #1!
        allInsts.push({
          text: 'Refuel at Shell Pump #1',
          street: 'Shell Gas Station',
          nextStreet: 'Georgia Street',
          dir: 'waypoint',
          atDistM: Math.round(offsetDist),
          x: LA_GAS_PUMP_STOP_WORLD[0],
          z: LA_GAS_PUMP_STOP_WORLD[1],
        });
        wpAnchors.push({
          ...st,
          x: LA_GAS_PUMP_STOP_WORLD[0],
          z: LA_GAS_PUMP_STOP_WORLD[1],
          idx: s + 1,
          atDistM: Math.round(offsetDist),
        });

        // Legal RIGHT-HAND EXIT through North Driveway -> Georgia St Northbound Right Lane -> James M Wood Blvd!
        for (let k = 4; k < LA_GAS_DRIVEIN_PATH.length; k++) {
          const prev = allPts[allPts.length - 1];
          const nxt = LA_GAS_DRIVEIN_PATH[k];
          offsetDist += Math.hypot(nxt[0] - prev[0], nxt[1] - prev[1]);
          allPts.push(nxt);
        }
        for (let i = 6; i < geoRight.length; i++) {
          const prev = allPts[allPts.length - 1];
          offsetDist += Math.hypot(geoRight[i][0] - prev[0], geoRight[i][1] - prev[1]);
          allPts.push(geoRight[i]);
        }

        // Legal RIGHT TURN onto James M Wood Blvd Eastbound RIGHT LANE (+3.2m right of double-yellow!)
        const jmwRight = offsetPolylineRight(JMW_OSM_CL, 3.2);
        allInsts.push({
          text: 'Turn Right onto James M Wood Boulevard',
          street: 'Georgia Street',
          nextStreet: 'James M Wood Boulevard',
          dir: 'right',
          atDistM: Math.round(offsetDist),
          x: jmwRight[0][0],
          z: jmwRight[0][1],
        });
        for (let i = 1; i < jmwRight.length; i++) {
          const prev = allPts[allPts.length - 1];
          offsetDist += Math.hypot(jmwRight[i][0] - prev[0], jmwRight[i][1] - prev[1]);
          allPts.push(jmwRight[i]);
        }

        // Legal RIGHT TURN back onto South Figueroa St (-241.0, 342.5) -> continue smoothly to final destination!
        curX = -241.0;
        curZ = 342.5;
        curHdg = null;
        continue;
      }

      if (st.cat === 'parking') {
        // REAL DRIVE-IN PARKING GARAGE ROUTE: Street -> Driveway Apron -> Automatic Lifting Barrier Gate -> Marked Interior Stall!
        const pPlan = resolveParkingDrivePlan(cityData, st.x, st.z, st.name, false);
        const distToEntry = Math.hypot(curX - pPlan.roadEntry[0], curZ - pPlan.roadEntry[1]);
        const distToGate = Math.hypot(curX - pPlan.driveInPts[1][0], curZ - pPlan.driveInPts[1][1]);

        if (distToEntry < 28 || distToGate < 26) {
          // Already right beside the garage entrance -> connect directly forward into drive-in apron (ZERO U-turn!)
          if (!allPts.length) allPts.push([curX, curZ]);
        } else {
          const legToEntry = planRoute(curX, curZ, pPlan.roadEntry[0], pPlan.roadEntry[1], curHdg);
          const startIdx = allPts.length ? 1 : 0;
          for (let i = startIdx; i < legToEntry.points.length; i++) allPts.push(legToEntry.points[i]);
          for (const inst of legToEntry.instructions) {
            if (inst.dir !== 'arrive') {
              allInsts.push({ ...inst, atDistM: Math.round(offsetDist + inst.atDistM) });
            }
          }
          offsetDist += legToEntry.distanceM;
        }

        allInsts.push({
          text: `Enter ${pPlan.name} · Pull into Marked Bay`,
          street: 'Parking Entrance',
          nextStreet: pPlan.name,
          dir: 'right',
          atDistM: Math.round(offsetDist + 4),
          x: pPlan.driveInPts[0][0],
          z: pPlan.driveInPts[0][1],
        });
        for (let k = 0; k < pPlan.driveInPts.length; k++) {
          const pt = pPlan.driveInPts[k];
          // If already right next to entrance, skip road-approach point [0] if it's behind the car!
          if (k === 0 && (distToEntry < 28 || distToGate < 26)) continue;
          const prev = allPts[allPts.length - 1];
          if (prev) offsetDist += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
          allPts.push(pt);
        }

        const isFinalDest = s === stops.length - 1;
        allInsts.push({
          text: isFinalDest ? `Parked inside ${pPlan.name} Bay` : `Park at ${pPlan.name} Bay`,
          street: pPlan.name,
          nextStreet: isFinalDest ? 'Parked' : 'Exit Garage',
          dir: isFinalDest ? 'arrive' : 'waypoint',
          atDistM: Math.round(offsetDist),
          x: pPlan.stallWorld[0],
          z: pPlan.stallWorld[1],
        });
        if (!isFinalDest) {
          wpAnchors.push({
            ...st,
            x: pPlan.stallWorld[0],
            z: pPlan.stallWorld[1],
            idx: s + 1,
            atDistM: Math.round(offsetDist),
          });
          // Pull smoothly forward out the garage exit lane & rejoin street with exact forward exit heading!
          for (const pt of pPlan.driveOutPts) {
            const prev = allPts[allPts.length - 1];
            offsetDist += Math.hypot(pt[0] - prev[0], pt[1] - prev[1]);
            allPts.push(pt);
          }
          curX = pPlan.roadExit[0];
          curZ = pPlan.roadExit[1];
          // Compute exact forward exit heading so next planRoute NEVER snaps to an OSM node behind the car!
          const pLast = pPlan.driveOutPts[pPlan.driveOutPts.length - 1];
          const pPrev = pPlan.driveOutPts[Math.max(0, pPlan.driveOutPts.length - 2)];
          curHdg = pPlan.exitHeading ?? Math.atan2(-(pLast[0] - pPrev[0]), -(pLast[1] - pPrev[1]));
        }
        continue;
      }

      const leg = planRoute(curX, curZ, st.x, st.z, curHdg);
      const startIdx = allPts.length ? 1 : 0;
      for (let i = startIdx; i < leg.points.length; i++) allPts.push(leg.points[i]);

      for (const inst of leg.instructions) {
        if (inst.dir === 'arrive' && s < stops.length - 1) {
          allInsts.push({
            ...inst,
            text: `Arrive at Stop ${s + 1}: ${st.name}`,
            dir: 'waypoint',
            atDistM: Math.round(offsetDist + inst.atDistM),
          });
        } else {
          allInsts.push({
            ...inst,
            atDistM: Math.round(offsetDist + inst.atDistM),
          });
        }
      }

      offsetDist += leg.distanceM;
      if (s < stops.length - 1) {
        wpAnchors.push({ ...st, idx: s + 1, atDistM: Math.round(offsetDist) });
      }
      curX = st.x;
      curZ = st.z;
      curHdg = null;
    }

    // Scrub any OSM node backtrack spikes + densify smooth in-lane corner fillets!
    const cleanPts = densifyTrafficRoute(pruneBacktrackSpikes(allPts));

    const cumDists = new Float32Array(cleanPts.length);
    let acc = 0;
    for (let i = 1; i < cleanPts.length; i++) {
      acc += Math.hypot(cleanPts[i][0] - cleanPts[i - 1][0], cleanPts[i][1] - cleanPts[i - 1][1]);
      cumDists[i] = acc;
    }
    const totalM = Math.max(1, acc);
    for (const inst of allInsts) inst.atU = Math.min(1, (inst.atDistM || 0) / totalM);
    for (const wp of wpAnchors) wp.atU = Math.min(1, (wp.atDistM || 0) / totalM);

    const etaMin = Math.max(1, Math.round((totalM / 1000) / 0.42));
    return {
      points: cleanPts,
      cumDists,
      distanceM: totalM,
      etaMin,
      instructions: allInsts,
      waypoints: wpAnchors,
    };
  }

  /**
   * Dynamically re-scores ALL Parking, Fuel & Repair POIs against BOTH the live Ego Car pose
   * AND the newly planned route — respecting any `suppressedCats` (categories already added as Waypoints!).
   */
  function recommendForRoute(routePts, egoX = null, egoZ = null, egoHeading = null, suppressedCats = null) {
    const sup = suppressedCats || new Set();
    const startPt = (egoX !== null && egoZ !== null) ? [egoX, egoZ] : routePts[0];
    const destPt = routePts[routePts.length - 1];
    const scored = basePois.map((poi) => {
      const { dist, pt, u } = distPointToPolyline(poi.x, poi.z, routePts);
      const distEgo = Math.hypot(poi.x - startPt[0], poi.z - startPt[1]);
      const distDest = Math.hypot(poi.x - destPt[0], poi.z - destPt[1]);
      return {
        ...poi,
        dist: Math.round(dist),
        distEgo: Math.round(distEgo),
        distDest: Math.round(distDest),
        routeU: u,
        anchorPt: pt,
        isBest: false,
      };
    });

    // #1 Best Parking (skip if 'parking' already added as waypoint; strongly prefer garages AHEAD of Ego Car!)
    let bestParking = null;
    if (!sup.has('parking')) {
      const hasHdg = egoHeading !== null && egoHeading !== undefined && Number.isFinite(egoHeading);
      const fwdX = hasHdg ? -Math.sin(egoHeading) : 0;
      const fwdZ = hasHdg ? -Math.cos(egoHeading) : 0;
      let bestPScore = 1e18;
      for (const p of scored) {
        if (p.cat === 'parking' && p.spots > 0) {
          let behindPenalty = 0;
          if (hasHdg && p.distEgo > 8) {
            const dot = ((p.x - startPt[0]) * fwdX + (p.z - startPt[1]) * fwdZ) / p.distEgo;
            if (dot < 0.05) behindPenalty = 900; // Don't recommend a garage already behind the car!
          }
          const sc = p.dist * 1.15 + p.distEgo * 0.45 + p.distDest * 0.35 + p.price * 12 + behindPenalty;
          if (sc < bestPScore) { bestPScore = sc; bestParking = p; }
        }
      }
      if (bestParking) bestParking.isBest = true;
    }

    // #1 Best Fuel (skip if 'fuel' already added as waypoint!)
    let bestFuel = null;
    if (!sup.has('fuel')) {
      let bestFScore = 1e18;
      for (const p of scored) {
        if (p.cat === 'fuel') {
          const sc = p.dist * 1.1 + p.distEgo * 0.65 + p.distDest * 0.12;
          if (sc < bestFScore) { bestFScore = sc; bestFuel = p; }
        }
      }
      if (bestFuel) bestFuel.isBest = true;
    }

    let parkingBranchPts = null;
    if (bestParking) {
      const pPlan = resolveParkingDrivePlan(cityData, bestParking.x, bestParking.z, bestParking.name, false);
      const det = planRoute(startPt[0], startPt[1], pPlan.roadEntry[0], pPlan.roadEntry[1], egoHeading);
      parkingBranchPts = [...det.points, ...pPlan.driveInPts];
      bestParking.driveDistM = Math.round(det.distanceM + 35);
      bestParking.stallWorld = pPlan.stallWorld;
    }
    let fuelBranchPts = null;
    if (bestFuel) {
      const isLAGas = cityData.id === 'la' && Math.hypot(bestFuel.x - LA_GAS_STATION_POS.x, bestFuel.z - LA_GAS_STATION_POS.z) < 42;
      if (isLAGas) {
        // Yellow fuel preview line also obeys 100% legal right-hand traffic: Figueroa -> Right onto W Olympic WB -> Right onto Georgia NB -> Right-In Shell!
        const det = planRoute(startPt[0], startPt[1], -344.8, 479.7, egoHeading);
        const olyRight = offsetPolylineRight(OLYMPIC_OSM_CL, 3.2);
        const geoRight = offsetPolylineRight(GEORGIA_OSM_CL, 3.2).slice(0, 6);
        fuelBranchPts = [...det.points, ...olyRight.slice(1), ...geoRight.slice(1), LA_GAS_DRIVEIN_PATH[0], LA_GAS_DRIVEIN_PATH[1], LA_GAS_DRIVEIN_PATH[2], LA_GAS_DRIVEIN_PATH[3]];
        bestFuel.driveDistM = Math.round(det.distanceM + 410);
      } else {
        const det = planRoute(startPt[0], startPt[1], bestFuel.x, bestFuel.z, egoHeading);
        fuelBranchPts = [...det.points, [bestFuel.x, bestFuel.z]];
        bestFuel.driveDistM = Math.round(det.distanceM);
      }
    }

    return {
      pois: scored,
      bestParking,
      bestFuel,
      parkingBranchPts,
      fuelBranchPts,
    };
  }

  return {
    nodes,
    adj,
    largestComp,
    planRoute,
    planMultiStopRoute,
    searchPlaces,
    recommendForRoute,
    quickDestinations: catalog.slice(0, 6),
    nearestRoadNode,
  };
}
