/**
 * Official Google Maps Street View 360° Live Sync Controller:
 * - Loads the official Google Maps JavaScript API using the user's Google Maps API key (stored locally in localStorage).
 * - Projects real-world Google Street View photography directly behind our transparent Three.js 3D AR canvas.
 * - Syncs 1:1 with the Ego Vehicle's exact WGS84 (lat, lon, compass heading) as you drive with WASD or Auto Drive!
 */

const CITY_ORIGINS = {
  la:      { lat0: 34.0493, lon0: -118.2602 },
  houston: { lat0: 29.7590, lon0: -95.3672 },
};

const STORAGE_KEY = 'agy_google_maps_api_key';

export function localXZToLatLon(cityKey, x, z) {
  const o = CITY_ORIGINS[cityKey] || CITY_ORIGINS.la;
  const rLat = 111320.0;
  const rLon = 111320.0 * Math.cos((o.lat0 * Math.PI) / 180);
  return {
    lat: o.lat0 - z / rLat,
    lng: o.lon0 + x / rLon,
  };
}

export function egoHeadingToCompassDeg(egoHeading) {
  // Forward unit vector in local XZ is (-sin(h), -cos(h)), where -Z = North and +X = East.
  const east = -Math.sin(egoHeading);
  const north = Math.cos(egoHeading);
  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
}

export function createGoogleStreetViewController(containerEl) {
  let apiKey = (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY)) || '';
  let loaded = false;
  let loadingPromise = null;
  let panorama = null;
  let svService = null;
  let active = false;
  let lastQueryX = 1e9;
  let lastQueryZ = 1e9;
  let lastQueryCity = '';
  let queryInFlight = false;
  let lastQueryTime = 0;

  function loadGoogleMapsScript(key) {
    if (loaded && window.google?.maps?.StreetViewPanorama) return Promise.resolve();
    if (loadingPromise) return loadingPromise;

    loadingPromise = new Promise((resolve, reject) => {
      const cbName = '__onGsvMapsReady';
      window[cbName] = () => {
        loaded = true;
        delete window[cbName];
        resolve();
      };
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=${cbName}&v=weekly`;
      script.async = true;
      script.defer = true;
      script.onerror = () => {
        loadingPromise = null;
        reject(new Error('Failed to load Google Maps JavaScript API script'));
      };
      document.head.appendChild(script);
    });
    return loadingPromise;
  }

  async function initWithKey(key) {
    const cleanKey = (key || '').trim();
    if (!cleanKey) throw new Error('Please enter a valid Google Maps API key');
    apiKey = cleanKey;
    if (typeof localStorage !== 'undefined') localStorage.setItem(STORAGE_KEY, cleanKey);

    await loadGoogleMapsScript(cleanKey);

    if (!panorama) {
      svService = new window.google.maps.StreetViewService();
      panorama = new window.google.maps.StreetViewPanorama(containerEl, {
        position: { lat: 34.0493, lng: -118.2602 },
        pov: { heading: 215, pitch: 2 },
        zoom: 0.75,
        disableDefaultUI: true,
        clickToGo: false,
        linksControl: false,
        showRoadLabels: false,
        motionTracking: false,
        motionTrackingControl: false,
        enableCloseButton: false,
        addressControl: false,
        fullscreenControl: false,
        panControl: false,
        zoomControl: false,
      });
    }
    return true;
  }

  function setActive(isOn) {
    active = !!isOn && !!panorama;
    containerEl.style.display = active ? 'block' : 'none';
    if (active && panorama) {
      window.google?.maps?.event?.trigger(panorama, 'resize');
      lastQueryX = 1e9;
      lastQueryZ = 1e9;
    }
  }

  function syncPose(cityKey, egoX, egoZ, egoHeading, nowMs) {
    if (!active || !panorama || !svService) return;

    // Smooth real-time compass heading sync on every frame!
    const compass = egoHeadingToCompassDeg(egoHeading);
    const curPov = panorama.getPov();
    if (!curPov || Math.abs(curPov.heading - compass) > 0.35) {
      panorama.setPov({ heading: compass, pitch: 1.5 });
    }

    // Step to nearest real Google Street View panorama whenever car moves >= 14m (throttled cleanly to ~350ms!)
    const moved = Math.hypot(egoX - lastQueryX, egoZ - lastQueryZ);
    if ((moved >= 14.0 || cityKey !== lastQueryCity) && !queryInFlight && nowMs - lastQueryTime > 350) {
      queryInFlight = true;
      lastQueryTime = nowMs;
      lastQueryX = egoX;
      lastQueryZ = egoZ;
      lastQueryCity = cityKey;

      const ll = localXZToLatLon(cityKey, egoX, egoZ);
      svService.getPanorama(
        {
          location: ll,
          radius: 45,
          preference: window.google.maps.StreetViewPreference.NEAREST,
          source: window.google.maps.StreetViewSource.OUTDOOR,
        },
        (data, status) => {
          queryInFlight = false;
          if (status === window.google.maps.StreetViewStatus.OK && data?.location?.pano) {
            if (panorama.getPano() !== data.location.pano) {
              panorama.setPano(data.location.pano);
            }
          }
        }
      );
    }
  }

  return {
    getApiKey: () => apiKey,
    isReady: () => !!panorama,
    isActive: () => active,
    initWithKey,
    setActive,
    syncPose,
  };
}
