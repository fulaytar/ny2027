import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Склеює нерухомі деталі з однаковим матеріалом: десятки команд відеокарті стають кількома */
export function bake(root: THREE.Object3D) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map<THREE.Material, THREE.Mesh[]>();
  root.traverse((o) => { if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh) && !Array.isArray(o.material) && o.material instanceof THREE.Material && !(o.material instanceof THREE.ShaderMaterial) && !o.userData.live) { const l = by.get(o.material) ?? []; l.push(o); by.set(o.material, l); } });
  for (const [mat, list] of by) {
    if (list.length < 2) continue;
    const parts = list.map((m) => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.clearGroups(); return g.applyMatrix4(inv.clone().multiply(m.matrixWorld)); });
    const g = mergeGeometries(parts); if (!g) continue; for (const m of list) { m.removeFromParent(); m.geometry.dispose(); } root.add(new THREE.Mesh(g, mat));
  }
}
