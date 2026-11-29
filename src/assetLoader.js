import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { createSoftShadowTexture } from './textures.js';

const gltfLoader = new GLTFLoader();
const texLoader = new THREE.TextureLoader();
const rgbeLoader = new RGBELoader();
const yieldUI = () => new Promise((r) => setTimeout(r, 16));

function resolveAssetUrl(url) {
  const embedded = typeof window !== 'undefined' && window.__EMBEDDED_ASSETS__?.[url];
  if (!embedded) return { resolvedUrl: url, revoke: () => {} };
  const binStr = atob(embedded.b64);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: embedded.mime || 'application/octet-stream' }));
  return { resolvedUrl: blobUrl, revoke: () => URL.revokeObjectURL(blobUrl) };
}

function loadGLB(url) {
  const { resolvedUrl, revoke } = resolveAssetUrl(url);
  return new Promise((resolve, reject) => {
    gltfLoader.load(resolvedUrl, (g) => { revoke(); resolve(g); }, undefined, (e) => { revoke(); reject(e); });
  });
}

function loadHDR(url) {
  const { resolvedUrl, revoke } = resolveAssetUrl(url);
  return new Promise((resolve, reject) => {
    rgbeLoader.load(resolvedUrl, (h) => { revoke(); h.mapping = THREE.EquirectangularReflectionMapping; resolve(h); }, undefined, (e) => { revoke(); reject(e); });
  });
}

function loadTex(url, isColor = true) {
  const { resolvedUrl, revoke } = resolveAssetUrl(url);
  return new Promise((resolve, reject) => {
    texLoader.load(
      resolvedUrl,
      (t) => { revoke(); if (isColor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; resolve(t); },
      undefined,
      (e) => { revoke(); reject(e); }
    );
  });
}

function prepCarModel(gltfScene, paintHex, softShadowTex, wheelRadius = 0.35) {
  const root = new THREE.Group();
  const model = gltfScene.clone(true);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  model.position.y -= box.min.y;

  const wheels = [];
  model.traverse((o) => {
    const nm = o.name || '';
    if (nm.startsWith('Wheel_')) {
      o.rotation.order = 'YXZ';
      const isRight = nm.endsWith('_FR') || nm.endsWith('_RR');
      const isFront = nm.endsWith('_FL') || nm.endsWith('_FR');
      const baseRotY = o.rotation.y;
      wheels.push({ obj: o, sign: isRight ? -1 : 1, isFront, baseRotY, spin: 0 });
    }
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = mats.map((m) => {
        if (!m) return m;
        if (m.name === 'Paint_Blue' || m.name === 'Paint_Pearl') {
          const cm = m.clone();
          cm.color.setHex(paintHex);
          cm.roughness = 0.14;
          cm.metalness = 0.62;
          if ('clearcoat' in cm) { cm.clearcoat = 1.0; cm.clearcoatRoughness = 0.04; }
          return cm;
        }
        if (m.name === 'LED_Red') {
          const cm = m.clone(); cm.emissive = new THREE.Color(0xff1e1e); cm.emissiveIntensity = 1.9; return cm;
        }
        if (m.name === 'LED' || m.name === 'Projector') {
          const cm = m.clone(); cm.emissive = new THREE.Color(0xfff5dc); cm.emissiveIntensity = 2.6; return cm;
        }
        return m;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
    }
  });

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 5.9),
    new THREE.MeshBasicMaterial({ map: softShadowTex, transparent: true, opacity: 0.78, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.05;
  root.add(model, shadow);

  // Physical wheel rotation + front-wheel steering helper called every frame as the vehicle rolls!
  root.userData.wheels = wheels;
  root.userData.spinWheels = (distMeters, steerRad = 0) => {
    const dAng = distMeters / Math.max(0.2, wheelRadius);
    const clampedSteer = Math.max(-0.35, Math.min(0.35, steerRad));
    for (let i = 0; i < wheels.length; i++) {
      const w = wheels[i];
      w.spin += dAng * w.sign;
      w.obj.rotation.x = w.spin;
      if (w.isFront) w.obj.rotation.y = w.baseRotY + clampedSteer;
    }
  };
  return root;
}

export async function loadFlyoverAssets(onProgress = () => {}) {
  const softShadowTex = createSoftShadowTexture();

  onProgress(10, 'Loading Executive Sedan (GLB)…');
  await yieldUI();
  const sedanGltf = await loadGLB('/assets/sedan.glb');

  onProgress(24, 'Loading Luxury SUV (GLB)…');
  await yieldUI();
  const suvGltf = await loadGLB('/assets/suv.glb');

  onProgress(36, 'Loading 3D street trees (GLB)…');
  await yieldUI();
  const treeGltf = await loadGLB('/assets/tree.glb');

  onProgress(48, 'Decoding 360° HDRI reflections…');
  await yieldUI();
  const hdrTex = await loadHDR('/assets/hdr.hdr');

  onProgress(58, 'Decoding California / Texas sky HDRI…');
  await yieldUI();
  const skyHdrTex = await loadHDR('/assets/sky.hdr');

  onProgress(66, 'Loading PBR asphalt & foliage textures…');
  await yieldUI();
  const [asphaltTex, paveTex, normTex, leafTex] = await Promise.all([
    loadTex('/assets/asphalt.jpg', true),
    loadTex('/assets/pave.jpg', true),
    loadTex('/assets/norm.jpg', false),
    loadTex('/assets/leaf.png', true),
  ]);

  asphaltTex.wrapS = asphaltTex.wrapT = THREE.RepeatWrapping;
  paveTex.wrapS = paveTex.wrapT = THREE.RepeatWrapping;
  normTex.wrapS = normTex.wrapT = THREE.RepeatWrapping;

  const treeProto = treeGltf.scene;
  treeProto.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.material && o.material.name === 'Foliage') {
        o.material.map = leafTex;
        o.material.alphaTest = 0.35;
        o.material.side = THREE.DoubleSide;
      }
    }
  });

  return {
    createSedan: (paintHex = 0xd6dde6) => prepCarModel(sedanGltf.scene, paintHex, softShadowTex, 0.345),
    createSUV: (paintHex = 0x3b424d) => prepCarModel(suvGltf.scene, paintHex, softShadowTex, 0.39),
    treeProto,
    hdrTex,
    skyHdrTex,
    textures: { asphaltTex, paveTex, normTex, leafTex },
  };
}
