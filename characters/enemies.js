/* =========================================================================
 * ENEMY ARCHETYPES — Distinct 3D silhouettes, stats, outfits & feel!
 * Edit HP, speed, damage, scale, colors, or outfit for any enemy class here.
 * ========================================================================= */
window.NUGGIE_ENEMIES = {
  raider: {
    skin: 1, hp: 230, speed: 6.4, fireRate: 1.85, damage: 10, color: 0xf97316, scale: 1.0,
    bodyColor: 0xdc2626, accentColor: 0xfacc15,
    bodyScale: [1.0, 1.0, 0.94],
    face: 'angry',
    outfit: 'raider_bandana',      // spiked headband + tactical shoulder pad
    feel: 'aggressive'
  },
  scout: {
    skin: 2, hp: 150, speed: 10.2, fireRate: 1.35, damage: 8, color: 0x38bdf8, scale: 0.88,
    bodyColor: 0x0284c7, accentColor: 0x67e8f9,
    bodyScale: [0.84, 1.08, 0.82], // lean hyper-fast runner
    face: 'visor',
    outfit: 'scout_jetfin',        // aero speed-fin + mini jet thruster pack
    feel: 'bouncy'
  },
  sniper: {
    skin: 4, hp: 175, speed: 4.2, fireRate: 2.7, damage: 20, color: 0xef4444, scale: 1.02,
    bodyColor: 0x1e293b, accentColor: 0xef4444,
    bodyScale: [0.88, 1.16, 0.86], // tall stealth marksman
    face: 'hollow',
    outfit: 'sniper_hood',         // recon hood + glowing red targeting monocle + cape
    feel: 'stalk'
  },
  pyro: {
    skin: 9, hp: 270, speed: 5.4, fireRate: 1.55, damage: 13, color: 0xfb923c, scale: 1.08,
    bodyColor: 0x9a3412, accentColor: 0xf97316,
    bodyScale: [1.14, 0.96, 1.08], // bulky flamethrower trooper
    face: 'visor',
    outfit: 'pyro_tank',           // twin fuel tanks + blazing flame mohawk
    feel: 'heavy'
  },
  frost: {
    skin: 8, hp: 250, speed: 5.8, fireRate: 1.7, damage: 12, color: 0x7dd3fc, scale: 1.04,
    bodyColor: 0x0369a1, accentColor: 0xbae6fd,
    bodyScale: [0.96, 1.05, 0.96],
    face: 'hollow',
    outfit: 'frost_crown',         // jagged ice-crystal spikes + frost aura ring
    feel: 'glide'
  },
  shock: {
    skin: 6, hp: 205, speed: 7.1, fireRate: 1.45, damage: 11, color: 0xc084fc, scale: 1.0,
    bodyColor: 0x581c87, accentColor: 0x22d3ee,
    bodyScale: [0.94, 1.04, 0.94],
    face: 'glitch',
    outfit: 'shock_coils',         // twin buzzing Tesla coils on shoulders
    feel: 'twitch'
  },
  juggernaut: {
    skin: 3, hp: 560, speed: 3.2, fireRate: 2.25, damage: 18, color: 0xfacc15, scale: 1.35,
    bodyColor: 0x334155, accentColor: 0xfacc15,
    bodyScale: [1.34, 1.12, 1.24], // massive armored tank-trooper
    face: 'visor',
    outfit: 'juggernaut_armor',    // giant shoulder pauldrons + horned steel faceplate
    feel: 'titan'
  }
};
