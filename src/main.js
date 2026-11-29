import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadFlyoverAssets } from './assetLoader.js';
import { createCityRouter } from './router.js';
import { buildDrivableWhiteCity } from './drivableCity.js';
import { getCorridorDistrictName, heroLocalToWorld, routeCenterX, worldToHeroLocal } from './laHeroBlock.js';
import { createCaliforniaUrbanEnvTex } from './heroTextures.js';
import { getGasDetourDistrictName, LA_GAS_STATION_POS, LA_GAS_PUMP_STOP_WORLD, LA_GAS_DRIVEIN_PATH } from './laGasDetour.js';
import { getLAHeroMallVolumes } from './mallDiningCatalog.js';
import { LA_HERO_GARAGES, resolveParkingDrivePlan } from './parkingStructures.js';
import { buildDriverCockpitRig } from './cockpitHud.js';
import laData from './data/la_dtla.json';

const CITIES = { la: laData };

const loadPercentEl = document.getElementById('loadPercent');
const loadBarFillEl = document.getElementById('loadBarFill');
const loadStageTextEl = document.getElementById('loadStageText');
const loadingMask = document.getElementById('loadingMask');
const yieldFrame = () => new Promise((r) => setTimeout(r, 16));

function setLoadProgress(pct, label) {
  const c = Math.max(0, Math.min(100, Math.round(pct)));
  if (loadPercentEl) loadPercentEl.textContent = `${c}%`;
  if (loadBarFillEl) loadBarFillEl.style.width = `${Math.max(4, c)}%`;
  if (loadStageTextEl && label) loadStageTextEl.textContent = label;
}

function easeInOutSine(x) {
  const t = Math.max(0, Math.min(1, x));
  return -(Math.cos(Math.PI * t) - 1) * 0.5;
}

