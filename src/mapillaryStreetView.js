import * as THREE from 'three';
import { localXZToLatLon, egoHeadingToCompassDeg } from './googleStreetView.js';

const STORAGE_KEY = 'agy_mapillary_client_token';

function angleDiffDeg(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  return d;
}

/**
 * Real Mapillary Open Street-Level Photography + 360° Equirectangular Sphere Controller!
 * - Queries Mapillary Graph API v4 (`graph.mapillary.com/images`) in cached ~320m spatial grid cells.
 * - Matches Ego Car's exact live (lat, lng, compass heading) as you drive anywhere in LA or Houston!
 * - Supports BOTH:
 *     1) True 360° Panoramas (`is_pano = true`) mapped onto a live 3D Three.js Equirectangular Dome
 *        so steering left/right rotates real 360° street photography smoothly at 120 FPS!
 *     2) Forward Dashcam Street Photos (`is_pano = false`) rendered with silky A/B crossfade
 *        and subtle yaw-tracked parallax behind our transparent 3D AR navigation carpet!
 */
export function createMapillaryStreetViewController(backdropEl, scene) {
  let token = (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY)) || '';
  let active = false;
  let currentCity = '';
  let currentPhotoId = null;
  let currentPhotoIsPano = false;
  let currentPhotoHeading = 0;
  let hasRenderedPhoto = false;

  // Spatial cell cache: key "city_gx_gz" -> array of photos
  const cellCache = new Map();
  const pendingCells = new Set();
  const imgPreloadCache = new Map();

  // Dual A/B <img> crossfade elements (NO crossorigin attribute so fbcdn.net images NEVER fail CORS!)
  backdropEl.innerHTML = `
    <img class="mly-img" id="mlyImgA" alt="" />
    <img class="mly-img" id="mlyImgB" alt="" />
    <div class="mly-meta" id="mlyMeta">Mapillary Street View</div>
  `;
  const imgA = backdropEl.querySelector('#mlyImgA');
  const imgB = backdropEl.querySelector('#mlyImgB');
  const metaEl = backdropEl.querySelector('#mlyMeta');
  let frontIsA = true;

  // 3D Equirectangular Panorama Sphere for true 360° Mapillary panoramas!
  const panoGeo = new THREE.SphereGeometry(950, 48, 28);
  panoGeo.scale(-1, 1, 1); // Render inside-out around driver camera
  const panoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false });
  const panoSphere = new THREE.Mesh(panoGeo, panoMat);
  panoSphere.visible = false;
  panoSphere.renderOrder = -10;
  scene.add(panoSphere);

  const texLoader = new THREE.TextureLoader();
  texLoader.setCrossOrigin('anonymous');

  async function testAndSaveToken(rawToken) {
    const clean = (rawToken || '').trim();
    if (!clean.startsWith('MLY|')) {
      throw new Error('Mapillary Client Token must start with "MLY|" (click "View" under Client Token column, not App ID).');
    }
    const testUrl = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(clean)}&fields=id,compass_angle,is_pano,thumb_1024_url,geometry&bbox=-118.262,34.047,-118.258,34.051&limit=3`;
    const resp = await fetch(testUrl);
    const json = await resp.json();
    if (!resp.ok || json.error) {
      throw new Error(json.error?.message || `HTTP ${resp.status}`);
    }
    token = clean;
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, clean);
    cellCache.clear();
    return json.data?.length || 0;
  }

  async function fetchCell(cityKey, lat, lng, cellKey) {
    if (!token || cellCache.has(cellKey) || pendingCells.has(cellKey)) return;
    pendingCells.add(cellKey);
    const fields = 'id,computed_geometry,geometry,computed_compass_angle,compass_angle,is_pano,thumb_2048_url,thumb_1024_url,captured_at';

    async function queryBox(dLat, dLng, lim) {
      const bbox = `${(lng - dLng).toFixed(5)},${(lat - dLat).toFixed(5)},${(lng + dLng).toFixed(5)},${(lat + dLat).toFixed(5)}`;
      const url = `https://graph.mapillary.com/images?access_token=${encodeURIComponent(token)}&fields=${fields}&bbox=${bbox}&limit=${lim}`;
      const resp = await fetch(url);
      if (!resp.ok) return [];
      const json = await resp.json();
      return (json.data || [])
        .map((it) => {
          const coords = it.computed_geometry?.coordinates || it.geometry?.coordinates;
          if (!coords) return null;
          const hdg = it.computed_compass_angle ?? it.compass_angle ?? 0;
          return {
            id: it.id,
            lng: coords[0],
            lat: coords[1],
            hdg,
            isPano: !!it.is_pano,
            url: it.thumb_2048_url || it.thumb_1024_url || '',
            ts: it.captured_at || 0,
          };
        })
        .filter((x) => x && x.url);
    }

    try {
      // Fast ~200m bbox query (returns in <1s on Mapillary v4!); widen slightly only if empty!
      let list = await queryBox(0.0018, 0.0022, 60);
      if (list.length === 0) {
        list = await queryBox(0.0032, 0.0038, 40);
      }
      cellCache.set(cellKey, list);
    } catch {
      // ignore transient fetch errors
    } finally {
      pendingCells.delete(cellKey);
    }
  }

  function showFlatImage(photo) {
    panoSphere.visible = false;
    const nextImg = frontIsA ? imgB : imgA;
    const prevImg = frontIsA ? imgA : imgB;
    const onLoaded = () => {
      if (currentPhotoId !== photo.id || !active) return;
      nextImg.style.opacity = '1';
      prevImg.style.opacity = '0';
      frontIsA = !frontIsA;
      hasRenderedPhoto = true;
    };
    nextImg.onload = onLoaded;
    nextImg.src = photo.url;
    if (nextImg.complete && nextImg.naturalWidth > 0) onLoaded();
  }

  function showPhoto(photo, compassDeg) {
    if (!photo || photo.id === currentPhotoId) return;
    currentPhotoId = photo.id;
    currentPhotoIsPano = photo.isPano;
    currentPhotoHeading = photo.hdg;

    if (metaEl) {
      metaEl.textContent = `Mapillary ${photo.isPano ? '360° Pano' : 'Street View'} · ${photo.lat.toFixed(4)}, ${photo.lng.toFixed(4)}`;
    }

    if (photo.isPano) {
      // Try loading onto 3D Equirectangular Sphere; gracefully fall back to flat <img> if CDN blocks WebGL CORS!
      texLoader.load(
        photo.url,
        (tex) => {
          if (currentPhotoId !== photo.id || !active) { tex.dispose(); return; }
          tex.colorSpace = THREE.SRGBColorSpace;
          if (panoMat.map) panoMat.map.dispose();
          panoMat.map = tex;
          panoMat.needsUpdate = true;
          // Exact compass-to-Three.js alignment for scale(-1,1,1) equirectangular sphere:
          // u=0.5 (-X) rotated by (-PI/2 - hdgRad) points exactly along (sin(hdg), 0, -cos(hdg))!
          panoSphere.rotation.y = -Math.PI / 2 - (photo.hdg * Math.PI) / 180;
          panoSphere.visible = true;
          hasRenderedPhoto = true;
          imgA.style.opacity = '0';
          imgB.style.opacity = '0';
        },
        undefined,
        () => {
          currentPhotoIsPano = false;
          showFlatImage(photo);
        }
      );
    } else {
      showFlatImage(photo);
    }
  }

  function getCachedPhotosNear(cityKey, lat, lng) {
    const gx = Math.round(lng / 0.0028);
    const gz = Math.round(lat / 0.0024);
    const all = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${cityKey}_${gx + dx}_${gz + dz}`;
        if (cellCache.has(key)) all.push(...cellCache.get(key));
      }
    }
    const centerKey = `${cityKey}_${gx}_${gz}`;
    if (!cellCache.has(centerKey)) fetchCell(cityKey, lat, lng, centerKey);
    return all;
  }

  function setActive(isOn) {
    active = !!isOn && !!token;
    backdropEl.style.display = active ? 'block' : 'none';
    if (!active) {
      panoSphere.visible = false;
      hasRenderedPhoto = false;
    } else {
      currentPhotoId = null;
      hasRenderedPhoto = false;
    }
  }

  function syncPose(cityKey, egoX, egoZ, egoHeading) {
    if (!active || !token) return;
    currentCity = cityKey;
    const { lat, lng } = localXZToLatLon(cityKey, egoX, egoZ);
    const compass = egoHeadingToCompassDeg(egoHeading);

    // Keep 360° pano sphere centered on driver camera!
    panoSphere.position.set(egoX, 1.48, egoZ);

    const candidates = getCachedPhotosNear(cityKey, lat, lng);
    if (!candidates.length) {
      if (metaEl) metaEl.textContent = 'Loading real Mapillary street imagery for this block…';
      return;
    }

    // Score candidates: prefer close real photos matching current driving heading (with bonus for 360° panos!),
    // plus a guaranteed fallback to the closest photo/pano in the corridor so the screen is NEVER blank!
    const rLat = 111320.0;
    const rLon = 111320.0 * Math.cos((lat * Math.PI) / 180);
    let best = null;
    let bestScore = 1e18;
    let fallback = null;
    let fallbackDist = 1e18;

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const distM = Math.hypot((c.lng - lng) * rLon, (c.lat - lat) * rLat);
      if (distM < fallbackDist - (c.isPano ? 60 : 0)) {
        fallbackDist = distM - (c.isPano ? 60 : 0);
        fallback = c;
      }
      if (distM > 260) continue;
      const aDiff = c.isPano ? 0 : Math.abs(angleDiffDeg(c.hdg, compass));
      if (!c.isPano && aDiff > 80) continue;
      const score = distM + aDiff * 0.85 - (c.isPano ? 28 : 0);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }

    const chosen = best || fallback;
    if (chosen) {
      showPhoto(chosen, compass);
      if (!currentPhotoIsPano) {
        const yawDelta = angleDiffDeg(compass, currentPhotoHeading);
        const shiftPct = Math.max(-8, Math.min(8, -yawDelta * 0.22));
        const activeImg = frontIsA ? imgA : imgB;
        activeImg.style.transform = `scale(1.16) translateX(${shiftPct.toFixed(2)}%)`;
      }
    }
  }

  return {
    getToken: () => token,
    isReady: () => !!token,
    isActive: () => active,
    hasPhotoReady: () => active && hasRenderedPhoto,
    isPanoVisible: () => active && panoSphere.visible,
    testAndSaveToken,
    setActive,
    syncPose,
  };
}
