/* =========================================================================
 * NUGGIES PURE-NODE .GLB (glTF 2.0 BINARY) EXPORTER
 * Reads characters/*.js & js/data.js and exports real .glb 3D model files
 * into "3D model/exports/" (viewable in Windows 3D Viewer, Blender, etc.).
 * Re-run anytime after editing characters: node "3D model/generate_glb.js"
 * ========================================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'exports');

// Load character & data scripts into a clean sandbox window
const sandbox = { window: {} };
sandbox.globalThis = sandbox;
[
  'characters/survivors.js',
  'characters/villains.js',
  'characters/enemies.js',
  'characters/heroes.js',
  'js/data.js'
].forEach(rel => {
  const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: rel });
});

const W = sandbox.window;
const DATA = W.NUGGIE_DATA;

// ---------------- PRIMITIVE MESH BUILDERS (positions, normals, indices) ----------------
function transformMesh(m, pos = [0, 0, 0], scl = [1, 1, 1], rot = [0, 0, 0]) {
  const [rx, ry, rz] = rot;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  const rotVec = (x, y, z) => {
    // XYZ Euler
    let y1 = y * cx - z * sx, z1 = y * sx + z * cx, x1 = x;
    let x2 = x1 * cy + z1 * sy, z2 = -x1 * sy + z1 * cy, y2 = y1;
    let x3 = x2 * cz - y2 * sz, y3 = x2 * sz + y2 * cz, z3 = z2;
    return [x3, y3, z3];
  };
  const outP = new Float32Array(m.pos.length);
  const outN = new Float32Array(m.nor.length);
  for (let i = 0; i < m.pos.length; i += 3) {
    const [px, py, pz] = rotVec(m.pos[i] * scl[0], m.pos[i + 1] * scl[1], m.pos[i + 2] * scl[2]);
    outP[i] = px + pos[0]; outP[i + 1] = py + pos[1]; outP[i + 2] = pz + pos[2];
    const [nx, ny, nz] = rotVec(m.nor[i], m.nor[i + 1], m.nor[i + 2]);
    const nl = Math.hypot(nx, ny, nz) || 1;
    outN[i] = nx / nl; outN[i + 1] = ny / nl; outN[i + 2] = nz / nl;
  }
  return { pos: outP, nor: outN, idx: m.idx };
}

function makeBox(w = 1, h = 1, d = 1) {
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const faces = [
    { n: [1, 0, 0], v: [[hx,-hy,-hz],[hx,hy,-hz],[hx,hy,hz],[hx,-hy,hz]] },
    { n: [-1, 0, 0], v: [[-hx,-hy,hz],[-hx,hy,hz],[-hx,hy,-hz],[-hx,-hy,-hz]] },
    { n: [0, 1, 0], v: [[-hx,hy,-hz],[-hx,hy,hz],[hx,hy,hz],[hx,hy,-hz]] },
    { n: [0, -1, 0], v: [[-hx,-hy,hz],[-hx,-hy,-hz],[hx,-hy,-hz],[hx,-hy,hz]] },
    { n: [0, 0, 1], v: [[-hx,-hy,hz],[hx,-hy,hz],[hx,hy,hz],[-hx,hy,hz]] },
    { n: [0, 0, -1], v: [[hx,-hy,-hz],[-hx,-hy,-hz],[-hx,hy,-hz],[hx,hy,-hz]] }
  ];
  const pos = [], nor = [], idx = [];
  faces.forEach((f, fi) => {
    const b = fi * 4;
    f.v.forEach(v => { pos.push(...v); nor.push(...f.n); });
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

function makeCylinder(rt = 0.5, rb = 0.5, h = 1, seg = 14) {
  const pos = [], nor = [], idx = [];
  const hh = h / 2;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    pos.push(ca * rt, hh, sa * rt, ca * rb, -hh, sa * rb);
    nor.push(ca, 0, sa, ca, 0, sa);
  }
  for (let i = 0; i < seg; i++) {
    const k = i * 2;
    idx.push(k, k + 1, k + 3, k, k + 3, k + 2);
  }
  // Top & bottom caps
  const tc = pos.length / 3;
  pos.push(0, hh, 0); nor.push(0, 1, 0);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(Math.cos(a) * rt, hh, Math.sin(a) * rt); nor.push(0, 1, 0);
  }
  for (let i = 0; i < seg; i++) idx.push(tc, tc + 1 + i + 1, tc + 1 + i);

  const bc = pos.length / 3;
  pos.push(0, -hh, 0); nor.push(0, -1, 0);
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(Math.cos(a) * rb, -hh, Math.sin(a) * rb); nor.push(0, -1, 0);
  }
  for (let i = 0; i < seg; i++) idx.push(bc, bc + 1 + i, bc + 1 + i + 1);
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

function makeSphere(r = 0.5, ws = 12, hs = 9) {
  const pos = [], nor = [], idx = [];
  for (let y = 0; y <= hs; y++) {
    const v = (y / hs) * Math.PI, sv = Math.sin(v), cv = Math.cos(v);
    for (let x = 0; x <= ws; x++) {
      const u = (x / ws) * Math.PI * 2;
      const nx = Math.cos(u) * sv, ny = cv, nz = Math.sin(u) * sv;
      pos.push(nx * r, ny * r, nz * r);
      nor.push(nx, ny, nz);
    }
  }
  const stride = ws + 1;
  for (let y = 0; y < hs; y++) {
    for (let x = 0; x < ws; x++) {
      const a = y * stride + x, b = a + stride;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint16Array(idx) };
}

function makeCone(r = 0.5, h = 1, seg = 10) {
  return makeCylinder(0.01, r, h, seg);
}

// ---------------- GLB (glTF 2.0 BINARY) WRITER ----------------
function hexToRgb(hex) {
  const n = typeof hex === 'string' ? parseInt(hex.replace('#', ''), 16) : (hex >>> 0);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function writeGLB(filePath, parts) {
  const materials = [];
  const matMap = new Map();
  const getMatIdx = (hex, rough = 0.5, metal = 0.25, emissive = 0) => {
    const key = `${hex}_${rough}_${metal}_${emissive}`;
    if (matMap.has(key)) return matMap.get(key);
    const rgb = hexToRgb(hex);
    const mat = {
      pbrMetallicRoughness: {
        baseColorFactor: [rgb[0], rgb[1], rgb[2], 1],
        metallicFactor: metal,
        roughnessFactor: rough
      },
      doubleSided: true
    };
    if (emissive > 0) mat.emissiveFactor = [rgb[0] * emissive, rgb[1] * emissive, rgb[2] * emissive];
    const idx = materials.length;
    materials.push(mat);
    matMap.set(key, idx);
    return idx;
  };

  const chunks = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];
  const primitives = [];

  const pushBuf = (typedArr, target) => {
    const buf = Buffer.from(typedArr.buffer, typedArr.byteOffset, typedArr.byteLength);
    const pad = (4 - (buf.length % 4)) % 4;
    const viewIdx = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset, byteLength: buf.length, ...(target ? { target } : {}) });
    chunks.push(buf);
    if (pad) chunks.push(Buffer.alloc(pad));
    byteOffset += buf.length + pad;
    return viewIdx;
  };

  parts.forEach(pt => {
    const pView = pushBuf(pt.mesh.pos, 34962);
    const nView = pushBuf(pt.mesh.nor, 34962);
    const iView = pushBuf(pt.mesh.idx, 34963);

    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < pt.mesh.pos.length; i += 3) {
      for (let k = 0; k < 3; k++) {
        const v = pt.mesh.pos[i + k];
        if (v < min[k]) min[k] = v;
        if (v > max[k]) max[k] = v;
      }
    }

    const pAcc = accessors.length;
    accessors.push({ bufferView: pView, componentType: 5126, count: pt.mesh.pos.length / 3, type: 'VEC3', min, max });
    const nAcc = accessors.length;
    accessors.push({ bufferView: nView, componentType: 5126, count: pt.mesh.nor.length / 3, type: 'VEC3' });
    const iAcc = accessors.length;
    accessors.push({ bufferView: iView, componentType: 5123, count: pt.mesh.idx.length, type: 'SCALAR' });

    const matIdx = getMatIdx(pt.color, pt.rough ?? 0.48, pt.metal ?? 0.25, pt.emissive ?? 0);
    primitives.push({ attributes: { POSITION: pAcc, NORMAL: nAcc }, indices: iAcc, material: matIdx });
  });

  const binBuf = Buffer.concat(chunks);
  const gltf = {
    asset: { version: '2.0', generator: 'NUGGIES Procedural GLB Exporter' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives }],
    materials,
    bufferViews,
    accessors,
    buffers: [{ byteLength: binBuf.length }]
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonPad = (4 - (jsonBuf.length % 4)) % 4;
  if (jsonPad) jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 4, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jHead = Buffer.alloc(8);
  jHead.writeUInt32LE(jsonBuf.length, 0);
  jHead.write('JSON', 4, 4, 'ascii');

  const bHead = Buffer.alloc(8);
  bHead.writeUInt32LE(binBuf.length, 0);
  bHead.write('BIN\0', 4, 4, 'ascii');

  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, Buffer.concat([header, jHead, jsonBuf, bHead, binBuf]));
}

// ---------------- MODEL ASSEMBLY DEFINITIONS ----------------
function buildCharacterParts(prof, isEnemy) {
  const parts = [];
  const add = (mesh, pos, scl, rot, color, rough, metal, emissive) => {
    parts.push({ mesh: transformMesh(mesh, pos, scl, rot), color, rough, metal, emissive });
  };
  const bCol = prof.bodyColor ?? (isEnemy ? 0xef4444 : 0xf59e0b);
  const aCol = prof.accentColor ?? (isEnemy ? 0xfacc15 : 0x38bdf8);
  const [sx, sy, sz] = prof.bodyScale || [1, 1, 0.9];
  const sc = prof.scale || 1;
  const S = (v) => v.map(x => x * sc);

  // Body + Caps + Collar + Arms + Shoes
  add(makeCylinder(0.54, 0.6, 0.72), S([0, 1.12, 0]), S([sx, sy, sz]), [0, 0, 0], bCol, 0.6, 0.2);
  add(makeSphere(0.54), S([0, 1.48 * sy, 0]), S([sx, sy * 0.9, sz]), [0, 0, 0], bCol, 0.6, 0.2);
  add(makeSphere(0.6), S([0, 0.76, 0]), S([sx, 0.75, sz]), [0, 0, 0], bCol, 0.6, 0.2);
  add(makeCylinder(0.56, 0.56, 0.14), S([0, 0.78, 0]), S([sx, 1, sz]), [0, 0, 0], aCol, 0.35, 0.3);
  [-0.64, 0.64].forEach(ax => add(makeSphere(0.16), S([ax * sx, 1.05, 0.1]), S([1, 1.2, 1]), [0, 0, 0], bCol, 0.6, 0.2));
  [-0.26, 0.26].forEach(lx => add(makeBox(0.36, 0.26, 0.56), S([lx * sx, 0.14, 0.08]), S([1, 1, 1]), [0, 0, 0], isEnemy ? 0x1e293b : 0xf8fafc, 0.4, 0.2));

  // Face
  if (prof.face === 'visor') {
    add(makeBox(0.66, 0.17, 0.14), S([0, 1.38 * sy, 0.45 * sz]), S([1, 1, 1]), [0, 0, 0], aCol, 0.15, 0.85, 0.7);
  } else {
    [-0.2, 0.2].forEach(ex => add(makeSphere(0.11), S([ex, 1.38 * sy, 0.47 * sz]), S([1, 1.15, 0.45]), [0, 0, 0], prof.face === 'hollow' || prof.face === 'glitch' ? aCol : 0x0f172a, 0.2, 0.1, prof.face === 'hollow' ? 0.8 : 0));
  }

  // Distinct Outfits
  const o = prof.outfit;
  if (o === 'scout_goggles') {
    add(makeBox(0.56, 0.58, 0.28), S([0, 1.15, -0.52]), S([1, 1, 1]), [0, 0, 0], 0x1e293b, 0.5, 0.5);
    add(makeCylinder(0.025, 0.025, 0.6), S([0.22, 1.68, -0.52]), S([1, 1, 1]), [0, 0, 0], 0xfacc15, 0.3, 0.8);
    [-0.2, 0.2].forEach(gx => add(makeCylinder(0.13, 0.13, 0.08), S([gx, 1.68, 0.42]), S([1, 1, 1]), [Math.PI / 2, 0, 0], aCol, 0.2, 0.6, 0.5));
  } else if (o === 'swamp_lantern') {
    add(makeCone(0.66, 0.65), S([0, 1.92, -0.04]), S([1, 1, 1]), [0, 0, 0], 0x14532d, 0.85, 0.1);
    add(makeBox(0.92, 0.95, 0.08), S([0, 0.92, -0.5]), S([1, 1, 1]), [0.22, 0, 0], 0x166534, 0.9, 0.05);
    add(makeSphere(0.2), S([-0.78, 1.62, 0.42]), S([1, 1, 1]), [0, 0, 0], 0x4ade80, 0.2, 0.1, 0.9);
  } else if (o === 'mechanic_rig') {
    add(makeSphere(0.58), S([0, 1.62, 0]), S([1.05, 0.6, 1.05]), [0, 0, 0], 0xfacc15, 0.25, 0.8);
    add(makeBox(0.14, 0.9, 0.12), S([0.78, 1.15, 0.32]), S([1, 1, 1]), [0, 0, 0], 0xfacc15, 0.25, 0.85);
  } else if (o === 'archivist_sage') {
    add(makeCylinder(0.76, 0.76, 0.06), S([0, 1.92 * sy, 0]), S([1, 1, 1]), [0, 0, 0], 0x3b0764, 0.7, 0.2);
    add(makeCone(0.45, 0.9), S([0, 2.38 * sy, 0]), S([1, 1, 1]), [0, 0, 0], 0x581c87, 0.7, 0.2);
    add(makeCylinder(0.04, 0.04, 1.8), S([-0.76, 1.15, 0.25]), S([1, 1, 1]), [0, 0, 0], 0xfacc15, 0.3, 0.8);
    add(makeSphere(0.18), S([-0.76, 2.1, 0.25]), S([1, 1, 1]), [0, 0, 0], aCol, 0.2, 0.2, 0.9);
  } else if (o === 'castle_knight') {
    add(makeBox(0.16, 1.05, 0.68), S([-0.82, 1.05, 0.28]), S([1, 1, 1]), [0, 0, 0], aCol, 0.3, 0.7, 0.3);
    add(makeBox(0.12, 1.3, 0.18), S([0.82, 1.35, 0.35]), S([1, 1, 1]), [0.3, 0, 0], 0xf97316, 0.2, 0.6, 0.7);
    [-0.38, 0.38].forEach(hx => add(makeCone(0.1, 0.48), S([hx, 2.08, 0.08]), S([1, 1, 1]), [0, 0, hx < 0 ? 0.5 : -0.5], 0xfacc15, 0.3, 0.8));
  } else if (o === 'crisp_trickster') {
    add(makeCylinder(0.38, 0.42, 0.54), S([0.08, 2.25, 0]), S([1, 1, 1]), [0, 0, -0.22], 0xf8fafc, 0.4, 0.1);
    add(makeSphere(0.48), S([0.16, 2.68, 0]), S([1, 1, 1]), [0, 0, 0], 0xf8fafc, 0.4, 0.1);
    add(makeBox(0.44, 0.15, 0.1), S([0, 0.95, 0.48]), S([1, 1, 1]), [0, 0, 0], aCol, 0.2, 0.3, 0.8);
  } else if (o === 'mirror_shards') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(makeBox(0.14, 0.45, 0.06), S([Math.cos(a) * 0.9, 1.65, Math.sin(a) * 0.9]), S([1, 1, 1]), [0, a, 0], aCol, 0.1, 0.9, 0.7);
    }
  } else if (o === 'head_chef_omega') {
    add(makeCylinder(0.56, 0.48, 0.75), S([0, 2.25, 0]), S([1, 1, 1]), [0, 0, 0], 0x1e293b, 0.35, 0.8);
    [-0.6, 0.6].forEach(sx2 => add(makeCylinder(0.15, 0.18, 0.85), S([sx2, 1.95, -0.35]), S([1, 1, 1]), [0, 0, 0], aCol, 0.3, 0.6, 0.5));
    add(makeBox(0.14, 1.4, 0.56), S([1.05, 1.35, 0.42]), S([1, 1, 1]), [0, 0, 0], 0x94a3b8, 0.2, 0.9, 0.25);
  } else if (o === 'abyssal_crown') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(makeCone(0.1, 0.52), S([Math.cos(a) * 0.56, 2.15, Math.sin(a) * 0.56]), S([1, 1, 1]), [0, 0, 0], aCol, 0.2, 0.4, 0.85);
    }
  } else if (o === 'pyro_tank') {
    [-0.22, 0.22].forEach(tx => add(makeCylinder(0.14, 0.14, 0.75), S([tx, 1.18, -0.56]), S([1, 1, 1]), [0, 0, 0], aCol, 0.35, 0.5));
  } else if (o === 'juggernaut_armor') {
    [-0.78, 0.78].forEach(px => add(makeBox(0.44, 0.44, 0.54), S([px, 1.45, 0]), S([1, 1, 1]), [0, 0, 0], 0x1e293b, 0.4, 0.75));
  } else if (o === 'shock_coils') {
    [-0.6, 0.6].forEach(cx => add(makeCylinder(0.08, 0.1, 0.6), S([cx, 1.65, -0.08]), S([1, 1, 1]), [0, 0, 0], aCol, 0.2, 0.7, 0.8));
  } else if (o === 'frost_crown') {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      add(makeCone(0.1, 0.46), S([Math.cos(a) * 0.36, 1.98, Math.sin(a) * 0.36]), S([1, 1, 1]), [0, 0, 0], aCol, 0.15, 0.6, 0.6);
    }
  } else if (o === 'sniper_hood') {
    add(makeCone(0.6, 0.58), S([0, 1.98, -0.04]), S([1, 1, 1]), [0, 0, 0], 0x1e293b, 0.7, 0.2);
  } else if (o === 'scout_jetfin') {
    add(makeCone(0.16, 0.62), S([0, 1.98, -0.18]), S([1, 1, 1]), [-0.6, 0, 0], aCol, 0.2, 0.5, 0.6);
  }
  return parts;
}

function buildGunParts(g) {
  const len = g.archetype === 'sniper' ? 2.5 : g.archetype === 'heavy' ? 1.85 : 1.5;
  const h = g.archetype === 'heavy' ? 0.5 : 0.34;
  return [
    { mesh: transformMesh(makeBox(0.32, h, len), [0, 1.1, 0]), color: 0x1e293b, rough: 0.35, metal: 0.7 },
    { mesh: transformMesh(makeBox(0.22, 0.12, len * 0.85), [0, 1.1 + h * 0.52, 0.08]), color: g.color, rough: 0.25, metal: 0.5, emissive: 0.4 },
    { mesh: transformMesh(makeCylinder(0.08, 0.09, len * 0.6), [0, 1.12, len * 0.58], [1, 1, 1], [Math.PI / 2, 0, 0]), color: g.color, rough: 0.25, metal: 0.6, emissive: 0.4 },
    { mesh: transformMesh(makeBox(0.22, 0.52, 0.26), [0, 0.72, -len * 0.22], [1, 1, 1], [0.22, 0, 0]), color: 0x1e293b, rough: 0.45, metal: 0.5 },
    { mesh: transformMesh(makeBox(0.18, 0.48, 0.24), [0, 0.72, 0.22]), color: g.color, rough: 0.3, metal: 0.5 }
  ];
}

function buildMeleeParts(m) {
  const parts = [
    { mesh: transformMesh(makeCylinder(0.06, 0.07, 0.85), [0, 0.6, 0]), color: 0x1e293b, rough: 0.4, metal: 0.6 },
    { mesh: transformMesh(makeBox(0.46, 0.1, 0.16), [0, 1.05, 0]), color: 0x334155, rough: 0.35, metal: 0.7 }
  ];
  if (m.shape === 'hammer') {
    parts.push({ mesh: transformMesh(makeBox(0.95, 0.52, 0.52), [0, 1.85, 0]), color: m.color, rough: 0.25, metal: 0.75, emissive: 0.4 });
  } else if (m.shape === 'pan') {
    parts.push({ mesh: transformMesh(makeCylinder(0.56, 0.5, 0.14), [0, 1.68, 0], [1, 1, 1], [Math.PI / 2, 0, 0]), color: m.color, rough: 0.25, metal: 0.85, emissive: 0.3 });
  } else if (m.shape === 'scythe') {
    parts.push({ mesh: transformMesh(makeCylinder(0.05, 0.05, 2.2), [0, 1.25, 0]), color: 0x1e293b, rough: 0.4, metal: 0.7 });
    parts.push({ mesh: transformMesh(makeBox(1.15, 0.18, 0.08), [0.45, 2.25, 0], [1, 1, 1], [0, 0, -0.35]), color: m.color, rough: 0.2, metal: 0.75, emissive: 0.5 });
  } else if (m.shape === 'spear') {
    parts.push({ mesh: transformMesh(makeCylinder(0.05, 0.05, 2.1), [0, 1.2, 0]), color: 0x1e293b, rough: 0.4, metal: 0.7 });
    parts.push({ mesh: transformMesh(makeCone(0.16, 0.78), [0, 2.6, 0]), color: m.color, rough: 0.2, metal: 0.8, emissive: 0.5 });
  } else {
    parts.push({ mesh: transformMesh(makeBox(0.16, 1.65, 0.07), [0, 1.92, 0]), color: m.color, rough: 0.2, metal: 0.75, emissive: 0.5 });
  }
  return parts;
}

function buildTankParts(t, i) {
  const st = DATA.TANK_STYLES[i % 5];
  return [
    { mesh: transformMesh(makeBox(2.6, 0.85, 3.8), [0, 0.72, 0]), color: t.color, rough: 0.45, metal: 0.55 },
    { mesh: transformMesh(makeBox(0.52, 0.72, 4.0), [-1.4, 0.42, 0]), color: 0x1e293b, rough: 0.6, metal: 0.7 },
    { mesh: transformMesh(makeBox(0.52, 0.72, 4.0), [1.4, 0.42, 0]), color: 0x1e293b, rough: 0.6, metal: 0.7 },
    { mesh: transformMesh(makeBox(1.75, 0.68, 1.95), [0, 1.45, -0.15]), color: t.color, rough: 0.45, metal: 0.55 },
    { mesh: transformMesh(makeCylinder(0.12, 0.15, 2.8), [0, 1.48, 1.95], [1, 1, 1], [Math.PI / 2, 0, 0]), color: 0x334155, rough: 0.4, metal: 0.8 },
    { mesh: transformMesh(makeBox(1.1, 0.16, 0.2), [0, 1.5, 0.85]), color: st.glow, rough: 0.2, metal: 0.3, emissive: 0.75 }
  ];
}

function buildMechParts(m, i) {
  const st = DATA.MECH_STYLES[i % 10];
  return [
    { mesh: transformMesh(makeBox(0.46, 1.55, 0.56), [-0.45, 0.82, 0]), color: st.primary, rough: 0.35, metal: 0.55 },
    { mesh: transformMesh(makeBox(0.46, 1.55, 0.56), [0.45, 0.82, 0]), color: st.primary, rough: 0.35, metal: 0.55 },
    { mesh: transformMesh(makeBox(1.35, 1.25, 0.9), [0, 2.15, 0]), color: st.secondary, rough: 0.4, metal: 0.6 },
    { mesh: transformMesh(makeBox(0.92, 0.52, 0.96), [0, 2.25, 0]), color: st.accent, rough: 0.3, metal: 0.75 },
    { mesh: transformMesh(makeBox(0.56, 0.52, 0.56), [0, 3.05, 0]), color: st.primary, rough: 0.35, metal: 0.55 },
    { mesh: transformMesh(makeBox(0.42, 0.12, 0.6), [0, 3.05, 0]), color: st.glow, rough: 0.2, metal: 0.3, emissive: 0.85 },
    { mesh: transformMesh(makeBox(0.58, 0.55, 0.65), [-0.95, 2.55, 0]), color: st.primary, rough: 0.35, metal: 0.55 },
    { mesh: transformMesh(makeBox(0.58, 0.55, 0.65), [0.95, 2.55, 0]), color: st.primary, rough: 0.35, metal: 0.55 },
    { mesh: transformMesh(makeBox(1.5, 0.85, 0.12), [-1.15, 2.45, -0.58], [1, 1, 1], [0, 0.25, 0.35]), color: st.glow, rough: 0.25, metal: 0.5, emissive: 0.65 },
    { mesh: transformMesh(makeBox(1.5, 0.85, 0.12), [1.15, 2.45, -0.58], [1, 1, 1], [0, -0.25, -0.35]), color: st.glow, rough: 0.25, metal: 0.5, emissive: 0.65 }
  ];
}

function buildBoatParts(b) {
  return [
    { mesh: transformMesh(makeBox(2.1, 0.72, 4.4), [0, 0.45, 0]), color: b.color, rough: 0.35, metal: 0.5 },
    { mesh: transformMesh(makeCone(1.45, 1.6, 4), [0, 0.45, 2.95], [1, 1, 1], [Math.PI / 2, Math.PI / 4, 0]), color: b.color, rough: 0.35, metal: 0.5 },
    { mesh: transformMesh(makeBox(1.4, 0.82, 1.7), [0, 1.15, -0.3]), color: 0xe2e8f0, rough: 0.45, metal: 0.2 },
    { mesh: transformMesh(makeBox(1.44, 0.32, 0.9), [0, 1.25, 0.18]), color: 0x0f172a, rough: 0.25, metal: 0.8 },
    { mesh: transformMesh(makeCylinder(0.08, 0.1, 1.2), [0, 1.0, 1.5], [1, 1, 1], [Math.PI / 2, 0, 0]), color: 0x1e293b, rough: 0.4, metal: 0.8 }
  ];
}

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
let count = 0;

Object.entries(W.NUGGIE_SURVIVORS).forEach(([id, p]) => {
  writeGLB(path.join(OUT, 'survivors', `${id}_${slug(p.name)}.glb`), buildCharacterParts(p, false));
  count++;
});
Object.entries(W.NUGGIE_VILLAINS).forEach(([id, p]) => {
  writeGLB(path.join(OUT, 'villains', `${id}_${slug(p.name)}.glb`), buildCharacterParts(p, true));
  count++;
});
Object.entries(W.NUGGIE_ENEMIES).forEach(([id, p]) => {
  writeGLB(path.join(OUT, 'enemies', `enemy_${id}.glb`), buildCharacterParts(p, true));
  count++;
});
DATA.GUN_MODELS.forEach((g, i) => {
  writeGLB(path.join(OUT, 'guns', `${String(i + 1).padStart(2, '0')}_${slug(g.name)}.glb`), buildGunParts(g));
  count++;
});
DATA.MELEE_MODELS.forEach((m, i) => {
  writeGLB(path.join(OUT, 'melee', `${String(i + 1).padStart(2, '0')}_${slug(m.name)}.glb`), buildMeleeParts(m));
  count++;
});
DATA.TANK_MODELS.forEach((t, i) => {
  writeGLB(path.join(OUT, 'tanks', `${String(i + 1).padStart(2, '0')}_${slug(t.name)}.glb`), buildTankParts(t, i));
  count++;
});
DATA.MECH_MODELS.forEach((m, i) => {
  writeGLB(path.join(OUT, 'mechs', `${String(i + 1).padStart(2, '0')}_${slug(m.name)}.glb`), buildMechParts(m, i));
  count++;
});
DATA.BOAT_MODELS.forEach((b, i) => {
  writeGLB(path.join(OUT, 'boats', `${String(i + 1).padStart(2, '0')}_${slug(b.name)}.glb`), buildBoatParts(b));
  count++;
});

console.log(`Exported ${count} .glb 3D models into ${OUT}`);