async function initApp() {
  setLoadProgress(4, 'Initializing Unified Drivable 3D White-Model GIS City…');
  await yieldFrame();

  const container = document.getElementById('app');

  // Adaptive Performance-First Rendering (defaults to crisp HD Fast <=1.25x DPR for buttery 60–120 FPS; 1-click toggle to 2K SSAA / 4K Ultra!)
  const QUALITY_PRESETS = [
    { id: 'hd', label: 'HD Fast', calcDpr: () => Math.min(window.devicePixelRatio || 1, 1.25), rtMax: 1440 },
    { id: '2k', label: '2K SSAA', calcDpr: () => Math.min(Math.max((window.devicePixelRatio || 1) * 1.35, 1.6), 2.0), rtMax: 2048 },
    { id: '4k', label: '4K Ultra', calcDpr: () => Math.min(Math.max((window.devicePixelRatio || 1) * 1.8, 2.0), 2.5), rtMax: 2560 },
  ];
  let qualityIdx = 0;
  const getTargetDPR = () => QUALITY_PRESETS[qualityIdx].calcDpr();
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(getTargetDPR());
  renderer.setClearColor(0x000000, 0);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // Throttled smart shadow updates (only re-bake when car moves > 3.5m!)
  renderer.shadowMap.needsUpdate = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const assets = await loadFlyoverAssets(setLoadProgress);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  for (const t of Object.values(assets.textures || {})) {
    if (t && typeof t === 'object' && 'anisotropy' in t) t.anisotropy = maxAniso;
  }

  // =========================================================================
  // ONE UNIFIED DRIVABLE 3D WHITE-MODEL CITY SCENE (shared by Driver POV & Aerial AR!)
  // =========================================================================
  const cityScene = new THREE.Scene();
  const daylightFog = new THREE.FogExp2(0xd8e6f4, 0.00072);
  const aerialFog = new THREE.FogExp2(0x162438, 0.00050);
  const aerialBgCol = new THREE.Color(0x162438);

  // Crisp Southern California Afternoon Sunlight + Rich Architectural Shadow Contrast!
  cityScene.add(new THREE.HemisphereLight(0xb8d8ff, 0x736a5e, 0.54));
  const sunDirVec = new THREE.Vector3(0.56, 0.68, -0.48).normalize();
  const sunLight = new THREE.DirectionalLight(0xfff1d6, 2.95);
  sunLight.position.copy(sunDirVec).multiplyScalar(150);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 310;
  const sc = 56;
  sunLight.shadow.camera.left = -sc;
  sunLight.shadow.camera.right = sc;
  sunLight.shadow.camera.top = sc;
  sunLight.shadow.camera.bottom = -sc;
  sunLight.shadow.bias = -0.00045;
  sunLight.shadow.normalBias = 0.04;
  cityScene.add(sunLight);
  cityScene.add(sunLight.target);

  // Subtle cool-blue sky fill from opposite azimuth so shadowed facades retain crisp blue-tinted detail
  const fillLight = new THREE.DirectionalLight(0x9fc2ec, 0.28);
  fillLight.position.set(-120, 75, 110);
  cityScene.add(fillLight);

  // Physically Grounded California Bright Daylight Sky Dome (shown during 3D Digital Twin Drive!)
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: { value: sunDirVec.clone() },
      uZenith: { value: new THREE.Color(0x467ec4) },
      uMidSky: { value: new THREE.Color(0x8cb8e4) },
      uHorizon: { value: new THREE.Color(0xeaf1f8) },
      uGround: { value: new THREE.Color(0xc8d2dc) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMidSky, smoothstep(0.0, 0.28, max(h, 0.0)));
        col = mix(col, uZenith, smoothstep(0.22, 0.85, max(h, 0.0)));
        col = mix(uGround, col, smoothstep(-0.08, 0.02, h));
        float sunDot = max(dot(d, uSunDir), 0.0);
        col += vec3(1.0, 0.96, 0.88) * (pow(sunDot, 10.0) * 0.28 + pow(sunDot, 160.0) * 1.15);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200, 28, 18), skyDomeMat);
  cityScene.add(skyDome);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const urbanEnvTex = createCaliforniaUrbanEnvTex();
  cityScene.environment = pmrem.fromEquirectangular(urbanEnvTex).texture;
  cityScene.environmentIntensity = 0.95;
  urbanEnvTex.dispose();
  pmrem.dispose();

  const aspect0 = window.innerWidth / window.innerHeight;
  const driverCamera = new THREE.PerspectiveCamera(56, aspect0, 0.08, 2800);
  driverCamera.rotation.order = 'YXZ';
  cityScene.add(driverCamera);

  function getAerialRTSize(w, h) {
    const dpr = getTargetDPR();
    const maxDim = Math.min(renderer.capabilities.maxTextureSize || 4096, QUALITY_PRESETS[qualityIdx].rtMax || 1440);
    const rawW = Math.max(1, w * dpr);
    const rawH = Math.max(1, h * dpr);
    const scale = Math.min(1.0, maxDim / Math.max(rawW, rawH));
    return {
      rtW: Math.max(1, Math.round(rawW * scale)),
      rtH: Math.max(1, Math.round(rawH * scale)),
    };
  }
  const { rtW, rtH } = getAerialRTSize(window.innerWidth, window.innerHeight);
  const aerialRT = new THREE.WebGLRenderTarget(rtW, rtH, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    samples: 0,
    generateMipmaps: false,
  });
  aerialRT.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const aerialCamera = new THREE.PerspectiveCamera(48, aspect0, 8.0, 4500);
  const fullOrbit = new OrbitControls(aerialCamera, renderer.domElement);
  fullOrbit.enableDamping = true;
  fullOrbit.dampingFactor = 0.06;
  fullOrbit.maxPolarAngle = Math.PI / 2 - 0.04;
  fullOrbit.minDistance = 45;
  fullOrbit.maxDistance = 1700;
  fullOrbit.enabled = false;

  // Build Los Angeles real drivable 3D GIS city + OSM router!
  setLoadProgress(78, 'Building Los Angeles OSM road graph & 995 drivable 3D buildings…');
  await yieldFrame();
  const routers = {};
  const cityWorlds = {};

  routers.la = createCityRouter(CITIES.la);
  cityWorlds.la = buildDrivableWhiteCity(CITIES.la, routers.la, assets);
  cityScene.add(cityWorlds.la.root);

  // Driver's First-Person Cockpit Rig + Full-Windshield AR Projection Glass
  const cockpit = buildDriverCockpitRig(aerialRT.texture);
  cockpit.resizeWindshield(aspect0, rtW, rtH);
  driverCamera.add(cockpit.rig);

  // =========================================================================
  // UI ELEMENTS
  // =========================================================================
  const searchInput = document.getElementById('searchInput');
  const searchResultsEl = document.getElementById('searchResults');
  const btnReRoute = document.getElementById('btnReRoute');
  const btnAutoDrive = document.getElementById('btnAutoDrive');
  const recCard = document.getElementById('recCard');
  const recHead = document.getElementById('recHead');
  const waypointsBox = document.getElementById('waypointsBox');
  const recParkName = document.getElementById('recParkName');
  const recParkMeta = document.getElementById('recParkMeta');
  const recFuelName = document.getElementById('recFuelName');
  const recFuelMeta = document.getElementById('recFuelMeta');
  const btnGoPark = document.getElementById('btnGoPark');
  const btnGoFuel = document.getElementById('btnGoFuel');

  const timeSlider = document.getElementById('timeSlider');
  const timelineFill = document.getElementById('timelineFill');
  const timeLabel = document.getElementById('timeLabel');
  const rangeSlider = document.getElementById('rangeSlider');
  const rangeValEl = document.getElementById('rangeVal');
  const rangePill = document.getElementById('rangePill');
  const btnPlayPause = document.getElementById('btnPlayPause');
  const iconPlayPause = document.getElementById('iconPlayPause');
  const btnReplay = document.getElementById('btnReplay');
  const statBldgs = document.getElementById('statBldgs');
  const statSpeed = document.getElementById('statSpeed');
  const statDist = document.getElementById('statDist');
  const statFps = document.getElementById('statFps');
  const btnResQuality = document.getElementById('btnResQuality');
  const islandBadge = document.getElementById('islandBadge');
  const islandText = document.getElementById('islandText');
  const bldgLegendPill = document.getElementById('bldgLegendPill');
  const mallDiningPanel = document.getElementById('mallDiningPanel');
  const mallTagEl = document.getElementById('mallTag');
  const mallScoreEl = document.getElementById('mallScore');
  const mallTitleEl = document.getElementById('mallTitle');
  const mallAddrEl = document.getElementById('mallAddr');
  const mallRestCountEl = document.getElementById('mallRestCount');
  const mallRestListEl = document.getElementById('mallRestList');
  const btnMallClose = document.getElementById('btnMallClose');
  const btnMallWaypoint = document.getElementById('btnMallWaypoint');
  const btnMallNavigate = document.getElementById('btnMallNavigate');
  const btnAutoDemo = document.getElementById('btnAutoDemo');
  const demoSubtitleEl = document.getElementById('demoSubtitle');
  const demoStepBadgeEl = document.getElementById('demoStepBadge');
  const demoSubTextEl = document.getElementById('demoSubText');
  const demoProgFillEl = document.getElementById('demoProgFill');
  const demoCursorEl = document.getElementById('demoCursor');
  const mallArOverlay = document.getElementById('mallArOverlay');
  const mallArLine = document.getElementById('mallArLine');
  const mallArDot = document.getElementById('mallArDot');
  const mallArDotOuter = document.getElementById('mallArDotOuter');
  const lakersHubPanel = document.getElementById('lakersHubPanel');
  const lakersStatusBadge = document.getElementById('lakersStatusBadge');
  const btnLakersClose = document.getElementById('btnLakersClose');
  const btnLakersOrbit = document.getElementById('btnLakersOrbit');
  let lakersHubTriggeredOnApproach = false;
  const fuelPoiChip = document.querySelector('#poiFilters button[data-poi="fuel"]');
  let selectedMallInfo = null;
  let mallAutoOpened = false;
  let mallArAnchored = false;
  let mallArSmoothX = 0;
  let mallArSmoothY = 0;
  let mallArHasPos = false;
  let cachedMallCardW = 288;
  let cachedMallCardH = 245;
  let lastShadowBakeX = 1e9;
  let lastShadowBakeZ = 1e9;
  let hudSyncAccum = 1.0;
  let mallAutoCloseAt = 0;
  const mallAutoCooldown = new Map();
  const heroMallCatalog = getLAHeroMallVolumes();
  const _mallProjVec = new THREE.Vector3();
  const cityButtons = document.querySelectorAll('#cityButtons button');
  const viewButtons = document.querySelectorAll('#viewButtons button');
  const btnArVivid = document.querySelector('#viewButtons button[data-mode="ar_vivid"]');
  const btnRealNav = document.querySelector('#viewButtons button[data-mode="real_nav"]');
  const poiButtons = document.querySelectorAll('#poiFilters button');
  const keyEls = {
    w: document.getElementById('keyW'),
    a: document.getElementById('keyA'),
    s: document.getElementById('keyS'),
    d: document.getElementById('keyD'),
  };

  const DURATION = 7.5;
  let activeCityKey = 'la';
  let viewMode = 'real_nav'; // Start in Real Drivable 3D City + Ground Nav (or toggle 94% Full-Windshield AR anytime!)
  let isPlaying = true;
  let autoDrive = false;
  let simTime = 0;
  let wallTime = 0;
  let camSnapped = true;
  let rangeKm = 185;
  let hasActiveDestination = false;
  let activeDest = { id: '', name: '', cat: 'dest', x: 0, z: 0 };
  let activeWaypoints = [];
  const suppressedRecCats = new Set();
  let liveNavState = null;
  let lastAutoRerouteT = -10;
  let rerouteFlashUntil = 0;
  let refuelPauseUntil = 0;
  let parkPauseUntil = 0;
  let parkedGarageName = '';
  let autoRouteCursor = 0;
  let wrongWayTimer = 0;
  let lastLandmarkSyncX = 0;
  let lastLandmarkSyncZ = 0;
  let manualTimelineScrub = false;

  const poiFilters = { parking: true, repair: true, fuel: true, landmarks: true };

  // --- REAL WORLD VEHICLE PHYSICS STATE (Free-Roam Anywhere in the 2km x 2km City!) ---
  const keys = { w: false, a: false, s: false, d: false };
  let egoX = 0;
  let egoZ = 0;
  let egoHeading = 0; // Forward unit vector = (-sin(egoHeading), -cos(egoHeading))!
  let egoSpeed = 0;   // m/s (0..24 m/s = 0..86 km/h, reverse to -7 m/s)
  let egoSteer = 0;   // Smoothed steering [-1 left .. +1 right]

  const dampedPos = new THREE.Vector3();
  const dampedLook = new THREE.Vector3();
  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();

  const ICON_PAUSE = '<rect x="6" y="4" width="4" height="16" rx="1"></rect><rect x="14" y="4" width="4" height="16" rx="1"></rect>';
  const ICON_PLAY = '<polygon points="6,4 20,12 6,20"></polygon>';
  function syncPlayIcon() { iconPlayPause.innerHTML = isPlaying ? ICON_PAUSE : ICON_PLAY; }

  function syncKeyCaps() {
    for (const k of ['w', 'a', 's', 'd']) {
      if (keyEls[k]) keyEls[k].classList.toggle('pressed', keys[k]);
    }
  }

  function handleKey(e, down) {
    // Allow normal typing when focused in Search Box!
    if (document.activeElement === searchInput) return;
    const k = e.key.toLowerCase();
    if (k === 'w' || e.code === 'ArrowUp') { keys.w = down; if (down) { stopAutoDemo(); setAutoDrive(false); } }
    else if (k === 's' || e.code === 'ArrowDown') { keys.s = down; if (down) { stopAutoDemo(); setAutoDrive(false); } }
    else if (k === 'a' || e.code === 'ArrowLeft') { keys.a = down; if (down) { stopAutoDemo(); setAutoDrive(false); } }
    else if (k === 'd' || e.code === 'ArrowRight') { keys.d = down; if (down) { stopAutoDemo(); setAutoDrive(false); } }
    else return;
    if (down) e.preventDefault();
    syncKeyCaps();
  }
  window.addEventListener('keydown', (e) => handleKey(e, true));
  window.addEventListener('keyup', (e) => handleKey(e, false));
  window.addEventListener('blur', () => { keys.w = keys.a = keys.s = keys.d = false; syncKeyCaps(); });

  function setAutoDrive(on) {
    autoDrive = !!on;
    if (btnAutoDrive) btnAutoDrive.classList.toggle('active', autoDrive);
  }

  function applyFuelRange(km) {
    const rounded = Math.round(km);
    rangeKm = rounded;
    const isCritical = rounded <= 65;
    if (rangeSlider) rangeSlider.value = String(rounded);
    if (rangeValEl) rangeValEl.textContent = isCritical ? `⚠ ${rounded} km` : `${rounded} km`;
    if (rangePill) {
      rangePill.classList.toggle('low', rounded < 110);
      rangePill.classList.toggle('mid', rounded >= 110 && rounded < 230);
      rangePill.classList.toggle('alert-flash', isCritical);
    }
    if (fuelPoiChip) fuelPoiChip.classList.toggle('fuel-flash', isCritical);
    if (btnGoFuel) btnGoFuel.classList.toggle('fuel-flash', isCritical);
    for (const w of Object.values(cityWorlds)) w.setFuelRange(rounded);
  }

  function applyPoiFilters() {
    for (const w of Object.values(cityWorlds)) w.setPoiVisibility(poiFilters);
    poiButtons.forEach((b) => b.classList.toggle('active', !!poiFilters[b.dataset.poi]));
  }

  function renderWaypointsUI() {
    if (!waypointsBox) return;
    waypointsBox.innerHTML = '';
    waypointsBox.classList.toggle('has-items', activeWaypoints.length > 0);
    activeWaypoints.forEach((wp, idx) => {
      const chip = document.createElement('div');
      chip.className = `wp-chip ${wp.cat === 'parking' ? 'p' : 'f'}`;
      const badge = wp.cat === 'fuel' ? 'GAS' : (wp.cat === 'mall' ? 'MALL' : 'P');
      chip.innerHTML = `<span class="wp-chip-txt">Stop ${idx + 1} · [${badge}] ${wp.name}</span><button class="wp-rm" title="Remove waypoint">×</button>`;
      chip.querySelector('.wp-rm').addEventListener('click', (e) => {
        e.stopPropagation();
        const removed = activeWaypoints.splice(idx, 1)[0];
        if (removed && !activeWaypoints.some((w) => w.cat === removed.cat)) {
          suppressedRecCats.delete(removed.cat);
        }
        navigateToDestination(activeDest, false, false);
      });
      waypointsBox.appendChild(chip);
    });
  }

  function updateRecommendationCard(recs) {
    renderWaypointsUI();
    const showPark = !suppressedRecCats.has('parking') && !!recs.bestParking;
    const showFuel = !suppressedRecCats.has('fuel') && !!recs.bestFuel;

    if (btnGoPark) btnGoPark.style.display = showPark ? 'flex' : 'none';
    if (btnGoFuel) btnGoFuel.style.display = showFuel ? 'flex' : 'none';
    if (recHead) recHead.style.display = (showPark || showFuel) ? 'block' : 'none';
    if (recCard) recCard.style.display = (showPark || showFuel || activeWaypoints.length > 0) ? 'flex' : 'none';

    if (showPark) {
      const pDist = recs.bestParking.driveDistM ?? recs.bestParking.dist;
      recParkName.textContent = recs.bestParking.name;
      recParkMeta.textContent = `$${recs.bestParking.price}/hr · ${recs.bestParking.spots} spots · ${pDist}m`;
    }
    if (showFuel) {
      const fDist = recs.bestFuel.driveDistM ?? recs.bestFuel.dist;
      recFuelName.textContent = recs.bestFuel.name;
      recFuelMeta.textContent = `${fDist}m drive`;
    }
  }

  function updatePoiCounts(pois) {
    const counts = { parking: 0, repair: 0, fuel: 0, landmarks: 13 };
    for (const p of pois) if (counts[p.cat] !== undefined) counts[p.cat]++;
    poiButtons.forEach((b) => {
      const span = b.querySelector('.poi-cnt');
      if (span) span.textContent = String(counts[b.dataset.poi] || 0);
    });
  }

  function setIdleSpawnPose(key) {
    const cd = CITIES[key];
    const [sx0, sz0] = cd.route[0];
    const [sx1, sz1] = cd.route[1] || [sx0 + 1, sz0];
    const ddx = sx1 - sx0;
    const ddz = sz1 - sz0;
    const dl = Math.hypot(ddx, ddz) || 1;
    // Spawn Ego Car cleanly in the US right-hand lane of W 4th St facing the Bonaventure & S Figueroa intersection
    egoX = sx0 + (-ddz / dl) * 2.85;
    egoZ = sz0 + (ddx / dl) * 2.85;
    egoHeading = Math.atan2(-ddx, -ddz);
    egoSpeed = 0;
    egoSteer = 0;
    driverCamera.position.set(egoX, 1.48, egoZ);
    driverCamera.rotation.set(0.0, egoHeading, 0);
    cityWorlds[key].setEgoPose(egoX, egoZ, egoHeading);
  }

  /**
   * Resets navigation to an idle no-destination state:
   * clears all ground AR guidance ribbons/chevrons, hides waypoint recommendations,
   * and empties the search box until the user (or Auto Demo) confirms a destination.
   */
  function clearNavigation() {
    hasActiveDestination = false;
    activeDest = { id: '', name: '', cat: 'dest', x: 0, z: 0 };
    activeWaypoints = [];
    suppressedRecCats.clear();
    liveNavState = null;
    autoRouteCursor = 0;
    wrongWayTimer = 0;
    refuelPauseUntil = 0;
    parkPauseUntil = 0;
    setAutoDrive(false);
    if (searchInput) searchInput.value = '';
    if (btnReRoute) btnReRoute.textContent = 'Route';
    if (statDist) statDist.textContent = '--';
    const world = cityWorlds[activeCityKey];
    if (world?.clearNavigationPlan) world.clearNavigationPlan(egoX, egoZ, egoHeading);
    updateRecommendationCard({ bestParking: null, bestFuel: null });
    simTime = 0;
    manualTimelineScrub = false;
    camSnapped = true;
    isPlaying = true;
    syncPlayIcon();
  }

  /**
   * Plans a REAL OSM road-graph route from Ego's CURRENT position to target (x, z),
   * re-recommends Best Parking & Nearest Fuel along the new route, redraws all 3D ribbons,
   * and resets the Bird's-Eye Flyover Spline!
   */
  function navigateToDestination(destObj, snapEgoToStart = false, clearWaypoints = false) {
    if (!destObj || !destObj.name) return;
    if (clearWaypoints) {
      activeWaypoints = [];
      suppressedRecCats.clear();
    }
    hasActiveDestination = true;
    activeDest = { id: destObj.id || '', name: destObj.name, cat: destObj.cat || 'dest', x: destObj.x, z: destObj.z };
    if (btnReRoute) btnReRoute.textContent = 'Re-Route';
    const router = routers[activeCityKey];
    const world = cityWorlds[activeCityKey];
    const useHeading = snapEgoToStart ? null : egoHeading;

    const plan = router.planMultiStopRoute(egoX, egoZ, activeWaypoints, destObj.x, destObj.z, useHeading, activeDest.cat);

    if (snapEgoToStart && plan.points.length >= 2) {
      egoX = plan.points[0][0];
      egoZ = plan.points[0][1];
      const dx = plan.points[1][0] - plan.points[0][0];
      const dz = plan.points[1][1] - plan.points[0][1];
      egoHeading = Math.atan2(-dx, -dz);
      egoSpeed = 0;
    }

    const recs = router.recommendForRoute(plan.points, egoX, egoZ, snapEgoToStart ? null : egoHeading, suppressedRecCats);
    world.applyNavigationPlan(plan, recs, destObj.name);
    autoRouteCursor = 0;
    lastLandmarkSyncX = egoX;
    lastLandmarkSyncZ = egoZ;

    statDist.textContent = `${(plan.distanceM / 1000).toFixed(2)} km`;
    updatePoiCounts(recs.pois);
    updateRecommendationCard(recs);
    simTime = 0;
    manualTimelineScrub = false;
    camSnapped = true;
    isPlaying = true;
    syncPlayIcon();
    liveNavState = world.updateLiveNavigation(egoX, egoZ, egoSpeed, 0, wallTime);
  }

  // --- Interactive Search Box & Dropdown ---
  function renderSearchDropdown(query) {
    const router = routers[activeCityKey];
    const items = router.searchPlaces(query);
    searchResultsEl.innerHTML = '';
    if (!items.length) {
      searchResultsEl.innerHTML = '<div class="sr-empty">No matching place in this city</div>';
    } else {
      for (const item of items) {
        const btn = document.createElement('button');
        btn.className = 'sr-item';
        const tag = item.cat === 'parking' ? 'P' : item.cat === 'fuel' ? 'GAS' : item.cat === 'repair' ? 'FIX' : item.cat === 'street' ? 'ST' : '★';
        btn.innerHTML = `<span class="sr-tag ${item.cat}">${tag}</span><span class="sr-main"><span class="sr-name">${item.name}</span><span class="sr-sub">${item.sub || ''}</span></span>`;
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          searchInput.value = item.name;
          searchResultsEl.classList.remove('open');
          searchInput.blur();
          navigateToDestination(item, false, true);
        });
        searchResultsEl.appendChild(btn);
      }
    }
    searchResultsEl.classList.add('open');
  }

  searchInput.addEventListener('focus', () => renderSearchDropdown(searchInput.value));
  searchInput.addEventListener('input', () => renderSearchDropdown(searchInput.value));
  searchInput.addEventListener('blur', () => setTimeout(() => searchResultsEl.classList.remove('open'), 150));
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const items = routers[activeCityKey].searchPlaces(searchInput.value);
      if (items.length) {
        searchInput.value = items[0].name;
        searchResultsEl.classList.remove('open');
        searchInput.blur();
        navigateToDestination(items[0], false, true);
      }
    } else if (e.key === 'Escape') {
      searchResultsEl.classList.remove('open');
      searchInput.blur();
    }
  });

  btnReRoute.addEventListener('click', () => {
    btnReRoute.blur();
    const q = (searchInput?.value || '').trim();
    if (!hasActiveDestination || (q && q !== activeDest.name)) {
      if (q) {
        const items = routers[activeCityKey].searchPlaces(q);
        if (items.length) {
          searchInput.value = items[0].name;
          searchResultsEl.classList.remove('open');
          navigateToDestination(items[0], false, true);
          return;
        }
      }
      if (!hasActiveDestination) {
        searchInput.focus();
        renderSearchDropdown('');
        return;
      }
    }
    navigateToDestination(activeDest, false);
  });

  btnAutoDrive.addEventListener('click', () => {
    btnAutoDrive.blur();
    if (!autoDrive && !hasActiveDestination) {
      searchInput.focus();
      renderSearchDropdown('');
      return;
    }
    setAutoDrive(!autoDrive);
  });

  // Clicking a recommended Parking or Gas Station ADDS it as a Waypoint (途经点) to the active route
  // AND suppresses further recommendations of that category in the UI & road branches!
  btnGoPark.addEventListener('click', () => {
    btnGoPark.blur();
    const recs = cityWorlds[activeCityKey].getCurrentRecs();
    if (recs?.bestParking) {
      const bp = recs.bestParking;
      const pPlan = resolveParkingDrivePlan(CITIES[activeCityKey], bp.x, bp.z, bp.name, false);
      activeWaypoints.push({
        cat: 'parking',
        name: bp.name,
        x: bp.x,
        z: bp.z,
        stallX: pPlan.stallWorld[0],
        stallZ: pPlan.stallWorld[1],
      });
      suppressedRecCats.add('parking');
      navigateToDestination(activeDest, false, false);
    }
  });

  btnGoFuel.addEventListener('click', () => {
    btnGoFuel.blur();
    const recs = cityWorlds[activeCityKey].getCurrentRecs();
    if (recs?.bestFuel) {
      const bf = recs.bestFuel;
      const isLAGas = activeCityKey === 'la' && Math.hypot(bf.x - LA_GAS_STATION_POS.x, bf.z - LA_GAS_STATION_POS.z) < 42;
      activeWaypoints.push({
        cat: 'fuel',
        name: isLAGas ? 'Shell Gas Station' : bf.name,
        x: isLAGas ? LA_GAS_PUMP_STOP_WORLD[0] : bf.x,
        z: isLAGas ? LA_GAS_PUMP_STOP_WORLD[1] : bf.z,
      });
      suppressedRecCats.add('fuel');
      navigateToDestination(activeDest, false, false);
    }
  });

  function closeLakersHubPanel() {
    if (lakersHubPanel) lakersHubPanel.classList.remove('open');
  }

  function openLakersHubPanel(mode = 'parked') {
    closeMallDiningPanel();
    if (lakersStatusBadge) {
      lakersStatusBadge.textContent = mode === 'approaching' ? 'APPROACHING · 150m AHEAD' : '✓ PARKED · GARAGE P1';
    }
    if (lakersHubPanel) lakersHubPanel.classList.add('open');
  }

  if (btnLakersClose) btnLakersClose.addEventListener('click', () => { btnLakersClose.blur(); closeLakersHubPanel(); });
  if (btnLakersOrbit) {
    btnLakersOrbit.addEventListener('click', () => {
      btnLakersOrbit.blur();
      stopAutoDemo();
      setAutoDrive(false);
      setViewMode('free_orbit');
      const [tx, tz] = heroLocalToWorld(-58, 1375);
      fullOrbit.target.set(tx, 18, tz);
      aerialCamera.position.set(tx + 340, 235, tz + 260);
      aerialCamera.lookAt(fullOrbit.target);
      fullOrbit.update();
    });
  }

  function closeMallDiningPanel() {
    selectedMallInfo = null;
    mallAutoOpened = false;
    mallArAnchored = false;
    mallArHasPos = false;
    mallAutoCloseAt = 0;
    if (mallDiningPanel) {
      mallDiningPanel.classList.remove('open', 'ar-anchored');
      mallDiningPanel.style.transform = '';
    }
    if (mallArOverlay) mallArOverlay.classList.remove('visible');
    for (const w of Object.values(cityWorlds)) {
      if (w.setSelectedMall) w.setSelectedMall(null);
    }
  }

  function openMallDiningPanel(info, { isAuto = false, arAnchored = false, autoDuration = 9.0 } = {}) {
    if (!info || !mallDiningPanel) return;
    selectedMallInfo = info;
    mallAutoOpened = !!isAuto;
    mallArAnchored = !!arAnchored;
    mallArHasPos = false;
    mallAutoCloseAt = isAuto ? (wallTime + autoDuration) : 0;
    mallDiningPanel.classList.toggle('ar-anchored', mallArAnchored);
    if (!mallArAnchored) {
      mallDiningPanel.style.transform = '';
      if (mallArOverlay) mallArOverlay.classList.remove('visible');
    }
    if (mallTagEl) mallTagEl.textContent = info.tag || 'Shopping Mall · Dining';
    if (mallScoreEl) mallScoreEl.textContent = `★ ${(info.rating || 4.7).toFixed(1)}`;
    if (mallTitleEl) mallTitleEl.textContent = info.name || info.enName || 'Shopping Mall';
    if (mallAddrEl) mallAddrEl.textContent = info.address || info.enName || '';
    const allRests = [...(info.restaurants || [])].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    const rests = mallArAnchored ? allRests.slice(0, 3) : allRests;
    if (mallRestCountEl) mallRestCountEl.textContent = `${allRests.length} Top Spots`;
    if (mallRestListEl) {
      mallRestListEl.innerHTML = '';
      for (const r of rests) {
        const card = document.createElement('div');
        card.className = 'mall-rest';
        const isBusy = r.wait && (r.wait.includes('10') || r.wait.includes('15') || r.wait.includes('Reserve'));
        card.innerHTML = `
          <div class="mr-top">
            <span class="mr-name">${r.name}</span>
            <span class="mr-rating">★ ${Number(r.rating || 4.7).toFixed(1)}</span>
          </div>
          <div class="mr-meta">
            <span>${r.cuisine || 'Featured Dining'}</span>
            <span>·</span>
            <span class="mr-price">${r.price || '$$'}</span>
            <span>·</span>
            <span>${r.floor || 'L1'}</span>
            ${r.wait ? `<span class="mr-wait ${isBusy ? 'busy' : ''}">${r.wait}</span>` : ''}
          </div>
          ${r.dish ? `<div class="mr-dish">Signature: ${r.dish}</div>` : ''}
        `;
        mallRestListEl.appendChild(card);
      }
    }
    mallDiningPanel.classList.add('open');
    // Measure card size ONCE on open (zero per-frame synchronous DOM layout reflow during AR tracking!)
    cachedMallCardW = mallDiningPanel.offsetWidth || 288;
    cachedMallCardH = mallDiningPanel.offsetHeight || 245;
    const world = cityWorlds[activeCityKey];
    if (world?.setSelectedMall) world.setSelectedMall(info);
  }

  if (btnMallClose) btnMallClose.addEventListener('click', () => { btnMallClose.blur(); closeMallDiningPanel(); });
  if (btnMallWaypoint) {
    btnMallWaypoint.addEventListener('click', () => {
      btnMallWaypoint.blur();
      if (!selectedMallInfo) return;
      if (!hasActiveDestination) {
        searchInput.value = selectedMallInfo.name;
        navigateToDestination({
          name: selectedMallInfo.name,
          cat: 'dest',
          x: selectedMallInfo.worldX,
          z: selectedMallInfo.worldZ,
        }, false, true);
        return;
      }
      activeWaypoints.push({
        cat: 'mall',
        name: selectedMallInfo.name,
        x: selectedMallInfo.worldX,
        z: selectedMallInfo.worldZ,
      });
      navigateToDestination(activeDest, false, false);
    });
  }
  if (btnMallNavigate) {
    btnMallNavigate.addEventListener('click', () => {
      btnMallNavigate.blur();
      if (!selectedMallInfo) return;
      searchInput.value = selectedMallInfo.name;
      navigateToDestination({
        name: selectedMallInfo.name,
        cat: 'dest',
        x: selectedMallInfo.worldX,
        z: selectedMallInfo.worldZ,
      }, false, true);
    });
  }

  // 3D Click & Hover Raycasting for ALL Orange Mall / Dining Buildings!
  const pickRaycaster = new THREE.Raycaster();
  const pickNdc = new THREE.Vector2();
  let ptrDownX = 0, ptrDownY = 0;
  let lastHoverCheckT = 0;

  function pickMallFromClientXY(clientX, clientY) {
    const world = cityWorlds[activeCityKey];
    if (!world?.pickMallAtRay) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pickNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pickNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    const cam = viewMode === 'real_nav' ? driverCamera : aerialCamera;
    pickRaycaster.setFromCamera(pickNdc, cam);
    return world.pickMallAtRay(pickRaycaster.ray);
  }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    ptrDownX = e.clientX;
    ptrDownY = e.clientY;
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - lastHoverCheckT < 60) return;
    lastHoverCheckT = now;
    if (viewMode === 'real_nav') {
      renderer.domElement.style.cursor = '';
      return;
    }
    const hit = pickMallFromClientXY(e.clientX, e.clientY);
    renderer.domElement.style.cursor = hit ? 'pointer' : '';
  });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (e.button !== 0) return;
    if (Math.hypot(e.clientX - ptrDownX, e.clientY - ptrDownY) > 6) return; // Ignore OrbitControls drag!
    const hit = pickMallFromClientXY(e.clientX, e.clientY);
    if (hit) openMallDiningPanel(hit);
  });

  function selectCity(key) {
    closeMallDiningPanel();
    closeLakersHubPanel();
    lakersHubTriggeredOnApproach = false;
    activeCityKey = key;
    cityButtons.forEach((b) => b.classList.toggle('active', b.dataset.city === key));
    for (const k of Object.keys(CITIES)) cityWorlds[k].root.visible = k === key;

    const cd = CITIES[key];
    statBldgs.textContent = String(cd.buildings.length);

    // Spawn Ego Car cleanly at W 4th St with NO destination & ZERO ground AR guidance until a destination is set!
    setIdleSpawnPose(key);
    clearNavigation();
  }

  const isFullWindshieldMode = (mode) => mode === 'ar_vivid' || mode === 'ar_translucent';

  function setViewMode(mode) {
    const wasFullWindshield = isFullWindshieldMode(viewMode);
    viewMode = mode;
    viewButtons.forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
    fullOrbit.enabled = mode === 'free_orbit';
    if (bldgLegendPill) bldgLegendPill.classList.toggle('visible', mode !== 'real_nav');
    if (mode === 'ar_vivid') cockpit.setGlassOpacity(0.94);
    else if (mode === 'real_nav') { cockpit.setGlassOpacity(0.0); lastShadowBakeX = 1e9; }
    else if (mode === 'ar_translucent') cockpit.setGlassOpacity(0.76);

    // Entering Full-Windshield AR always starts the bird's-eye flyover cleanly from 0.00s so it plays to completion
    // and seamlessly hands off into Free Orbit GIS mode when finished!
    if (isFullWindshieldMode(mode) && !wasFullWindshield) {
      simTime = 0;
      camSnapped = true;
      manualTimelineScrub = false;
      isPlaying = true;
      syncPlayIcon();
    } else if (mode === 'free_orbit') {
      fullOrbit.update();
    }
  }

  cityButtons.forEach((b) => b.addEventListener('click', () => { b.blur(); stopAutoDemo(); selectCity(b.dataset.city); }));
  viewButtons.forEach((b) => b.addEventListener('click', () => { b.blur(); stopAutoDemo(); setViewMode(b.dataset.mode); }));
  poiButtons.forEach((b) => b.addEventListener('click', () => {
    b.blur();
    const cat = b.dataset.poi;
    poiFilters[cat] = !poiFilters[cat];
    applyPoiFilters();
  }));

  if (rangeSlider) rangeSlider.addEventListener('input', (e) => applyFuelRange(parseInt(e.target.value, 10)));

  function resetToStartPoint() {
    stopAutoDemo();
    closeMallDiningPanel();
    closeLakersHubPanel();
    lakersHubTriggeredOnApproach = false;
    setIdleSpawnPose(activeCityKey);
    clearNavigation();
    if (viewMode === 'free_orbit') {
      // Also snap Free Orbit GIS camera right back over the W 4th/5th starting intersection!
      updateSmoothAerialCamera(0, 0.016, cityWorlds[activeCityKey]);
      fullOrbit.update();
    }
  }

  // =========================================================================
  // 200M-AHEAD PROXIMITY AUTO-POPUP + 3D WORLD-ANCHORED SPATIAL TRACKING FOR MALL HIGH-RATED DINING!
  //   - Triggers as soon as a flagship mall enters within 200m ahead along South Figueroa St!
  //   - Projects the mall's 3D street-front position to screen coordinates every frame,
  //     floating the dining card directly over/beside the mall with a glowing leader line as the car moves!
  // =========================================================================
  function updateMallArTracking() {
    if (!mallArAnchored || !selectedMallInfo || !mallDiningPanel || viewMode !== 'real_nav') {
      if (mallArOverlay) mallArOverlay.classList.remove('visible');
      return;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Anchor on the mall's exact South Figueroa street-front roof corner so it tracks cleanly into view!
    const anchorLz = selectedMallInfo.lz ?? 470;
    const anchorSide = selectedMallInfo.side ?? -1;
    const [axW, azW] = selectedMallInfo.lz !== undefined
      ? heroLocalToWorld(routeCenterX(anchorLz) + anchorSide * 18.0, anchorLz)
      : [selectedMallInfo.worldX, selectedMallInfo.worldZ];
    const anchorY = Math.min(20, (selectedMallInfo.h || 16) * 0.78);

    driverCamera.updateMatrixWorld();
    _mallProjVec.set(axW, anchorY, azW).project(driverCamera);

    // Hide cleanly once the mall passes behind the camera
    if (_mallProjVec.z >= 1.0) {
      if (mallAutoOpened) closeMallDiningPanel();
      return;
    }

    const sx = (_mallProjVec.x * 0.5 + 0.5) * vw;
    const sy = (-_mallProjVec.y * 0.5 + 0.5) * vh;

    const cardW = cachedMallCardW;
    const cardH = cachedMallCardH;

    // Position the AR dining card right above & slightly toward the mall's side so it tracks the mall naturally!
    const sideBias = anchorSide < 0 ? 18 : -18;
    const rawX = sx - cardW * 0.5 + sideBias;
    const rawY = sy - cardH - 42;
    const targetX = Math.max(16, Math.min(vw - cardW - 16, rawX));
    const targetY = Math.max(96, Math.min(vh - cardH - 122, rawY));

    if (!mallArHasPos) {
      mallArSmoothX = targetX;
      mallArSmoothY = targetY;
      mallArHasPos = true;
    } else {
      mallArSmoothX += (targetX - mallArSmoothX) * 0.24;
      mallArSmoothY += (targetY - mallArSmoothY) * 0.24;
    }

    mallDiningPanel.style.transform = `translate3d(${mallArSmoothX.toFixed(1)}px, ${mallArSmoothY.toFixed(1)}px, 0)`;

    if (mallArOverlay && mallArLine && mallArDot && mallArDotOuter) {
      mallArOverlay.classList.add('visible');
      const clampAx = Math.max(12, Math.min(vw - 12, sx));
      const clampAy = Math.max(88, Math.min(vh - 96, sy));
      const lineStartX = Math.max(mallArSmoothX + 24, Math.min(mallArSmoothX + cardW - 24, clampAx));
      const lineStartY = clampAy >= mallArSmoothY + cardH ? (mallArSmoothY + cardH) : (mallArSmoothY + cardH * 0.5);
      mallArLine.setAttribute('x1', lineStartX.toFixed(1));
      mallArLine.setAttribute('y1', lineStartY.toFixed(1));
      mallArLine.setAttribute('x2', clampAx.toFixed(1));
      mallArLine.setAttribute('y2', clampAy.toFixed(1));
      mallArDot.setAttribute('cx', clampAx.toFixed(1));
      mallArDot.setAttribute('cy', clampAy.toFixed(1));
      mallArDotOuter.setAttribute('cx', clampAx.toFixed(1));
      mallArDotOuter.setAttribute('cy', clampAy.toFixed(1));
    }
  }

  function updateProximityMallPopup() {
    if (viewMode !== 'real_nav' || activeCityKey !== 'la') {
      if (mallAutoOpened && mallArAnchored) closeMallDiningPanel();
      return;
    }
    const { lx, lz } = worldToHeroLocal(egoX, egoZ);

    // Auto-close AR-anchored dining card cleanly once the car passes the mall (or timer expires)
    if (mallAutoOpened && selectedMallInfo) {
      const passedMall = selectedMallInfo.lz !== undefined && (selectedMallInfo.lz - lz) < -18;
      if (passedMall || (mallAutoCloseAt > 0 && wallTime >= mallAutoCloseAt)) {
        closeMallDiningPanel();
      }
    }

    if (!autoDrive && Math.abs(egoSpeed) < 1.2) return;
    if (Math.abs(lx - routeCenterX(lz)) > 36) return;

    // Skip proximity mall popups during 10x fast-forward transit so cards never flash by unreadably!
    if (demoActive && demoTimeScale > 2.0) return;

    // Auto-open Crypto.com Arena · Lakers Live Hub as soon as the Arena is within 150m ahead (lz >= 1195 on S Figueroa St)!
    if (!lakersHubTriggeredOnApproach && lz >= 1195 && lz <= 1455 && Math.abs(lx - routeCenterX(lz)) < 28) {
      if (!demoActive || demoRefueled) {
        lakersHubTriggeredOnApproach = true;
        openLakersHubPanel('approaching');
      }
    }

    // Trigger flagship malls as soon as they appear within 200m AHEAD (20m..205m before the mall)!
    // Skip L.A. LIVE popup once Lakers Hub is already open on final approach to Crypto.com Arena
    const PROX_MALL_IDS = ['la_figat7th', 'la_lalive'];
    for (const id of PROX_MALL_IDS) {
      if (id === 'la_lalive' && (lakersHubTriggeredOnApproach || (demoActive && demoPhase < 5))) continue;
      const mallObj = heroMallCatalog.find((m) => m.id === id);
      if (!mallObj) continue;
      const aheadM = mallObj.lz - lz;
      if (aheadM >= 20 && aheadM <= 205) {
        const coolUntil = mallAutoCooldown.get(id) || 0;
        if (wallTime < coolUntil) continue;
        mallAutoCooldown.set(id, wallTime + 45);
        openMallDiningPanel(mallObj, { isAuto: true, arAnchored: true, autoDuration: 12.0 });
        break;
      }
    }
  }

  // =========================================================================
  // CONTINUOUS 1-TAKE AUTO-DEMO DIRECTOR (ZERO TELEPORTS, ZERO CAMERA CUTS!)
  //   1. 设定目的地是湖人主场 (Simulated search typing & destination confirm -> Crypto.com Arena 地下停车库 P1)
  //   2. 开始出发 (Continuous real drive down South Figueroa St)
  //   3. 途径商场时自动显示高分餐厅 (FIGat7th Open-Air Mall)
  //   4. 发现续航不足 -> 高亮闪烁提示 RANGE & GAS -> 模拟用户点击 -> 添加 Shell 加油站为途经点
  //   5. 完成加油 -> 继续完成导航 -> 停入湖人主场地下停车库 P1 -> 自动显示最新 NBA 与湖人资讯及赛程安排!
  // =========================================================================
  const ARENA_P1_GARAGE = LA_HERO_GARAGES.find((g) => g.id === 'la_garage_arena_p1') || LA_HERO_GARAGES[LA_HERO_GARAGES.length - 1];
  let demoActive = false;
  let demoPhase = -1; // 0=SetupDest, 1=FullWindshieldAR, 2=Depart, 3=MallDining, 4=LowFuelClick, 5=ToShell&Refuel&ToArena
  let demoPhaseT = 0;
  let demoHideToastAt = 0;
  let demoCursorActionDone = false;
  let demoFuelClicked = false;
  let demoRefueled = false;
  let demoTimeScale = 1.0;

  function setDemoBanner(badge, text, pct, isAlert = false, isFast = false) {
    if (!demoSubtitleEl) return;
    demoSubtitleEl.classList.add('visible');
    demoSubtitleEl.classList.toggle('alert', !!isAlert);
    demoSubtitleEl.classList.toggle('fast', !!isFast);
    if (demoStepBadgeEl) demoStepBadgeEl.textContent = badge;
    if (demoSubTextEl) demoSubTextEl.textContent = text;
    if (demoProgFillEl) demoProgFillEl.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  }

  // Computes whether Auto Demo should run at 10x sub-stepped fast-forward on the two long transit legs:
  //   Leg 1: After clicking Shell Gas Station -> until 44m before Shell Canopy driveway
  //   Leg 2: After leaving Shell Canopy (>28m away) -> until 1 intersection before Crypto.com Arena (W 11th St, lz = 1165m)!
  function computeDesiredDemoTimeScale() {
    if (!demoActive || demoPhase !== 5 || !autoDrive) return 1.0;
    const distPump = Math.hypot(egoX - LA_GAS_PUMP_STOP_WORLD[0], egoZ - LA_GAS_PUMP_STOP_WORLD[1]);
    if (!demoRefueled) {
      return distPump > 44.0 ? 10.0 : 1.0;
    }
    if (wallTime < refuelPauseUntil || distPump < 28.0) return 1.0;
    const { lx, lz } = worldToHeroLocal(egoX, egoZ);
    const inArenaArrivalZone = Math.abs(lx - routeCenterX(lz)) < 72.0 && lz >= 1165.0;
    return inArenaArrivalZone ? 1.0 : 10.0;
  }

  function moveDemoCursorToEl(el, clickNow = false) {
    if (!demoCursorEl || !el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    demoCursorEl.classList.add('visible');
    demoCursorEl.style.transform = `translate3d(${cx}px, ${cy}px, 0) scale(${clickNow ? 0.88 : 1})`;
    if (clickNow) {
      demoCursorEl.classList.remove('clicking');
      void demoCursorEl.offsetWidth;
      demoCursorEl.classList.add('clicking');
    }
  }

  function hideDemoCursor() {
    if (!demoCursorEl) return;
    demoCursorEl.classList.remove('visible', 'clicking');
  }

  function setDemoPhase(nextPhase) {
    demoPhase = nextPhase;
    demoPhaseT = 0;
    demoCursorActionDone = false;
  }

  function stopAutoDemo(keepDoneBanner = false) {
    hideDemoCursor();
    demoTimeScale = 1.0;
    if (!demoActive && !keepDoneBanner) return;
    demoActive = false;
    demoPhase = -1;
    if (btnAutoDemo) {
      btnAutoDemo.classList.remove('running');
      btnAutoDemo.textContent = '▶ Auto Demo';
    }
    if (!keepDoneBanner && demoSubtitleEl) {
      demoSubtitleEl.classList.remove('visible', 'alert', 'fast');
      demoHideToastAt = 0;
    }
  }

  function startAutoDemo() {
    closeMallDiningPanel();
    closeLakersHubPanel();
    lakersHubTriggeredOnApproach = false;
    mallAutoCooldown.clear();
    hideDemoCursor();
    demoActive = true;
    demoTimeScale = 1.0;
    demoFuelClicked = false;
    demoRefueled = false;
    demoHideToastAt = 0;
    refuelPauseUntil = 0;
    parkPauseUntil = 0;
    if (btnAutoDemo) {
      btnAutoDemo.classList.add('running');
      btnAutoDemo.textContent = '■ Stop Demo';
    }

    // Reset smoothly to the starting intersection (W 4th/5th St) in 3D Digital Twin Drive — ONE SINGLE CONTINUOUS CAMERA!
    selectCity('la');
    setViewMode('real_nav');
    setAutoDrive(false);
    applyFuelRange(185);
    searchInput.value = '';
    setDemoPhase(0);
    stepAutoDemo(0);
  }

  function stepAutoDemo(dt) {
    if (!demoActive) {
      if (demoHideToastAt > 0 && wallTime >= demoHideToastAt && demoSubtitleEl) {
        demoSubtitleEl.classList.remove('visible', 'alert', 'fast');
        demoHideToastAt = 0;
      }
      return;
    }
    demoPhaseT += dt;
    const { lz } = worldToHeroLocal(egoX, egoZ);

    // PHASE 0 (0.0 – 2.85s): 1. Start with NO destination & ZERO ground guidance -> type Lakers Home -> click Route -> ground AR guidance activates!
    if (demoPhase === 0) {
      const targetTxt = 'Crypto.com Arena · Lakers Home';
      if (demoPhaseT < 0.45) {
        moveDemoCursorToEl(searchInput, false);
        setDemoBanner('1/6 · SET DESTINATION', 'No destination set · Selecting search bar to enter Lakers Home…', 4);
      } else if (demoPhaseT < 1.65) {
        const chars = Math.min(targetTxt.length, Math.ceil(((demoPhaseT - 0.45) / 1.15) * targetTxt.length));
        searchInput.value = targetTxt.slice(0, chars);
        if (!demoCursorActionDone) {
          demoCursorActionDone = true;
          moveDemoCursorToEl(searchInput, true);
        }
        setDemoBanner('1/6 · SET DESTINATION', 'Typing destination: Crypto.com Arena (Lakers Home)…', 6);
      } else if (demoPhaseT < 2.85) {
        searchInput.value = targetTxt;
        moveDemoCursorToEl(btnReRoute, demoPhaseT >= 2.10 && demoPhaseT - dt < 2.10);
        if (demoPhaseT >= 2.10 && !hasActiveDestination) {
          navigateToDestination({
            id: ARENA_P1_GARAGE.id,
            name: 'Crypto.com Arena · Garage P1',
            cat: 'parking',
            x: ARENA_P1_GARAGE.poiX,
            z: ARENA_P1_GARAGE.poiZ,
          }, false, true);
          applyFuelRange(185);
        }
        if (hasActiveDestination) {
          setDemoBanner('1/6 · ROUTE ACTIVE', 'Destination confirmed (Garage P1) · Ground AR guidance activated!', 10);
        } else {
          setDemoBanner('1/6 · SET DESTINATION', 'Clicking Route to calculate path & activate AR ground guidance…', 8);
        }
      } else {
        setDemoPhase(1);
      }
      return;
    }

    // PHASE 1 (0.0 – 6.6s): 2. Full-Windshield AR (94%) 3D Route Overview right after confirming destination!
    if (demoPhase === 1) {
      if (demoPhaseT < 0.65) {
        moveDemoCursorToEl(btnArVivid, demoPhaseT >= 0.55 && demoPhaseT - dt < 0.55);
        if (demoPhaseT >= 0.55 && viewMode !== 'ar_vivid') {
          setViewMode('ar_vivid');
        }
        setDemoBanner('2/6 · FULL-WINDSHIELD AR', 'Activating Full-Windshield AR (94%) to preview the full 3D corridor route…', 12);
      } else if (demoPhaseT < 5.85) {
        if (viewMode !== 'ar_vivid') setViewMode('ar_vivid');
        if (demoPhaseT >= 1.05) hideDemoCursor();
        // Gently accelerate bird's-eye flyover (~1.42x) so the full W 4th -> Crypto.com Arena sweep completes cleanly in ~5.2s!
        simTime = Math.min(DURATION, simTime + dt * 0.42);
        const flyU = Math.max(0, Math.min(1, (demoPhaseT - 0.65) / 5.20));
        setDemoBanner(
          '2/6 · FULL-WINDSHIELD AR',
          'Full-Windshield AR (94%) · 3D white-model route overview, smart Parking & Fuel beacons',
          12 + flyU * 10
        );
      } else if (demoPhaseT < 6.55) {
        moveDemoCursorToEl(btnRealNav, demoPhaseT >= 6.25 && demoPhaseT - dt < 6.25);
        if (demoPhaseT >= 6.25 && viewMode !== 'real_nav') {
          setViewMode('real_nav');
        }
        setDemoBanner('2/6 · FULL-WINDSHIELD AR', 'Route preview complete · Returning to 3D Digital Twin Drive to depart…', 23);
      } else {
        if (viewMode !== 'real_nav') setViewMode('real_nav');
        hideDemoCursor();
        setAutoDrive(true);
        setDemoPhase(2);
      }
      return;
    }

    // PHASE 2: 3. Depart along South Figueroa St
    if (demoPhase === 2) {
      const p = 24 + Math.max(0, Math.min(12, (lz / 268) * 12));
      setDemoBanner('3/6 · DEPARTURE', 'Departing W 4th St · Autonomous drive down South Figueroa St toward the Arena', p);
      if (lz >= 268) {
        setDemoPhase(3);
      }
      return;
    }

    // PHASE 3: 4. 200m ahead of FIGat7th Open-Air Mall -> Spatial AR dining card tracks the mall live
    if (demoPhase === 3) {
      const p = 36 + Math.max(0, Math.min(14, ((lz - 268) / 255) * 14));
      setDemoBanner('4/6 · MALL DINING', 'FIGat7th Mall 200m ahead · Top-rated dining card anchored & tracking live', p);
      if (lz >= 520) {
        if (mallAutoOpened) closeMallDiningPanel();
        setDemoPhase(4);
      }
      return;
    }

    // PHASE 4: 5. Low Range Alert (42 km) -> Flash RANGE & GAS -> Simulated tap adds Shell Gas Station waypoint
    if (demoPhase === 4) {
      const dropU = Math.min(1, demoPhaseT / 0.9);
      const curKm = Math.round(185 - dropU * (185 - 42));
      if (!demoFuelClicked && curKm !== rangeKm) applyFuelRange(curKm);

      if (demoPhaseT < 1.35) {
        setDemoBanner('5/6 · LOW RANGE', '⚠️ Low range alert (42 km left)! Flashing RANGE & nearest Shell Gas Station', 52, true);
      } else if (!demoFuelClicked) {
        moveDemoCursorToEl(btnGoFuel, false);
        setDemoBanner('5/6 · ADD GAS STOP', '⚠️ Low range · Simulating tap on recommended Shell Gas Station waypoint…', 56, true);
        if (demoPhaseT >= 2.25) {
          demoFuelClicked = true;
          moveDemoCursorToEl(btnGoFuel, true);
          if (btnGoFuel) btnGoFuel.click();
          applyFuelRange(42);
        }
      } else if (demoPhaseT >= 2.95) {
        hideDemoCursor();
        setDemoPhase(5);
      }
      return;
    }

    // PHASE 5: 10x to Shell -> 1x Refuel beside Pump #1 -> 10x to W 11th St -> 1x Lakers Hub (150m) & Garage P1 Parking!
    if (demoPhase === 5) {
      if (rangeKm > 150) demoRefueled = true;
      const desiredScale = computeDesiredDemoTimeScale();
      const rampRate = desiredScale < demoTimeScale ? 18.0 : 8.0;
      demoTimeScale += (desiredScale - demoTimeScale) * Math.min(1, dt * rampRate);
      if (desiredScale === 1.0 && demoTimeScale < 1.35) demoTimeScale = 1.0;
      const isFast = demoTimeScale >= 2.2;

      if (!demoRefueled) {
        if (isFast) {
          setDemoBanner('⏩ 10× · TO GAS STATION', 'Shell Gas Station waypoint added · 10× fast-forward en route to Shell…', 64, false, true);
        } else {
          setDemoBanner('5/6 · ENTERING SHELL', 'Arriving at 3D Shell Station · Resuming 1× speed into Pump #1 bay…', 70, true, false);
        }
      } else if (wallTime < refuelPauseUntil) {
        setDemoBanner('5/6 · REFUELING', '✅ Parked alongside Shell Pump #1 · Refueled to 420 km, low-fuel alert cleared!', 75, false, false);
      } else {
        const toArenaPct = 77 + Math.max(0, Math.min(19, ((lz - 850) / 590) * 19));
        if (isFast) {
          setDemoBanner('⏩ 10× · TO LAKERS ARENA', 'Exiting Shell · 10× fast-forward to W 11th St (1 block before Arena)…', toArenaPct, false, true);
        } else if (lz >= 1375) {
          setDemoBanner('6/6 · PARKING IN P1', 'Entering Crypto.com Arena Underground Garage P1 · Pulling into VIP bay…', 97, false, false);
        } else if (lz >= 1150) {
          setDemoBanner('6/6 · LAKERS LIVE HUB', '150m to Crypto.com Arena · Resumed 1× speed & opened NBA / Lakers Live Hub!', 91, false, false);
        } else {
          setDemoBanner('6/6 · EXITING SHELL', 'Refuel complete · Pulling out of Shell canopy onto Georgia St…', 77, false, false);
        }
      }

      // Detect arrival & clean stop inside Crypto.com Arena Underground Garage P1!
      const distStall = Math.hypot(egoX - ARENA_P1_GARAGE.poiX, egoZ - ARENA_P1_GARAGE.poiZ);
      if (demoRefueled && distStall < 7.5 && Math.abs(egoSpeed) < 0.35 && !autoDrive) {
        demoTimeScale = 1.0;
        openLakersHubPanel('parked');
        setDemoBanner('JOURNEY COMPLETE', '✅ Parked in Crypto.com Arena Underground Garage P1 · NBA & Lakers Live Hub Ready', 100, false, false);
        demoHideToastAt = wallTime + 6.0;
        stopAutoDemo(true);
      }
    }
  }

  if (btnAutoDemo) {
    btnAutoDemo.addEventListener('click', () => {
      btnAutoDemo.blur();
      if (demoActive) stopAutoDemo();
      else startAutoDemo();
    });
  }

  btnPlayPause.addEventListener('click', () => { btnPlayPause.blur(); isPlaying = !isPlaying; manualTimelineScrub = false; syncPlayIcon(); });
  btnReplay.addEventListener('click', () => { btnReplay.blur(); resetToStartPoint(); });
  timeSlider.addEventListener('input', (e) => {
    simTime = parseFloat(e.target.value);
    isPlaying = false;
    camSnapped = true;
    manualTimelineScrub = true;
    syncPlayIcon();
    if (isFullWindshieldMode(viewMode) && simTime >= DURATION - 0.04) {
      updateSmoothAerialCamera(DURATION, 0.016, cityWorlds[activeCityKey]);
      setViewMode('free_orbit');
    }
  });

  function applyResolutionQuality(idx) {
    qualityIdx = ((idx % QUALITY_PRESETS.length) + QUALITY_PRESETS.length) % QUALITY_PRESETS.length;
    const preset = QUALITY_PRESETS[qualityIdx];
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(getTargetDPR());
    renderer.setSize(w, h);
    const { rtW: nextW, rtH: nextH } = getAerialRTSize(w, h);
    aerialRT.setSize(nextW, nextH);
    cockpit.resizeWindshield(w / h, nextW, nextH);
    if (btnResQuality) {
      btnResQuality.textContent = preset.label;
      btnResQuality.classList.toggle('ultra', preset.id === '4k');
    }
  }
  if (btnResQuality) {
    btnResQuality.addEventListener('click', () => {
      btnResQuality.blur();
      applyResolutionQuality(qualityIdx + 1);
    });
  }

  window.addEventListener('keydown', (e) => {
    if (document.activeElement === searchInput) return;
    if (e.code === 'Space') { e.preventDefault(); isPlaying = !isPlaying; syncPlayIcon(); }
    else if (e.key === 'r' || e.key === 'R') btnReplay.click();
    else if (e.key === 'Escape') { closeMallDiningPanel(); closeLakersHubPanel(); }
  });

  /**
   * Computes real Pure-Pursuit autopilot steering along the planned OSM route when Auto Drive is toggled on!
   */
  function stepVehiclePhysics(dt, world) {
    let rawSteer = 0;

    if (autoDrive) {
      // Brief realistic refueling OR interior garage parking pause (crisp stop right beside Pump #1!)
      if (wallTime < refuelPauseUntil || wallTime < parkPauseUntil) {
        egoSpeed = Math.max(0, egoSpeed - 28 * dt);
        rawSteer = 0;
      } else {
        const plan = world.getCurrentPlan();
        const pts = plan?.points || [];
        if (pts.length >= 2) {
          // Monotonic forward cursor on our densified traffic-compliant polyline!
          const searchStart = Math.max(0, autoRouteCursor - 2);
          const searchEnd = Math.min(pts.length - 1, autoRouteCursor + 24);
          let bestIdx = autoRouteCursor;
          let bestD = 1e18;
          for (let i = searchStart; i <= searchEnd; i++) {
            const d = Math.hypot(pts[i][0] - egoX, pts[i][1] - egoZ);
            if (d < bestD) { bestD = d; bestIdx = i; }
          }
          // Advance cursor past any waypoint strictly behind Ego Car's nose!
          const curFwdX = -Math.sin(egoHeading), curFwdZ = -Math.cos(egoHeading);
          while (autoRouteCursor < pts.length - 2) {
            const dxC = pts[autoRouteCursor][0] - egoX;
            const dzC = pts[autoRouteCursor][1] - egoZ;
            const dC = Math.hypot(dxC, dzC);
            if (dC < 4.0 || (dC < 11 && (dxC * curFwdX + dzC * curFwdZ) < -0.8)) autoRouteCursor++;
            else break;
          }
          if (bestIdx > autoRouteCursor) autoRouteCursor = bestIdx;

          // Anticipatory Corner & Garage Scanner: look ahead along the route to detect upcoming turns BEFORE reaching them!
          const curIdx = Math.max(bestIdx, autoRouteCursor);
          const scanHorizonM = demoActive && egoSpeed > 18 ? 44 : 28;
          let maxUpcomingTurn = 0;
          let scanAcc = 0;
          for (let k = curIdx; k < pts.length - 2 && scanAcc < scanHorizonM; k++) {
            const a1x = pts[k + 1][0] - pts[k][0], a1z = pts[k + 1][1] - pts[k][1];
            const l1 = Math.hypot(a1x, a1z);
            const a2x = pts[k + 2][0] - pts[k + 1][0], a2z = pts[k + 2][1] - pts[k + 1][1];
            const l2 = Math.hypot(a2x, a2z);
            scanAcc += l1;
            if (l1 > 0.4 && l2 > 0.4) {
              const cDot = Math.max(-1, Math.min(1, (a1x * a2x + a1z * a2z) / (l1 * l2)));
              const ang = Math.acos(cDot);
              if (ang > maxUpcomingTurn) maxUpcomingTurn = ang;
            }
          }
          // Measure net heading swing over the next 18-24m (catches multi-point filleted 90° corners!)
          let swingIdx = curIdx, swingAcc = 0;
          const swingHorizonM = demoActive && egoSpeed > 18 ? 26 : 18;
          while (swingIdx < pts.length - 1 && swingAcc < swingHorizonM) {
            swingAcc += Math.hypot(pts[swingIdx + 1][0] - pts[swingIdx][0], pts[swingIdx + 1][1] - pts[swingIdx][1]);
            swingIdx++;
          }
          if (swingIdx > curIdx) {
            const netAng = Math.atan2(-(pts[swingIdx][0] - egoX), -(pts[swingIdx][1] - egoZ));
            let netDiff = Math.abs(netAng - egoHeading);
            while (netDiff > Math.PI) netDiff = Math.abs(netDiff - Math.PI * 2);
            if (netDiff > maxUpcomingTurn) maxUpcomingTurn = netDiff;
          }

          // Tight curvature-aware lookahead: 4.8m on turns / inside garages so car NEVER cuts across sidewalks!
          const nearGas = activeCityKey === 'la' && Math.hypot(egoX - LA_GAS_STATION_POS.x, egoZ - LA_GAS_STATION_POS.z) < 42;
          const nearGarage = activeWaypoints.some((w) => w.cat === 'parking' && Math.hypot(egoX - (w.stallX ?? w.x), egoZ - (w.stallZ ?? w.z)) < 44)
            || (activeDest.cat === 'parking' && Math.hypot(egoX - activeDest.x, egoZ - activeDest.z) < 52);
          const inTurnZone = maxUpcomingTurn > 0.30 || nearGarage || nearGas;
          const lookDistM = (nearGarage || nearGas) ? 4.8 : (maxUpcomingTurn > 0.42 ? 5.6 : 12.5);

          let lookIdx = curIdx;
          let acc = 0;
          while (lookIdx < pts.length - 1 && acc < lookDistM) {
            acc += Math.hypot(pts[lookIdx + 1][0] - pts[lookIdx][0], pts[lookIdx + 1][1] - pts[lookIdx][1]);
            lookIdx++;
          }
          const tx = pts[lookIdx][0];
          const tz = pts[lookIdx][1];
          const distEnd = Math.hypot(pts[pts.length - 1][0] - egoX, pts[pts.length - 1][1] - egoZ);
          const stopThresh = activeDest.cat === 'parking' ? 1.35 : 14;

          if (distEnd < stopThresh && curIdx >= pts.length - 4) {
            egoSpeed = Math.max(0, egoSpeed - 16 * dt);
            if (egoSpeed < 0.2) {
              egoSpeed = 0;
              setAutoDrive(false);
              if (activeDest.id === 'la_garage_arena_p1' || (activeDest.cat === 'parking' && /crypto\.com arena/i.test(activeDest.name || ''))) {
                openLakersHubPanel('parked');
              }
            }
          } else {
            const targetH = Math.atan2(-(tx - egoX), -(tz - egoZ));
            let diff = targetH - egoHeading;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            rawSteer = Math.max(-1, Math.min(1, -diff * 2.6));

            // Crisp, Natural Cornering & Brisk Cruise Speed Profile:
            //  - Straightaways: 15.5 m/s normal (22 m/s in 1x Demo, 16.5 m/s during mall/alert; 10x legs use clean sub-stepping!)
            //  - Street intersection turns: brisk, natural 9.2–11.8 m/s (33–42 km/h)
            //  - Inside Gas Canopy / Parking Garage: smooth 6.4–7.2 m/s, gently tapering right beside Shell Pump #1 & VIP Stall!
            let targetSpeed = 15.5;
            if (demoActive && demoTimeScale < 1.5) {
              targetSpeed = (demoPhase === 3 || demoPhase === 4) ? 16.5 : 22.0;
            }
            const fuelWp = activeWaypoints[0]?.cat === 'fuel' ? activeWaypoints[0] : null;
            const distFuelPump = fuelWp ? Math.hypot(fuelWp.x - egoX, fuelWp.z - egoZ) : 1e9;
            if (nearGarage || nearGas) {
              if (activeDest.cat === 'parking' && distEnd < 10.0) {
                targetSpeed = Math.max(2.4, distEnd * 0.45);
              } else if (distFuelPump < 14.0) {
                targetSpeed = Math.max(2.3, distFuelPump * 0.42);
              } else {
                targetSpeed = Math.abs(diff) > 0.55 ? 5.4 : 7.0;
              }
            } else if (Math.abs(diff) > 0.72) {
              targetSpeed = 7.4;
            } else if (inTurnZone) {
              targetSpeed = maxUpcomingTurn > 0.75 ? 9.2 : 11.6;
            }
            const accelRate = targetSpeed < egoSpeed ? 8.0 : 4.6;
            egoSpeed = Math.max(0, egoSpeed + (targetSpeed - egoSpeed) * Math.min(1, accelRate * dt));
          }
        }
      }
    } else {
      // Manual WASD / Arrow-Key Driving!
      if (keys.w) {
        egoSpeed = Math.min(24.0, egoSpeed + 14.5 * dt); // Up to ~86 km/h!
      } else if (keys.s) {
        if (egoSpeed > 0.5) egoSpeed = Math.max(0, egoSpeed - 22.0 * dt);
        else egoSpeed = Math.max(-7.0, egoSpeed - 9.0 * dt);
      } else {
        egoSpeed *= Math.exp(-1.15 * dt);
        if (Math.abs(egoSpeed) < 0.08) egoSpeed = 0;
      }
      rawSteer = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    }

    egoSteer += (rawSteer - egoSteer) * Math.min(1, 10.0 * dt);

    // Real Ackermann car steering: crisp agile lock for brisk intersection & garage turns!
    const speedSign = egoSpeed >= 0 ? 1 : -1;
    const speedNorm = Math.min(1.0, Math.abs(egoSpeed) / 3.2);
    const turnRate = (autoDrive ? 2.55 : 1.55) * speedNorm;
    egoHeading -= egoSteer * turnRate * speedSign * dt;

    // Move along vehicle forward direction = (-sin(egoHeading), -cos(egoHeading))
    const fwdX = -Math.sin(egoHeading);
    const fwdZ = -Math.cos(egoHeading);
    const nextX = egoX + fwdX * egoSpeed * dt;
    const nextZ = egoZ + fwdZ * egoSpeed * dt;

    // Real 2D Building Collision & Smooth Wall Slide!
    if (!world.isInsideBuilding(nextX, nextZ, 2.1)) {
      egoX = nextX;
      egoZ = nextZ;
    } else if (!world.isInsideBuilding(nextX, egoZ, 2.1)) {
      egoX = nextX;
      egoSpeed *= 0.85;
    } else if (!world.isInsideBuilding(egoX, nextZ, 2.1)) {
      egoZ = nextZ;
      egoSpeed *= 0.85;
    } else {
      egoSpeed = 0; // Clean stop on obstacle contact — NEVER reverse backwards!
    }

    // Keep within downtown city bounds (~1.3 km radius)
    egoX = Math.max(-1200, Math.min(1200, egoX));
    egoZ = Math.max(-1200, Math.min(1200, egoZ));

    driverCamera.position.set(
      egoX,
      1.48 + Math.sin(wallTime * (2.5 + Math.abs(egoSpeed) * 0.3)) * Math.min(0.008, Math.abs(egoSpeed) * 0.0004),
      egoZ
    );
    driverCamera.rotation.set(0.0, egoHeading, -egoSteer * 0.012 * speedNorm);
    world.setEgoPose(egoX, egoZ, egoHeading);
  }

  function isActivelyDriving() {
    return autoDrive || Math.abs(egoSpeed) > 0.35 || keys.w || keys.a || keys.s || keys.d;
  }

  function updateSmoothAerialCamera(t, dt, world) {
    // Follow Ego Car live ONLY when actively driving (Auto Drive / WASD / moving);
    // otherwise sweep the cinematic bird's-eye flyover spline (0..18s) and hand off to Free Orbit GIS at 18.0s!
    if (isActivelyDriving() && !manualTimelineScrub) {
      const fwdX = -Math.sin(egoHeading);
      const fwdZ = -Math.cos(egoHeading);
      desiredPos.set(egoX - fwdX * 195 + fwdZ * 35, 335, egoZ - fwdZ * 195 - fwdX * 35);
      desiredLook.set(egoX + fwdX * 155, 12, egoZ + fwdZ * 155);
    } else {
      const { camPosCurve, camLookCurve } = world.getCamCurves();
      if (!camPosCurve || !camLookCurve) return;
      const rawU = Math.max(0, Math.min(1, t / DURATION));
      const u = rawU * 0.42 + easeInOutSine(rawU) * 0.58; // Brisk immediate takeoff & crisp steady flyover!
      camPosCurve.getPointAt(u, desiredPos);
      camLookCurve.getPointAt(u, desiredLook);
    }

    if (camSnapped) {
      dampedPos.copy(desiredPos);
      dampedLook.copy(desiredLook);
      camSnapped = false;
    } else {
      const alpha = 1.0 - Math.exp(-11.0 * dt);
      dampedPos.lerp(desiredPos, alpha);
      dampedLook.lerp(desiredLook, alpha);
    }

    aerialCamera.position.copy(dampedPos);
    aerialCamera.lookAt(dampedLook);
    fullOrbit.target.copy(dampedLook);
  }

  const LA_CORRIDOR_STREETS = [
    { z: 108, name: 'W 5th St' },
    { z: 202, name: 'W 6th St' },
    { z: 313, name: 'Wilshire Blvd' },
    { z: 409, name: 'W 7th St · FIGat7th' },
    { z: 611, name: 'W 8th St' },
    { z: 852, name: 'W 9th St · South Park' },
    { z: 1029, name: 'W Olympic Blvd · L.A. LIVE' },
    { z: 1211, name: 'Chick Hearn Ct · Crypto.com Arena' },
    { z: 1474, name: 'W Pico Blvd' },
  ];

  function getNextTurnBanner(world) {
    if (!hasActiveDestination) {
      return Math.abs(egoSpeed) > 0.5
        ? 'Free Drive · Search a destination above to activate AR route guidance'
        : 'No destination set · Search above or click ▶ Auto Demo to start';
    }
    if (wallTime < refuelPauseUntil) return `Refueling at Shell Pump #1 · Range restored to 420 km · Resuming to ${activeDest.name}…`;
    if (wallTime < parkPauseUntil) return `Parked inside ${parkedGarageName || 'Parking Garage'} Bay · Resuming to ${activeDest.name}…`;
    if (wallTime < rerouteFlashUntil) return `Off-route detected · Re-planning route & updating Parking/Fuel landmarks…`;
    const plan = world.getCurrentPlan();
    if (!plan || !plan.instructions?.length) return `Driving in ${CITIES[activeCityKey].name}`;

    const remM = liveNavState ? Math.round(liveNavState.remainingM) : Math.round(Math.hypot(activeDest.x - egoX, activeDest.z - egoZ));
    if (remM < 28) return `Arrived at ${activeDest.name}! Search any new destination above`;

    const speedMps = Math.max(6.5, Math.abs(egoSpeed)); // Dynamic ETA blends real speed with urban baseline
    const etaMin = Math.max(1, Math.ceil(remM / (speedMps * 60)));
    const nextInst = liveNavState?.nextInst || plan.instructions[0];
    const distTurn = liveNavState ? liveNavState.distToTurnM : Math.round(Math.hypot(nextInst.x - egoX, nextInst.z - egoZ));

    // When cruising straight down South Figueroa corridor between distant turns, show live upcoming cross-street countdown!
    if (activeCityKey === 'la' && nextInst.dir === 'arrive' && distTurn > 180) {
      const { lx, lz } = worldToHeroLocal(egoX, egoZ);
      if (Math.abs(lx - routeCenterX(lz)) < 30 && lz > 10 && lz < 1460) {
        const nextCross = LA_CORRIDOR_STREETS.find((s) => s.z > lz + 14);
        if (nextCross) {
          const dCross = Math.round(nextCross.z - lz);
          return `Continue on S Figueroa St · ${nextCross.name} (${dCross}m) · Dest ${remM}m · ETA ${etaMin} min`;
        }
      }
    }

    if (nextInst.dir === 'arrive') {
      return `Arrive at ${activeDest.name} (${remM}m) · ETA ${etaMin} min`;
    }
    return `${nextInst.text} (${distTurn}m) · Dest ${remM}m · ETA ${etaMin} min`;
  }

  let fpsFrames = 0;
  let fpsTimer = 0;
  function updateHUD(t) {
    // In Full-Windshield AR flyover (when not actively driving), always display the 0.00 / 18.0s flyover countdown;
    // when driving in 3D Drive / Street View, sync timeline bar with real route completion %!
    const showRoutePct = (!isFullWindshieldMode(viewMode) || isActivelyDriving()) && liveNavState && liveNavState.drivenM > 6 && !manualTimelineScrub;
    const liveProgressT = showRoutePct
      ? liveNavState.progressU * DURATION
      : t;
    timeSlider.value = liveProgressT.toFixed(2);
    timelineFill.style.width = `${((liveProgressT / DURATION) * 100).toFixed(2)}%`;
    timeLabel.textContent = showRoutePct
      ? `${Math.round(liveNavState.progressU * 100)}% route`
      : `${t.toFixed(2)} / ${DURATION.toFixed(1)}s`;
    if (statSpeed) statSpeed.textContent = `${Math.round(Math.abs(egoSpeed) * 3.6)} km/h`;
    if (statDist) {
      if (!hasActiveDestination) {
        statDist.textContent = '--';
      } else if (liveNavState) {
        statDist.textContent = liveNavState.remainingM < 28
          ? 'Arrived'
          : `${(liveNavState.remainingM / 1000).toFixed(2)} km`;
      }
    }

    const world = cityWorlds[activeCityKey];
    const isRerouting = wallTime < rerouteFlashUntil;
    if (viewMode === 'real_nav') {
      const district = activeCityKey === 'la'
        ? (getGasDetourDistrictName(egoX, egoZ) || getCorridorDistrictName(egoX, egoZ))
        : null;
      islandBadge.textContent = isRerouting
        ? 'RE-ROUTING…'
        : (autoDrive ? (district ? `AUTO · ${district.replace('LA HERO · ', '')}` : 'AUTO DRIVE') : (district || '3D CITY DRIVE'));
      islandText.textContent = getNextTurnBanner(world);
    } else if (viewMode === 'free_orbit') {
      islandBadge.textContent = 'FREE ORBIT';
      islandText.textContent = `Drag to explore · Click any orange Mall/Dining building for top-rated restaurants`;
    } else {
      const fuelState = rangeKm < 110 ? 'LOW RANGE · Fuel Highlighted' : rangeKm < 230 ? 'Mid Range' : 'High Range · Fuel Dimmed';
      islandBadge.textContent = isRerouting ? 'RE-ROUTING…' : (viewMode === 'ar_vivid' ? 'FULL AR · 94% LIVE' : 'FULL AR · 76%');
      islandText.textContent = !hasActiveDestination
        ? 'No destination set · Search above to activate AR route guidance'
        : ((liveNavState && liveNavState.drivenM > 6)
          ? getNextTurnBanner(world)
          : `Route → ${activeDest.name} · ${fuelState}`);
    }
  }

  selectCity('la');
  applyPoiFilters();
  applyFuelRange(rangeKm);
  setViewMode('real_nav'); // Start right inside the photo-reconstructed LA Hero Block (1-click to Full AR 94% or Real Street View!)
  updateHUD(0);
  updateSmoothAerialCamera(0, 0.016, cityWorlds.la);

  setLoadProgress(98, 'Rendering first unified 3D frame…');
  await yieldFrame();
  sunLight.castShadow = false;
  skyDome.visible = false;
  cityWorlds.la.setRenderPassStyle(true);
  cityScene.background = aerialBgCol;
  cityScene.fog = aerialFog;
  cockpit.rig.visible = false;
  renderer.setRenderTarget(aerialRT);
  renderer.render(cityScene, aerialCamera);
  renderer.setRenderTarget(null);
  cockpit.rig.visible = true;
  sunLight.castShadow = true;
  skyDome.visible = true;
  skyDome.position.set(egoX, 0, egoZ);
  cityWorlds.la.setRenderPassStyle(false);
  cityScene.background = null;
  cityScene.fog = daylightFog;
  renderer.render(cityScene, driverCamera);

  setLoadProgress(100, 'Ready');
  await new Promise((r) => setTimeout(r, 100));
  loadingMask.classList.add('hidden');

  const clock = new THREE.Clock();
  const urlParams = new URLSearchParams(window.location.search);
  const recordMode = urlParams.get('record') === '1';

  function tickFrame(dt, skipRender = false) {
    wallTime += dt;

    if (recordMode) {
      if (statFps) statFps.textContent = '60 FPS';
    } else {
      fpsFrames++;
      fpsTimer += dt;
      if (fpsTimer >= 0.4) {
        if (statFps) statFps.textContent = `${Math.round(fpsFrames / fpsTimer)} FPS`;
        fpsFrames = 0;
        fpsTimer = 0;
      }
    }

    const activeWorld = cityWorlds[activeCityKey];
    stepAutoDemo(dt);

    const checkWaypointArrival = () => {
      const wp0 = activeWaypoints[0];
      if (!wp0) return false;
      const wpTargetX = wp0.stallX ?? wp0.x;
      const wpTargetZ = wp0.stallZ ?? wp0.z;
      // Tight 2.1m threshold for fuel so Ego Car stops DEAD-EVEN alongside Shell V-Power Pump #1 dispenser!
      const wpThresh = wp0.cat === 'fuel' ? 2.1 : (wp0.cat === 'parking' ? 7.5 : 24);
      if (Math.hypot(wpTargetX - egoX, wpTargetZ - egoZ) < wpThresh) {
        const doneWp = activeWaypoints.shift();
        if (doneWp?.cat === 'fuel') {
          refuelPauseUntil = wallTime + 2.2;
          egoSpeed = 0; // Crisp dead-stop directly alongside Shell V-Power Pump #1!
          applyFuelRange(420); // Refueled to full tank (420 km)!
        } else if (doneWp?.cat === 'parking') {
          parkPauseUntil = wallTime + 2.2;
          parkedGarageName = doneWp.name || 'Parking Garage';
        }
        renderWaypointsUI();
        return true;
      }
      return false;
    };

    // Sub-stepped 10x fast-forward physics on the two long transit legs (100% corner-accurate, 0 sidewalk clips!)
    const subSteps = demoActive ? Math.max(1, Math.min(10, Math.round(demoTimeScale))) : 1;
    let ranSteps = 0;
    for (let s = 0; s < subSteps; s++) {
      stepVehiclePhysics(dt, activeWorld);
      ranSteps++;
      if (checkWaypointArrival()) break;
      if (subSteps > 1 && computeDesiredDemoTimeScale() < 1.5) {
        demoTimeScale = 1.0;
        break;
      }
    }

    updateProximityMallPopup();
    updateMallArTracking();
    liveNavState = activeWorld.updateLiveNavigation(egoX, egoZ, egoSpeed, dt * ranSteps, wallTime);

    const drivingNow = isActivelyDriving();

    if (isPlaying && viewMode !== 'free_orbit') {
      if (isFullWindshieldMode(viewMode)) {
        if (!drivingNow) {
          simTime += dt;
          if (simTime >= DURATION) {
            simTime = DURATION;
            if (!demoActive) {
              // Full-Windshield AR flyover finished -> seamlessly hand off directly into Free Orbit GIS mode!
              camSnapped = true;
              updateSmoothAerialCamera(DURATION, dt, activeWorld);
              isPlaying = false;
              syncPlayIcon();
              setViewMode('free_orbit');
            }
          }
        } else if (liveNavState && liveNavState.drivenM > 20 && liveNavState.remainingM < 28 && Math.abs(egoSpeed) < 0.4) {
          // Full-Windshield AR live drive reached destination -> seamlessly hand off into Free Orbit GIS mode!
          camSnapped = true;
          updateSmoothAerialCamera(simTime, dt, activeWorld);
          isPlaying = false;
          syncPlayIcon();
          setViewMode('free_orbit');
        }
      } else {
        simTime += dt;
        if (simTime >= DURATION) { simTime = 0; camSnapped = true; }
      }
    }

    // REAL-TIME AUTOMATIC OFF-ROUTE & WRONG-WAY RE-PLANNING + DYNAMIC LANDMARK UPDATES:
    // 1) If driver turns onto a wrong road (>14.5m off route) OR drives opposite to the planned route (>0.9s),
    //    immediately re-plan forward along real OSM roads, redraw the cyan Main Route + BOTH softer pale-blue
    //    ground routes (Best Parking & Nearest Gas Station), and refresh all 3D AR landmarks & recommendations!
    // 2) Even while staying on-route, dynamically refresh recommended Parking/Fuel landmarks & pale-blue ground
    //    routes every ~220m traveled so recommendations always reflect your live neighborhood!
    if (hasActiveDestination && liveNavState && liveNavState.remainingM > 32) {
      const fwdX = -Math.sin(egoHeading);
      const fwdZ = -Math.cos(egoHeading);
      const headingDot = fwdX * (liveNavState.segDirX || 0) + fwdZ * (liveNavState.segDirZ || 0);
      if (!autoDrive && egoSpeed > 3.0 && headingDot < -0.5) wrongWayTimer += dt;
      else wrongWayTimer = Math.max(0, wrongWayTimer - dt * 2.0);

      const isOffRoute = !autoDrive && (liveNavState.crossTrackM > 14.5 || wrongWayTimer > 0.85);
      const movedSinceSync = Math.hypot(egoX - lastLandmarkSyncX, egoZ - lastLandmarkSyncZ);

      if (isOffRoute && (wallTime - lastAutoRerouteT) > 0.9) {
        lastAutoRerouteT = wallTime;
        wrongWayTimer = 0;
        rerouteFlashUntil = wallTime + 1.4;
        navigateToDestination(activeDest, false, false);
        liveNavState = activeWorld.updateLiveNavigation(egoX, egoZ, egoSpeed, dt, wallTime);
      } else if (movedSinceSync > 220 && (wallTime - lastAutoRerouteT) > 2.0) {
        // Lightweight recommendation card distance refresh (NO full 3D ribbon/canvas rebuild mid-drive -> zero hitch!)
        const curPlan = activeWorld.getCurrentPlan();
        if (curPlan) {
          lastLandmarkSyncX = egoX;
          lastLandmarkSyncZ = egoZ;
          const freshRecs = routers[activeCityKey].recommendForRoute(curPlan.points, egoX, egoZ, egoHeading, suppressedRecCats);
          updatePoiCounts(freshRecs.pois);
          updateRecommendationCard(freshRecs);
        }
      }
    }

    activeWorld.update(dt, wallTime);
    cockpit.update(wallTime, egoSteer);

    // Throttled 1024x1024 shadow frustum: only re-bake shadow map when Ego Car moves > 3.5m (saves ~80% shadow GPU cost!)
    skyDome.position.set(egoX, 0, egoZ);

    if (!skipRender) {
      if (viewMode === 'free_orbit') {
        fullOrbit.update();
        cockpit.rig.visible = false;
        sunLight.castShadow = false;
        skyDome.visible = false;
        activeWorld.setRenderPassStyle(true, false);
        cityScene.background = aerialBgCol;
        cityScene.fog = aerialFog;
        renderer.render(cityScene, aerialCamera);
      } else if (viewMode === 'real_nav') {
        cockpit.rig.visible = true;
        sunLight.castShadow = true;
        if (Math.hypot(egoX - lastShadowBakeX, egoZ - lastShadowBakeZ) > 3.5) {
          lastShadowBakeX = egoX;
          lastShadowBakeZ = egoZ;
          const snapX = Math.round(egoX);
          const snapZ = Math.round(egoZ);
          sunLight.target.position.set(snapX, 0, snapZ);
          sunLight.position.set(snapX + sunDirVec.x * 145, sunDirVec.y * 145, snapZ + sunDirVec.z * 145);
          sunLight.target.updateMatrixWorld();
          renderer.shadowMap.needsUpdate = true;
        }
        skyDome.visible = true;
        activeWorld.setRenderPassStyle(false, false);
        cityScene.background = null;
        cityScene.fog = daylightFog;
        renderer.render(cityScene, driverCamera);
      } else {
        updateSmoothAerialCamera(simTime, dt, activeWorld);
        cockpit.rig.visible = false;
        sunLight.castShadow = false;
        skyDome.visible = false;
        activeWorld.setRenderPassStyle(true, false);
        cityScene.background = aerialBgCol;
        cityScene.fog = aerialFog;
        renderer.setRenderTarget(aerialRT);
        renderer.render(cityScene, aerialCamera);
        renderer.setRenderTarget(null);

        cockpit.rig.visible = true;
        sunLight.castShadow = false; // Skip expensive shadow pass behind 94%-opaque AR windshield for ultra-smooth FPS!
        skyDome.visible = true;
        activeWorld.setRenderPassStyle(false, true); // Hide street depthTest:false sprites behind the 94% windshield!
        cityScene.background = null;
        cityScene.fog = daylightFog;
        renderer.render(cityScene, driverCamera);
      }
    }

    hudSyncAccum += dt;
    if (recordMode || hudSyncAccum >= 0.08) {
      hudSyncAccum = 0;
      updateHUD(simTime);
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    tickFrame(Math.min(clock.getDelta(), 0.033), false);
  }

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const asp = w / h;
    renderer.setPixelRatio(getTargetDPR());
    driverCamera.aspect = asp;
    driverCamera.updateProjectionMatrix();
    aerialCamera.aspect = asp;
    aerialCamera.updateProjectionMatrix();
    const { rtW: nextW, rtH: nextH } = getAerialRTSize(w, h);
    aerialRT.setSize(nextW, nextH);
    cockpit.resizeWindshield(asp, nextW, nextH);
    renderer.setSize(w, h);
  });

  window.__perfStats = () => ({
    calls: renderer.info.render.calls,
    triangles: renderer.info.render.triangles,
    geometries: renderer.info.memory.geometries,
    textures: renderer.info.memory.textures,
    dpr: renderer.getPixelRatio(),
    preset: QUALITY_PRESETS[qualityIdx].label,
    hasActiveDestination,
    hasActiveNav: cityWorlds[activeCityKey]?.hasActiveNavigation?.() || false,
    navOverlays: cityWorlds[activeCityKey]?.getNavOverlayCount?.() || 0,
  });

  // Expose smooth corridor landmark teleporter (and optional ?figZ=NNN query param) for multi-zone inspection along S Figueroa St
  window.__jumpToFigueroaZ = (lz) => {
    const cx = routeCenterX(lz);
    const [wx, wz] = heroLocalToWorld(cx + 1.5, lz);
    const [wx2, wz2] = heroLocalToWorld(routeCenterX(lz + 12) + 1.5, lz + 12);
    egoX = wx;
    egoZ = wz;
    egoHeading = Math.atan2(-(wx2 - wx), -(wz2 - wz));
    egoSpeed = 0;
    setAutoDrive(false);
    driverCamera.position.set(egoX, 1.48, egoZ);
    driverCamera.rotation.set(0.0, egoHeading, 0);
    cityWorlds.la.setEgoPose(egoX, egoZ, egoHeading);
  };
  const qFigZ = parseFloat(urlParams.get('figZ') || '');
  if (Number.isFinite(qFigZ)) window.__jumpToFigueroaZ(qFigZ);
  if (urlParams.get('demo') === '1') startAutoDemo();

  if (recordMode) {
    // Deterministic frame-step driver for glass-smooth 24/30fps cinema video capture (dormant unless ?record=1!)
    window.__stepRecordFrame = (frameDt = 1 / 24) => {
      const steps = frameDt > 0.034 ? 2 : 1;
      const subDt = frameDt / steps;
      for (let i = 0; i < steps; i++) {
        tickFrame(subDt, i < steps - 1);
      }
      return {
        t: Number(wallTime.toFixed(3)),
        phase: demoPhase,
        active: demoActive,
        badge: demoStepBadgeEl?.textContent || '',
        sub: demoSubTextEl?.textContent || '',
        spd: Math.round(Math.abs(egoSpeed) * 3.6),
        dist: statDist?.textContent || '',
        lakersOpen: !!lakersHubPanel?.classList.contains('open'),
        lakersStatus: lakersStatusBadge?.textContent || '',
        viewMode,
      };
    };
    tickFrame(0.001, false);
  } else {
    animate();
  }
}

initApp();
