/* =========================================================================
 * NUGGIES 3D MODEL VIEWER — Inspect, Animate & Export every 3D model!
 * ========================================================================= */
window.addEventListener('DOMContentLoaded', () => {
  'use strict';

  const canvas = document.getElementById('viewer-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1222);

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
  let camYaw = 0.55, camPitch = 0.28, camDist = 5.4;

  const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
  const key = new THREE.DirectionalLight(0xfff7ed, 1.2);
  key.position.set(6, 10, 8);
  const rim = new THREE.DirectionalLight(0x38bdf8, 0.7);
  rim.position.set(-7, 5, -6);
  scene.add(hemi, key, rim);

  // Studio turntable pedestal + subtle grid
  const grid = new THREE.GridHelper(16, 16, 0x38bdf8, 0x1e293b);
  grid.position.y = -0.01;
  scene.add(grid);
  const ped = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.1, 0.16, 32),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4, metalness: 0.6 })
  );
  ped.position.y = -0.09;
  scene.add(ped);

  const holder = new THREE.Group();
  scene.add(holder);

  let currentChar = null;
  let currentName = 'model';
  let autoSpin = true;
  let playAnim = true;
  let wireframe = false;
  let lightIdx = 0;

  // ---------------- PROCEDURAL WEAPON & VEHICLE BUILDERS FOR VIEWER ----------------
  function buildGunModel(g) {
    const grp = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.7 });
    const acc = new THREE.MeshStandardMaterial({ color: g.color, emissive: g.color, emissiveIntensity: 0.45, roughness: 0.25, metalness: 0.5 });
    const len = g.archetype === 'sniper' ? 2.6 : g.archetype === 'heavy' ? 1.9 : 1.55;
    const h = g.archetype === 'heavy' ? 0.52 : 0.34;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.32, h, len), dark);
    body.position.y = 1.1;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, len * 0.85), acc);
    rail.position.set(0, 1.1 + h * 0.52, 0.08);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, len * 0.6, 12), acc);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 1.12, len * 0.58);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.26), dark);
    grip.position.set(0, 0.72, -len * 0.22); grip.rotation.x = 0.22;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.24), acc);
    mag.position.set(0, 0.72, 0.22);
    grp.add(body, rail, barrel, grip, mag);
    return grp;
  }

  function buildMeleeModel(m) {
    const grp = new THREE.Group();
    const hilt = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const bladeMat = new THREE.MeshStandardMaterial({ color: m.color, emissive: m.color, emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.75 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.85, 10), hilt);
    handle.position.y = 0.6;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.1, 0.16), hilt);
    guard.position.y = 1.05;
    grp.add(handle, guard);
    if (m.shape === 'hammer') {
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.52, 0.52), bladeMat);
      head.position.y = 1.85;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 10), hilt);
      shaft.position.y = 1.15;
      grp.add(shaft, head);
    } else if (m.shape === 'pan') {
      const pan = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.52, 0.14, 18), bladeMat);
      pan.rotation.x = Math.PI / 2; pan.position.y = 1.68;
      grp.add(pan);
    } else if (m.shape === 'scythe') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 10), hilt);
      pole.position.y = 1.25;
      const curve = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.18, 0.08), bladeMat);
      curve.position.set(0.45, 2.25, 0); curve.rotation.z = -0.35;
      grp.add(pole, curve);
    } else if (m.shape === 'spear') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 10), hilt);
      pole.position.y = 1.2;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.78, 6), bladeMat);
      tip.position.y = 2.6;
      grp.add(pole, tip);
    } else {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.65, 0.07), bladeMat);
      blade.position.y = 1.92;
      grp.add(blade);
    }
    return grp;
  }

  function buildTankModel(t, i) {
    const grp = new THREE.Group();
    const st = (window.NUGGIE_DATA.TANK_STYLES || [])[i % 5] || { trim: 0x94a3b8, accent: 0xfacc15, glow: 0x38bdf8 };
    const paint = new THREE.MeshStandardMaterial({ color: t.color, roughness: 0.45, metalness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.7 });
    const glow = new THREE.MeshStandardMaterial({ color: st.glow, emissive: st.glow, emissiveIntensity: 0.8 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, 3.8), paint);
    hull.position.y = 0.72;
    [-1.4, 1.4].forEach(tx => {
      const tr = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 4.0), dark);
      tr.position.set(tx, 0.42, 0);
      grp.add(tr);
    });
    const turret = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.68, 1.95), paint);
    turret.position.set(0, 1.45, -0.15);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 2.8, 12), dark);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 1.48, 1.95);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.2), glow);
    visor.position.set(0, 1.5, 0.85);
    grp.add(hull, turret, barrel, visor);
    return grp;
  }

  function buildMechModel(m, i) {
    const grp = new THREE.Group();
    const st = (window.NUGGIE_DATA.MECH_STYLES || [])[i % 10] || { primary: 0xf8fafc, secondary: 0x2563eb, accent: 0xfacc15, glow: 0x38bdf8, frame: 0x334155 };
    const pri = new THREE.MeshStandardMaterial({ color: st.primary, roughness: 0.35, metalness: 0.55 });
    const sec = new THREE.MeshStandardMaterial({ color: st.secondary, roughness: 0.4, metalness: 0.6 });
    const acc = new THREE.MeshStandardMaterial({ color: st.accent, roughness: 0.3, metalness: 0.75 });
    const glow = new THREE.MeshStandardMaterial({ color: st.glow, emissive: st.glow, emissiveIntensity: 1.0 });
    const frm = new THREE.MeshStandardMaterial({ color: st.frame, roughness: 0.55, metalness: 0.8 });

    [-0.45, 0.45].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.55, 0.56), pri);
      leg.position.set(lx, 0.82, 0);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.24, 0.85), sec);
      foot.position.set(lx, 0.12, 0.1);
      grp.add(leg, foot);
    });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 0.9), sec);
    torso.position.y = 2.15;
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.96), acc);
    chest.position.y = 2.25;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.56), pri);
    head.position.y = 3.05;
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.6), glow);
    eye.position.y = 3.05;
    const vL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.08), acc);
    vL.position.set(-0.26, 3.35, 0.25); vL.rotation.z = 0.45;
    const vR = vL.clone(); vR.position.x = 0.26; vR.rotation.z = -0.45;
    [-0.95, 0.95].forEach(ax => {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.55, 0.65), pri);
      sh.position.set(ax, 2.55, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.4), frm);
      arm.position.set(ax, 1.75, 0.12);
      grp.add(sh, arm);
    });
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 0.12), glow);
    wingL.position.set(-1.15, 2.45, -0.58); wingL.rotation.z = 0.35; wingL.rotation.y = 0.25;
    const wingR = wingL.clone(); wingR.position.x = 1.15; wingR.rotation.z = -0.35; wingR.rotation.y = -0.25;
    grp.add(torso, chest, head, eye, vL, vR, wingL, wingR);
    return grp;
  }

  function buildBoatModel(b) {
    const grp = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: b.color, roughness: 0.35, metalness: 0.5 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.2 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.8 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.4), hullMat);
    hull.position.y = 0.45;
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.6, 4), hullMat);
    bow.rotation.x = Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(0, 0.45, 2.95);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.82, 1.7), deckMat);
    cabin.position.set(0, 1.15, -0.3);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.32, 0.9), dark);
    glass.position.set(0, 1.25, 0.18);
    const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.2, 8), dark);
    gun.rotation.x = Math.PI / 2; gun.position.set(0, 1.0, 1.5);
    grp.add(hull, bow, cabin, glass, gun);
    return grp;
  }

  // ---------------- CATALOG CATEGORIES ----------------
  const DATA = window.NUGGIE_DATA || {};
  const CHARS = window.NUGGIE_CHARACTERS;
  const CATEGORIES = [
    {
      id: 'survivors', label: '🧭 Survivors',
      items: () => Object.values(CHARS.survivors).map(p => ({
        name: `${p.icon} ${p.name}`, sub: `${p.role} • Feel: ${p.feel}`, desc: p.bio, file: p.id, dist: 4.8,
        build: () => { const c = CHARS.build(THREE, p, { isEnemy: false }); currentChar = c; return c.root; }
      }))
    },
    {
      id: 'villains', label: '🃏 Villains',
      items: () => Object.values(CHARS.villains).map(p => ({
        name: `${p.icon} ${p.name}`, sub: `${p.role} • Feel: ${p.feel}`, desc: `Outfit: ${p.outfit} • Face: ${p.face} • Feel: ${p.feel}`, file: p.id, dist: 6.2,
        build: () => { const c = CHARS.build(THREE, p, { isEnemy: true }); currentChar = c; return c.root; }
      }))
    },
    {
      id: 'enemies', label: '👾 Enemies',
      items: () => Object.entries(CHARS.enemies).map(([k, p]) => ({
        name: k.toUpperCase(), sub: `HP ${p.hp} • SPD ${p.speed} • Feel: ${p.feel}`, desc: `Outfit: ${p.outfit} • Damage: ${p.damage}`, file: `enemy_${k}`, dist: 5.2,
        build: () => { const c = CHARS.build(THREE, p, { isEnemy: true }); currentChar = c; return c.root; }
      }))
    },
    {
      id: 'guns', label: '🔫 Guns',
      items: () => (DATA.GUN_MODELS || []).map((g, i) => ({
        name: g.name, sub: `${g.role} • DMG ${g.dmg} • Mag ${g.magSize}`, desc: g.ability, file: `gun_${i + 1}`, dist: 4.0,
        build: () => { currentChar = null; return buildGunModel(g); }
      }))
    },
    {
      id: 'melee', label: '⚔️ Melee',
      items: () => (DATA.MELEE_MODELS || []).map((m, i) => ({
        name: m.name, sub: `${m.role} • DMG ${m.dmg} • Reach ${m.reach}m`, desc: `Shape: ${m.shape} • Cooldown: ${m.cooldown}s`, file: `melee_${i + 1}`, dist: 4.2,
        build: () => { currentChar = null; return buildMeleeModel(m); }
      }))
    },
    {
      id: 'tanks', label: '🚜 Tanks',
      items: () => (DATA.TANK_MODELS || []).map((t, i) => ({
        name: t.name, sub: `${t.role} • DMG ${t.dmg} • SPD ${t.speed}`, desc: `${t.weapon} — ${t.ability}: ${t.abilityDesc}`, file: `tank_${i + 1}`, dist: 7.4,
        build: () => { currentChar = null; return buildTankModel(t, i); }
      }))
    },
    {
      id: 'mechs', label: '🤖 Mechs',
      items: () => (DATA.MECH_MODELS || []).map((m, i) => ({
        name: m.name, sub: `${m.role} • DMG ${m.dmg} • SPD ${m.speed}`, desc: `${m.weapon} — ${m.ability}: ${m.abilityDesc}`, file: `mech_${i + 1}`, dist: 7.8,
        build: () => { currentChar = null; return buildMechModel(m, i); }
      }))
    },
    {
      id: 'boats', label: '🚤 Boats',
      items: () => (DATA.BOAT_MODELS || []).map((b, i) => ({
        name: b.name, sub: `${b.role} • DMG ${b.dmg} • SPD ${b.speed}`, desc: `Ocean vessel class: ${b.role}`, file: `boat_${i + 1}`, dist: 8.2,
        build: () => { currentChar = null; return buildBoatModel(b); }
      }))
    }
  ];

  let activeCat = 'survivors';
  let activeItemIdx = 0;

  function applyWireframe() {
    holder.traverse(o => { if (o.isMesh && o.material) o.material.wireframe = wireframe; });
  }

  function showModel(item) {
    while (holder.children.length) holder.remove(holder.children[0]);
    const obj = item.build();
    holder.add(obj);
    holder.rotation.y = 0;
    camDist = item.dist || 5.4;
    currentName = item.file || 'nuggie_model';
    document.getElementById('m-title').textContent = item.name;
    document.getElementById('m-desc').textContent = `${item.sub} — ${item.desc}`;
    applyWireframe();
  }

  function renderTabs() {
    const box = document.getElementById('cat-tabs');
    box.innerHTML = '';
    CATEGORIES.forEach(c => {
      const b = document.createElement('button');
      b.className = 'tab' + (c.id === activeCat ? ' on' : '');
      b.textContent = c.label;
      b.onclick = () => { activeCat = c.id; activeItemIdx = 0; renderTabs(); renderList(); };
      box.appendChild(b);
    });
  }

  function renderList() {
    const box = document.getElementById('model-list');
    box.innerHTML = '';
    const cat = CATEGORIES.find(c => c.id === activeCat) || CATEGORIES[0];
    const items = cat.items();
    items.forEach((it, i) => {
      const b = document.createElement('button');
      b.className = 'item' + (i === activeItemIdx ? ' on' : '');
      b.innerHTML = `<b>${it.name}</b><small>${it.sub}</small>`;
      b.onclick = () => { activeItemIdx = i; renderList(); showModel(it); };
      box.appendChild(b);
    });
    if (items[activeItemIdx]) showModel(items[activeItemIdx]);
  }

  // Orbit + Zoom controls
  let dragging = false, lx = 0, ly = 0;
  canvas.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; ly = e.clientY; });
  window.addEventListener('pointerup', () => { dragging = false; });
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    camYaw -= (e.clientX - lx) * 0.008;
    camPitch = Math.max(-0.1, Math.min(1.25, camPitch + (e.clientY - ly) * 0.007));
    lx = e.clientX; ly = e.clientY;
  });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    camDist = Math.max(2.2, Math.min(16, camDist + e.deltaY * 0.005));
  }, { passive: false });

  // Toolbar actions
  document.getElementById('t-spin').onclick = e => { autoSpin = !autoSpin; e.target.classList.toggle('on', autoSpin); };
  document.getElementById('t-anim').onclick = e => { playAnim = !playAnim; e.target.classList.toggle('on', playAnim); };
  document.getElementById('t-wire').onclick = e => { wireframe = !wireframe; e.target.classList.toggle('on', wireframe); applyWireframe(); };
  const LIGHTS = [
    { label: '☀️ Light: Studio', bg: 0x0b1222, k: 0xfff7ed, ki: 1.2, r: 0x38bdf8 },
    { label: '🌙 Light: Night', bg: 0x030712, k: 0x93c5fd, ki: 0.7, r: 0xa855f7 },
    { label: '🌑 Light: Nightmare', bg: 0x160308, k: 0xfca5a5, ki: 0.85, r: 0xef4444 }
  ];
  document.getElementById('t-light').onclick = e => {
    lightIdx = (lightIdx + 1) % LIGHTS.length;
    const L = LIGHTS[lightIdx];
    e.target.textContent = L.label;
    scene.background.setHex(L.bg);
    key.color.setHex(L.k); key.intensity = L.ki;
    rim.color.setHex(L.r);
  };
  document.getElementById('t-export').onclick = () => {
    if (!THREE.GLTFExporter) { alert('GLTFExporter not loaded'); return; }
    const exp = new THREE.GLTFExporter();
    exp.parse(holder, res => {
      const blob = new Blob([res], { type: 'model/gltf-binary' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${currentName}.glb`;
      a.click();
    }, { binary: true });
  };

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    camera.aspect = Math.max(1, r.width) / Math.max(1, r.height);
    camera.updateProjectionMatrix();
    renderer.setSize(r.width, r.height);
  }
  window.addEventListener('resize', resize);
  resize();

  renderTabs();
  renderList();

  const clock = new THREE.Clock();
  (function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    if (autoSpin) holder.rotation.y += dt * 0.55;
    if (playAnim && currentChar && CHARS) CHARS.animateFeel(currentChar, dt, t);
    const hr = Math.cos(camPitch) * camDist;
    camera.position.set(Math.sin(camYaw) * hr, 1.3 + Math.sin(camPitch) * camDist, Math.cos(camYaw) * hr);
    camera.lookAt(0, 1.25, 0);
    renderer.render(scene, camera);
  })();
});
