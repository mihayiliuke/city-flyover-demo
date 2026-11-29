import * as THREE from 'three';

/**
 * STRICTLY REBUILT Architectural Street-Level Shaders (Apple Maps 3D / Waymo Digital Twin Craft):
 * - ZERO cheap repeating low-res text signs or PS1-style tiled canvas wallpaper!
 * - Pure procedural analytical architectural rendering (razor-sharp at ANY distance — even 1.5m away!):
 *   * Crisp 3.8m floor slabs, subtle chamfered mullions, recessed tinted sky-reflective curtain-wall glass
 *   * Distinct architectural material palettes (Frosted Blue-Glass Tower, Warm Sunlit Travertine,
 *     Muted Architectural Terracotta-Stone, Refined Slate-Bronze Mixed-Use)
 *   * Subtle recessed double-height lobby / colonnade base (0..4.6m) with warm interior architectural glow
 *   * Clean directional sunlight + cool California/Texas sky bounce + crisp Fresnel sky reflection on glass!
 */
export function createDetailedBuildingMaterialSet() {
  const palettes = [
    // Style 0: Contemporary Blue-Silver Glass Curtain-Wall Skyscraper
    {
      frameCol: 0x9aa8b8,
      glassTop: 0x7ea4c7,
      glassBot: 0x3b5878,
      podiumCol: 0xc2ccd6,
      glassRatioX: 0.78,
      glassRatioY: 0.72,
      bayW: 3.4,
      floorH: 3.9,
      spec: 0.55,
      warmAmt: 0.16,
    },
    // Style 1: Sunlit Warm Limestone / Travertine Architectural Tower
    {
      frameCol: 0xdfd7c8,
      glassTop: 0x6f8ca8,
      glassBot: 0x35495e,
      podiumCol: 0xd4cab8,
      glassRatioX: 0.52,
      glassRatioY: 0.56,
      bayW: 3.8,
      floorH: 3.8,
      spec: 0.24,
      warmAmt: 0.18,
    },
    // Style 2: Refined Architectural Sandstone / Muted Terracotta Mid-Rise
    {
      frameCol: 0xc4a490,
      glassTop: 0x647d96,
      glassBot: 0x2f3e4f,
      podiumCol: 0xb09684,
      glassRatioX: 0.48,
      glassRatioY: 0.54,
      bayW: 3.6,
      floorH: 3.6,
      spec: 0.20,
      warmAmt: 0.22,
    },
    // Style 3: Modern Charcoal-Bronze & Clear-Glass Tower
    {
      frameCol: 0x677280,
      glassTop: 0x7292b2,
      glassBot: 0x2c3f56,
      podiumCol: 0x7c8694,
      glassRatioX: 0.72,
      glassRatioY: 0.68,
      bayW: 3.6,
      floorH: 3.9,
      spec: 0.48,
      warmAmt: 0.18,
    },
  ];

  const wallMats = palettes.map((p) => new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(-0.52, 0.78, -0.36).normalize() },
      uFrameCol: { value: new THREE.Color(p.frameCol) },
      uGlassTop: { value: new THREE.Color(p.glassTop) },
      uGlassBot: { value: new THREE.Color(p.glassBot) },
      uPodiumCol: { value: new THREE.Color(p.podiumCol) },
      uBayW: { value: p.bayW },
      uFloorH: { value: p.floorH },
      uGlassRatioX: { value: p.glassRatioX },
      uGlassRatioY: { value: p.glassRatioY },
      uSpec: { value: p.spec },
      uWarmAmt: { value: p.warmAmt },
      uFogColor: { value: new THREE.Color(0xd2e2f2) },
      uFogDensity: { value: 0.00085 },
    },
    vertexShader: `
      varying vec2 vWorldUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vDist;
      void main() {
        vWorldUv = uv; // exact meters: uv.x = wall perimeter meters, uv.y = height meters
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vec4 mv = viewMatrix * wp;
        vDist = length(mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      uniform vec3 uFrameCol;
      uniform vec3 uGlassTop;
      uniform vec3 uGlassBot;
      uniform vec3 uPodiumCol;
      uniform float uBayW;
      uniform float uFloorH;
      uniform float uGlassRatioX;
      uniform float uGlassRatioY;
      uniform float uSpec;
      uniform float uWarmAmt;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vWorldUv;
      varying vec3 vNormalW;
      varying vec3 vWorldPos;
      varying float vDist;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = max(dot(N, uSunDir), 0.0);

        // Razor-sharp distance-adaptive anti-aliasing (never blurry up close, zero moire far away!)
        float aa = clamp(vDist * 0.00024, 0.004, 0.045);

        // Subtle per-building tone shift from world coordinates (breaks uniformity naturally!)
        float bldgSeed = hash21(floor(vWorldPos.xz * 0.025));
        vec3 frameTint = uFrameCol * (0.94 + bldgSeed * 0.12);

        // Ground-floor double-height architectural lobby colonnade (0 .. 4.8m)
        float isUpper = smoothstep(4.65, 4.95, vWorldUv.y);
        vec2 lobbyCoord = vec2(vWorldUv.x / 5.2, vWorldUv.y / 4.8);
        vec2 lobbyF = fract(lobbyCoord);
        float lobbyGlassX = smoothstep(0.14 - aa, 0.14 + aa, lobbyF.x) * (1.0 - smoothstep(0.86 - aa, 0.86 + aa, lobbyF.x));
        float lobbyGlassY = smoothstep(0.08, 0.14, lobbyF.y) * (1.0 - smoothstep(0.82, 0.88, lobbyF.y));
        float lobbyGlass = lobbyGlassX * lobbyGlassY;

        // Upper-story crisp architectural window grid (analytical — zero pixelation!)
        vec2 cellCoord = vec2(vWorldUv.x / uBayW, (vWorldUv.y - 4.8) / uFloorH);
        vec2 cellId = floor(cellCoord);
        vec2 cellF = fract(cellCoord);
        float hx = (1.0 - uGlassRatioX) * 0.5;
        float hy = (1.0 - uGlassRatioY) * 0.5;
        float winX = smoothstep(hx - aa, hx + aa, cellF.x) * (1.0 - smoothstep(1.0 - hx - aa, 1.0 - hx + aa, cellF.x));
        float winY = smoothstep(hy - aa, hy + aa, cellF.y) * (1.0 - smoothstep(1.0 - hy - aa, 1.0 - hy + aa, cellF.y));
        float isWin = winX * winY;

        // Glass sky reflection gradient + Fresnel sheen + subtle warm interior variation
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.0);
        vec3 skyRefl = mix(uGlassBot, uGlassTop, clamp(cellF.y * 0.65 + fresnel * 0.65, 0.0, 1.0));
        float roomRnd = hash21(cellId + floor(vWorldPos.xz * 0.05));
        vec3 warmInterior = vec3(1.0, 0.88, 0.68) * step(0.72, roomRnd) * uWarmAmt;
        vec3 winCol = skyRefl + warmInterior;

        // Subtle recessed reveal shadow at top of each window
        float revealShadow = smoothstep(1.0 - hy - 0.12, 1.0 - hy, cellF.y) * isWin * 0.28;
        winCol *= (1.0 - revealShadow);

        // Combine upper facade vs ground lobby colonnade
        vec3 upperCol = mix(frameTint, winCol, isWin);
        vec3 lobbyWinCol = mix(vec3(0.24, 0.34, 0.44), vec3(0.95, 0.84, 0.66), 0.36 + 0.25 * (1.0 - lobbyF.y));
        vec3 groundCol = mix(uPodiumCol * 0.92, lobbyWinCol, lobbyGlass);

        // Clean cornice shadow band separating podium from tower
        float cornice = 1.0 - smoothstep(0.0, 0.45, abs(vWorldUv.y - 4.8));
        vec3 albedo = mix(groundCol, upperCol, isUpper);
        albedo = mix(albedo, frameTint * 1.08, cornice * 0.55);

        // Vertical street-level ambient occlusion + crisp daylight illumination
        float hAO = smoothstep(0.0, 14.0, vWorldPos.y);
        vec3 light = mix(vec3(0.68, 0.76, 0.86), vec3(1.12, 1.09, 1.04), ndl * 0.78 + 0.22);

        // Crisp sunlit glass specular reflection
        vec3 H = normalize(uSunDir + V);
        float glassMask = mix(lobbyGlass, isWin, isUpper);
        float spec = pow(max(dot(N, H), 0.0), 36.0) * uSpec * glassMask;

        vec3 col = albedo * light * (0.86 + 0.16 * hAO) + vec3(0.96, 0.98, 1.0) * spec;

        // Smooth daylight atmospheric horizon haze
        float fogF = 1.0 - exp(-pow(vDist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  }));

  const detailedRoofMat = new THREE.MeshLambertMaterial({ color: 0xb8c3d0 });
  const parapetMat = new THREE.MeshLambertMaterial({ color: 0xd0d8e2 });

  return { wallMats, detailedRoofMat, parapetMat };
}
