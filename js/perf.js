/* =========================================================================
 * NUGGIE PERFORMANCE ENGINE — Shared Particle & Shockwave Pools + FPS Guard
 * Eliminates per-frame geometry/material leaks so the game runs smoothly!
 * ========================================================================= */
(function () {
  'use strict';

  const MAX_PARTICLES = 85;
  const MAX_SHOCKWAVES = 22;
  let dustGeo = null;
  let sparkGeo = null;
  let ringGeo = null;
  const dustMats = {};
  const sparkMats = {};
  const ringMats = {};

  function getDustMat(THREE, hex) {
    if (!dustMats[hex]) {
      dustMats[hex] = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.78 });
    }
    return dustMats[hex];
  }

  function getSparkMat(THREE, hex) {
    if (!sparkMats[hex]) {
      sparkMats[hex] = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.95,
        blending: THREE.AdditiveBlending, depthWrite: false
      });
    }
    return sparkMats[hex];
  }

  function getRingMat(THREE, hex) {
    if (!ringMats[hex]) {
      ringMats[hex] = new THREE.MeshBasicMaterial({
        color: hex, transparent: true, opacity: 0.85,
        side: THREE.DoubleSide, depthWrite: false
      });
    }
    return ringMats[hex];
  }

  window.NUGGIE_PERF = {
    MAX_PARTICLES,
    MAX_SHOCKWAVES,

    spawnDust(THREE, levelGroup, particles, origin, colorHex, count = 4) {
      if (particles.length >= MAX_PARTICLES) return;
      if (!dustGeo) dustGeo = new THREE.SphereGeometry(0.18, 5, 5);
      const mat = getDustMat(THREE, colorHex);
      const n = Math.min(count, MAX_PARTICLES - particles.length);
      for (let i = 0; i < n; i++) {
        const p = new THREE.Mesh(dustGeo, mat);
        p.position.set(origin.x + (Math.random() - 0.5) * 0.9, origin.y + 0.25, origin.z + (Math.random() - 0.5) * 0.9);
        levelGroup.add(p);
        particles.push({
          mesh: p,
          vel: new THREE.Vector3((Math.random() - 0.5) * 3.5, 1.8 + Math.random() * 2.5, (Math.random() - 0.5) * 3.5),
          life: 0.42
        });
      }
    },

    spawnSparks(THREE, levelGroup, particles, origin, colorHex, count = 8, spread = 4) {
      if (particles.length >= MAX_PARTICLES) return;
      if (!sparkGeo) sparkGeo = new THREE.BoxGeometry(0.07, 0.07, 0.32);
      const mat = getSparkMat(THREE, colorHex);
      const n = Math.min(count, MAX_PARTICLES - particles.length);
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(sparkGeo, mat);
        m.position.copy(origin);
        m.scale.setScalar(0.6 + Math.random() * 0.9);
        m.rotation.set(Math.random() * 6.283, Math.random() * 6.283, Math.random() * 6.283);
        levelGroup.add(m);
        particles.push({
          mesh: m, spark: true,
          vel: new THREE.Vector3((Math.random() - 0.5) * spread, 1.6 + Math.random() * spread, (Math.random() - 0.5) * spread),
          life: 0.28 + Math.random() * 0.42, spin: (Math.random() - 0.5) * 14
        });
      }
    },

    spawnShockwave(THREE, levelGroup, shockwaves, origin, colorHex, maxScale = 6, fxLightPulse, spawnSparksFn) {
      if (shockwaves.length >= MAX_SHOCKWAVES) return;
      if (!ringGeo) ringGeo = new THREE.RingGeometry(0.4, 0.9, 18);
      const ring = new THREE.Mesh(ringGeo, getRingMat(THREE, colorHex));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(origin.x, origin.y + 0.15, origin.z);
      levelGroup.add(ring);
      shockwaves.push({ mesh: ring, age: 0, maxAge: 0.42, maxScale });
      if (fxLightPulse) fxLightPulse(ring.position, colorHex, 4 + maxScale * 2.0, 14 + maxScale * 4.0, 0.35);
      if (maxScale > 2 && spawnSparksFn) spawnSparksFn(origin, colorHex, Math.min(10, Math.round(maxScale * 2)), Math.min(8, maxScale));
    }
  };
})();
