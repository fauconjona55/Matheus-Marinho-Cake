import * as THREE from 'three';
import { rng } from './utils.js';

// Granulado de chocolate a cair devagar, com pouca densidade
export function createParticles(count) {
  const rand = rng(3);
  const geo = new THREE.CapsuleGeometry(0.014, 0.05, 2, 5);
  const mat = new THREE.MeshStandardMaterial({ color: '#3a2014', roughness: 0.5, transparent: true, opacity: 0.9 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  const items = Array.from({ length: count }, () => ({
    p: new THREE.Vector3((rand() - 0.5) * 9, -0.5 + rand() * 5.5, (rand() - 0.5) * 5 - 0.5),
    r: new THREE.Euler(rand() * 6, rand() * 6, rand() * 6),
    spin: new THREE.Vector3((rand() - 0.5) * 1.2, (rand() - 0.5) * 1.2, (rand() - 0.5) * 1.2),
    speed: 0.08 + rand() * 0.12,
    seed: rand() * 100,
  }));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);

  function update(t, dt) {
    for (let i = 0; i < count; i++) {
      const it = items[i];
      it.p.y -= it.speed * dt;
      it.p.x += Math.sin(t * 0.4 + it.seed) * 0.0015;
      if (it.p.y < -0.8) it.p.y = 5;
      it.r.x += it.spin.x * dt;
      it.r.y += it.spin.y * dt;
      it.r.z += it.spin.z * dt;
      m.compose(it.p, q.setFromEuler(it.r), one);
      mesh.setMatrixAt(i, m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0, 0);

  return {
    mesh,
    material: mat,
    update,
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
