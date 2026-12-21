/* =========================================================================
 * CAMP SURVIVORS — Edit any survivor's colors, size, gear, feel, or dialogue!
 * ========================================================================= */
window.NUGGIE_SURVIVORS = {
  panko: {
    id: 'panko',
    name: 'Scout Panko',
    role: 'Hub Lookout',
    icon: '🧭',
    color: '#38bdf8',
    bodyColor: 0xf59e0b,
    accentColor: 0x38bdf8,
    scale: 0.92,
    bodyScale: [0.92, 1.06, 0.88], // slim & agile scout silhouette
    face: 'happy',
    outfit: 'scout_goggles',       // aviator goggles + backpack + compass antenna
    feel: 'bouncy',                // upbeat lookout bounce & head-scan
    hubPos: [-7.5, -6.5],
    bio: 'Fearless mapmaker of Forest & Castle. Hears her own voice echoing back 3 seconds late.',
    lines: [
      'Welcome back! Keep your eyes on the tree line — I swear I heard myself shout from the woods a minute ago.',
      'Wait… the Void Dragon said IT wears your face? Stay close to the campfire when night falls.',
      'Glaze is right. The bosses were Jailers! If we broke the locks, what did we just wake up?!',
      'THE SKY TURNED OFF! Those aren\'t clouds up there — those are giant steel panels!!',
      'Whatever Director Omega throws at us, we finish this together. Don\'t trust any radio call that glitches!'
    ]
  },

  pip: {
    id: 'pip',
    name: 'Lantern Pip',
    role: 'Swamp Keeper',
    icon: '🕯️',
    color: '#22c55e',
    bodyColor: 0x65a30d,
    accentColor: 0x4ade80,
    scale: 0.88,
    bodyScale: [0.96, 0.94, 0.96], // hunched hooded lantern-bearer
    face: 'nervous',
    outfit: 'swamp_lantern',       // hooded cloak + glowing green Soul Lantern + fireflies
    feel: 'shiver',                // nervous shiver & lantern sway
    hubPos: [7.5, -6.5],
    bio: 'Survived the Haunted Swamp. Refuses to look at still water after seeing your double.',
    lines: [
      'Don\'t look into the swamp water! I saw YOU standing behind a cypress tree ten seconds before you arrived.',
      'The specters weren\'t hunting me — they were panicking. Something inside the Mirror is getting closer.',
      'My lantern flickers whenever a fake transmission hits the radio. Watch the speaker name for glitched letters!',
      'I heard Mother Brine beneath the sea… even the Head Chef\'s drones won\'t fly over deep water anymore.',
      'Keep your flame bright, #09. If Subject #08 is still in there, maybe it deserves a second chance.'
    ]
  },

  dip: {
    id: 'dip',
    name: 'Tinker Dip',
    role: 'Chief Mechanic',
    icon: '🔧',
    color: '#f59e0b',
    bodyColor: 0xea580c,
    accentColor: 0xfacc15,
    scale: 0.96,
    bodyScale: [1.18, 0.88, 1.08], // stocky wide mechanic build
    face: 'visor',
    outfit: 'mechanic_rig',        // welding visor + giant golden wrench + twin exhaust pipes
    feel: 'tinker',                // energetic wrench-swinging bob
    hubPos: [-9.5, 4.5],
    bio: 'Builds your Boats, Tanks & Gundam Mechs. Discovered the Omega Reactor is beaming straight into the sky.',
    lines: [
      'Boats and Tanks are online! Wait — why is the Hub Reactor transmitting a 900-terawatt beacon straight UP?',
      'I wired up the Gundam Hangar for you. Whatever is waiting past Carnival of Ruin, bring heavy armor.',
      'I KNEW IT! The Reactor was a sky-lock transponder for Enclosure #09! We\'re inside a giant test dome!',
      'Three Harvest Relays are holding the ceiling shut. Smash them in Nightmare Swamp, Garden, and Carnival!',
      'My wrenches are shaking, pal… go smash Director Omega\'s Control Room and bring back a real sunrise!'
    ]
  },

  glaze: {
    id: 'glaze',
    name: 'Archivist Glaze',
    role: 'Seal Historian',
    icon: '📜',
    color: '#a855f7',
    bodyColor: 0x4c1d95,
    accentColor: 0xc084fc,
    scale: 1.02,
    bodyScale: [0.88, 1.22, 0.88], // tall robed mystic sage
    face: 'hollow',
    outfit: 'archivist_sage',      // mystic wizard hat + floating rune halo + glowing scroll staff
    feel: 'levitate',              // eerie smooth floating hover & rotating rune ring
    hubPos: [9.5, 4.5],
    bio: 'Decoded the stone rubbings from Royal Dreadnought Castle. Uncovered the Jailers\' secret.',
    lines: [
      'Every ancient tablet says the same thing: the Colosseum Warlord, Void Dragon, and Rot Warden were JAILERS.',
      'They attacked Camp to stop you from completing the Harvest Sequence. We were played from Chapter 1.',
      'Enclosure #08 failed before us. Subject #08 got trapped inside Mirror Duel while trying to smash the glass.',
      'Mother Brine predates The Deep Fryer itself. If you accept her flood, nothing of Enclosure #09 survives.',
      'Find all 3 Ancient Clues in Forest & Castle if you want to see who is REALLY pulling the strings backstage…'
    ]
  },

  ember: {
    id: 'ember',
    name: 'Warden Ember',
    role: 'Castle Knight',
    icon: '🛡️',
    color: '#ef4444',
    bodyColor: 0x334155,
    accentColor: 0xef4444,
    scale: 1.12,
    bodyScale: [1.22, 1.12, 1.05], // broad armored paladin knight
    face: 'visor',
    outfit: 'castle_knight',       // horned knight helm + crimson tower shield + blazing broadsword
    feel: 'heroic',                // heavy grounded armored breathing & shield guard
    hubPos: [0, -10.5],
    bio: 'Last knight of Royal Dreadnought Castle. Carries a scorched Facility Override Key.',
    lines: [
      'I tore this plate off the horizon wall before the Behemoth crushed my squad: PROPERTY OF ENCLOSURE #09.',
      'The Mirror isn\'t a portal to another world — it\'s the elevator shaft to Director Omega\'s Control Room.',
      'Stand tall, Nuggie. Every boss you fell made you strong enough to shatter the whole facility.',
      'My Override Key is yours. Open the Shattered Mirror Core and choose what kind of world comes next!'
    ]
  }
};
