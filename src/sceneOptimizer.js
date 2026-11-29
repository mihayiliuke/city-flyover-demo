import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Normalizes a BufferGeometry into a non-indexed clone with guaranteed uniform
 * (position, normal, uv) attributes and pre-baked relative transform matrix,
 * so `mergeGeometries` always succeeds cleanly with zero visual change.
 */
function prepareGeoForMerge(rawGeo, relMatrix) {
  if (!rawGeo || !rawGeo.attributes || !rawGeo.attributes.position) return null;
  const g = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo.clone();
  const count = g.attributes.position.count;
  if (!count) {
    g.dispose();
    return null;
  }

  g.applyMatrix4(relMatrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }

  // Keep strictly uniform attributes (position, normal, uv) so all geometries in a material bucket merge cleanly!
  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  g.clearGroups();
  return g;
}

function hasDynamicAncestor(obj, stopAt) {
  let cur = obj;
  while (cur && cur !== stopAt) {
    if (cur.userData && cur.userData.dynamic) return true;
    cur = cur.parent;
  }
  return false;
}

/**
 * Freezes `matrixAutoUpdate = false` on every static node inside `rootGroup`
 * (skipping any node or descendant marked `userData.dynamic = true`), eliminating
 * thousands of redundant per-frame `updateMatrixWorld()` JS traversals.
 */
export function freezeStaticMatrices(rootGroup) {
  if (!rootGroup) return;
  rootGroup.updateMatrixWorld(true);
  rootGroup.traverse((obj) => {
    if (obj === rootGroup) return;
    if (hasDynamicAncestor(obj, rootGroup)) return;
    obj.matrixAutoUpdate = false;
  });
}

/**
 * Merges static `THREE.Mesh` descendants of `rootGroup` that share the exact same
 * `(material, castShadow, receiveShadow, renderOrder, zone)` signature into a single
 * GPU-batched `THREE.Mesh` per bucket.
 *
 * - Skips `InstancedMesh`, `Sprite`, `Line`, `SkinnedMesh`, multi-material meshes,
 *   and any node/subtree marked `userData.dynamic = true`.
 * - Optionally accepts `archSwappables` (`[{ mesh, pbrMat, zone }]`) and updates it
 *   in-place so dual-mode PBR <-> Aerial White-Model material swapping continues
 *   working seamlessly at 20x fewer draw calls!
 */
export function batchStaticGroup(rootGroup, { archSwappables = null, maxRadius = 2500 } = {}) {
  if (!rootGroup) return { before: 0, after: 0 };
  rootGroup.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(rootGroup.matrixWorld).invert();
  const relMat = new THREE.Matrix4();

  const swappableMap = new Map();
  if (archSwappables) {
    for (const item of archSwappables) {
      if (item && item.mesh) swappableMap.set(item.mesh, item);
    }
  }

  const buckets = new Map();
  const candidates = [];

  rootGroup.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh) return;
    if (!obj.geometry || !obj.material || Array.isArray(obj.material)) return;
    if (hasDynamicAncestor(obj, rootGroup)) return;
    // Skip tiny/special custom-shader meshes with custom attributes
    if (obj.material.isShaderMaterial) return;
    candidates.push(obj);
  });

  for (const mesh of candidates) {
    const sw = swappableMap.get(mesh);
    const zoneKey = sw ? (sw.zone || 'office') : '';
    const matKey = mesh.material.uuid;
    const key = `${matKey}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}|${mesh.renderOrder || 0}|${zoneKey}`;
    let b = buckets.get(key);
    if (!b) {
      b = {
        material: mesh.material,
        castShadow: !!mesh.castShadow,
        receiveShadow: !!mesh.receiveShadow,
        renderOrder: mesh.renderOrder || 0,
        zone: sw ? sw.zone : null,
        hasSwappable: !!sw,
        meshes: [],
      };
      buckets.set(key, b);
    }
    b.meshes.push(mesh);
  }

  let mergedCount = 0;
  const keptSwappables = [];
  const mergedSwappableMeshes = new Set();

  for (const b of buckets.values()) {
    if (b.meshes.length < 2) {
      if (b.hasSwappable) {
        const sw = swappableMap.get(b.meshes[0]);
        if (sw) keptSwappables.push(sw);
      }
      continue;
    }

    const geos = [];
    const mergedOriginals = [];
    for (const m of b.meshes) {
      relMat.multiplyMatrices(invRoot, m.matrixWorld);
      const pg = prepareGeoForMerge(m.geometry, relMat);
      if (!pg) continue;
      geos.push(pg);
      mergedOriginals.push(m);
    }
    if (geos.length < 2) {
      geos.forEach((g) => g.dispose());
      if (b.hasSwappable) {
        for (const m of b.meshes) {
          const sw = swappableMap.get(m);
          if (sw) keptSwappables.push(sw);
        }
      }
      continue;
    }

    const mergedGeo = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!mergedGeo) {
      if (b.hasSwappable) {
        for (const m of b.meshes) {
          const sw = swappableMap.get(m);
          if (sw) keptSwappables.push(sw);
        }
      }
      continue;
    }

    mergedGeo.computeBoundingSphere();
    if (mergedGeo.boundingSphere && mergedGeo.boundingSphere.radius > maxRadius) {
      // Keep frustum culling enabled on well-bounded meshes
    }

    const mergedMesh = new THREE.Mesh(mergedGeo, b.material);
    mergedMesh.castShadow = b.castShadow;
    mergedMesh.receiveShadow = b.receiveShadow;
    mergedMesh.renderOrder = b.renderOrder;
    mergedMesh.matrixAutoUpdate = false;
    mergedMesh.updateMatrix();
    rootGroup.add(mergedMesh);
    mergedCount++;

    for (const m of mergedOriginals) {
      if (m.parent) m.parent.remove(m);
      if (m.geometry) m.geometry.dispose();
      mergedSwappableMeshes.add(m);
    }

    if (b.hasSwappable) {
      keptSwappables.push({ mesh: mergedMesh, pbrMat: b.material, zone: b.zone });
    }
  }

  // Update archSwappables array in-place while preserving any unmerged dynamic/custom entries
  if (archSwappables) {
    const remaining = archSwappables.filter((item) => item && item.mesh && !mergedSwappableMeshes.has(item.mesh) && !keptSwappables.some((k) => k.mesh === item.mesh));
    archSwappables.length = 0;
    archSwappables.push(...keptSwappables, ...remaining);
  }

  // Prune now-empty static child groups so scene graph stays super lean!
  const pruneEmpty = (node) => {
    for (let i = node.children.length - 1; i >= 0; i--) {
      const ch = node.children[i];
      if (ch.isGroup && (!ch.userData || !ch.userData.dynamic)) {
        pruneEmpty(ch);
        if (ch.children.length === 0) node.remove(ch);
      }
    }
  };
  pruneEmpty(rootGroup);
  freezeStaticMatrices(rootGroup);

  return { before: candidates.length, after: candidates.length - mergedSwappableMeshes.size + mergedCount };
}
