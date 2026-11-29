import * as THREE from 'three';

/**
 * Full-Windshield Optical Waveguide AR-HUD Shader:
 * Occupies 100% of the panoramic windshield glass opening behind the physical A-pillars,
 * headliner, rear-view mirror, dashboard cowl, and steering wheel!
 * Blends the live 3D white-model GIS bird's-eye flyover + POIs seamlessly over the real driving street
 * with subtle optical waveguide edge tint & specular glass sheen.
 */
function createFullWindshieldARMaterial(renderTargetTex) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    uniforms: {
      uMap: { value: renderTargetTex },
      uTime: { value: 0 },
      uOpacity: { value: 0.80 },
      uTexel: { value: new THREE.Vector2(1 / 2560, 1 / 1440) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uOpacity;
      uniform vec2 uTexel;
      varying vec2 vUv;

      void main() {
        // 1:1 Pixel-exact sampling + subtle optical clarity unsharp mask for razor-sharp AR text & architecture!
        vec4 center = texture2D(uMap, vUv);
        vec3 blur = (
          texture2D(uMap, vUv + vec2(uTexel.x, 0.0)).rgb +
          texture2D(uMap, vUv - vec2(uTexel.x, 0.0)).rgb +
          texture2D(uMap, vUv + vec2(0.0, uTexel.y)).rgb +
          texture2D(uMap, vUv - vec2(0.0, uTexel.y)).rgb
        ) * 0.25;
        vec3 sharpRgb = clamp(center.rgb + (center.rgb - blur) * 0.28, 0.0, 1.0);

        // Subtle curved windshield glass optical vignette & soft lower-road see-through gradient
        // (keeps the lower road & lead vehicle faintly perceptible through the optical glass like real AR-HUD!)
        float lowerSeeThrough = mix(0.84, 1.0, smoothstep(0.06, 0.36, vUv.y));
        float edgeGlow = pow(max(abs(vUv.x - 0.5) * 2.0, abs(vUv.y - 0.5) * 2.0), 6.0);

        // Subtle optical waveguide cyan rim shimmer along the windshield perimeter
        vec3 rimTint = vec3(0.24, 0.78, 0.98) * edgeGlow * 0.24;

        // Soft diagonal windshield glass reflection sheen
        float sheen = exp(-pow((vUv.x * 1.2 - vUv.y * 0.85 - 0.15 + sin(uTime * 0.25) * 0.04) * 3.4, 2.0)) * 0.055;

        vec3 col = sharpRgb + rimTint + vec3(0.75, 0.92, 1.0) * sheen;
        float alpha = clamp(uOpacity * lowerSeeThrough + edgeGlow * 0.10, 0.0, 0.97);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Builds the First-Person Driver's Cockpit Frame where the ENTIRE windshield glass opening
 * serves as the Augmented Reality Bird's-Eye Flyover & POI projection zone!
 */
export function buildDriverCockpitRig(aerialTexture) {
  const rig = new THREE.Group();

  const dashMat = new THREE.MeshStandardMaterial({
    color: 0x10141c,
    roughness: 0.80,
    metalness: 0.12,
  });
  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x131720,
    roughness: 0.88,
    metalness: 0.05,
  });
  const leatherMat = new THREE.MeshStandardMaterial({
    color: 0x181c24,
    roughness: 0.54,
    metalness: 0.18,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0x9aa6b8,
    roughness: 0.26,
    metalness: 0.84,
  });
  const ambientStripMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });

  // --- 1. FULL-WINDSHIELD AR PROJECTION GLASS (occupies 100% of windshield opening!) ---
  // Placed at z = -0.92 so A-pillars (-0.78), mirror (-0.74), dashboard (-0.76), and wheel (-0.56)
  // sit physically IN FRONT OF the AR windshield glass!
  const hudMat = createFullWindshieldARMaterial(aerialTexture);
  const hudGeo = new THREE.PlaneGeometry(2.2, 1.24);
  const hudMesh = new THREE.Mesh(hudGeo, hudMat);
  hudMesh.position.set(0.0, 0.0, -0.92);
  hudMesh.renderOrder = 10;
  rig.add(hudMesh);

  // --- 2. Sculpted Luxury EV Upper Dashboard Cowl & Ambient Light Strip (in front of glass!) ---
  const dashBody = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.28, 0.56), dashMat);
  dashBody.position.set(0.0, -0.44, -0.74);
  dashBody.rotation.x = 0.06;
  dashBody.renderOrder = 20;
  rig.add(dashBody);

  // Subtle curved cyan-silver AR projector light bar along the windshield base
  const lightLine = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.006, 0.014), ambientStripMat);
  lightLine.position.set(0.0, -0.298, -0.78);
  lightLine.renderOrder = 21;
  rig.add(lightLine);

  // --- 3. Sculpted Left & Right A-Pillars + Headliner + Frameless Rear-View Mirror ---
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.05, 0.14), pillarMat);
    pillar.position.set(side * 0.86, 0.08, -0.76);
    pillar.rotation.z = side * 0.22;
    pillar.rotation.x = -0.28;
    pillar.renderOrder = 20;
    rig.add(pillar);
  }
  const headliner = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 0.42), pillarMat);
  headliner.position.set(0, 0.48, -0.66);
  headliner.renderOrder = 20;
  rig.add(headliner);

  // Compact ADAS sensor pod + frameless rear-view mirror at top-center of windshield
  const mirrorStem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.05), dashMat);
  mirrorStem.position.set(0.0, 0.41, -0.74);
  const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.052, 0.045), dashMat);
  mirrorPod.position.set(0.0, 0.37, -0.74);
  const mirrorEdge = new THREE.Mesh(new THREE.BoxGeometry(0.226, 0.056, 0.036), chromeMat);
  mirrorEdge.position.set(0.0, 0.37, -0.745);
  rig.add(mirrorStem, mirrorPod, mirrorEdge);

  // --- 4. Driver's Sculpted Steering Wheel (Upper Arc visible at bottom-left!) ---
  const wheelGroup = new THREE.Group();
  wheelGroup.position.set(-0.29, -0.40, -0.56);
  wheelGroup.rotation.x = 0.26;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.019, 14, 42), leatherMat);
  const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.005, 8, 36), chromeMat);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.035, 18), dashMat);
  hub.rotation.x = Math.PI / 2;
  const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.018), chromeMat);
  spokeL.position.set(-0.085, -0.01, 0);
  const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, 0.018), chromeMat);
  spokeR.position.set(0.085, -0.01, 0);
  wheelGroup.add(rim, innerRing, hub, spokeL, spokeR);
  rig.add(wheelGroup);

  function setGlassOpacity(alpha) {
    hudMat.uniforms.uOpacity.value = alpha;
    hudMesh.visible = alpha > 0.01;
  }

  function resizeWindshield(aspect, rtW = 2560, rtH = 1440) {
    // Exact 1:1 frustum match at z = -0.92 for driverCamera FOV 56° so ZERO pixels are blurred or stretched!
    const h = 2.0 * 0.92 * Math.tan(THREE.MathUtils.degToRad(56 * 0.5));
    const w = h * aspect;
    hudMesh.scale.set(w / 2.2, h / 1.24, 1);
    hudMat.uniforms.uTexel.value.set(1 / Math.max(1, rtW), 1 / Math.max(1, rtH));
  }

  return {
    rig,
    hudMesh,
    setGlassOpacity,
    resizeWindshield,
    update(wallTime, steerVal = 0) {
      hudMat.uniforms.uTime.value = wallTime;
      // Smooth physical steering wheel rotation directly linked to A/D keyboard steering!
      const targetRot = -steerVal * 0.62;
      wheelGroup.rotation.z += (targetRot - wheelGroup.rotation.z) * 0.16;
    },
  };
}
