/* =========================================================================
 * CHARACTER REGISTRY & HIGH-FPS DISTINCT 3D BUILDER
 * Shares cached geometries & materials across all characters (zero GPU bloat!)
 * while giving every Survivor, Villain, and Enemy class a unique 3D look & feel!
 * ========================================================================= */
(function () {
  'use strict';

  const GEO = {};
  const MAT = {};

  function getGeo(THREE, key, makeFn) {
    if (!GEO[key]) GEO[key] = makeFn();
    return GEO[key];
  }
  function getMat(THREE, key, makeFn) {
    if (!MAT[key]) MAT[key] = makeFn();
    return MAT[key];
  }

  function stdMat(THREE, hex, rough = 0.45, metal = 0.25, emissive = 0, emI = 0) {
    const key = `std_${hex}_${rough}_${metal}_${emissive}_${emI}`;
    return getMat(THREE, key, () => new THREE.MeshStandardMaterial({
      color: hex, roughness: rough, metalness: metal,
      emissive: emissive || 0, emissiveIntensity: emI || 0
    }));
  }

  function basicMat(THREE, hex, opacity = 1, dbl = false) {
    const key = `bas_${hex}_${opacity}_${dbl ? 1 : 0}`;
    return getMat(THREE, key, () => new THREE.MeshBasicMaterial({
      color: hex, transparent: opacity < 1, opacity,
      side: dbl ? THREE.DoubleSide : THREE.FrontSide
    }));
  }

  function addFace(THREE, visual, faceType, accentHex, isEnemy) {
    const eyeGeo = getGeo(THREE, 'eye', () => new THREE.SphereGeometry(0.11, 10, 10));
    const irisGeo = getGeo(THREE, 'iris', () => new THREE.SphereGeometry(0.062, 8, 8));
    const shineGeo = getGeo(THREE, 'shine', () => new THREE.SphereGeometry(0.032, 6, 6));
    const browGeo = getGeo(THREE, 'brow', () => new THREE.BoxGeometry(0.15, 0.03, 0.03));
    const cheekGeo = getGeo(THREE, 'cheek', () => new THREE.SphereGeometry(0.078, 8, 8));

    if (faceType === 'visor') {
      const visor = new THREE.Mesh(
        getGeo(THREE, 'face_visor', () => new THREE.BoxGeometry(0.66, 0.17, 0.14)),
        stdMat(THREE, 0x0b1020, 0.12, 0.9, accentHex, 1.35)
      );
      visor.position.set(0, 1.38, 0.45);
      visual.add(visor);
      return;
    }

    if (faceType === 'hollow') {
      const slitMat = basicMat(THREE, accentHex || 0xc084fc);
      const slitGeo = getGeo(THREE, 'hollow_slit', () => new THREE.BoxGeometry(0.16, 0.055, 0.04));
      [-0.2, 0.2].forEach(ex => {
        const s = new THREE.Mesh(slitGeo, slitMat);
        s.position.set(ex, 1.38, 0.48);
        s.rotation.z = ex < 0 ? -0.18 : 0.18;
        visual.add(s);
      });
      return;
    }

    if (faceType === 'glitch') {
      const lEye = new THREE.Mesh(eyeGeo, basicMat(THREE, accentHex || 0xf472b6));
      lEye.scale.set(1.2, 1.35, 0.4); lEye.position.set(-0.22, 1.42, 0.47);
      const rEye = new THREE.Mesh(eyeGeo, basicMat(THREE, 0xffffff));
      rEye.scale.set(0.75, 0.85, 0.4); rEye.position.set(0.22, 1.34, 0.47);
      const grin = new THREE.Mesh(
        getGeo(THREE, 'glitch_grin', () => new THREE.TorusGeometry(0.18, 0.024, 6, 14, Math.PI)),
        basicMat(THREE, 0xffffff)
      );
      grin.rotation.z = Math.PI; grin.position.set(0, 1.24, 0.48);
      visual.add(lEye, rEye, grin);
      return;
    }

    // Default / happy / angry / nervous expressive eyes
    const pupilMat = basicMat(THREE, isEnemy ? 0xdc2626 : 0x0f172a);
    const irisMat = basicMat(THREE, isEnemy ? 0xfacc15 : (accentHex || 0x38bdf8));
    const whiteMat = basicMat(THREE, 0xffffff);
    const cheekMat = basicMat(THREE, isEnemy ? 0xf87171 : 0xfb7185);
    const browMat = basicMat(THREE, 0x451a03);

    [-0.21, 0.21].forEach(ex => {
      const eye = new THREE.Mesh(eyeGeo, pupilMat);
      eye.scale.set(0.92, faceType === 'nervous' ? 1.32 : 1.15, 0.45);
      eye.position.set(ex, 1.38, 0.46);
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(ex, 1.35, 0.495);
      const shine = new THREE.Mesh(shineGeo, whiteMat);
      shine.position.set(ex + 0.03, 1.42, 0.51);
      const brow = new THREE.Mesh(browGeo, browMat);
      brow.position.set(ex, 1.54, 0.46);
      brow.rotation.z = faceType === 'angry' || isEnemy
        ? (ex < 0 ? -0.34 : 0.34)
        : faceType === 'nervous'
        ? (ex < 0 ? 0.32 : -0.32)
        : (ex < 0 ? 0.12 : -0.12);
      const cheek = new THREE.Mesh(cheekGeo, cheekMat);
      cheek.scale.set(1.25, 0.62, 0.35);
      cheek.position.set(ex * 1.45, 1.22, 0.43);
      visual.add(eye, iris, shine, brow, cheek);
    });

    const smileGeo = getGeo(THREE, 'smile', () => new THREE.TorusGeometry(0.046, 0.013, 6, 12, Math.PI));
    const mouth = new THREE.Mesh(smileGeo, browMat);
    mouth.rotation.z = (faceType === 'angry' || faceType === 'nervous') ? 0 : Math.PI;
    mouth.position.set(0, faceType === 'nervous' ? 1.19 : 1.23, 0.49);
    visual.add(mouth);
  }

  function addOutfit(THREE, visual, outfit, accentHex) {
    const accMat = stdMat(THREE, accentHex || 0x38bdf8, 0.3, 0.5, accentHex || 0x38bdf8, 0.35);
    const glowMat = basicMat(THREE, accentHex || 0x38bdf8);
    const darkMat = stdMat(THREE, 0x1e293b, 0.55, 0.5);
    const goldMat = stdMat(THREE, 0xfacc15, 0.25, 0.85, 0xf59e0b, 0.25);
    const animParts = {};

    if (outfit === 'scout_goggles') {
      // Aviator goggles on forehead + compass backpack + antenna
      [-0.2, 0.2].forEach(gx => {
        const ring = new THREE.Mesh(getGeo(THREE, 'gog', () => new THREE.TorusGeometry(0.13, 0.03, 8, 16)), goldMat);
        ring.position.set(gx, 1.66, 0.42);
        const lens = new THREE.Mesh(getGeo(THREE, 'gog_l', () => new THREE.CircleGeometry(0.11, 12)), glowMat);
        lens.position.set(gx, 1.66, 0.43);
        visual.add(ring, lens);
      });
      const pack = new THREE.Mesh(getGeo(THREE, 'sc_pack', () => new THREE.BoxGeometry(0.56, 0.58, 0.28)), darkMat);
      pack.position.set(0, 1.15, -0.52);
      const ant = new THREE.Mesh(getGeo(THREE, 'sc_ant', () => new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6)), goldMat);
      ant.position.set(0.22, 1.65, -0.52);
      const tip = new THREE.Mesh(getGeo(THREE, 'sc_tip', () => new THREE.SphereGeometry(0.06, 8, 8)), glowMat);
      tip.position.set(0.22, 1.94, -0.52);
      visual.add(pack, ant, tip);
      animParts.orbit = tip;
    } else if (outfit === 'swamp_lantern') {
      // Hooded cloak + extended glowing Soul Lantern
      const hood = new THREE.Mesh(getGeo(THREE, 'pip_hood', () => new THREE.ConeGeometry(0.64, 0.62, 10)), stdMat(THREE, 0x14532d, 0.85, 0.1));
      hood.position.set(0, 1.92, -0.05);
      const cape = new THREE.Mesh(getGeo(THREE, 'pip_cape', () => new THREE.BoxGeometry(0.95, 0.95, 0.08)), stdMat(THREE, 0x166534, 0.9, 0.05));
      cape.position.set(0, 0.92, -0.5); cape.rotation.x = 0.22;
      const lantern = new THREE.Group();
      lantern.position.set(-0.78, 1.25, 0.42);
      const pole = new THREE.Mesh(getGeo(THREE, 'lan_p', () => new THREE.CylinderGeometry(0.025, 0.025, 0.8, 6)), darkMat);
      const bulb = new THREE.Mesh(getGeo(THREE, 'lan_b', () => new THREE.OctahedronGeometry(0.18, 0)), basicMat(THREE, 0x4ade80));
      bulb.position.y = 0.42;
      lantern.add(pole, bulb);
      visual.add(hood, cape, lantern);
      animParts.lantern = lantern;
    } else if (outfit === 'mechanic_rig') {
      // Helmet + Twin exhaust pipes + Giant Golden Wrench
      const helm = new THREE.Mesh(getGeo(THREE, 'dip_h', () => new THREE.SphereGeometry(0.58, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55)), goldMat);
      helm.position.set(0, 1.54, 0);
      [-0.3, 0.3].forEach(px => {
        const pipe = new THREE.Mesh(getGeo(THREE, 'dip_p', () => new THREE.CylinderGeometry(0.07, 0.08, 0.72, 8)), darkMat);
        pipe.position.set(px, 1.48, -0.5); pipe.rotation.x = -0.25;
        visual.add(pipe);
      });
      const wrench = new THREE.Group();
      wrench.position.set(0.75, 1.12, 0.32);
      const handle = new THREE.Mesh(getGeo(THREE, 'wr_h', () => new THREE.BoxGeometry(0.12, 0.85, 0.09)), goldMat);
      const head = new THREE.Mesh(getGeo(THREE, 'wr_c', () => new THREE.TorusGeometry(0.18, 0.055, 6, 12, Math.PI * 1.45)), goldMat);
      head.position.y = 0.45;
      wrench.add(handle, head);
      visual.add(helm, wrench);
      animParts.wrench = wrench;
    } else if (outfit === 'archivist_sage') {
      // Tall mystic hat + Orbiting Rune Halo + Glowing Staff
      const brim = new THREE.Mesh(getGeo(THREE, 'gl_b', () => new THREE.CylinderGeometry(0.76, 0.76, 0.06, 14)), stdMat(THREE, 0x3b0764, 0.7, 0.2));
      brim.position.set(0, 1.88, 0);
      const cone = new THREE.Mesh(getGeo(THREE, 'gl_c', () => new THREE.ConeGeometry(0.45, 0.9, 12)), stdMat(THREE, 0x581c87, 0.7, 0.2));
      cone.position.set(0, 2.32, -0.05); cone.rotation.x = -0.14;
      const halo = new THREE.Mesh(getGeo(THREE, 'gl_r', () => new THREE.TorusGeometry(0.88, 0.03, 6, 24)), glowMat);
      halo.rotation.x = Math.PI / 2; halo.position.set(0, 1.35, 0);
      const staff = new THREE.Mesh(getGeo(THREE, 'gl_s', () => new THREE.CylinderGeometry(0.04, 0.04, 1.75, 6)), goldMat);
      staff.position.set(-0.76, 1.1, 0.25);
      const orb = new THREE.Mesh(getGeo(THREE, 'gl_o', () => new THREE.OctahedronGeometry(0.16, 0)), glowMat);
      orb.position.set(-0.76, 2.05, 0.25);
      visual.add(brim, cone, halo, staff, orb);
      animParts.halo = halo;
    } else if (outfit === 'castle_knight') {
      // Horned paladin helm + Crimson Tower Shield + Blazing Sword
      const crest = new THREE.Mesh(getGeo(THREE, 'em_c', () => new THREE.BoxGeometry(0.14, 0.5, 0.56)), accMat);
      crest.position.set(0, 2.04, -0.04);
      [-0.38, 0.38].forEach(hx => {
        const horn = new THREE.Mesh(getGeo(THREE, 'em_h', () => new THREE.ConeGeometry(0.09, 0.45, 6)), goldMat);
        horn.position.set(hx, 1.98, 0.08); horn.rotation.z = hx < 0 ? 0.55 : -0.55;
        visual.add(horn);
      });
      const shield = new THREE.Mesh(getGeo(THREE, 'em_sh', () => new THREE.BoxGeometry(0.14, 1.05, 0.68)), accMat);
      shield.position.set(-0.76, 1.05, 0.28);
      const sword = new THREE.Mesh(getGeo(THREE, 'em_sw', () => new THREE.BoxGeometry(0.11, 1.25, 0.16)), basicMat(THREE, 0xf97316));
      sword.position.set(0.76, 1.35, 0.35); sword.rotation.x = 0.35;
      visual.add(crest, shield, sword);
    } else if (outfit === 'crisp_trickster') {
      // Crooked tall vintage chef hat + orbiting neon card shards + pink bowtie
      const hat = new THREE.Group();
      hat.position.set(0.06, 1.98, 0); hat.rotation.z = -0.24;
      const band = new THREE.Mesh(getGeo(THREE, 'cr_b', () => new THREE.CylinderGeometry(0.38, 0.42, 0.52, 10)), basicMat(THREE, 0xf8fafc));
      const puff = new THREE.Mesh(getGeo(THREE, 'cr_p', () => new THREE.SphereGeometry(0.48, 10, 8)), basicMat(THREE, 0xf8fafc));
      puff.position.y = 0.42;
      hat.add(band, puff);
      const tie = new THREE.Mesh(getGeo(THREE, 'cr_t', () => new THREE.BoxGeometry(0.42, 0.14, 0.08)), glowMat);
      tie.position.set(0, 0.85, 0.52);
      const ring = new THREE.Group(); ring.position.y = 1.4;
      for (let i = 0; i < 4; i++) {
        const card = new THREE.Mesh(getGeo(THREE, 'cr_card', () => new THREE.BoxGeometry(0.18, 0.28, 0.03)), i % 2 ? glowMat : basicMat(THREE, 0xffffff));
        const a = (i / 4) * Math.PI * 2;
        card.position.set(Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05);
        ring.add(card);
      }
      visual.add(hat, tie, ring);
      animParts.halo = ring;
    } else if (outfit === 'mirror_shards') {
      const ring = new THREE.Group(); ring.position.y = 1.65;
      for (let i = 0; i < 6; i++) {
        const sh = new THREE.Mesh(getGeo(THREE, 'ms_sh', () => new THREE.OctahedronGeometry(0.16, 0)), accMat);
        const a = (i / 6) * Math.PI * 2;
        sh.position.set(Math.cos(a) * 0.9, (i % 2) * 0.28, Math.sin(a) * 0.9);
        sh.scale.set(0.6, 1.8, 0.25);
        ring.add(sh);
      }
      visual.add(ring);
      animParts.halo = ring;
    } else if (outfit === 'head_chef_omega') {
      const dome = new THREE.Mesh(getGeo(THREE, 'ch_d', () => new THREE.CylinderGeometry(0.55, 0.46, 0.72, 12)), darkMat);
      dome.position.set(0, 2.08, 0);
      [-0.58, 0.58].forEach(sx => {
        const stack = new THREE.Mesh(getGeo(THREE, 'ch_st', () => new THREE.CylinderGeometry(0.14, 0.18, 0.85, 8)), accMat);
        stack.position.set(sx, 1.85, -0.35);
        visual.add(stack);
      });
      const cleaver = new THREE.Mesh(getGeo(THREE, 'ch_cl', () => new THREE.BoxGeometry(0.12, 1.35, 0.55)), stdMat(THREE, 0x94a3b8, 0.2, 0.9, 0xef4444, 0.4));
      cleaver.position.set(0.95, 1.25, 0.42);
      visual.add(dome, cleaver);
    } else if (outfit === 'abyssal_crown') {
      const ring = new THREE.Group(); ring.position.y = 1.98;
      for (let i = 0; i < 7; i++) {
        const sp = new THREE.Mesh(getGeo(THREE, 'ab_sp', () => new THREE.ConeGeometry(0.08, 0.48, 6)), glowMat);
        const a = (i / 7) * Math.PI * 2;
        sp.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
        sp.rotation.z = -Math.cos(a) * 0.4; sp.rotation.x = Math.sin(a) * 0.4;
        ring.add(sp);
      }
      visual.add(ring);
      animParts.halo = ring;
    } else if (outfit === 'raider_bandana') {
      const band = new THREE.Mesh(getGeo(THREE, 'rb_b', () => new THREE.TorusGeometry(0.52, 0.07, 6, 16)), accMat);
      band.rotation.x = Math.PI / 2; band.position.y = 1.65;
      visual.add(band);
    } else if (outfit === 'scout_jetfin') {
      const fin = new THREE.Mesh(getGeo(THREE, 'sj_f', () => new THREE.ConeGeometry(0.16, 0.6, 6)), glowMat);
      fin.position.set(0, 1.95, -0.18); fin.rotation.x = -0.65;
      visual.add(fin);
    } else if (outfit === 'sniper_hood') {
      const hood = new THREE.Mesh(getGeo(THREE, 'sn_h', () => new THREE.ConeGeometry(0.58, 0.55, 8)), darkMat);
      hood.position.set(0, 1.92, -0.04);
      const lens = new THREE.Mesh(getGeo(THREE, 'sn_l', () => new THREE.CylinderGeometry(0.09, 0.09, 0.16, 8)), glowMat);
      lens.rotation.x = Math.PI / 2; lens.position.set(0.2, 1.38, 0.52);
      visual.add(hood, lens);
    } else if (outfit === 'pyro_tank') {
      [-0.22, 0.22].forEach(tx => {
        const tk = new THREE.Mesh(getGeo(THREE, 'py_t', () => new THREE.CylinderGeometry(0.14, 0.14, 0.72, 8)), accMat);
        tk.position.set(tx, 1.18, -0.56);
        visual.add(tk);
      });
      const crest = new THREE.Mesh(getGeo(THREE, 'py_c', () => new THREE.ConeGeometry(0.2, 0.5, 6)), glowMat);
      crest.position.set(0, 2.02, 0);
      visual.add(crest);
    } else if (outfit === 'frost_crown') {
      for (let i = 0; i < 4; i++) {
        const ic = new THREE.Mesh(getGeo(THREE, 'fr_c', () => new THREE.ConeGeometry(0.1, 0.45, 5)), glowMat);
        const a = (i / 4) * Math.PI * 2;
        ic.position.set(Math.cos(a) * 0.34, 1.96, Math.sin(a) * 0.34);
        visual.add(ic);
      }
    } else if (outfit === 'shock_coils') {
      [-0.58, 0.58].forEach(sx => {
        const coil = new THREE.Mesh(getGeo(THREE, 'sh_c', () => new THREE.CylinderGeometry(0.07, 0.1, 0.58, 8)), glowMat);
        coil.position.set(sx, 1.65, -0.08);
        visual.add(coil);
      });
    } else if (outfit === 'juggernaut_armor') {
      [-0.72, 0.72].forEach(px => {
        const pad = new THREE.Mesh(getGeo(THREE, 'jg_p', () => new THREE.BoxGeometry(0.42, 0.42, 0.52)), darkMat);
        pad.position.set(px, 1.42, 0);
        visual.add(pad);
      });
      const hornL = new THREE.Mesh(getGeo(THREE, 'jg_h', () => new THREE.ConeGeometry(0.11, 0.5, 6)), goldMat);
      hornL.position.set(-0.36, 1.96, 0.12); hornL.rotation.z = 0.5;
      const hornR = hornL.clone(); hornR.position.x = 0.36; hornR.rotation.z = -0.5;
      visual.add(hornL, hornR);
    }

    return animParts;
  }

  function build(THREE, profile, opts = {}) {
    const isEnemy = !!opts.isEnemy;
    const scale = opts.scale !== undefined ? opts.scale : (profile.scale || 1.0);
    const root = new THREE.Group();
    root.scale.setScalar(scale);
    const visual = new THREE.Group();
    root.add(visual);

    const bCol = profile.bodyColor !== undefined ? profile.bodyColor : (isEnemy ? 0xef4444 : 0xf59e0b);
    const aCol = profile.accentColor !== undefined ? profile.accentColor : (isEnemy ? 0xfacc15 : 0x38bdf8);
    // Dedicated bodyMat per character so hit-flashes or elite glows don't recolor other enemies!
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bCol, roughness: 0.62, metalness: profile.metal || 0.22
    });
    const collarMat = stdMat(THREE, aCol, 0.35, 0.3);
    const shoeMat = stdMat(THREE, isEnemy ? 0x1e293b : 0xf8fafc, 0.4, 0.2);
    const soleMat = stdMat(THREE, isEnemy ? 0xef4444 : aCol, 0.45, 0.2);

    const [sx, sy, sz] = profile.bodyScale || [1.0, 1.0, 0.9];
    const bodyGrp = new THREE.Group();
    bodyGrp.scale.set(sx, sy, sz);
    bodyGrp.position.y = 0.22;

    const torso = new THREE.Mesh(getGeo(THREE, 'c_torso', () => new THREE.CylinderGeometry(0.54, 0.6, 0.72, 14)), bodyMat);
    torso.position.y = 0.9;
    const topDome = new THREE.Mesh(getGeo(THREE, 'c_top', () => new THREE.SphereGeometry(0.54, 14, 10)), bodyMat);
    topDome.scale.set(1, 0.92, 1); topDome.position.y = 1.26;
    const botDome = new THREE.Mesh(getGeo(THREE, 'c_bot', () => new THREE.SphereGeometry(0.6, 14, 10)), bodyMat);
    botDome.scale.set(1, 0.78, 1); botDome.position.y = 0.54;
    const collar = new THREE.Mesh(getGeo(THREE, 'c_col', () => new THREE.TorusGeometry(0.52, 0.07, 8, 18)), collarMat);
    collar.rotation.x = Math.PI / 2; collar.position.y = 0.56;
    bodyGrp.add(torso, topDome, botDome, collar);
    visual.add(bodyGrp);

    addFace(THREE, visual, profile.face || (isEnemy ? 'angry' : 'happy'), aCol, isEnemy);
    const animParts = addOutfit(THREE, visual, profile.outfit, aCol);

    const armGeo = getGeo(THREE, 'c_arm', () => new THREE.SphereGeometry(0.15, 10, 8));
    const armL = new THREE.Mesh(armGeo, bodyMat);
    armL.scale.set(0.95, 1.2, 0.95); armL.position.set(-0.64 * sx, 1.05, 0.08);
    const armR = new THREE.Mesh(armGeo, bodyMat);
    armR.scale.set(0.95, 1.2, 0.95); armR.position.set(0.64 * sx, 1.05, 0.16);
    visual.add(armL, armR);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.26 * sx, 0.22, 0.05);
    const shoe = new THREE.Mesh(getGeo(THREE, 'c_shoe', () => new THREE.SphereGeometry(0.22, 10, 8)), shoeMat);
    shoe.scale.set(0.88, 0.76, 1.35);
    const sole = new THREE.Mesh(getGeo(THREE, 'c_sole', () => new THREE.BoxGeometry(0.34, 0.08, 0.54)), soleMat);
    sole.position.y = -0.12;
    leftLeg.add(shoe, sole);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.26 * sx;
    visual.add(leftLeg, rightLeg);

    const dripAnchor = new THREE.Group();
    dripAnchor.position.set(0, 1.98 * sy, 0);
    visual.add(dripAnchor);

    const gunPivot = new THREE.Group();
    gunPivot.position.set(0.66 * sx, 1.05, 0.22);
    visual.add(gunPivot);
    const gunMesh = new THREE.Group();
    const bladeMesh = new THREE.Group();
    bladeMesh.visible = false;
    gunPivot.add(gunMesh, bladeMesh);

    const shadowDisc = new THREE.Mesh(
      getGeo(THREE, 'c_shad', () => new THREE.CircleGeometry(0.75, 14)),
      basicMat(THREE, 0x000000, 0.35)
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    root.add(shadowDisc);

    return {
      root, visual, bodyMat, collarMat, armL, armR, leftLeg, rightLeg,
      dripAnchor, gunPivot, gunMesh, bladeMesh, shadowDisc,
      feel: profile.feel || 'default',
      animParts,
      profile
    };
  }

  // Distinct per-character animation feel!
  function animateFeel(charObj, dt, t) {
    if (!charObj || !charObj.visual) return;
    const v = charObj.visual;
    const p = charObj.animParts || {};
    const f = charObj.feel;
    if (f === 'bouncy') {
      v.position.y = Math.abs(Math.sin(t * 5.2)) * 0.14;
      v.rotation.z = Math.sin(t * 2.6) * 0.06;
    } else if (f === 'shiver') {
      v.position.x = Math.sin(t * 26) * 0.025;
      if (p.lantern) p.lantern.rotation.z = Math.sin(t * 3.8) * 0.18;
    } else if (f === 'tinker') {
      v.position.y = Math.abs(Math.sin(t * 6.5)) * 0.08;
      if (p.wrench) p.wrench.rotation.x = Math.sin(t * 7.5) * 0.5;
    } else if (f === 'levitate' || f === 'glide') {
      v.position.y = 0.28 + Math.sin(t * 2.4) * 0.16;
      if (p.halo) p.halo.rotation.z += dt * 1.4;
    } else if (f === 'heroic' || f === 'titan') {
      v.position.y = Math.sin(t * 1.8) * 0.04;
      v.scale.y = 1 + Math.sin(t * 1.8) * 0.025;
    } else if (f === 'twitch') {
      v.rotation.z = (Math.sin(t * 19) > 0.85 ? 0.24 : Math.sin(t * 2.2) * 0.05);
      v.position.y = 0.12 + Math.sin(t * 3.1) * 0.08;
      if (p.halo) p.halo.rotation.y += dt * 2.6;
    } else if (f === 'abyssal') {
      v.position.y = 0.42 + Math.sin(t * 1.9) * 0.22;
      v.rotation.z = Math.sin(t * 1.5) * 0.1;
      if (p.halo) p.halo.rotation.y -= dt * 1.2;
    }
  }

  window.NUGGIE_CHARACTERS = {
    get survivors() { return window.NUGGIE_SURVIVORS || {}; },
    get villains() { return window.NUGGIE_VILLAINS || {}; },
    get enemies() { return window.NUGGIE_ENEMIES || {}; },
    get heroes() { return window.NUGGIE_HEROES_DATA || []; },
    getProfile(id) {
      return (window.NUGGIE_SURVIVORS && window.NUGGIE_SURVIVORS[id])
        || (window.NUGGIE_VILLAINS && window.NUGGIE_VILLAINS[id])
        || (window.NUGGIE_ENEMIES && window.NUGGIE_ENEMIES[id])
        || null;
    },
    build,
    animateFeel
  };
})();
