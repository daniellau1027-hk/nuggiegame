/* =========================================================================
 * NUGGIES: THE SHATTERED SKY — Story Mode, Free Mode Sandbox & Progression
 * 8 Acts (42 Chapters + 3-Chapter Secret Epilogue), 5 Rescuable Survivors,
 * Mr. Crisp 4th-Wall Trickster & Cursed Deals, Villain Council, Fake Ending,
 * Cracked Sky & Nightmare Revisits, 3-Star Mastery, Dynamic Threat Elites,
 * Endless Wave / Boss Rush, and Free Mode Ultimate Sandbox + Arcade.
 * ========================================================================= */
(function () {
  'use strict';

  const LS_STORY = 'nuggies_story_save_v2';
  const LS_FREE = 'nuggies_free_save_v2';
  const LS_MODE = 'nuggies_active_mode_v2';
  const LS_TIPS = 'nuggies_seen_tips_v2';
  const ORIG_TITLE = document.title;

  // ---------------- HORROR & GAMEPLAY WEB AUDIO SFX ----------------
  let _ac = null;
  function getAudio() {
    if (!_ac) _ac = new (window.AudioContext || window.webkitAudioContext)();
    if (_ac.state === 'suspended') _ac.resume();
    return _ac;
  }
  function horrorSfx(kind, reduce) {
    try {
      const c = getAudio(), n = c.currentTime;
      const volScale = reduce ? 0.32 : 1.0;
      const osc = (f1, f2, dur, type, vol, delay = 0) => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f1, n + delay);
        if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), n + delay + dur);
        g.gain.setValueAtTime(Math.max(0.0005, vol * volScale), n + delay);
        g.gain.exponentialRampToValueAtTime(0.0005, n + delay + dur);
        o.connect(g); g.connect(c.destination);
        o.start(n + delay); o.stop(n + delay + dur + 0.03);
      };
      const noise = (dur, freq, vol, delay = 0) => {
        const len = Math.max(1, Math.floor(c.sampleRate * dur));
        const b = c.createBuffer(1, len, c.sampleRate), a = b.getChannelData(0);
        for (let i = 0; i < len; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / len);
        const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
        fl.type = 'bandpass'; fl.frequency.value = freq;
        g.gain.setValueAtTime(vol * volScale, n + delay);
        g.gain.exponentialRampToValueAtTime(0.001, n + delay + dur);
        s.buffer = b; s.connect(fl); fl.connect(g); g.connect(c.destination);
        s.start(n + delay);
      };
      if (kind === 'heartbeat') {
        osc(68, 42, 0.16, 'sine', 0.24, 0);
        osc(62, 38, 0.18, 'sine', 0.18, 0.22);
      } else if (kind === 'static') {
        noise(0.32, 1800, 0.12, 0);
        osc(120, 75, 0.25, 'sawtooth', 0.04, 0);
      } else if (kind === 'shatter') {
        noise(0.65, 3400, 0.28, 0);
        [1480, 2120, 1760, 920].forEach((f, i) => osc(f, f * 0.45, 0.35, 'triangle', 0.09, i * 0.04));
        osc(110, 34, 0.9, 'sawtooth', 0.18, 0.06);
      } else if (kind === 'sting') {
        osc(580, 145, 0.42, 'sawtooth', 0.18, 0);
        osc(615, 130, 0.45, 'square', 0.12, 0.02);
        noise(0.38, 2200, 0.2, 0);
      } else if (kind === 'drone') {
        osc(72, 46, 1.8, 'sawtooth', 0.11, 0);
        osc(75, 44, 1.8, 'triangle', 0.09, 0.05);
      } else if (kind === 'fanfare') {
        [523, 659, 784, 1046].forEach((f, i) => osc(f, f * 1.01, 0.36, 'triangle', 0.11, i * 0.1));
      } else if (kind === 'chapter') {
        [440, 554, 659, 880].forEach((f, i) => osc(f, f, 0.25, 'triangle', 0.09, i * 0.07));
      }
    } catch (_) {}
  }

  // ---------------- CHARACTER PORTRAITS & LORE (Loaded from characters/ folder!) ----------------
  const CAST = Object.assign({}, window.NUGGIE_SURVIVORS || {}, window.NUGGIE_VILLAINS || {});

  // ---------------- 8 ACTS • 45 CHAPTERS (42 MAIN + 3 SECRET EPILOGUE) ----------------
  // Goal types: kills, turret, chests, sectorClear, raceTop2, fifaGoals, ships, talkHub, bossArena, clues, crispBoss
  const CHAPTERS = [
    // ACT I: THE GOLDEN ILLUSION (Ch. 1–5, Threat 1)
    { ch: 1, act: 1, actName: 'Act I: The Golden Illusion', title: 'First Drop', sector: 0, nightmare: false, threat: 1,
      goal: { type: 'kills', count: 5 }, label: 'Defeat 5 Raiders in Forest & Castle',
      rewardCoins: 600, rewardStars: 2,
      intro: { who: 'panko', text: 'Hey rookie! Welcome to Central Camp Hub. Raiders are swarming the roads — grab your Golden Nugget Blaster and knock out 5 of them!' } },
    { ch: 2, act: 1, actName: 'Act I: The Golden Illusion', title: 'Hold the Core', sector: 0, nightmare: false, threat: 1,
      goal: { type: 'turret', count: 1 }, label: 'Step on a red Turret pad in Camp to build 1 Turret',
      rewardCoins: 650, rewardStars: 2,
      intro: { who: 'panko', text: 'Nice shooting! Step onto any red Turret pad around Central Camp to power up our defenses. Weird though… does the Omega Reactor sound like it\'s breathing to you?' } },
    { ch: 3, act: 1, actName: 'Act I: The Golden Illusion', title: 'Lost in the Woods', sector: 0, nightmare: false, threat: 1,
      goal: { type: 'kills', count: 6 }, label: 'Clear 6 forest patrol enemies to rescue Scout Panko',
      rewardCoins: 800, rewardStars: 2, rescue: 'panko',
      outro: { who: 'panko', text: 'Phew, thanks for the rescue! Wait… did you just hear my voice whisper "Don\'t trust her" from the trees? Must be the wind… right?' } },
    { ch: 4, act: 1, actName: 'Act I: The Golden Illusion', title: 'Buried Gold', sector: 0, nightmare: false, threat: 1,
      goal: { type: 'chests', count: 2 }, label: 'Open 2 Golden Treasure Chests in Forest & Castle',
      rewardCoins: 900, rewardStars: 2, dealId: 'deal1',
      intro: { who: 'panko', text: 'There are Golden Chests scattered around Forest & Castle! Grab 2 of them so you can afford stronger gear in the Armory.' } },
    { ch: 5, act: 1, actName: 'Act I: The Golden Illusion', title: 'The Iron Gatekeeper', sector: 1, nightmare: false, threat: 1,
      goal: { type: 'sectorClear', sector: 1 }, label: 'Defeat Colosseum Mech Warlord in Combat Arena',
      rewardCoins: 1400, rewardStars: 3, unlockMsg: '🔓 Unlocked: Melee Weapons, Ammo Mods & Party Minigames!',
      intro: { who: 'panko', text: 'Time for your first real boss! Enter Combat Arena and bring down the Colosseum Mech Warlord.' },
      outro: { who: 'reflection', text: '[STATIC] "FOOL… SEAL ONE… BROKEN…" — A violet beam shoots out of the fallen Warlord straight into the sky!' } },

    // ACT II: SHADOWS IN THE STATIC (Ch. 6–11, Threat 2–3)
    { ch: 6, act: 2, actName: 'Act II: Shadows in the Static', title: 'Midnight Circuit', sector: 2, nightmare: false, threat: 2,
      goal: { type: 'raceTop2' }, label: 'Finish 1st or 2nd in Neon Racing (3 Laps)',
      rewardCoins: 1500, rewardStars: 2,
      intro: { who: 'panko', text: 'A signal jammer is looping through Neon Racing! Finish Top 2 to punch through it — and watch the roadside shadows on Lap 3.' },
      outro: { who: 'panko', text: 'Did you see that motionless figure standing beside the finish line?! It had your exact silhouette… and vanished when the camera blinked.' } },
    { ch: 7, act: 2, actName: 'Act II: Shadows in the Static', title: 'Don\'t Look Back', sector: 3, nightmare: false, threat: 2,
      goal: { type: 'sectorClear', sector: 3 }, label: 'Collect all 5 Soul Lanterns in Haunted Swamp',
      rewardCoins: 1800, rewardStars: 3, rescue: 'pip', unlockMsg: '🔓 Unlocked: Hero Eggs & Companion Upgrades!',
      intro: { who: 'pip', text: '[DISTRESSED RADIO] Help! I\'m trapped in Haunted Swamp! Collect 5 Soul Lanterns and use High Beam (F / Left-Click) to stun the specters!' },
      outro: { who: 'pip', text: 'Thank goodness you found me — wait… WHY did I just see YOU standing behind that dead tree ten seconds ago?!' } },
    { ch: 8, act: 2, actName: 'Act II: Shadows in the Static', title: 'Crowd of Ghosts', sector: 4, nightmare: false, threat: 2,
      goal: { type: 'fifaGoals', count: 2 }, label: 'Score 2 Goals in FIFA Stadium',
      rewardCoins: 1400, rewardStars: 2,
      intro: { who: 'panko', text: 'Everyone at Camp is spooked. Hit FIFA Stadium and score 2 goals to lift morale!' },
      outro: { who: 'reflection', text: '[GLITCHED STADIUM PA] As the crowd cheers, the speakers warp into whispers — and the scoreboard briefly flashes: SUBJECT 09 — SUBJECT 08.' } },
    { ch: 9, act: 2, actName: 'Act II: Shadows in the Static', title: 'Iron on the Water', sector: 0, nightmare: false, threat: 3,
      goal: { type: 'ships', count: 3 }, label: 'Launch a Boat in Northern Sea & sink 3 Ships',
      rewardCoins: 2000, rewardStars: 3, rescue: 'dip', unlockMsg: '🔓 Unlocked: Boats & Tanks in the Armory!',
      intro: { who: 'dip', text: 'SOS from the Northern Sapphire Sea! Open Shops → Boats (the starter Hydrofoil is free now!), launch off the pier, and sink 3 patrol ships!' },
      outro: { who: 'dip', text: 'Woohoo! You pulled me out! I\'m unlocking the Tank Bay for you — meet me back at the Omega Reactor, something is VERY wrong with it.' } },
    { ch: 10, act: 2, actName: 'Act II: Shadows in the Static', title: 'The Wrong Signal', sector: 0, nightmare: false, threat: 3,
      goal: { type: 'kills', count: 8 }, label: 'Defeat 8 enemies in Forest & Castle while Dip scans the Reactor',
      rewardCoins: 1800, rewardStars: 2,
      intro: { who: 'dip', text: 'Hold off 8 raiders while I scan the Hub Reactor! …Wait a second. This core isn\'t powering our turrets — it\'s beaming a locator signal straight UP into the sky!' } },
    { ch: 11, act: 2, actName: 'Act II: Shadows in the Static', title: 'Dragon of the Abyss', sector: 5, nightmare: false, threat: 3,
      goal: { type: 'sectorClear', sector: 5 }, label: 'Defeat Void Dragon Sovereign in Void Abyss',
      rewardCoins: 2600, rewardStars: 3, choiceId: 'choice1',
      intro: { who: 'dip', text: 'The signal bounced straight from Void Abyss! Drop in and defeat the Void Dragon Sovereign!' } },

    // ACT III: THE JAILERS' WARNING (Ch. 12–16, Threat 4–5)
    { ch: 12, act: 3, actName: 'Act III: The Jailers\' Warning', title: 'Above the Clouds', sector: 6, nightmare: false, threat: 4,
      goal: { type: 'sectorClear', sector: 6 }, label: 'Reach the Golden Summit Trophy in Sky Parkour',
      rewardCoins: 2200, rewardStars: 3,
      intro: { who: 'dip', text: 'Climb Sky Parkour to the Golden Summit so we can see what the Reactor is beaming at!' },
      outro: { who: 'chef', text: '[HUD ERROR] ⚠️ WARNING: CEILING PROXIMITY — 40 METERS ABOVE SUMMIT. RECALIBRATING SKY PROJECTION...' } },
    { ch: 13, act: 3, actName: 'Act III: The Jailers\' Warning', title: 'The Rot Sanctuary', sector: 7, nightmare: false, threat: 4,
      goal: { type: 'kills', count: 8 }, label: 'Eliminate 8 foes inside Death Garden',
      rewardCoins: 2400, rewardStars: 2, mimicText: 'SC0UT P4NK0: Hey, lower your weapon, I\'m right behind the vines! Come closer...',
      intro: { who: 'pip', text: 'Someone\'s trapped inside Death Garden! Watch out — the radio is glitching, don\'t trust any voice with garbled letters!' } },
    { ch: 14, act: 3, actName: 'Act III: The Jailers\' Warning', title: 'The Warden\'s Confession', sector: 7, nightmare: false, threat: 4,
      goal: { type: 'sectorClear', sector: 7 }, label: 'Collect 5 Grave Blooms & defeat The Rot Warden',
      rewardCoins: 3000, rewardStars: 3, rescue: 'glaze',
      outro: { who: 'glaze', text: 'TWIST REVEALED! Look at these tablets: the Warlord, the Void Dragon, the Rot Warden… NONE of them were villains. They were JAILERS guarding the Seals locking Your Reflection away. Every boss you slew broke another lock!' } },
    { ch: 15, act: 3, actName: 'Act III: The Jailers\' Warning', title: 'Carnival of Mirrors', sector: 8, nightmare: false, threat: 5,
      goal: { type: 'kills', count: 10 }, label: 'Survive the Carnival ambush & defeat 10 enemies',
      rewardCoins: 2600, rewardStars: 2, dealId: 'deal2', scareOnStart: true,
      intro: { who: 'glaze', text: 'The next Seal is inside Carnival of Ruin — and Your Reflection is already prowling the midway. Keep moving!' } },
    { ch: 16, act: 3, actName: 'Act III: The Jailers\' Warning', title: 'The Ringmaster\'s Last Show', sector: 8, nightmare: false, threat: 5,
      goal: { type: 'sectorClear', sector: 8 }, label: 'Collect 5 Tickets & defeat the Ringmaster',
      rewardCoins: 3600, rewardStars: 4, unlockMsg: '🔓 Unlocked: Gundam Mechs & Tier-3 Weapons!', choiceId: 'choice2' },

    // ACT IV: SHATTER THE GLASS (Ch. 17–20, Threat 6) → FAKE ENDING!
    { ch: 17, act: 4, actName: 'Act IV: Shatter the Glass', title: 'Footsteps in the Dark', sector: 9, nightmare: false, threat: 6,
      goal: { type: 'sectorClear', sector: 9 }, label: 'Defeat The Behemoth in Kaiju Breach',
      rewardCoins: 4200, rewardStars: 3,
      intro: { who: 'dip', text: 'Gundam Mechs are live! A colossal Jailer just woke up in Kaiju Breach — bring down The Behemoth before it flattens the city!' },
      outro: { who: 'glaze', text: 'Did you see the sky flicker like a fluorescent bulb when the Behemoth hit the ground?! Something huge is wrong with this world…' } },
    { ch: 18, act: 4, actName: 'Act IV: Shatter the Glass', title: 'The Last Passenger', sector: 10, nightmare: false, threat: 6,
      goal: { type: 'sectorClear', sector: 10 }, label: 'Defeat The Conductor on Derelict Sky Train',
      rewardCoins: 4500, rewardStars: 4, rescue: 'ember', unlockMsg: '🔓 Unlocked: Apex Weapons & Mirror Duel!',
      intro: { who: 'ember', text: 'A knight is pinned on the roof of Derelict Sky Train! Jump carriage-to-carriage and bring down The Conductor!' },
      outro: { who: 'ember', text: 'Look at this metal plate I tore off the edge of the world: "PROPERTY OF ENCLOSURE #09". The final portal is Mirror Duel. End this!' } },
    { ch: 19, act: 4, actName: 'Act IV: Shatter the Glass', title: 'Campfire Paranoia', sector: 0, nightmare: false, threat: 6,
      goal: { type: 'kills', count: 10 }, label: 'Defend Camp from 10 Shadow Raiders before entering the Mirror',
      rewardCoins: 3200, rewardStars: 2, mimicText: 'Y0U: Stop fighting me. Step into Mirror Duel and let me take over.',
      intro: { who: 'ember', text: 'Shadow Raiders are rushing Camp! Clear 10 of them — then step into Mirror Duel and shatter Your Reflection once and for all!' } },
    { ch: 20, act: 4, actName: 'Act IV: Shatter the Glass', title: 'Mirror Duel — The "Final" Boss', sector: 11, nightmare: false, threat: 6,
      goal: { type: 'sectorClear', sector: 11 }, label: 'Defeat Your Reflection in Mirror Duel',
      rewardCoins: 6000, rewardStars: 5, triggerFakeEnding: true,
      intro: { who: 'reflection', text: 'You finally arrived, #09. Every Seal you broke made me real. Let\'s see which one of us walks out of this glass!' } },

    // =========================================================================
    // PART 2: BENEATH THE CRACKED SKY (Acts V–VIII, Ch. 21–42)
    // =========================================================================

    // ACT V: DEAD BROADCAST (Ch. 21–26, Threat 7–8) — NIGHTMARE REVISITS!
    { ch: 21, act: 5, actName: 'Act V: Dead Broadcast', title: 'Hub Blackout Siege', sector: 0, nightmare: true, threat: 7,
      goal: { type: 'kills', count: 12 }, label: 'Survive the Cracked-Sky Siege: defeat 12 Harvesters in Hub',
      rewardCoins: 4200, rewardStars: 3,
      intro: { who: 'chef', text: 'Enclosure #09 Test Complete. Subject #08 terminated. Locking exits. Harvester units deployed to Central Camp.' } },
    { ch: 22, act: 5, actName: 'Act V: Dead Broadcast', title: 'Nightmare Neon Racing', sector: 2, nightmare: true, threat: 7,
      goal: { type: 'raceTop2' }, label: 'Escape Nightmare Neon Racing (Finish Top 2 in Crimson Fog)',
      rewardCoins: 4500, rewardStars: 3,
      intro: { who: 'dip', text: 'Neon Racing went pitch black! Outrun the Phantom Harvester Karts and finish Top 2 to overload the speed-gate!' } },
    { ch: 23, act: 5, actName: 'Act V: Dead Broadcast', title: 'Nightmare FIFA Stadium', sector: 4, nightmare: true, threat: 7,
      goal: { type: 'fifaGoals', count: 3 }, label: 'Score 3 Goals in Nightmare FIFA Stadium while floodlights flicker',
      rewardCoins: 4600, rewardStars: 3, mimicText: 'SC0UT P4NK0: Drop the ball and stand still in the goal box... trust me...',
      intro: { who: 'panko', text: 'The stadium lights are dying red — score 3 power goals to trip the emergency breaker! Ignore any glitched radio calls using my name!' } },
    { ch: 24, act: 5, actName: 'Act V: Dead Broadcast', title: 'Nightmare Sky Parkour', sector: 6, nightmare: true, threat: 8,
      goal: { type: 'sectorClear', sector: 6 }, label: 'Reach the Summit in Nightmare Sky Parkour under the steel ceiling',
      rewardCoins: 5000, rewardStars: 3,
      intro: { who: 'chef', text: 'Climbing toward my cameras, Subject #09? Let\'s see how steady your jump is when I hijack your HUD.' } },
    { ch: 25, act: 5, actName: 'Act V: Dead Broadcast', title: 'The Voice Under the Ice', sector: 0, nightmare: true, threat: 8,
      goal: { type: 'ships', count: 4 }, label: 'Sink 4 Facility Gunboats in the Crimson Sea',
      rewardCoins: 5200, rewardStars: 3,
      intro: { who: 'brine', text: 'Little spark on the surface… sink four of the Chef\'s iron boats. Wake the deep water, and I will crack his vault wide open.' } },
    { ch: 26, act: 5, actName: 'Act V: Dead Broadcast', title: 'Mr. Crisp\'s Grand Deal', sector: 0, nightmare: true, threat: 8,
      goal: { type: 'kills', count: 10 }, label: 'Eliminate 10 Nightmare Elites in Forest & Castle',
      rewardCoins: 4800, rewardStars: 3, choiceId: 'choice3',
      intro: { who: 'crisp', text: 'Hehehe! Didn\'t expect a Part 2, did you? Clear 10 Nightmare Elites — I\'ve got a VERY special Grand Deal waiting for you!' } },

    // ACT VI: THE COUNCIL FRACTURES (Ch. 27–32, Threat 9–10)
    { ch: 27, act: 6, actName: 'Act VI: The Council Fractures', title: 'Harvest Relay I: Blood Swamp', sector: 3, nightmare: true, threat: 9,
      goal: { type: 'sectorClear', sector: 3 }, label: 'Collect 5 Corrupted Lanterns in Nightmare Haunted Swamp',
      rewardCoins: 5800, rewardStars: 3,
      intro: { who: 'pip', text: 'Harvest Relay #1 is hidden in Nightmare Swamp! The specters are faster now — keep stunning them with High Beam!' } },
    { ch: 28, act: 6, actName: 'Act VI: The Council Fractures', title: 'Harvest Relay II: Crimson Garden', sector: 7, nightmare: true, threat: 9,
      goal: { type: 'sectorClear', sector: 7 }, label: 'Purify Nightmare Death Garden & defeat Awakened Rot Warden',
      rewardCoins: 6400, rewardStars: 3,
      intro: { who: 'glaze', text: 'Relay #2 is poisoning Death Garden! Gather the 5 Blooms and defeat the Awakened Rot Warden!' } },
    { ch: 29, act: 6, actName: 'Act VI: The Council Fractures', title: 'Harvest Relay III: Ruined Midway', sector: 8, nightmare: true, threat: 9,
      goal: { type: 'sectorClear', sector: 8 }, label: 'Conquer Nightmare Carnival of Ruin & destroy Relay #3',
      rewardCoins: 6800, rewardStars: 4,
      intro: { who: 'dip', text: 'Last Harvest Relay is wired into Carnival of Ruin! Collect the 5 Tickets and take down the Corrupted Ringmaster!' } },
    { ch: 30, act: 6, actName: 'Act VI: The Council Fractures', title: 'Civil War in the Abyss', sector: 5, nightmare: true, threat: 10,
      goal: { type: 'sectorClear', sector: 5 }, label: 'Defeat the Abyssal Sovereign in Nightmare Void Abyss',
      rewardCoins: 7500, rewardStars: 4,
      intro: { who: 'brine', text: 'Director Omega\'s relays are dead! Now face my Abyssal Sovereign — prove you are strong enough to drown the Deep Fryer!' } },
    { ch: 31, act: 6, actName: 'Act VI: The Council Fractures', title: 'Ghost of Subject #08', sector: 0, nightmare: true, threat: 10,
      goal: { type: 'kills', count: 14 }, label: 'Fight off 14 Harvester Drones in Forest & Castle',
      rewardCoins: 6500, rewardStars: 3,
      outro: { who: 'reflection', text: 'TWIST #3: Wait… don\'t shoot! I was Subject #08. I tried to stop you from finishing the test because finishing wakes The Head Chef. My mind broke inside the glass… please, stop him!' } },
    { ch: 32, act: 6, actName: 'Act VI: The Council Fractures', title: 'The Broken Mirror', sector: 1, nightmare: true, threat: 10,
      goal: { type: 'sectorClear', sector: 1 }, label: 'Survive Nightmare Combat Arena while deciding Subject #08\'s fate',
      rewardCoins: 7800, rewardStars: 4, choiceId: 'choice4',
      intro: { who: 'ember', text: 'Director Omega sent an armored execution squad into Combat Arena! Crush them and decide what to do with Subject #08.' } },

    // ACT VII: THE DEEP FRYER ASCENT (Ch. 33–37, Threat 11–12)
    { ch: 33, act: 7, actName: 'Act VII: The Deep Fryer Ascent', title: 'Hunter-Killer Colossus', sector: 9, nightmare: true, threat: 11,
      goal: { type: 'sectorClear', sector: 9 }, label: 'Destroy the Omega Behemoth in Nightmare Kaiju Breach',
      rewardCoins: 8600, rewardStars: 4,
      intro: { who: 'chef', text: 'You refuse to be harvested? Very well. Deploying Hunter-Killer Colossus to Kaiju Breach.' } },
    { ch: 34, act: 7, actName: 'Act VII: The Deep Fryer Ascent', title: 'The Harvest Express', sector: 10, nightmare: true, threat: 11,
      goal: { type: 'sectorClear', sector: 10 }, label: 'Hijack Nightmare Derelict Sky Train & defeat The Conductor',
      rewardCoins: 9000, rewardStars: 4,
      intro: { who: 'ember', text: 'The Sky Train is rerouting straight into the facility incinerator! Expect mid-fight blackouts — bring down The Conductor!' } },
    { ch: 35, act: 7, actName: 'Act VII: The Deep Fryer Ascent', title: 'The Survivors\' Stand', sector: 0, nightmare: true, threat: 11,
      goal: { type: 'kills', count: 16 }, label: 'Defeat 16 Elite Harvesters defending the Camp Survivors',
      rewardCoins: 8200, rewardStars: 3,
      intro: { who: 'panko', text: 'All 5 of us are holding the campfire while Ember decrypts the Override Key! Hold the line for 16 kills!' } },
    { ch: 36, act: 7, actName: 'Act VII: The Deep Fryer Ascent', title: 'Trial of the Three Courses', sector: 1, nightmare: true, threat: 12,
      goal: { type: 'sectorClear', sector: 1 }, label: 'Conquer the Council Gauntlet in Nightmare Combat Arena',
      rewardCoins: 10500, rewardStars: 5,
      intro: { who: 'chef', text: 'Before you enter my Control Room, survive the Council\'s Final Trial in Combat Arena!' } },
    { ch: 37, act: 7, actName: 'Act VII: The Deep Fryer Ascent', title: 'Key to the Ceiling', sector: 0, nightmare: true, threat: 12,
      goal: { type: 'turret', count: 1 }, label: 'Upgrade or build 1 Defense Pad to overcharge Ember\'s Override Key',
      rewardCoins: 7500, rewardStars: 3,
      intro: { who: 'ember', text: 'Step on any Hub defense pad to channel reactor juice into my Override Key — then the Shattered Mirror Core opens!' } },

    // ACT VIII: THE FINAL COURSE (Ch. 38–42, Threat 13+)
    { ch: 38, act: 8, actName: 'Act VIII: The Final Course', title: 'Into the Control Room', sector: 11, nightmare: true, threat: 13,
      goal: { type: 'kills', count: 6 }, label: 'Breach the outer guards (6 kills) or damage the Core in Mirror Duel',
      rewardCoins: 9500, rewardStars: 4,
      intro: { who: 'chef', text: 'Welcome to the Shattered Mirror Core, Subject #09. Look around — every monitor shows your real deaths, your deals, your every step.' } },
    { ch: 39, act: 8, actName: 'Act VIII: The Final Course', title: 'Phase I: Director Omega', sector: 5, nightmare: true, threat: 13,
      goal: { type: 'sectorClear', sector: 5 }, label: 'Shatter Director Omega\'s Abyssal Shield in Nightmare Void Abyss',
      rewardCoins: 11000, rewardStars: 4,
      intro: { who: 'dip', text: 'He routed his main shield through the Abyssal Core! Smash it in Nightmare Void Abyss!' } },
    { ch: 40, act: 8, actName: 'Act VIII: The Final Course', title: 'Phase II: Mother Brine\'s Breach', sector: 9, nightmare: true, threat: 14,
      goal: { type: 'sectorClear', sector: 9 }, label: 'Survive Mother Brine\'s Titan Breach in Nightmare Kaiju Breach',
      rewardCoins: 12000, rewardStars: 5,
      intro: { who: 'brine', text: 'The walls are cracking! Survive my tide in Kaiju Breach, and the Deep Fryer will bow to you!' } },
    { ch: 41, act: 8, actName: 'Act VIII: The Final Course', title: 'Phase III: Voices in the Glass', sector: 10, nightmare: true, threat: 14,
      goal: { type: 'sectorClear', sector: 10 }, label: 'Break the final Lockdown Express in Nightmare Sky Train',
      rewardCoins: 12500, rewardStars: 5, mimicText: 'W4RD3N 3MB3R: Jump off the roof! It\'s the only way out!',
      intro: { who: 'glaze', text: 'One last lock between us and Director Omega\'s chair! Ignore the mimicked voices on Nightmare Sky Train!' } },
    { ch: 42, act: 8, actName: 'Act VIII: The Final Course', title: 'The Shattered Sky — Finale', sector: 11, nightmare: true, threat: 15,
      goal: { type: 'sectorClear', sector: 11 }, label: 'Defeat Director Omega\'s Core in Nightmare Mirror Duel!',
      rewardCoins: 20000, rewardStars: 8, choiceId: 'choice5',
      intro: { who: 'chef', text: 'THIS IS THE FINAL COURSE, SUBJECT #09! Face me in the Shattered Mirror Core — winner decides the fate of Enclosure #09!' } },

    // SECRET EPILOGUE: MR. CRISP'S BACKSTAGE (Ch. 43–45, Threat 16+)
    { ch: 43, act: 9, actName: 'Secret Epilogue: Backstage', title: 'Out of Bounds', sector: 0, nightmare: true, threat: 16,
      goal: { type: 'clues', count: 3 }, label: 'Find all 3 Ancient Clues in Forest & Castle to open BACKSTAGE.JS',
      rewardCoins: 10000, rewardStars: 5,
      intro: { who: 'crisp', text: 'Oh, you thought the real credits meant it was over?! Find all 3 Ancient Clues in Forest & Castle and step backstage with me!' } },
    { ch: 44, act: 9, actName: 'Secret Epilogue: Backstage', title: 'The 4th-Wall Showdown', sector: 1, nightmare: true, threat: 17,
      goal: { type: 'crispBoss' }, label: 'Defeat MR. CRISP UNMASKED in the Backstage Arena!',
      rewardCoins: 25000, rewardStars: 10,
      intro: { who: 'crisp', text: 'Welcome to BACKSTAGE.JS! I\'m the spark left over from the old boring sandbox — I built this whole nightmare so you\'d NEVER get bored! Now show me what you\'ve got!' } },
    { ch: 45, act: 9, actName: 'Secret Epilogue: Backstage', title: 'Curtain Call', sector: 1, nightmare: false, threat: 18,
      goal: { type: 'endlessWave', wave: 5 }, label: 'Reach Wave 5 in Endless Wave Survival & Boss Rush!',
      rewardCoins: 30000, rewardStars: 12,
      intro: { who: 'crisp', text: 'You actually beat me! Take the Golden Master Key — now prove you\'re a True Legend by surviving to Wave 5 in Endless Boss Rush!' } }
  ];

  // ---------------- 5 CROSSROADS CHOICES ----------------
  const CHOICES = {
    choice1: {
      who: 'reflection', title: '⚖️ CROSSROADS I — THE VOID SEAL',
      body: 'The Void Dragon\'s core pulses at your feet. Lantern Pip shouts to shatter it cleanly, while a whisper promises instant wealth if you absorb its power…',
      options: [
        { label: '✨ Shatter the Seal Cleanly', sub: '+Humanity • Survivors trust you deeper (+2 ⭐)', eff: (st) => { st.humanity++; return '✨ You shattered the Void Seal cleanly! (+2 ⭐)'; } },
        { label: '🟣 Absorb the Void Core', sub: '+2,000 Coins & +10% dmg boost, but +1 Corruption', eff: (st, api) => { st.corruption++; api.state.coins += 2000; return '🟣 Absorbed Void Power! +2,000 🪙 (+1 Corruption)'; } }
      ]
    },
    choice2: {
      who: 'glaze', title: '⚖️ CROSSROADS II — THE JAILERS\' WARNING',
      body: 'Archivist Glaze proved the bosses were Jailers locking Your Reflection away. Do you vow to protect Camp first, or keep hunting bosses for power?',
      options: [
        { label: '🛡️ Swear to Protect the Survivors', sub: '+Humanity • Camp defenses +250 Core HP', eff: (st, api) => { st.humanity++; api.state.hubCoreHp = api.state.hubCoreMaxHp; return '🛡️ You swore to protect Camp! Core restored (+Humanity)'; } },
        { label: '🔥 Hunt Them All for Power', sub: '+3,000 Coins & +1 Corruption (Mr. Crisp laughs)', eff: (st, api) => { st.corruption++; api.state.coins += 3000; return '🔥 Power above all! +3,000 🪙 (+1 Corruption)'; } }
      ]
    },
    choice3: {
      who: 'crisp', title: '⚖️ CROSSROADS III — MR. CRISP\'S GRAND DEAL',
      body: 'Mr. Crisp freezes the Cracked Sky in grayscale and leans right toward your screen: "Take my Grand Deal, Subject #09! Huge loot right now… just let me turn up the nightmares a notch!"',
      options: [
        { label: '🃏 Accept Mr. Crisp\'s Grand Deal', sub: '+5,000 Coins & +4 ⭐ now • +2 Corruption & faster Elites', eff: (st, api) => { st.corruption += 2; st.dealsTaken++; st.cursedEliteSpeed = true; api.state.coins += 5000; api.addUpgradeStars(4); return '🃏 GRAND DEAL SIGNED! +5,000 🪙 & +4 ⭐ (+2 Corruption)'; } },
        { label: '✖ Refuse Mr. Crisp', sub: '+Humanity • Keep your soul clean', eff: (st) => { st.humanity++; return '✨ You refused Mr. Crisp! He vanishes with a static hiss.' } }
      ]
    },
    choice4: {
      who: 'reflection', title: '⚖️ CROSSROADS IV — FATE OF SUBJECT #08',
      body: 'Your shattered Reflection kneels before you — revealing it was Subject #08 trying to stop The Head Chef before breaking. Decide its fate:',
      options: [
        { label: '🤝 Forgive & Ally with Subject #08', sub: '+Humanity • Subject #08 aids you in the Finale!', eff: (st) => { st.humanity += 2; st.sparedReflection = true; return '🤝 Subject #08 joined your side for the Finale!'; } },
        { label: '💥 Shatter #08 for its Apex Shard', sub: '+30% Permanent Story Damage • +2 Corruption', eff: (st) => { st.corruption += 2; st.sparedReflection = false; st.apexShard = true; return '💥 Absorbed Subject #08\'s Apex Shard (+30% DMG, +2 Corruption)'; } }
      ]
    },
    choice5: {
      who: 'chef', title: '⚖️ FINAL CROSSROADS — THE SHATTERED SKY',
      body: 'Director Omega\'s Core is cracked open, and Mother Brine\'s abyssal tide surges beneath the floor. Every choice you made leads to this moment:',
      options: [
        { label: '🌟 Shatter the Ceiling (True Path)', sub: 'Unite the Survivors & break into the real sunrise!', eff: (st) => { st.pendingEnding = 'true'; return '🌟 Shattering the Fake Sky!'; } },
        { label: '🌑 Claim the Director\'s Chair (Dark Path)', sub: 'Become the new Head Chef of Enclosure #09…', eff: (st) => { st.pendingEnding = 'dark'; return '🌑 Taking control of Enclosure #09…'; } },
        { label: '🌊 Open the Floodgates (Mother Brine)', sub: 'Drown The Deep Fryer beneath the cosmic sea!', eff: (st) => { st.pendingEnding = 'brine'; return '🌊 Opening the Abyssal Floodgates!'; } }
      ]
    }
  };

  // ---------------- MR. CRISP CURSED DEALS ----------------
  const CURSED_DEALS = {
    deal1: {
      title: '🃏 MR. CRISP\'S CURSED DEAL',
      body: (st, api) => `"Well well! Only ${api.state.coins.toLocaleString()} coins in your pocket and ${st.deaths} deaths so far? Take 1,800 shiny coins right now… and let me spice up your next sector with extra Elites. Deal?"`,
      acceptLabel: '🃏 Accept (+1,800 🪙 • Extra Elites)',
      onAccept: (st, api) => { st.dealsTaken++; st.corruption++; st.extraEliteNext = true; api.state.coins += 1800; }
    },
    deal2: {
      title: '🃏 LIGHTS-OUT DISCOUNT',
      body: (st, api) => `"Holding ${api.GUN_MODELS[api.state.selectedGunIdx]?.name || 'that blaster'} like it'll save you, huh? I'll hand you +3 Upgrade Stars RIGHT NOW if you let me cut the lights for 15 seconds in your next boss fight!"`,
      acceptLabel: '🃏 Accept (+3 ⭐ • Pitch-Dark Boss Start)',
      onAccept: (st, api) => { st.dealsTaken++; st.corruption++; st.darkBossNext = true; api.addUpgradeStars(3); }
    }
  };

  // ---------------- CONTEXTUAL FIRST-TIME TIPS ----------------
  const SECTOR_TIPS = {
    0: { title: '🌲 Forest & Castle (Central Hub)', pc: 'Move with WASD • Click screen to Aim & Shoot • Step on red pads to build Turrets • Press M for Maps or J for Story/Sandbox!', touch: 'Drag anywhere on the Left half to move • Drag Right half to look • Hold big red FIRE button to shoot • Tap 🗺️ Maps to travel!' },
    1: { title: '⚔️ Combat Arena', pc: 'Defeat the Colosseum Mech Warlord! Hold Shift to Sprint, Space to Jump, Q for Special Pulse, and 1/2 to swap Gun & Melee.', touch: 'Dodge red attack rings with Jump • Tap 🌀 SPECIAL to clear enemy bullets • Tap ⚔️ SWAP for close-range melee!' },
    2: { title: '🏎️ Neon Racing', pc: 'Drive with WASD • Hold Shift or Space in turns to charge Drift Boost • Press Left-Click or F to use ? Item Boxes!', touch: 'Steer with Left Joystick • Hold ⚡ DRIFT on corners for mini-turbo • Tap 🎁 ITEM to launch Nitro, Banana or Shield!' },
    3: { title: '🕯️ Haunted Swamp', pc: 'Find 5 glowing Soul Lanterns! Press Left-Click or F to flash High Beam and stun nearby specters. Grab batteries to recharge!', touch: 'Follow the green compass pulse to 5 Soul Lanterns • Tap 🔦 BEAM to stun ghosts • Hold 💨 SPRINT to escape!' },
    4: { title: '⚽ FIFA Stadium', pc: 'Run into the ball to dribble • Press Left-Click or F when close for a Power Shot • Hold Shift to Sprint!', touch: 'Dribble into the ball • Tap ⚽ KICK when near the ball for a curved Power Shot • Hold 💨 SPRINT to beat defenders!' },
    5: { title: '🌌 Void Abyss', pc: 'Boss Arena: Watch for red telegraph zones before slams • Use Q (Special Pulse) to erase enemy projectiles!', touch: 'Keep moving around the Void Dragon • Tap 🌀 SPECIAL to erase incoming projectiles!' },
    6: { title: '☁️ Sky Parkour', pc: 'Jump with Space (extra jumps with Feather Boots!) • Press F for a forward Air-Dash • Yellow rings save checkpoints!', touch: 'Tap ⬆️ JUMP across platforms • Tap 💨 DASH for a quick forward burst • Yellow rings are checkpoints!' },
    7: { title: '🌹 Death Garden', pc: 'Collect 5 Grave Blooms while returning to the center Sanctuary to heal Rot Fog • Defeat The Rot Warden when it spawns!', touch: 'Step into the center Sanctuary to heal Rot Fog • Gather all 5 Blooms to summon The Rot Warden!' },
    8: { title: '🎪 Carnival of Ruin', pc: 'Collect 5 Golden Tickets while dodging the coaster & bumper cars • Then defeat the Ringmaster!', touch: 'Watch for the runaway roller coaster • Grab 5 Golden Tickets to summon the Ringmaster!' },
    9: { title: '🦖 Kaiju Breach', pc: 'Aim for The Behemoth\'s glowing chest core! Press T to deploy your Tank or Gundam Mech for heavy firepower!', touch: 'Target the glowing core • Open ☰ Settings → Tank/Mech Ride for massive anti-Kaiju firepower!' },
    10: { title: '🚄 Derelict Sky Train', pc: 'Watch the swaying gaps between train carriages! Clear the rooftop marksmen to summon The Conductor.', touch: 'Time your Jumps over carriage gaps • Clear rooftop marksmen to face The Conductor!' },
    11: { title: '🪞 Mirror Duel', pc: 'Your Reflection copies your path and splinters into echoes at 50% HP! Watch out for mind-bending HUD glitches!', touch: 'Keep strafing around the mirror floor • Focus the shattered echoes when it splits at 50% HP!' },
    tank: { title: '🚜 Tank Controls', pc: 'WASD Drive • Left-Click/F Cannon • Q Tank Special • E Exit Tank', touch: 'Left Stick Drive • 💥 FIRE Cannon • ✦ SPECIAL • 🥾 EXIT TANK' },
    mech: { title: '🤖 Gundam Mech Controls', pc: 'WASD Pilot • Left-Click/F Beams • Space Fly • Q Special • C Bomb • X Blade • E Exit', touch: 'Use 🚀 FLY, 🔥 SHOOT, 💣 BOMB, ✦ SPECIAL, and ⚔️ BLADE orbs on the right!' },
    boat: { title: '🚤 Boat Controls', pc: 'WASD Sail • Left-Click/F Deck Guns • Q Ship Special • E Exit Boat', touch: 'Left Stick Sail • Tap ⚡ ABILITY for Ship Special • 🚶 EXIT BOAT' }
  };

  // ---------------- DEFAULT SAVE FACTORIES ----------------
  function makeDefaultStory() {
    return {
      chapter: 1,
      progress: 0,
      tutStep: 0, // 0: Move 6m, 1: Look around, 2: Fire 3 shots, 3: Bootcamp done!
      tutDist: 0,
      tutYawAcc: 0,
      tutShots: 0,
      coachCollapsed: false,
      coins: 500,
      owned: { guns: [0], melee: [0], mods: [0], tanks: [0], mechs: [0], boats: [0], skins: [0], drip: [0], emotes: [0, 1, 2] },
      selected: { gun: 0, melee: 0, mod: 0, tank: 0, mech: 0, boat: 0, skin: 0, drip: 0, emote: 0 },
      rescued: {},
      humanity: 0,
      corruption: 0,
      dealsTaken: 0,
      deaths: 0,
      sparedReflection: false,
      apexShard: false,
      fakeEndingDone: false,
      endings: {},
      secretUnlocked: false,
      stars: {}, // sectorIdx -> 0..3
      hardMode: false,
      reduceJumpscares: false,
      bestWave: 0,
      bossTimes: {},
      minigamePBs: { raceBestRank: 0, fifaBestGoals: 0, swampClears: 0 }
    };
  }

  function makeDefaultFree() {
    return {
      coins: 25000,
      selected: { gun: 0, melee: 0, mod: 1, tank: 0, mech: 0, boat: 0, skin: 0, drip: 0, emote: 0 },
      hardMode: false,
      nightmareOn: false,
      reduceJumpscares: false,
      sandbox: { lowGrav: false, superSpeed: false, infAmmo: false, instCd: false, godMode: false },
      stars: {},
      bestWave: 0,
      bossTimes: {},
      minigamePBs: { raceBestRank: 0, fifaBestGoals: 0, swampClears: 0 }
    };
  }

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return Object.assign({}, fallback, JSON.parse(raw));
    } catch (_) {}
    return fallback;
  }

  // ---------------- RUNTIME STATE ----------------
  let API = null;
  let activeMode = localStorage.getItem(LS_MODE) || ''; // '' until picked, or 'story' | 'free'
  let storySave = loadJson(LS_STORY, makeDefaultStory());
  let freeSave = loadJson(LS_FREE, makeDefaultFree());
  let seenTips = loadJson(LS_TIPS, {});
  let sectorDeathsThisRun = 0;
  let survivorMeshes = [];
  let crackedSkyGroup = null;
  let nightmareActive = false;
  let trickTimer = 0;
  let heartbeatTimer = 0;
  let stalkerTimer = 18;
  let stalkerMesh = null;
  let stalkerLife = 0;
  let darknessTimer = 0;
  let hudHijackTimer = 0;
  let tabGlitchTimer = 0;
  let waypointBeam = null;
  let groundArrows = [];
  let waypointTarget = null;
  let coachUiAcc = 0;
  let lastTutPos = null;
  let lastTutYaw = null;

  // Endless Wave / Boss Rush & Custom Boss Arena state
  const ENDLESS = { active: false, wave: 0, betweenTimer: 0, isBossWave: false };
  const BOSS_ARENA = { active: false, id: '', label: '', startTime: 0, targets: [] };

  function curSave() { return activeMode === 'free' ? freeSave : storySave; }
  function isFreeMode() { return activeMode === 'free'; }
  function getChapterDef() { return CHAPTERS[Math.min(CHAPTERS.length - 1, Math.max(0, (storySave.chapter || 1) - 1))]; }

  function saveAll() {
    if (!API) return;
    const s = API.state;
    if (activeMode === 'story') {
      storySave.coins = s.coins;
      ['guns', 'melee', 'mods', 'tanks', 'mechs', 'boats', 'skins', 'drip', 'emotes'].forEach(k => {
        storySave.owned[k] = Array.from(s.owned[k] || [0]);
      });
      storySave.selected = {
        gun: s.selectedGunIdx, melee: s.selectedMeleeIdx, mod: s.selectedModIdx,
        tank: s.selectedTankIdx, mech: s.selectedMechIdx, boat: s.selectedBoatIdx,
        skin: s.selectedSkinIdx, drip: s.selectedDripIdx, emote: s.selectedEmoteIdx
      };
      try { localStorage.setItem(LS_STORY, JSON.stringify(storySave)); } catch (_) {}
    } else if (activeMode === 'free') {
      freeSave.coins = s.coins;
      freeSave.selected = {
        gun: s.selectedGunIdx, melee: s.selectedMeleeIdx, mod: s.selectedModIdx,
        tank: s.selectedTankIdx, mech: s.selectedMechIdx, boat: s.selectedBoatIdx,
        skin: s.selectedSkinIdx, drip: s.selectedDripIdx, emote: s.selectedEmoteIdx
      };
      try { localStorage.setItem(LS_FREE, JSON.stringify(freeSave)); } catch (_) {}
    }
    if (activeMode) { try { localStorage.setItem(LS_MODE, activeMode); } catch (_) {} }
  }

  function applySaveToGame() {
    if (!API) return;
    const s = API.state;
    if (activeMode === 'free') {
      s.coins = Math.max(25000, freeSave.coins || 25000);
      const fillAll = (len) => new Set(Array.from({ length: len }, (_, i) => i));
      s.owned.guns = fillAll(API.GUN_MODELS.length);
      s.owned.melee = fillAll(API.MELEE_MODELS.length);
      s.owned.mods = fillAll(API.MOD_MODELS.length);
      s.owned.tanks = fillAll(API.TANK_MODELS.length);
      s.owned.mechs = fillAll(API.MECH_MODELS.length);
      s.owned.boats = fillAll(API.BOAT_MODELS.length);
      s.owned.skins = fillAll(API.NUGGIE_SKINS.length);
      const sel = freeSave.selected || {};
      s.selectedGunIdx = Math.min(API.GUN_MODELS.length - 1, sel.gun || 0);
      s.selectedMeleeIdx = Math.min(API.MELEE_MODELS.length - 1, sel.melee || 0);
      s.selectedModIdx = Math.min(API.MOD_MODELS.length - 1, sel.mod || 1);
      s.selectedTankIdx = Math.min(API.TANK_MODELS.length - 1, sel.tank || 0);
      s.selectedMechIdx = Math.min(API.MECH_MODELS.length - 1, sel.mech || 0);
      s.selectedBoatIdx = Math.min(API.BOAT_MODELS.length - 1, sel.boat || 0);
    } else {
      s.coins = storySave.coins !== undefined ? storySave.coins : 500;
      const clampOwned = (arr, max) => new Set((arr || [0]).filter(i => i >= 0 && i < max));
      s.owned.guns = clampOwned(storySave.owned?.guns, API.GUN_MODELS.length);
      s.owned.melee = clampOwned(storySave.owned?.melee, API.MELEE_MODELS.length);
      s.owned.mods = clampOwned(storySave.owned?.mods, API.MOD_MODELS.length);
      s.owned.tanks = clampOwned(storySave.owned?.tanks, API.TANK_MODELS.length);
      s.owned.mechs = clampOwned(storySave.owned?.mechs, API.MECH_MODELS.length);
      s.owned.boats = clampOwned(storySave.owned?.boats, API.BOAT_MODELS.length);
      const sel = storySave.selected || {};
      s.selectedGunIdx = Math.min(API.GUN_MODELS.length - 1, sel.gun || 0);
      s.selectedMeleeIdx = Math.min(API.MELEE_MODELS.length - 1, sel.melee || 0);
      s.selectedModIdx = Math.min(API.MOD_MODELS.length - 1, sel.mod || 0);
      s.selectedTankIdx = Math.min(API.TANK_MODELS.length - 1, sel.tank || 0);
      s.selectedMechIdx = Math.min(API.MECH_MODELS.length - 1, sel.mech || 0);
      s.selectedBoatIdx = Math.min(API.BOAT_MODELS.length - 1, sel.boat || 0);
    }
    const gun = API.GUN_MODELS[s.selectedGunIdx] || API.GUN_MODELS[0];
    s.maxAmmo = Math.round(gun.magSize * API.UPG.mag());
    s.ammo = s.maxAmmo;
    API.rebuildEquippedWeaponMeshes(API.player, s.selectedGunIdx, s.selectedMeleeIdx);
    API.updateHud();
    renderMapsDrawer();
    updateGoalPill();
    updateModeButtons();
    renderStoryCoach();
  }

  // ---------------- DYNAMIC THREAT LEVEL ----------------
  function getThreatLevel() {
    if (!API) return 1;
    const upgLv = API.getTotalUpgradeLevels();
    const powerTier = Math.floor(upgLv / 7);
    const hardBonus = curSave().hardMode ? 3 : 0;
    const nightBonus = isNightmareActive() ? 2 : 0;
    if (ENDLESS.active) return Math.max(1, ENDLESS.wave + hardBonus);
    if (isFreeMode()) return Math.max(1, 1 + powerTier + hardBonus + nightBonus);
    const chDef = getChapterDef();
    return Math.max(1, chDef.threat + Math.floor(powerTier * 0.5) + hardBonus);
  }

  function isNightmareActive() {
    if (isFreeMode()) return !!freeSave.nightmareOn;
    const chDef = getChapterDef();
    return !!(chDef.nightmare || storySave.fakeEndingDone && storySave.chapter >= 21 && storySave.chapter <= 44);
  }

  // ---------------- MILESTONE LOCKS (STORY MODE) ----------------
  function getShopLockInfo(tab, idx) {
    if (isFreeMode()) return { locked: false };
    const ch = storySave.chapter || 1;
    if (tab === 'guns') {
      if (idx <= 1) return { locked: false };
      if (idx <= 3 && ch < 6) return { locked: true, reason: 'Clear Act I (Combat Arena) to unlock' };
      if (idx <= 5 && ch < 12) return { locked: true, reason: 'Reach Act III (Void Dragon) to unlock' };
      if (idx <= 7 && ch < 17) return { locked: true, reason: 'Reach Act IV (Carnival Boss) to unlock' };
      if (idx >= 8 && ch < 21) return { locked: true, reason: 'Reach Part 2 (Act V) to unlock Apex Guns' };
    } else if (tab === 'melee') {
      if (idx === 0) return { locked: false };
      if (ch < 6) return { locked: true, reason: 'Clear Act I (Combat Arena) to unlock Melee' };
      if (idx >= 6 && ch < 17) return { locked: true, reason: 'Reach Act IV to unlock Heavy Blades' };
    } else if (tab === 'mods') {
      if (idx === 0) return { locked: false };
      if (ch < 6) return { locked: true, reason: 'Clear Act I (Combat Arena) to unlock Mods' };
      if (idx >= 5 && ch < 21) return { locked: true, reason: 'Reach Part 2 (Act V) to unlock Apex Mods' };
    } else if (tab === 'boats') {
      if (ch < 9) return { locked: true, reason: 'Reach Ch. 9 (Northern Sea Rescue) to unlock Boats' };
    } else if (tab === 'tanks') {
      if (ch < 10) return { locked: true, reason: 'Rescue Tinker Dip in Ch. 9 to unlock Tanks' };
    } else if (tab === 'mechs') {
      if (ch < 17) return { locked: true, reason: 'Clear Act III (Carnival of Ruin) to unlock Gundam Mechs' };
    }
    return { locked: false };
  }

  function canUseFeature(feat) {
    if (isFreeMode()) return true;
    const ch = storySave.chapter || 1;
    if (feat === 'shops') return ch >= 4;
    if (feat === 'maps') return ch >= 5;
    if (feat === 'melee' || feat === 'special') return ch >= 6;
    if (feat === 'boat') return ch >= 9;
    if (feat === 'tank') return ch >= 10;
    if (feat === 'mech') return ch >= 17;
    return true;
  }

  function getFeatureLockReason(feat) {
    if (feat === 'shops') return 'Armory & Shops unlock at Chapter 4 (Rescue Scout Panko first!)';
    if (feat === 'maps') return 'World Map unlocks at Chapter 5 (Complete your Camp training first!)';
    if (feat === 'melee') return 'Melee Weapons unlock at Chapter 6 (Beat Colosseum Warlord in Act I!)';
    if (feat === 'special') return 'Special Pulse (Q) unlocks at Chapter 6 (Beat Colosseum Warlord in Act I!)';
    if (feat === 'boat') return 'Boats unlock at Chapter 9 (Northern Sapphire Sea Rescue!)';
    if (feat === 'tank') return 'Tanks unlock at Chapter 10 (Rescue Tinker Dip in Chapter 9!)';
    if (feat === 'mech') return 'Gundam Mechs unlock at Chapter 17 (Clear Act III: Carnival of Ruin!)';
    return 'Continue Story Mode to unlock!';
  }

  function canEnterSector(idx) {
    if (isFreeMode()) return true;
    if (idx === 0) return true;
    const ch = storySave.chapter || 1;
    if (idx === 1) return ch >= 5;       // Combat Arena unlocks at Ch. 5
    if (idx === 2) return ch >= 6;       // Neon Racing unlocks at Ch. 6
    if (idx === 3) return ch >= 7;       // Haunted Swamp unlocks at Ch. 7
    if (idx === 4) return ch >= 8;       // FIFA Stadium unlocks at Ch. 8
    if (idx === 5) return ch >= 11;      // Void Abyss unlocks at Ch. 11
    if (idx === 6) return ch >= 12;      // Sky Parkour unlocks at Ch. 12
    if (idx === 7) return ch >= 13;      // Death Garden unlocks at Ch. 13
    if (idx === 8) return ch >= 15;      // Carnival unlocks at Ch. 15
    if (idx === 9) return ch >= 17;      // Kaiju Breach unlocks at Ch. 17
    if (idx === 10) return ch >= 18;     // Sky Train unlocks at Ch. 18
    if (idx === 11) return ch >= 20;     // Mirror Duel unlocks at Ch. 20
    return true;
  }

  function getSectorLockReason(idx) {
    const req = { 1: 5, 2: 6, 3: 7, 4: 8, 5: 11, 6: 12, 7: 13, 8: 15, 9: 17, 10: 18, 11: 20 }[idx];
    return req ? `Reach Story Chapter ${req} to unlock ${API?.SECTOR_NAMES?.[idx] || 'this sector'}!` : 'Advance Story Mode to unlock!';
  }

  // ---------------- UI OVERLAYS FACTORY ----------------
  function ensureOverlay(id, html) {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.innerHTML = html || '';
      document.body.appendChild(el);
    }
    return el;
  }

  function releaseCursor() {
    if (document.pointerLockElement && document.exitPointerLock) {
      try { document.exitPointerLock(); } catch (_) {}
    }
    if (window.stopFiring) window.stopFiring();
  }

  // 1. Mode Selector Modal
  function openModeSelector() {
    releaseCursor();
    const el = ensureOverlay('mode-select-modal', '');
    el.className = 'story-modal open';
    const stCh = storySave.chapter || 1;
    const stDef = CHAPTERS[Math.min(CHAPTERS.length - 1, stCh - 1)];
    const endingsCount = Object.keys(storySave.endings || {}).length;
    el.innerHTML = `
      <div class="story-card mode-card">
        <div class="story-kicker">CHOOSE YOUR EXPERIENCE</div>
        <h1 class="story-title">NUGGIES: THE SHATTERED SKY</h1>
        <p class="story-sub">Two separate save slots — switch anytime in Settings without losing progress.</p>
        <div class="mode-grid">
          <div class="mode-option story-opt" id="pick-story">
            <div class="mode-badge-top">⭐ RECOMMENDED FOR NEW PLAYERS • STEP-BY-STEP GUIDE</div>
            <h2>📖 Story Mode</h2>
            <p class="mode-desc"><b>New to the game? Start here!</b> Includes a 3-step controls bootcamp, glowing 3D waypoint beam, live compass, progressive feature unlocks, <b>45 chapters</b>, 5 Survivors &amp; 4 Endings!</p>
            <div class="mode-meta">Saved: <b>Ch. ${stCh}/45</b> (${stDef.actName}) • Endings: ${endingsCount}/4</div>
            <button class="story-btn primary" type="button">▶ ${stCh > 1 ? 'Continue Story Mode' : 'Start Guided Story Mode'}</button>
          </div>
          <div class="mode-option free-opt" id="pick-free">
            <div class="mode-badge-top">🌍 SANDBOX • FOR EXPERIENCED PLAYERS</div>
            <h2>Free Mode</h2>
            <p class="mode-desc">Everything unlocked immediately! Enemy/Multi-Boss Spawner, Chaos Modifiers, Custom Hub Raids, Nightmare Toggle, Boss Arena &amp; Endless Waves.</p>
            <div class="mode-meta">Best Wave: <b>${freeSave.bestWave || 0}</b> • Boss Records: ${Object.keys(freeSave.bossTimes || {}).length}</div>
            <button class="story-btn accent" type="button">🛠️ Enter Free Sandbox</button>
          </div>
        </div>
        ${activeMode ? '<div style="text-align:center;margin-top:12px"><button class="story-btn ghost" id="mode-close" type="button">✖ Keep Current Mode</button></div>' : ''}
      </div>`;
    el.querySelector('#pick-story').onclick = () => selectMode('story');
    el.querySelector('#pick-free').onclick = () => selectMode('free');
    const mc = el.querySelector('#mode-close');
    if (mc) mc.onclick = () => el.classList.remove('open');
  }

  function selectMode(mode) {
    activeMode = mode;
    const el = document.getElementById('mode-select-modal');
    if (el) el.classList.remove('open');
    ENDLESS.active = false;
    BOSS_ARENA.active = false;
    applySaveToGame();
    saveAll();
    if (API) {
      API.buildSectorSafely(0);
      if (mode === 'story' && storySave.chapter === 1 && (storySave.tutStep || 0) === 0) {
        storySave.coachCollapsed = false;
        setTimeout(() => showDialogueCard({
          who: 'panko',
          text: 'Hey newcomer! Don\'t worry — I\'ll walk you through everything step by step. Follow the Step-by-Step Guide box on the top-left and chase the glowing GOLD BEAM!'
        }, 'Welcome to NUGGIES • Step-by-Step Guide'), 550);
      } else if (mode === 'free') {
        API.showToast('🌍 Free Mode Active! Press J or tap 🛠️ for Spawner, Chaos Modifiers & Boss Arena!');
      }
      renderStoryCoach();
    }
  }

  function updateModeButtons() {
    const hubBtn = document.getElementById('btn-mode-hub');
    if (hubBtn) {
      hubBtn.textContent = isFreeMode() ? '🛠️' : '📖';
      hubBtn.title = isFreeMode() ? 'Free Mode Sandbox & Arcade (J)' : 'Story Journal & Chapters (J)';
    }
    const nmBtn = document.getElementById('btn-nightmare-toggle');
    if (nmBtn) {
      nmBtn.style.display = isFreeMode() ? '' : 'none';
      nmBtn.textContent = `🌑 Nightmare Mode: ${freeSave.nightmareOn ? 'ON' : 'OFF'}`;
      nmBtn.classList.toggle('active', !!freeSave.nightmareOn);
    }
    const hmBtn = document.getElementById('btn-hard-mode');
    if (hmBtn) {
      hmBtn.textContent = `🔥 Hard Mode: ${curSave().hardMode ? 'ON (2× Loot)' : 'OFF (3★)'}`;
      hmBtn.classList.toggle('active', !!curSave().hardMode);
    }
    const jcBtn = document.getElementById('btn-jumpscare-comfort');
    if (jcBtn) {
      jcBtn.textContent = `🛡️ Reduce Jumpscares: ${curSave().reduceJumpscares ? 'ON' : 'OFF'}`;
      jcBtn.classList.toggle('active', !!curSave().reduceJumpscares);
    }
    // Enforce visual lock/spotlight states on top-right Maps & Shops buttons during early Story Mode!
    const mapBtn = document.querySelector('button[aria-controls="maps-drawer"]');
    const shopBtn = document.querySelector('button[aria-controls="shops-drawer"]');
    if (mapBtn) {
      const ok = canUseFeature('maps');
      mapBtn.classList.toggle('icon-locked', !ok);
      mapBtn.classList.toggle('icon-spotlight', !isFreeMode() && ok && API && API.state.sector !== getChapterDef().sector);
    }
    if (shopBtn) {
      const ok = canUseFeature('shops');
      shopBtn.classList.toggle('icon-locked', !ok);
      shopBtn.classList.toggle('icon-spotlight', !isFreeMode() && ok && storySave.chapter === 4 && (storySave.progress || 0) >= 1);
    }
  }

  // ---------------- STEP-BY-STEP STORY COACH + 3D WAYPOINT BEAM ----------------
  function findStoryTargetPosition() {
    if (!API || isFreeMode() || ENDLESS.active || BOSS_ARENA.active) return null;
    if ((storySave.tutStep || 0) < 3 && storySave.chapter === 1) return null;
    const def = getChapterDef();
    const s = API.state;
    if (s.sector !== def.sector) return null;
    const pp = API.player.root.position;
    const nearest = (arr, getPos, pred) => {
      let best = null, bestD = Infinity;
      (arr || []).forEach(it => {
        if (pred && !pred(it)) return;
        const p = getPos(it);
        if (!p) return;
        const d = Math.hypot(p.x - pp.x, p.z - pp.z);
        if (d < bestD) { bestD = d; best = { x: p.x, y: p.y || 0, z: p.z, dist: d }; }
      });
      return best;
    };

    const g = def.goal;
    if (g.type === 'turret') {
      return nearest(API.hubDefenseState?.pads, p => ({ x: p.x, y: 0.2, z: p.z }), p => p.kind === 'turret' && p.tier === 0)
        || nearest(API.hubDefenseState?.pads, p => ({ x: p.x, y: 0.2, z: p.z }), p => p.kind === 'turret');
    }
    if (g.type === 'chests') {
      return nearest(API.chests, c => c.mesh?.position, c => !c.opened);
    }
    if (g.type === 'clues') {
      return nearest(API.clues, c => c.mesh?.position, c => !c.found);
    }
    if (g.type === 'ships') {
      return nearest(API.seaShips, sh => sh.grp?.position, sh => !sh.dead);
    }
    if (g.type === 'fifaGoals') {
      return API.fifaState?.ball ? { x: API.fifaState.ball.position.x, y: 0.8, z: API.fifaState.ball.position.z, dist: Math.hypot(API.fifaState.ball.position.x - pp.x, API.fifaState.ball.position.z - pp.z) } : null;
    }
    if (g.type === 'kills' || g.type === 'crispBoss') {
      return nearest(API.enemies, e => e.root?.position, e => e.hp > 0);
    }
    if (g.type === 'sectorClear') {
      if (s.sector === 3 && API.horrorState?.lanterns) return nearest(API.horrorState.lanterns, l => l.mesh?.position, l => !l.collected);
      if (s.sector === 6 && API.parkourState?.trophy) {
        const tp = API.parkourState.trophy.position;
        return { x: tp.x, y: tp.y, z: tp.z, dist: Math.hypot(tp.x - pp.x, tp.z - pp.z) };
      }
      const boss = nearest(API.enemies, e => e.root?.position, e => e.hp > 0 && e.isBoss);
      if (boss) return boss;
      if (s.sector === 7 && API.gardenState?.blooms) return nearest(API.gardenState.blooms, b => b.mesh?.position, b => !b.collected);
      if (s.sector === 8 && API.parkState?.tickets) return nearest(API.parkState.tickets, t => t.mesh?.position, t => !t.collected);
      return nearest(API.enemies, e => e.root?.position, e => e.hp > 0);
    }
    return null;
  }

  function buildGroundArrowMesh(col) {
    const T = API.THREE;
    const grp = new T.Group();
    const mat = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.92, side: T.DoubleSide, depthWrite: false });
    const glowMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.78, side: T.DoubleSide, depthWrite: false });
    // Flat glowing arrow pointing along +Z on the ground (shaft + arrowhead chevron)
    const shaft = new T.Mesh(new T.BoxGeometry(0.46, 0.08, 1.05), mat);
    shaft.position.set(0, 0.06, -0.32);
    const headShape = new T.ConeGeometry(0.68, 0.95, 3);
    headShape.rotateX(Math.PI / 2);
    const head = new T.Mesh(headShape, mat);
    head.scale.set(1.0, 0.14, 1.0);
    head.position.set(0, 0.06, 0.56);
    const inner = new T.Mesh(headShape, glowMat);
    inner.scale.set(0.55, 0.16, 0.55);
    inner.position.set(0, 0.10, 0.52);
    grp.add(shaft, head, inner);
    grp.__mat = mat;
    grp.__glowMat = glowMat;
    return grp;
  }

  function updateWaypointBeam(dt, t) {
    if (!API) return;
    waypointTarget = findStoryTargetPosition();
    if (!waypointTarget) {
      if (waypointBeam) waypointBeam.visible = false;
      groundArrows.forEach(a => { a.visible = false; });
      return;
    }
    const col = isNightmareActive() ? 0xf43f5e : 0xfacc15;
    if (!waypointBeam || !waypointBeam.parent) {
      const g = new API.THREE.Group();
      const pillar = new API.THREE.Mesh(
        new API.THREE.CylinderGeometry(0.32, 0.72, 34, 12, 1, true),
        new API.THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.24, side: API.THREE.DoubleSide, depthWrite: false })
      );
      pillar.position.y = 17;
      const ring = new API.THREE.Mesh(
        new API.THREE.RingGeometry(1.15, 1.65, 22),
        new API.THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.75, side: API.THREE.DoubleSide, depthWrite: false })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.2;
      const diamond = new API.THREE.Mesh(
        new API.THREE.OctahedronGeometry(0.55, 0),
        new API.THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      diamond.position.y = 4.2;
      g.add(pillar, ring, diamond);
      g.__ring = ring; g.__diamond = diamond;
      API.levelGroup.add(g);
      waypointBeam = g;
    }
    if (groundArrows.length === 0 || !groundArrows[0].parent) {
      groundArrows = [];
      for (let i = 0; i < 4; i++) {
        const arr = buildGroundArrowMesh(col);
        API.levelGroup.add(arr);
        groundArrows.push(arr);
      }
    }

    waypointBeam.visible = true;
    const gy = API.getTerrainHeight(waypointTarget.x, waypointTarget.z);
    waypointBeam.position.set(waypointTarget.x, Math.max(gy, waypointTarget.y || 0), waypointTarget.z);
    const pulse = 1 + Math.sin(t * 5) * 0.16;
    if (waypointBeam.__ring) { waypointBeam.__ring.scale.set(pulse, pulse, 1); waypointBeam.__ring.rotation.z += dt * 1.5; }
    if (waypointBeam.__diamond) { waypointBeam.__diamond.rotation.y += dt * 2.5; waypointBeam.__diamond.position.y = 4.2 + Math.sin(t * 4) * 0.5; }

    // Place 4 animated glowing arrows on the ground leading from the player straight to the goal!
    const pp = API.player.root.position;
    const dx = waypointTarget.x - pp.x;
    const dz = waypointTarget.z - pp.z;
    const totalDist = Math.hypot(dx, dz);
    if (totalDist < 2.2) {
      groundArrows.forEach(a => { a.visible = false; });
    } else {
      const nx = dx / totalDist;
      const nz = dz / totalDist;
      const yaw = Math.atan2(dx, dz);
      const slide = (t * 2.4) % 1; // smooth forward wave motion along the ground
      for (let i = 0; i < groundArrows.length; i++) {
        const arr = groundArrows[i];
        const stepDist = 2.4 + (i + slide * 0.7) * 2.5;
        if (stepDist >= totalDist - 1.2) {
          arr.visible = false;
          continue;
        }
        arr.visible = true;
        const ax = pp.x + nx * stepDist;
        const az = pp.z + nz * stepDist;
        const ay = API.state.sector === 6 || API.state.sector === 10
          ? pp.y + 0.18
          : Math.max(API.getTerrainHeight(ax, az), -0.2) + 0.18;
        arr.position.set(ax, ay, az);
        arr.rotation.y = yaw;
        const wave = 0.55 + 0.45 * Math.sin(t * 6.5 - i * 1.15);
        arr.scale.setScalar(0.95 + wave * 0.22);
        if (arr.__mat) arr.__mat.opacity = 0.52 + wave * 0.45;
      }
    }
  }

  function getDirectionText(target) {
    if (!target || !API) return '';
    const pp = API.player.root.position;
    const dx = target.x - pp.x, dz = target.z - pp.z;
    const dist = Math.round(Math.hypot(dx, dz));
    const toAng = Math.atan2(dx, dz);
    let diff = toAng - (API.camYaw || 0);
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const dir = Math.abs(diff) < 0.45 ? '⬆️ Straight Ahead'
      : Math.abs(diff) > 2.4 ? '🔄 Behind You'
      : diff > 0 ? '⬅️ Turn Left'
      : '➡️ Turn Right';
    return `${dir} • <b>${dist}m</b> (Follow Ground Arrows)`;
  }

  function renderStoryCoach() {
    const el = ensureOverlay('story-coach', '');
    if (!API || isFreeMode() || !activeMode || ENDLESS.active || BOSS_ARENA.active) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    const isTouch = document.body.classList.contains('input-touch');
    const collapsed = !!storySave.coachCollapsed;
    el.className = 'story-coach' + (collapsed ? ' collapsed' : '');

    if (collapsed) {
      el.innerHTML = `<button class="coach-min-btn" id="coach-expand" type="button">🧭 Show Step-by-Step Guide</button>`;
      el.querySelector('#coach-expand').onclick = () => { storySave.coachCollapsed = false; saveAll(); renderStoryCoach(); };
      return;
    }

    const step = storySave.tutStep || 0;
    let kicker = '', title = '', body = '', controls = '', pct = 0, actionBtn = '';

    if (storySave.chapter === 1 && step < 3) {
      if (step === 0) {
        pct = Math.min(100, Math.round(((storySave.tutDist || 0) / 6) * 100));
        kicker = 'STEP-BY-STEP GUIDE • 1 OF 3';
        title = '👟 Learn to Move';
        body = `Walk around Central Camp (${Math.min(6, Math.floor(storySave.tutDist || 0))}/6m) to get comfortable moving.`;
        controls = isTouch ? 'Drag anywhere on the <b>LEFT side</b> of the screen' : 'Press <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or <kbd>Arrow Keys</kbd>';
      } else if (step === 1) {
        pct = Math.min(100, Math.round(((storySave.tutYawAcc || 0) / 0.65) * 100));
        kicker = 'STEP-BY-STEP GUIDE • 2 OF 3';
        title = '👀 Look Around';
        body = 'Turn the camera left or right so you can spot incoming Raiders!';
        controls = isTouch ? 'Drag anywhere on the <b>RIGHT side</b> of the screen' : '<b>Click the 3D screen</b> then move your mouse (<kbd>Esc</kbd> for cursor)';
      } else {
        pct = Math.min(100, Math.round(((storySave.tutShots || 0) / 3) * 100));
        kicker = 'STEP-BY-STEP GUIDE • 3 OF 3';
        title = '🔥 Fire Your Blaster';
        body = `Test-fire 3 shots (${Math.min(3, storySave.tutShots || 0)}/3) to finish bootcamp!`;
        controls = isTouch ? 'Hold the big red <b>🔥 FIRE</b> button on the bottom-right' : 'Hold <b>Left-Click</b> (or hold <kbd>F</kbd>) to shoot';
      }
    } else {
      const def = getChapterDef();
      const g = def.goal;
      kicker = `${def.actName.toUpperCase()} • CH. ${def.ch}/45`;
      title = `🎯 ${def.title}`;
      pct = g.count ? Math.min(100, Math.round(((storySave.progress || 0) / g.count) * 100)) : 0;

      if (API.state.sector !== def.sector) {
        body = `Next step is in <b>${API.SECTOR_NAMES[def.sector]}</b>! Tap the button below to travel straight there.`;
        controls = canUseFeature('maps')
          ? (isTouch ? 'Tap <b>🚀 Travel Now</b> below or open <b>🗺️ Maps</b>' : 'Click <b>🚀 Travel Now</b> below or press <kbd>M</kbd>')
          : 'Tap <b>🚀 Travel Now</b> below to begin!';
        actionBtn = `<button class="coach-act" id="coach-go" type="button">🚀 Travel to ${API.SECTOR_NAMES[def.sector]}</button>`;
      } else {
        body = `${def.label} ${formatGoalProgress(def)}`;
        if (g.type === 'turret') {
          controls = 'Follow the <b>Ground Arrows</b> to a Red Turret Pad and stand on it for 1 second!';
        } else if (g.type === 'chests') {
          controls = 'Follow the <b>Ground Arrows</b> and walk into 2 Golden Chests! (Unlocks <b>🛒 Shops</b>!)';
          if (canUseFeature('shops')) actionBtn = `<button class="coach-act" id="coach-shop" type="button">🛒 Open Armory Shop</button>`;
        } else if (g.type === 'ships') {
          controls = 'Open <b>Shops → Boats</b> (Starter Hydrofoil is FREE!), launch into the sea, and shoot 3 ships!';
          actionBtn = `<button class="coach-act" id="coach-boat" type="button">🚤 Launch Boat from Shop</button>`;
        } else if (def.sector === 2) {
          controls = isTouch ? 'Steer Left • Hold <b>⚡ DRIFT</b> on turns • Tap <b>🎁 ITEM</b>' : '<kbd>WASD</kbd> Drive • Hold <kbd>Shift</kbd> Drift • <kbd>F</kbd> Item';
        } else if (def.sector === 3) {
          controls = isTouch ? 'Follow <b>Ground Arrows</b> to Lanterns • Tap <b>🔦 BEAM</b> to stun ghosts' : 'Follow <b>Ground Arrows</b> • <kbd>Left-Click</kbd>/<kbd>F</kbd> High Beam stun';
        } else if (def.sector === 4) {
          controls = isTouch ? 'Follow <b>Ground Arrows</b> to the ball • Tap <b>⚽ KICK</b> toward goal!' : 'Follow <b>Ground Arrows</b> to the ball • <kbd>Left-Click</kbd>/<kbd>F</kbd> Power Kick';
        } else if (def.sector === 6) {
          controls = isTouch ? 'Tap <b>⬆️ JUMP</b> &amp; <b>💨 DASH</b> to reach the Golden Trophy!' : '<kbd>Space</kbd> Jump • <kbd>F</kbd> Air-Dash to Golden Trophy';
        } else {
          controls = isTouch
            ? 'Follow the <b>Ground Arrows</b> • Hold <b>🔥 FIRE</b> to defeat targets'
            : 'Follow the <b>Ground Arrows</b> • Aim &amp; Hold <b>Left-Click</b> (or <kbd>F</kbd>)';
        }
      }
    }

    const dirLine = waypointTarget ? `<div class="coach-dir">${getDirectionText(waypointTarget)}</div>` : '';
    el.innerHTML = `
      <div class="coach-top">
        <span class="coach-kicker">${kicker}</span>
        <button class="coach-hide" id="coach-collapse" title="Minimize Guide" type="button">−</button>
      </div>
      <div class="coach-title">${title}</div>
      <div class="coach-body">${body}</div>
      ${pct > 0 ? `<div class="coach-bar"><i style="width:${pct}%"></i></div>` : ''}
      ${dirLine}
      <div class="coach-ctrl">${controls}</div>
      ${actionBtn}`;

    el.querySelector('#coach-collapse').onclick = () => { storySave.coachCollapsed = true; saveAll(); renderStoryCoach(); };
    const go = el.querySelector('#coach-go');
    if (go) go.onclick = () => {
      const def = getChapterDef();
      if (def.goal.type === 'endlessWave') startEndlessMode();
      else API.buildSectorSafely(def.sector);
    };
    const sh = el.querySelector('#coach-shop');
    if (sh) sh.onclick = () => window.openShopModal('guns');
    const bt = el.querySelector('#coach-boat');
    if (bt) bt.onclick = () => window.openShopModal('boats');
  }

  // 2. Dialogue / Character Portrait Card
  function showDialogueCard(cfg, subtitle, onClose) {
    if (!cfg) { if (onClose) onClose(); return; }
    releaseCursor();
    const who = CAST[cfg.who] || { name: 'Radio', role: 'Transmission', icon: '📻', color: '#38bdf8' };
    const el = ensureOverlay('story-dialogue-modal', '');
    el.className = 'story-modal open';
    const isCreepy = ['reflection', 'chef', 'brine', 'crisp'].includes(cfg.who);
    if (isCreepy) horrorSfx(cfg.who === 'crisp' ? 'static' : 'drone', curSave().reduceJumpscares);
    el.innerHTML = `
      <div class="story-card dlg-card ${isCreepy ? 'creepy' : ''}" style="--accent:${who.color}">
        <div class="dlg-head">
          <div class="dlg-avatar" style="border-color:${who.color}">${who.icon}</div>
          <div>
            <div class="story-kicker">${subtitle || who.role}</div>
            <h2 class="dlg-name" style="color:${who.color}">${who.name}</h2>
          </div>
        </div>
        <p class="dlg-text">${cfg.text}</p>
        <div class="dlg-actions">
          <button class="story-btn primary" id="dlg-ok" type="button">Continue ▸</button>
        </div>
      </div>`;
    el.querySelector('#dlg-ok').onclick = () => {
      el.classList.remove('open');
      if (onClose) onClose();
    };
  }

  // 3. Crossroads Interactive Choice Modal
  function showCrossroads(choiceId) {
    const ch = CHOICES[choiceId];
    if (!ch) return;
    releaseCursor();
    const who = CAST[ch.who] || CAST.reflection;
    horrorSfx('heartbeat', curSave().reduceJumpscares);
    const el = ensureOverlay('story-choice-modal', '');
    el.className = 'story-modal open';
    el.innerHTML = `
      <div class="story-card dlg-card creepy" style="--accent:${who.color}">
        <div class="dlg-head">
          <div class="dlg-avatar" style="border-color:${who.color}">${who.icon}</div>
          <div>
            <div class="story-kicker">PIVOTAL STORY CHOICE</div>
            <h2 class="dlg-name" style="color:${who.color}">${ch.title}</h2>
          </div>
        </div>
        <p class="dlg-text">${ch.body}</p>
        <div class="choice-list">
          ${ch.options.map((o, i) => `
            <button class="choice-btn" data-ci="${i}" type="button">
              <b>${o.label}</b>
              <span>${o.sub}</span>
            </button>`).join('')}
        </div>
      </div>`;
    el.querySelectorAll('.choice-btn').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.ci);
        const msg = ch.options[idx].eff(storySave, API);
        el.classList.remove('open');
        saveAll();
        API.updateHud();
        API.showToast(msg);
        if (choiceId === 'choice5') {
          triggerEndingSequence(storySave.pendingEnding || 'true');
        }
      };
    });
  }

  // 4. Mr. Crisp Cursed Deal Modal (4th-Wall!)
  function showCursedDeal(dealId) {
    const deal = CURSED_DEALS[dealId];
    if (!deal || !API) return;
    releaseCursor();
    horrorSfx('static', curSave().reduceJumpscares);
    const el = ensureOverlay('story-deal-modal', '');
    el.className = 'story-modal open';
    el.innerHTML = `
      <div class="story-card dlg-card creepy crisp-glitch" style="--accent:#f472b6">
        <div class="dlg-head">
          <div class="dlg-avatar" style="border-color:#f472b6">🃏</div>
          <div>
            <div class="story-kicker">4TH-WALL INTERRUPT • MR. CRISP</div>
            <h2 class="dlg-name" style="color:#f472b6">${deal.title}</h2>
          </div>
        </div>
        <p class="dlg-text">${deal.body(storySave, API)}</p>
        <div class="choice-list">
          <button class="choice-btn deal-accept" id="deal-yes" type="button"><b>${deal.acceptLabel}</b><span>Mr. Crisp will remember this deal…</span></button>
          <button class="choice-btn" id="deal-no" type="button"><b>✖ Decline Deal</b><span>Stay clean — no curse applied.</span></button>
        </div>
      </div>`;
    el.querySelector('#deal-yes').onclick = () => {
      deal.onAccept(storySave, API);
      el.classList.remove('open');
      saveAll(); API.updateHud();
      API.showToast('🃏 Mr. Crisp laughs: "Pleasure doing business with you, #09!"');
    };
    el.querySelector('#deal-no').onclick = () => {
      el.classList.remove('open');
      API.showToast('🃏 Mr. Crisp smirks: "Playing it safe? We\'ll see how long THAT lasts!"');
    };
  }

  // 5.💥 THE FAKE ENDING & SHATTERED SKY SEQUENCE (End of Ch. 20!)
  function playFakeEndingSequence() {
    releaseCursor();
    storySave.fakeEndingDone = true;
    saveAll();
    horrorSfx('fanfare', curSave().reduceJumpscares);
    const el = ensureOverlay('fake-ending-overlay', '');
    el.className = 'fake-end open';
    el.innerHTML = `
      <div class="fe-inner" id="fe-stage">
        <div class="fe-badge">🎉 VICTORY!</div>
        <h1 class="fe-title">CONGRATULATIONS!</h1>
        <p class="fe-sub">You defeated Your Reflection and saved NUGGIES!</p>
        <div class="fe-credits">
          <div>NUGGIES: DEADLIEST SPECIES ON EARTH</div>
          <div>Created by the Nuggie Team</div>
          <div>Starring: You (Subject #09)</div>
          <div>Thank you for playing!</div>
        </div>
      </div>
      <svg class="fe-crack" id="fe-crack" viewBox="0 0 1000 600" preserveAspectRatio="none">
        <path d="M500,0 L470,130 L560,210 L420,310 L515,430 L380,600 M470,130 L240,175 L80,120 M560,210 L790,150 L980,230 M420,310 L170,410 L20,500 M515,430 L780,470 L990,560" stroke="#fff" stroke-width="5" fill="none"/>
      </svg>`;

    setTimeout(() => {
      horrorSfx('drone', curSave().reduceJumpscares);
      const st = el.querySelector('#fe-stage');
      if (st) {
        st.classList.add('glitching');
        st.innerHTML = `
          <div class="fe-badge err">⚠️ TRANSMISSION HIJACKED</div>
          <h1 class="fe-title err">...WAIT.</h1>
          <p class="fe-sub err">WHY ARE YOU STILL WATCHING THE CREDITS?</p>
          <p class="fe-sub err" style="margin-top:8px">SUBJECT #09 — HARVEST READY.</p>`;
      }
      document.title = 'NUGGIES — THE SKY IS FAKE';
    }, 3400);

    setTimeout(() => {
      horrorSfx('shatter', curSave().reduceJumpscares);
      el.classList.add('cracked');
    }, 5800);

    setTimeout(() => {
      const st = el.querySelector('#fe-stage');
      if (st) {
        st.innerHTML = `
          <div class="fe-badge err">🧭 SCOUT PANKO [URGENT]</div>
          <h1 class="fe-title err">THE SKY JUST TURNED OFF!!</h1>
          <p class="fe-sub" style="color:#fecaca">"LOOK UP! Those aren't clouds — it's a giant steel ceiling! We're trapped inside ENCLOSURE #09! GET BACK TO CAMP NOW!!"</p>
          <div style="margin-top:16px;color:#fde047;font-weight:900;letter-spacing:.15em">PART 2: BENEATH THE CRACKED SKY BEGINS</div>
          <button class="story-btn danger" id="fe-enter-p2" style="margin-top:18px" type="button">🔥 ENTER PART 2 (CHAPTER 21)</button>`;
        st.querySelector('#fe-enter-p2').onclick = () => {
          el.classList.remove('open', 'cracked');
          document.title = ORIG_TITLE;
          API.buildSectorSafely(0);
        };
      }
    }, 7100);
  }

  // 6. All 4 Endings Sequence
  function triggerEndingSequence(kind) {
    releaseCursor();
    const allRescued = Object.keys(storySave.rescued || {}).length >= 5;
    const allClues = (API.state.cluesFound || 0) >= 3 || (API.AP?.s?.clues || 0) >= 3;
    const isDark = kind === 'dark' || (kind === 'true' && storySave.corruption >= 3 && !storySave.sparedReflection);
    const finalKind = kind === 'brine' ? 'brine' : isDark ? 'dark' : 'true';
    storySave.endings[finalKind] = 1;
    if (allRescued && allClues) storySave.secretUnlocked = true;
    saveAll();

    const data = {
      true: {
        badge: '🌟 TRUE ENDING UNLOCKED', title: 'OPEN SKY', color: '#fde047',
        text: 'All 5 Camp Survivors, your Pocket Nuggie, and Subject #08 unleash a combined blast into the Cracked Sky. The steel ceiling of Enclosure #09 collapses — and for the first time in history, REAL golden sunlight pours over Forest & Castle!',
        reward: '🏆 Title: DAWN BREAKER • 🔥 Endless Boss Rush Unlocked!'
      },
      dark: {
        badge: '🌑 DARK ENDING UNLOCKED', title: 'THE NEW HEAD CHEF', color: '#f43f5e',
        text: 'Director Omega falls — and you sit in the Director\'s Chair. The monitors boot up showing a sunny new Forest & Castle below… where a fresh "Subject #10" just woke up with a Golden Nugget Blaster. Your eyes glow crimson.',
        reward: '👑 Title: DIRECTOR OMEGA • 🔥 Endless Boss Rush Unlocked!'
      },
      brine: {
        badge: '🌊 ELDRITCH ENDING UNLOCKED', title: 'MOTHER BRINE\'S FEAST', color: '#22d3ee',
        text: 'You shatter the sea barriers. The Northern Sapphire Sea surges skyward, drowning The Deep Fryer as towering bioluminescent silhouettes rise above the broken ceiling. The tide remembers its Herald.',
        reward: '🌊 Title: ABYSSAL HERALD • 🔥 Endless Boss Rush Unlocked!'
      }
    }[finalKind];

    horrorSfx(finalKind === 'true' ? 'fanfare' : 'drone', curSave().reduceJumpscares);
    const el = ensureOverlay('story-ending-modal', '');
    el.className = 'story-modal open';
    el.innerHTML = `
      <div class="story-card dlg-card" style="--accent:${data.color};text-align:center">
        <div class="story-kicker" style="color:${data.color}">${data.badge}</div>
        <h1 class="story-title" style="color:${data.color}">${data.title}</h1>
        <p class="dlg-text" style="text-align:left">${data.text}</p>
        <div class="ending-reward">${data.reward}</div>
        <div style="margin-top:10px;font-size:12px;color:#94a3b8">
          ${storySave.secretUnlocked
            ? '👁️ <b>SECRET EPILOGUE UNLOCKED!</b> Mr. Crisp just opened BACKSTAGE.JS (Chapters 43–45)!'
            : '💡 Tip: Rescue all 5 Survivors & find all 3 Ancient Clues in Forest & Castle to unlock the Secret Epilogue (Ch. 43–45)!'}
        </div>
        <div class="dlg-actions" style="justify-content:center;gap:10px;margin-top:16px">
          ${storySave.secretUnlocked ? '<button class="story-btn accent" id="end-secret" type="button">👁️ Start Secret Epilogue (Ch. 43)</button>' : ''}
          <button class="story-btn primary" id="end-endless" type="button">🔥 Launch Endless Boss Rush</button>
          <button class="story-btn ghost" id="end-close" type="button">Continue Exploring</button>
        </div>
      </div>`;
    const sb = el.querySelector('#end-secret');
    if (sb) sb.onclick = () => { el.classList.remove('open'); storySave.chapter = 43; storySave.progress = 0; saveAll(); updateGoalPill(); showDialogueCard(CHAPTERS[42].intro, 'Secret Epilogue: Ch. 43'); };
    el.querySelector('#end-endless').onclick = () => { el.classList.remove('open'); startEndlessMode(); };
    el.querySelector('#end-close').onclick = () => { el.classList.remove('open'); updateGoalPill(); renderMapsDrawer(); };
  }

  // ---------------- 7. STORY JOURNAL (STORY MODE) ----------------
  function openStoryJournal() {
    releaseCursor();
    const el = ensureOverlay('story-journal-modal', '');
    el.className = 'story-modal open';
    const def = getChapterDef();
    const totalStars = Object.values(storySave.stars || {}).reduce((a, b) => a + b, 0);
    const rescuedKeys = Object.keys(storySave.rescued || {});
    const endingsCount = Object.keys(storySave.endings || {}).length;

    const survHtml = ['panko', 'pip', 'dip', 'glaze', 'ember'].map(id => {
      const c = CAST[id];
      const ok = !!storySave.rescued[id];
      return `<div class="sj-surv ${ok ? 'ok' : ''}">
        <div class="sj-shead"><span>${c.icon} ${c.name}</span><small>${ok ? '✔ At Camp' : '🔒 Missing'}</small></div>
        <div class="sj-sdesc">${ok ? c.bio : 'Rescue this Survivor during Story Mode to unlock their Camp dialogue & perk.'}</div>
      </div>`;
    }).join('');

    const actList = [];
    for (let a = 1; a <= 9; a++) {
      const chs = CHAPTERS.filter(x => x.act === a);
      const done = chs.filter(x => x.ch < storySave.chapter).length;
      const locked = a === 9 && !storySave.secretUnlocked && storySave.chapter < 43;
      actList.push(`<div class="sj-act ${def.act === a ? 'cur' : ''} ${locked ? 'lk' : ''}">
        <b>${chs[0].actName}</b>
        <span>${locked ? '🔒 Secret' : `${done}/${chs.length} done`}</span>
      </div>`);
    }

    el.innerHTML = `
      <div class="story-card journal-card">
        <div class="flex items-center justify-between gap-2 mb-3">
          <div>
            <div class="story-kicker">ADVENTURES OF THE NUGGIE • STORY MODE</div>
            <h2 class="story-title" style="font-size:20px;margin:2px 0">📖 The Shattered Sky — Journal</h2>
          </div>
          <button class="story-btn ghost" id="sj-close" type="button">✖ Close [Esc]</button>
        </div>

        <div class="sj-current">
          <div class="sj-ck">CURRENT MISSION • CH. ${def.ch} / 45 (${def.actName})</div>
          <div class="sj-ct">${def.title}</div>
          <div class="sj-cl">🎯 ${def.label} ${formatGoalProgress(def)}</div>
          <div class="sj-cr">Rewards: 🪙 +${def.rewardCoins.toLocaleString()} • ⭐ +${def.rewardStars} Upgrade Stars ${def.nightmare ? '• 🌑 NIGHTMARE' : ''}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
            <button class="story-btn primary" id="sj-go" type="button">🚀 Travel to ${API.SECTOR_NAMES[def.sector]}</button>
            <button class="story-btn ghost" id="sj-mode" type="button">🌍 Switch to Free Mode</button>
          </div>
        </div>

        <div class="sj-stats">
          <span>🧭 Humanity: <b>${storySave.humanity}</b></span>
          <span>🟣 Corruption: <b>${storySave.corruption}</b></span>
          <span>🃏 Deals: <b>${storySave.dealsTaken}</b></span>
          <span>⭐ Mastery: <b>${totalStars}/36★</b></span>
          <span>🏆 Endings: <b>${endingsCount}/4</b></span>
          <span>🔥 Best Wave: <b>${storySave.bestWave || 0}</b></span>
        </div>

        <h3 class="sj-h3">Camp Survivors (${rescuedKeys.length}/5 Rescued)</h3>
        <div class="sj-grid">${survHtml}</div>

        <h3 class="sj-h3">Saga Progress (8 Acts + Secret Epilogue)</h3>
        <div class="sj-acts">${actList.join('')}</div>
      </div>`;
    el.querySelector('#sj-close').onclick = () => el.classList.remove('open');
    el.querySelector('#sj-go').onclick = () => {
      el.classList.remove('open');
      if (def.goal.type === 'endlessWave') startEndlessMode();
      else API.buildSectorSafely(def.sector);
    };
    el.querySelector('#sj-mode').onclick = () => { el.classList.remove('open'); openModeSelector(); };
  }

  // ---------------- 8. FREE MODE SANDBOX TOOLBAR & ARCADE MODAL ----------------
  function openFreeSandboxModal() {
    releaseCursor();
    const el = ensureOverlay('free-sandbox-modal', '');
    el.className = 'story-modal open';
    const sb = freeSave.sandbox;
    const tog = (id, label, on) => `<button class="sb-btn ${on ? 'on' : ''}" data-tog="${id}" type="button">${label}: <b>${on ? 'ON' : 'OFF'}</b></button>`;

    const bossList = [
      ['warlord', '🤖 Colosseum Warlord', 2800, 'juggernaut'],
      ['dragon', '🐉 Void Dragon Sovereign', 3600, 'pyro'],
      ['warden', '🌹 The Rot Warden', 3400, 'frost'],
      ['ringmaster', '🎪 The Ringmaster', 3800, 'shock'],
      ['behemoth', '🦖 Mini-Behemoth Titan', 5500, 'juggernaut'],
      ['conductor', '🚄 The Conductor', 3600, 'sniper'],
      ['reflection', '🪞 Your Reflection', 4400, 'shock'],
      ['crisp', '🃏 Mr. Crisp Unmasked', 6000, 'pyro']
    ];

    const duoFights = [
      ['duo1', '⚔️ Warlord + Void Dragon', ['warlord', 'dragon']],
      ['duo2', '🌹 Rot Warden + Ringmaster', ['warden', 'ringmaster']],
      ['duo3', '🪞 Reflection + Conductor', ['reflection', 'conductor']],
      ['duo4', '🃏 Head Chef + Mr. Crisp (CHAOS)', ['behemoth', 'crisp']]
    ];

    const pbs = freeSave.minigamePBs || {};
    const parkPb = localStorage.getItem('nuggiesParkourPB') || '—';

    el.innerHTML = `
      <div class="story-card journal-card free-card">
        <div class="flex items-center justify-between gap-2 mb-3">
          <div>
            <div class="story-kicker" style="color:#38bdf8">FREE MODE • EVERYTHING UNLOCKED</div>
            <h2 class="story-title" style="font-size:20px;margin:2px 0">🛠️ Ultimate Sandbox &amp; Arcade</h2>
          </div>
          <div style="display:flex;gap:8px">
            <button class="story-btn ghost" id="sb-switch" type="button">📖 Story Mode</button>
            <button class="story-btn ghost" id="sb-close" type="button">✖ Close [Esc]</button>
          </div>
        </div>

        <h3 class="sj-h3">⚡ Chaos Modifiers &amp; Atmosphere</h3>
        <div class="sb-grid">
          ${tog('lowGrav', '🌙 Low Gravity', sb.lowGrav)}
          ${tog('superSpeed', '⚡ Super Speed', sb.superSpeed)}
          ${tog('infAmmo', '♾️ Infinite Ammo', sb.infAmmo)}
          ${tog('instCd', '🌀 Instant Cooldowns', sb.instCd)}
          ${tog('godMode', '🛡️ God Mode', sb.godMode)}
          <button class="sb-btn ${freeSave.nightmareOn ? 'on nightmare' : ''}" id="sb-nightmare" type="button">🌑 Nightmare Sector: <b>${freeSave.nightmareOn ? 'ON' : 'OFF'}</b></button>
        </div>

        <h3 class="sj-h3">👾 Enemy &amp; Multi-Boss Spawner (Spawns Around You!)</h3>
        <div class="sb-grid">
          <button class="sb-btn" data-sp="squad" type="button">👥 Raider Squad (5)</button>
          <button class="sb-btn" data-sp="elites" type="button">⚡ Elite Squad (5)</button>
          <button class="sb-btn" data-sp="duoChaos" type="button">💥 Spawn 2 Bosses!</button>
          <button class="sb-btn danger" data-sp="clear" type="button">🧹 Clear All Enemies</button>
          ${bossList.map(([id, nm]) => `<button class="sb-btn" data-boss="${id}" type="button">${nm}</button>`).join('')}
        </div>

        <h3 class="sj-h3">🛡️ Custom Hub Raid Launcher (Tests Your Turrets!)</h3>
        <div class="sb-grid">
          <button class="sb-btn" data-raid="normal" type="button">🚨 Normal Hub Raid (6)</button>
          <button class="sb-btn" data-raid="elite" type="button">⚡ Elite Hub Siege (10)</button>
          <button class="sb-btn danger" data-raid="mega" type="button">👑 Mega-Boss Hub Siege!</button>
        </div>

        <h3 class="sj-h3">🏆 Arcade: Custom Boss Arena, Endless Waves &amp; Minigame PBs</h3>
        <div class="sb-grid">
          <button class="sb-btn primary" id="sb-endless" type="button">🔥 Endless Wave Survival (Best: Wave ${freeSave.bestWave || 0})</button>
          ${duoFights.map(([id, nm]) => {
            const bt = freeSave.bossTimes[id];
            return `<button class="sb-btn" data-arena="${id}" type="button">${nm} ${bt ? `<small>⏱️ ${bt.toFixed(1)}s</small>` : ''}</button>`;
          }).join('')}
        </div>

        <div class="sj-stats" style="margin-top:12px">
          <span>🏎️ Best Race: <b>${pbs.raceBestRank ? '#' + pbs.raceBestRank : '—'}</b></span>
          <span>⚽ FIFA Best: <b>${pbs.fifaBestGoals || 0} goals</b></span>
          <span>☁️ Parkour PB: <b>${parkPb}s</b></span>
          <span>🕯️ Swamp Clears: <b>${pbs.swampClears || 0}</b></span>
        </div>
      </div>`;

    el.querySelector('#sb-close').onclick = () => el.classList.remove('open');
    el.querySelector('#sb-switch').onclick = () => { el.classList.remove('open'); openModeSelector(); };
    el.querySelector('#sb-nightmare').onclick = () => { toggleFreeNightmare(); openFreeSandboxModal(); };
    el.querySelector('#sb-endless').onclick = () => { el.classList.remove('open'); startEndlessMode(); };

    el.querySelectorAll('[data-tog]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.tog;
        freeSave.sandbox[k] = !freeSave.sandbox[k];
        if (k === 'instCd' && freeSave.sandbox[k]) API.resetCooldowns();
        saveAll();
        openFreeSandboxModal();
        API.showToast(`⚡ ${k} ${freeSave.sandbox[k] ? 'ENABLED' : 'DISABLED'}`);
      };
    });

    const spawnAroundPlayer = (name, isBoss, hp, arch, dist = 16, charId = '') => {
      const ang = Math.random() * Math.PI * 2;
      const x = API.player.root.position.x + Math.cos(ang) * dist;
      const z = API.player.root.position.z + Math.sin(ang) * dist;
      const en = API.spawnEnemy(x, z, name, isBoss, name, arch, charId);
      if (en && hp) { en.hp = hp; en.maxHp = hp; }
      return en;
    };

    el.querySelectorAll('[data-sp]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.sp;
        if (k === 'clear') { API.clearAllEnemies(); API.showToast('🧹 Cleared all enemies!'); return; }
        if (k === 'squad') {
          ['raider', 'scout', 'pyro', 'frost', 'shock'].forEach(a => spawnAroundPlayer('Sandbox ' + a.toUpperCase(), false, 0, a, 16 + Math.random() * 8));
          API.showToast('👥 Spawned Raider Squad!');
        } else if (k === 'elites') {
          ['juggernaut', 'pyro', 'frost', 'shock', 'sniper'].forEach(a => {
            const en = spawnAroundPlayer('⚡ Elite ' + a.toUpperCase(), false, 0, a, 18 + Math.random() * 8);
            promoteElite(en, 1.8);
          });
          API.showToast('⚡ Spawned Elite Squad!');
        } else if (k === 'duoChaos') {
          spawnAroundPlayer('COLOSSEUM WARLORD', true, 3200, 'juggernaut', 20);
          spawnAroundPlayer('VOID DRAGON SOVEREIGN', true, 3600, 'pyro', 22);
          API.showToast('💥 DUO BOSS CHAOS SPAWNED!');
        }
        el.classList.remove('open');
      };
    });

    el.querySelectorAll('[data-boss]').forEach(b => {
      b.onclick = () => {
        const def = bossList.find(x => x[0] === b.dataset.boss);
        if (def) {
          const cid = ['crisp', 'reflection', 'chef', 'brine'].includes(def[0]) ? def[0] : '';
          spawnAroundPlayer(def[1].replace(/^[^\s]+\s/, ''), true, def[2], def[3], 20, cid);
          API.showToast(`👑 Spawned ${def[1]}!`);
          el.classList.remove('open');
        }
      };
    });

    el.querySelectorAll('[data-raid]').forEach(b => {
      b.onclick = () => {
        const k = b.dataset.raid;
        el.classList.remove('open');
        const launch = () => {
          const pts = [[0, 28], [0, -28], [28, 0], [-28, 0]];
          if (k === 'normal') {
            for (let i = 0; i < 6; i++) { const p = pts[i % 4]; API.spawnEnemy(p[0] + (Math.random() - 0.5) * 6, p[1] + (Math.random() - 0.5) * 6, 'Hub Raider', false, '', 'raider'); }
            API.showToast('🚨 Normal Hub Raid launched!');
          } else if (k === 'elite') {
            for (let i = 0; i < 10; i++) { const p = pts[i % 4]; const en = API.spawnEnemy(p[0] + (Math.random() - 0.5) * 8, p[1] + (Math.random() - 0.5) * 8, '⚡ Siege Elite', false, '', ['juggernaut', 'pyro', 'shock', 'frost'][i % 4]); promoteElite(en, 1.7); }
            API.showToast('⚡ Elite Hub Siege launched!');
          } else {
            API.spawnEnemy(0, -30, 'MEGA SIEGE WARLORD', true, 'MEGA SIEGE WARLORD', 'juggernaut');
            for (let i = 0; i < 6; i++) { const p = pts[i % 4]; API.spawnEnemy(p[0], p[1], 'Siege Guard', false, '', 'pyro'); }
            API.showToast('👑 MEGA-BOSS HUB SIEGE LAUNCHED!');
          }
        };
        if (API.state.sector !== 0) { API.buildSectorSafely(0); setTimeout(launch, 400); }
        else launch();
      };
    });

    el.querySelectorAll('[data-arena]').forEach(b => {
      b.onclick = () => {
        const duo = duoFights.find(x => x[0] === b.dataset.arena);
        if (!duo) return;
        el.classList.remove('open');
        startCustomBossArena(duo[0], duo[1], duo[2], bossList);
      };
    });
  }

  function startCustomBossArena(id, label, bossKeys, bossList) {
    ENDLESS.active = false;
    BOSS_ARENA.active = true;
    BOSS_ARENA.id = id;
    BOSS_ARENA.label = label;
    BOSS_ARENA.startTime = performance.now();
    BOSS_ARENA.targets = [];
    API.buildSectorSafely(1);
    setTimeout(() => {
      API.clearAllEnemies();
      bossKeys.forEach((bk, idx) => {
        const def = bossList.find(x => x[0] === bk);
        if (!def) return;
        const en = API.spawnEnemy(idx === 0 ? -10 : 10, -16, def[1].replace(/^[^\s]+\s/, ''), true, def[1].replace(/^[^\s]+\s/, ''), def[3]);
        if (en) { en.hp = def[2]; en.maxHp = def[2]; BOSS_ARENA.targets.push(en); }
      });
      API.showToast(`⚔️ BOSS ARENA: ${label} — GO!`);
      updateGoalPill();
    }, 350);
  }

  // ---------------- 9. ENDLESS WAVE SURVIVAL & BOSS RUSH ----------------
  function startEndlessMode() {
    if (!isFreeMode() && Object.keys(storySave.endings || {}).length === 0 && storySave.chapter < 45) {
      API.showToast('🔒 Complete Story Mode Finale (Ch. 42) — or play Endless anytime in Free Mode!');
      return;
    }
    BOSS_ARENA.active = false;
    ENDLESS.active = true;
    ENDLESS.wave = 0;
    ENDLESS.betweenTimer = 1.2;
    API.buildSectorSafely(1);
    setTimeout(() => {
      API.clearAllEnemies();
      API.showToast('🔥 ENDLESS WAVE SURVIVAL & BOSS RUSH — PREPARE FOR WAVE 1!');
      updateGoalPill();
    }, 350);
  }

  function spawnEndlessWave(wave) {
    if (!API) return;
    const isBoss = wave % 3 === 0;
    ENDLESS.isBossWave = isBoss;
    const scale = 1 + (wave - 1) * 0.22;
    const count = isBoss ? 3 + Math.min(6, Math.floor(wave / 3)) : 4 + Math.min(10, wave);
    const archs = ['raider', 'scout', 'pyro', 'frost', 'shock', 'sniper', 'juggernaut'];
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const en = API.spawnEnemy(Math.cos(ang) * 20, Math.sin(ang) * 20, `Wave ${wave} Trooper`, false, '', archs[(wave + i) % archs.length]);
      if (en) {
        en.hp = Math.round(en.hp * scale);
        en.maxHp = en.hp;
        if (wave >= 4 && i % 3 === 0) promoteElite(en, 1.35);
      }
    }
    if (isBoss) {
      const bosses = ['COLOSSEUM WARLORD', 'VOID DRAGON', 'THE ROT WARDEN', 'RINGMASTER', 'OMEGA BEHEMOTH', 'THE CONDUCTOR', 'YOUR REFLECTION', 'MR. CRISP ECHO'];
      const bName = bosses[Math.floor((wave / 3 - 1)) % bosses.length];
      const boss = API.spawnEnemy(0, -18, bName, true, `WAVE ${wave} BOSS: ${bName}`, 'juggernaut');
      if (boss) {
        boss.hp = Math.round(2600 * scale);
        boss.maxHp = boss.hp;
      }
      if (wave >= 12) {
        const b2 = API.spawnEnemy(12, -14, 'ENRAGED SHADOW BOSS', true, `WAVE ${wave} DUO BOSS`, 'pyro');
        if (b2) { b2.hp = Math.round(2000 * scale); b2.maxHp = b2.hp; }
      }
      horrorSfx('sting', curSave().reduceJumpscares);
      API.showToast(`👑 BOSS WAVE ${wave}: ${bName}!`);
    } else {
      API.showToast(`🔥 WAVE ${wave} — ${count} ENEMIES INBOUND!`);
    }
    updateGoalPill();
  }

  // ---------------- 10. 3D CAMP SURVIVORS, NIGHTMARE MODE & CRACKED SKY ----------------
  function promoteElite(en, hpMul) {
    if (!en || en.isBoss || en.__elite) return;
    en.__elite = true;
    en.name = '⚡ ' + en.name;
    en.hp = Math.round(en.hp * (hpMul || 1.55));
    en.maxHp = en.hp;
    en.bulletDamage = Math.round((en.bulletDamage || 10) * 1.25);
    if (en.root) en.root.scale.multiplyScalar(1.22);
    if (en.bodyMat && en.bodyMat.emissive) {
      en.bodyMat.emissive.setHex(isNightmareActive() ? 0xef4444 : 0xfacc15);
      en.bodyMat.emissiveIntensity = 0.55;
    }
  }

  function spawnHubSurvivors() {
    if (!API || API.state.sector !== 0) return;
    survivorMeshes.forEach(s => { if (s.grp) API.levelGroup.remove(s.grp); });
    survivorMeshes = [];
    if (isFreeMode()) return;
    ['panko', 'pip', 'dip', 'glaze', 'ember'].forEach(id => {
      if (!storySave.rescued[id]) return;
      const c = CAST[id];
      if (!c) return;
      const npc = window.NUGGIE_CHARACTERS
        ? window.NUGGIE_CHARACTERS.build(API.THREE, c, { isEnemy: false })
        : API.createNuggieCharacter(API.NUGGIE_SKINS[c.skin] || API.NUGGIE_SKINS[0], false, 0.95);
      const [x, z] = c.hubPos;
      const y = API.getTerrainHeight(x, z);
      npc.root.position.set(x, y, z);
      npc.root.rotation.y = Math.atan2(-x, -z);
      const ring = new API.THREE.Mesh(
        new API.THREE.RingGeometry(0.95, 1.22, 18),
        new API.THREE.MeshBasicMaterial({ color: c.color, transparent: true, opacity: 0.7, side: API.THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08;
      npc.root.add(ring);
      API.levelGroup.add(npc.root);
      survivorMeshes.push({ id, npc, grp: npc.root, x, z, talkedCd: 0 });
    });
  }

  function applyNightmareAtmosphere(sectorIdx) {
    if (!API) return;
    nightmareActive = isNightmareActive();
    document.body.classList.toggle('nightmare-mode', nightmareActive);
    if (crackedSkyGroup) { API.levelGroup.remove(crackedSkyGroup); crackedSkyGroup = null; }
    if (!nightmareActive) return;

    // Crimson dark survival-horror lighting & fog
    if (API.scene.fog) {
      API.scene.fog.color.setHex(0x1a040a);
      if (API.scene.fog.density !== undefined) API.scene.fog.density = Math.max(0.011, API.scene.fog.density);
    }
    if (API.dirLight) { API.dirLight.color.setHex(0xfca5a5); API.dirLight.intensity = 0.48; }
    if (API.hemiLight) { API.hemiLight.color.setHex(0x991b1b); API.hemiLight.groundColor.setHex(0x09040a); API.hemiLight.intensity = 0.42; }
    if (API.rimLight) { API.rimLight.color.setHex(0xef4444); API.rimLight.intensity = 0.85; }

    // Build Cracked Sky Industrial Facility Ceiling in Forest & Castle (Sector 0)!
    if (sectorIdx === 0) {
      const g = new API.THREE.Group();
      const panelMat = new API.THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65, metalness: 0.8 });
      const glowMat = new API.THREE.MeshBasicMaterial({ color: 0xef4444 });
      for (let gx = -2; gx <= 2; gx++) {
        for (let gz = -2; gz <= 2; gz++) {
          if (gx === 0 && gz === 0) continue; // Jagged open crack right over Camp!
          const p = new API.THREE.Mesh(new API.THREE.BoxGeometry(82, 3, 82), panelMat);
          p.position.set(gx * 88, 72 + ((gx + gz) % 2) * 3, gz * 88);
          p.rotation.z = (gx === -1 && gz === 0) ? 0.08 : (gx === 1 && gz === 0) ? -0.09 : 0;
          g.add(p);
          const strip = new API.THREE.Mesh(new API.THREE.BoxGeometry(78, 0.8, 1.4), glowMat);
          strip.position.set(gx * 88, 70, gz * 88);
          g.add(strip);
        }
      }
      API.levelGroup.add(g);
      crackedSkyGroup = g;
    }
  }

  // ---------------- MIND-BENDING BOSS TRICKS & JUMPSCARES ----------------
  function triggerHudHijack(msg) {
    if (curSave().reduceJumpscares) {
      API.showToast('📻 [GLITCH] ' + msg);
      return;
    }
    horrorSfx('static', false);
    const el = ensureOverlay('hud-hijack-flash', '');
    el.textContent = msg;
    el.className = 'hijack-on';
    hudHijackTimer = 2.1;
    document.title = 'NUGGIES — ' + msg.replace(/^[^\w]+/, '').slice(0, 22);
    tabGlitchTimer = 4.0;
  }

  function triggerFakeAllyRadio(text) {
    horrorSfx('static', curSave().reduceJumpscares);
    const sub = document.getElementById('radio-sub') || (() => {
      const d = document.createElement('div'); d.id = 'radio-sub'; document.body.appendChild(d); return d;
    })();
    sub.textContent = '📻 ' + text;
    sub.style.opacity = '1';
    sub.style.borderColor = '#ef4444';
    sub.style.color = '#fecaca';
    setTimeout(() => { sub.style.opacity = '0'; sub.style.borderColor = ''; sub.style.color = ''; }, 4800);
  }

  function triggerJumpscareFlash(label) {
    if (curSave().reduceJumpscares) {
      API.showToast('🪞 ' + (label || 'A cold chill runs down your spine…'));
      return;
    }
    horrorSfx('sting', false);
    const el = ensureOverlay('jumpscare-flash', '');
    el.innerHTML = `<div class="js-face">🪞</div><div class="js-txt">${label || 'IT WEARS YOUR FACE'}</div>`;
    el.className = 'js-on';
    setTimeout(() => { el.className = ''; }, 680);
  }

  // ---------------- MAPS DRAWER RENDERING (STORY / PARTY / ARCADE) ----------------
  function renderMapsDrawer() {
    if (!API) return;
    const storyBox = document.getElementById('sector-bar-story');
    const partyBox = document.getElementById('sector-bar-party');
    const arcadeBox = document.getElementById('sector-bar-arcade');
    if (!storyBox || !partyBox || !arcadeBox) return;

    const starsMap = curSave().stars || {};
    const curSec = API.state.sector;
    const chDef = !isFreeMode() ? getChapterDef() : null;

    const mkSecBtn = (idx) => {
      const locked = !canEnterSector(idx);
      const st = starsMap[idx] || 0;
      const starStr = '★'.repeat(st) + '☆'.repeat(3 - st);
      const isGoal = chDef && chDef.sector === idx;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'drawer-item' + (curSec === idx ? ' active' : '') + (isGoal ? ' map-goal' : '') + (locked ? ' opacity-60' : '');
      b.innerHTML = `
        <div style="display:flex;justify-content:space-between;gap:4px">
          <span>${locked ? '🔒 ' : ''}${idx + 1} · ${API.SECTOR_NAMES[idx]}</span>
          <span style="color:#fde047;font-size:10px">${starStr}</span>
        </div>
        <div style="font-size:9px;color:${isGoal ? '#fde047' : '#94a3b8'};margin-top:3px">
          ${locked ? 'Story Locked' : isGoal ? '🎯 CURRENT STORY GOAL' : (isNightmareActive() ? '🌑 Nightmare Active' : 'Ready')}
        </div>`;
      b.onclick = () => {
        if (locked) { API.showToast('🔒 ' + getSectorLockReason(idx)); return; }
        ENDLESS.active = false; BOSS_ARENA.active = false;
        window.switchSector(idx);
        window.closeGameDrawer();
      };
      return b;
    };

    storyBox.innerHTML = '';
    [0, 1, 5, 7, 8, 9, 10, 11].forEach(i => storyBox.appendChild(mkSecBtn(i)));
    partyBox.innerHTML = '';
    [2, 3, 4, 6].forEach(i => partyBox.appendChild(mkSecBtn(i)));

    arcadeBox.innerHTML = '';
    const bEnd = document.createElement('button');
    bEnd.type = 'button';
    bEnd.className = 'drawer-item';
    bEnd.innerHTML = `<div>🔥 Endless Boss Rush</div><div style="font-size:9px;color:#fde047;margin-top:3px">Best: Wave ${curSave().bestWave || 0}</div>`;
    bEnd.onclick = () => { window.closeGameDrawer(); startEndlessMode(); };
    arcadeBox.appendChild(bEnd);

    const bMain = document.createElement('button');
    bMain.type = 'button';
    bMain.className = 'drawer-item';
    bMain.innerHTML = isFreeMode()
      ? `<div>🛠️ Sandbox &amp; Boss Arena</div><div style="font-size:9px;color:#38bdf8;margin-top:3px">Spawner, Duo Bosses &amp; Chaos</div>`
      : `<div>📖 Story Journal</div><div style="font-size:9px;color:#fde047;margin-top:3px">Ch. ${storySave.chapter}/45 • Survivors &amp; Lore</div>`;
    bMain.onclick = () => { window.closeGameDrawer(); openPrimaryPanel(); };
    arcadeBox.appendChild(bMain);
  }

  // ---------------- CURRENT GOAL HUD PILL ----------------
  function formatGoalProgress(def) {
    const g = def.goal;
    if (g.count && g.count > 1) return `(${Math.min(g.count, storySave.progress || 0)}/${g.count})`;
    return '';
  }

  function updateGoalPill() {
    const tag = document.getElementById('goal-mode-tag');
    const txt = document.getElementById('goal-text');
    const thr = document.getElementById('goal-threat-tag');
    if (!tag || !txt || !thr) return;

    const tl = getThreatLevel();
    thr.textContent = `${isNightmareActive() ? '🌑 ' : ''}${curSave().hardMode ? '🔥 ' : ''}Threat ${tl}`;

    if (ENDLESS.active) {
      tag.textContent = 'ENDLESS';
      tag.className = 'tag-endless';
      const alive = API ? API.enemies.filter(e => e.hp > 0).length : 0;
      txt.textContent = `Wave ${ENDLESS.wave || 1}${ENDLESS.isBossWave ? ' (BOSS!)' : ''} • ${alive} left • Best: W${curSave().bestWave || 0}`;
      return;
    }
    if (BOSS_ARENA.active) {
      tag.textContent = 'BOSS ARENA';
      tag.className = 'tag-endless';
      const elapsed = ((performance.now() - BOSS_ARENA.startTime) / 1000).toFixed(1);
      txt.textContent = `${BOSS_ARENA.label} • ⏱️ ${elapsed}s`;
      return;
    }
    if (isFreeMode()) {
      tag.textContent = 'FREE MODE';
      tag.className = 'tag-free';
      txt.textContent = 'Tap here or press J for Spawner, Chaos Modifiers & Boss Arena';
      return;
    }
    const def = getChapterDef();
    tag.textContent = `CH. ${def.ch}/45`;
    tag.className = def.nightmare ? 'tag-nightmare' : 'tag-story';
    txt.textContent = `${def.label} ${formatGoalProgress(def)}`;
  }

  // ---------------- CONTEXTUAL FIRST-TIME TIP BANNERS ----------------
  function showContextualTip(key) {
    if (seenTips[key]) return;
    const tip = SECTOR_TIPS[key];
    if (!tip) return;
    seenTips[key] = 1;
    try { localStorage.setItem(LS_TIPS, JSON.stringify(seenTips)); } catch (_) {}
    const isTouch = document.body.classList.contains('input-touch');
    const el = ensureOverlay('context-tip-banner', '');
    el.className = 'tip-banner show';
    el.innerHTML = `
      <div>
        <div class="tip-title">💡 ${tip.title}</div>
        <div class="tip-body">${isTouch ? tip.touch : tip.pc}</div>
      </div>
      <button class="tip-ok" type="button">Got it</button>`;
    clearTimeout(el._t);
    el.querySelector('.tip-ok').onclick = () => el.classList.remove('show');
    el._t = setTimeout(() => el.classList.remove('show'), 8500);
  }

  // ---------------- 3-STAR MASTERY AWARD ----------------
  function awardSectorStars(sectorIdx, earnedStars) {
    const sv = curSave();
    sv.stars = sv.stars || {};
    const prev = sv.stars[sectorIdx] || 0;
    const next = Math.max(prev, Math.min(3, earnedStars));
    if (next > prev) {
      const gained = next - prev;
      sv.stars[sectorIdx] = next;
      const starReward = gained * 2;
      const coinReward = gained * 750;
      API.addUpgradeStars(starReward);
      API.state.coins += coinReward;
      API.showToast(`⭐ Sector Mastery ${'★'.repeat(next)}! (+${starReward} ⭐ & +${coinReward.toLocaleString()} 🪙)`);
      saveAll();
      renderMapsDrawer();
    }
  }

  // ---------------- STORY CHAPTER COMPLETION ----------------
  function completeCurrentChapter() {
    if (isFreeMode()) return;
    const def = getChapterDef();
    storySave.progress = 0;
    API.state.coins += def.rewardCoins;
    API.addUpgradeStars(def.rewardStars);
    horrorSfx('chapter', curSave().reduceJumpscares);

    if (def.rescue) {
      storySave.rescued[def.rescue] = 1;
      spawnHubSurvivors();
    }

    const banner = `✅ CHAPTER ${def.ch} COMPLETE: ${def.title}! (+${def.rewardCoins.toLocaleString()} 🪙 • +${def.rewardStars} ⭐)`;
    API.showToast(def.unlockMsg ? `${banner} — ${def.unlockMsg}` : banner);

    const advance = () => {
      if (def.ch < 42) {
        storySave.chapter = def.ch + 1;
      } else if (def.ch >= 43 && def.ch < 45) {
        storySave.chapter = def.ch + 1;
      } else if (def.ch === 45) {
        storySave.endings.secret = 1;
        API.showToast('👁️ SECRET EPILOGUE MASTERED! You conquered Mr. Crisp\'s Backstage!');
      }
      saveAll();
      API.updateHud();
      updateGoalPill();
      renderMapsDrawer();

      if (def.triggerFakeEnding) {
        playFakeEndingSequence();
        return;
      }
      if (def.choiceId) {
        showCrossroads(def.choiceId);
        return;
      }
      if (def.dealId) {
        showCursedDeal(def.dealId);
        return;
      }
      const nextDef = getChapterDef();
      if (nextDef && nextDef.ch === storySave.chapter && nextDef.intro && nextDef.ch !== def.ch) {
        setTimeout(() => showDialogueCard(nextDef.intro, `${nextDef.actName} • Ch. ${nextDef.ch}: ${nextDef.title}`), 450);
      }
    };

    if (def.outro) {
      showDialogueCard(def.outro, `Chapter ${def.ch} Cleared`, advance);
    } else {
      advance();
    }
  }

  function advanceStoryGoal(type, payload) {
    if (isFreeMode()) return;
    const def = getChapterDef();
    const g = def.goal;
    if (g.type !== type) return;
    if (g.sector !== undefined && payload?.sector !== undefined && g.sector !== payload.sector) return;

    if (type === 'raceTop2') {
      if ((payload?.rank || 4) <= 2) completeCurrentChapter();
      else API.showToast('🏎️ Finish 1st or 2nd to clear this Story Chapter!');
      return;
    }
    if (type === 'endlessWave') {
      if ((payload?.wave || 0) >= g.wave) completeCurrentChapter();
      return;
    }
    if (type === 'clues') {
      storySave.progress = Math.max(storySave.progress || 0, payload?.total || 0);
      updateGoalPill();
      if (storySave.progress >= g.count) completeCurrentChapter();
      return;
    }
    if (g.count) {
      storySave.progress = (storySave.progress || 0) + (payload?.delta || 1);
      saveAll();
      updateGoalPill();
      if (storySave.progress >= g.count) completeCurrentChapter();
    } else {
      completeCurrentChapter();
    }
  }

  // ---------------- PUBLIC HOOKS CALLED BY js/game.js ----------------
  function openPrimaryPanel() {
    if (isFreeMode()) openFreeSandboxModal();
    else openStoryJournal();
  }

  function toggleHardMode() {
    curSave().hardMode = !curSave().hardMode;
    saveAll();
    updateModeButtons();
    updateGoalPill();
    API.showToast(curSave().hardMode ? '🔥 Hard Mode ON! (+60% Enemy HP, Faster Attacks, 2× Coins & 3★ Eligible!)' : '🔥 Hard Mode OFF');
  }

  function toggleFreeNightmare() {
    if (!isFreeMode()) return;
    freeSave.nightmareOn = !freeSave.nightmareOn;
    saveAll();
    updateModeButtons();
    API.buildSectorSafely(API.state.sector);
    API.showToast(freeSave.nightmareOn ? '🌑 Nightmare Mode ON for ALL sectors!' : '☀️ Returned to normal lighting');
  }

  function toggleReduceJumpscares() {
    curSave().reduceJumpscares = !curSave().reduceJumpscares;
    saveAll();
    updateModeButtons();
    API.showToast(`🛡️ Reduce Jumpscares: ${curSave().reduceJumpscares ? 'ON (calmer flashes & audio)' : 'OFF'}`);
  }

  function replayTips() {
    seenTips = {};
    try { localStorage.removeItem(LS_TIPS); } catch (_) {}
    if (!isFreeMode()) {
      storySave.coachCollapsed = false;
      if (storySave.chapter === 1) {
        storySave.tutStep = 0; storySave.tutDist = 0; storySave.tutYawAcc = 0; storySave.tutShots = 0;
      }
      saveAll();
      renderStoryCoach();
    }
    showContextualTip(API ? API.state.sector : 0);
    API.showToast('💡 Step-by-Step Guide & Contextual Tips restored!');
  }

  window.NUGGIE_STORY = {
    isFreeMode,
    canUseFeature,
    getFeatureLockReason,
    canEnterSector,
    getSectorLockReason,
    getShopLockInfo,
    openModeSelector,
    openPrimaryPanel,
    toggleHardMode,
    toggleFreeNightmare,
    toggleReduceJumpscares,
    replayTips,
    saveProgress: saveAll,
    onPlayerShot: () => {
      if (isFreeMode() || storySave.chapter !== 1 || (storySave.tutStep || 0) !== 2) return;
      storySave.tutShots = (storySave.tutShots || 0) + 1;
      if (storySave.tutShots >= 3) {
        storySave.tutStep = 3;
        saveAll();
        horrorSfx('chapter', curSave().reduceJumpscares);
        API.showToast('🎉 Bootcamp Complete! Follow the glowing GOLD BEAM to defeat 5 Raiders!');
      }
      renderStoryCoach();
    },
    getSandboxFlags: () => isFreeMode() ? (freeSave.sandbox || {}) : {},
    getDamageMult: () => (!isFreeMode() && storySave.apexShard ? 1.3 : 1),
    getCoinMult: () => (curSave().hardMode ? 2.0 : 1.0) * (isNightmareActive() ? 1.35 : 1.0),
    getEnemyRateMult: () => {
      const tl = getThreatLevel();
      return (1 + Math.min(0.85, (tl - 1) * 0.05)) * (curSave().hardMode ? 1.25 : 1) * (storySave.cursedEliteSpeed ? 1.15 : 1);
    },
    getIncomingDmgMult: () => {
      const tl = getThreatLevel();
      return (1 + Math.min(1.1, (tl - 1) * 0.07)) * (curSave().hardMode ? 1.35 : 1);
    },
    onGoalPillClick: () => {
      if (isFreeMode()) { openFreeSandboxModal(); return; }
      const def = getChapterDef();
      if (API && API.state.sector !== def.sector) {
        if (def.goal.type === 'endlessWave') startEndlessMode();
        else API.buildSectorSafely(def.sector);
      } else {
        openStoryJournal();
      }
    },
    onVehicleEnter: (kind) => showContextualTip(kind),
    onEnemySpawn: (en) => {
      if (!en) return;
      const tl = getThreatLevel();
      const hpMul = (1 + (tl - 1) * 0.14) * (curSave().hardMode ? 1.6 : 1) * (isNightmareActive() ? 1.2 : 1);
      en.hp = Math.round(en.hp * hpMul);
      en.maxHp = en.hp;
      if (!en.isBoss) {
        const eliteChance = Math.min(0.45, 0.05 + tl * 0.028 + (storySave.extraEliteNext ? 0.25 : 0));
        if (Math.random() < eliteChance) promoteElite(en, 1.45);
      }
    },
    onEnemyKill: (en) => {
      if (!en) return;
      if (en.__isCrispBoss) {
        advanceStoryGoal('crispBoss', {});
      }
      if (en.isBoss && API.state.sector === 1 && !ENDLESS.active && !BOSS_ARENA.active) {
        window.NUGGIE_STORY.onSectorClear(1, {});
      }
      if (en.isBoss && API.state.sector === 5) {
        window.NUGGIE_STORY.onSectorClear(5, {});
      }
      if (!isFreeMode()) {
        const def = getChapterDef();
        if (def.goal.type === 'kills' && (def.sector === API.state.sector || def.sector === 0)) {
          advanceStoryGoal('kills', { delta: 1 });
        }
      }
      // Custom Boss Arena completion check
      if (BOSS_ARENA.active && BOSS_ARENA.targets.length && BOSS_ARENA.targets.every(t => t.hp <= 0)) {
        const sec = (performance.now() - BOSS_ARENA.startTime) / 1000;
        const prev = freeSave.bossTimes[BOSS_ARENA.id];
        if (!prev || sec < prev) freeSave.bossTimes[BOSS_ARENA.id] = sec;
        BOSS_ARENA.active = false;
        saveAll();
        API.showToast(`🏆 BOSS ARENA CLEARED in ${sec.toFixed(1)}s! ${(!prev || sec < prev) ? '🏅 NEW RECORD!' : ''}`);
        updateGoalPill();
      }
    },
    onSectorEnter: (idx) => {
      sectorDeathsThisRun = 0;
      waypointBeam = null;
      groundArrows = [];
      applyNightmareAtmosphere(idx);
      if (idx === 0) spawnHubSurvivors();
      renderMapsDrawer();
      updateGoalPill();
      updateModeButtons();
      renderStoryCoach();
      showContextualTip(idx);

      if (!isFreeMode()) {
        const def = getChapterDef();
        if (def.sector === idx) {
          if (def.mimicText) setTimeout(() => triggerFakeAllyRadio(def.mimicText), 3200);
          if (def.scareOnStart) setTimeout(() => triggerJumpscareFlash('THE REFLECTION FOUND YOU'), 4500);
          if (def.goal.type === 'crispBoss' && idx === 1) {
            setTimeout(() => {
              API.clearAllEnemies();
              const boss = API.spawnEnemy(0, -16, 'MR. CRISP UNMASKED', true, '🃏 MR. CRISP UNMASKED', 'pyro', 'crisp');
              if (boss) { boss.hp = 9500; boss.maxHp = 9500; boss.__isCrispBoss = true; }
              triggerHudHijack('🃏 WELCOME TO BACKSTAGE.JS!');
            }, 400);
          }
        }
        if (storySave.darkBossNext && [1, 5, 7, 8, 9, 10, 11].includes(idx)) {
          storySave.darkBossNext = false;
          darknessTimer = 15;
          API.showToast('🃏 Mr. Crisp cut the lights for 15 seconds!');
          saveAll();
        }
        if (storySave.extraEliteNext) {
          storySave.extraEliteNext = false;
          saveAll();
        }
      }
    },
    onSectorClear: (idx, info) => {
      // Save minigame PBs
      const pbs = curSave().minigamePBs || (curSave().minigamePBs = {});
      if (idx === 2 && info?.rank) { if (!pbs.raceBestRank || info.rank < pbs.raceBestRank) pbs.raceBestRank = info.rank; }
      if (idx === 3) { pbs.swampClears = (pbs.swampClears || 0) + 1; }

      // Compute 3-Star Mastery
      let stars = 1;
      const clean = sectorDeathsThisRun === 0;
      if (idx === 2 && info?.rank === 1) stars = 2;
      else if (idx === 6 && (info?.time || 999) <= 45) stars = 2;
      else if (clean) stars = 2;
      if (curSave().hardMode && clean) stars = 3;
      awardSectorStars(idx, stars);

      // Advance Story Chapter if matching
      if (idx === 2) advanceStoryGoal('raceTop2', info);
      else advanceStoryGoal('sectorClear', { sector: idx });
    },
    onFifaGoal: (you) => {
      const pbs = curSave().minigamePBs || (curSave().minigamePBs = {});
      if (you > (pbs.fifaBestGoals || 0)) pbs.fifaBestGoals = you;
      if (you >= 2) awardSectorStars(4, curSave().hardMode ? 3 : (you >= 3 ? 2 : 1));
      advanceStoryGoal('fifaGoals', { delta: 1 });
      saveAll();
    },
    onChestOpen: () => advanceStoryGoal('chests', { delta: 1 }),
    onClueFound: (total) => advanceStoryGoal('clues', { total }),
    onTurretBuilt: () => advanceStoryGoal('turret', { delta: 1 }),
    onShipSunk: () => advanceStoryGoal('ships', { delta: 1 }),
    onPlayerDeath: () => {
      sectorDeathsThisRun++;
      if (!isFreeMode()) {
        storySave.deaths = (storySave.deaths || 0) + 1;
        saveAll();
        if (storySave.deaths % 3 === 0) {
          setTimeout(() => triggerHudHijack(`🃏 MR. CRISP: DEATH #${storySave.deaths}! TRY HARDER!`), 900);
        }
      }
      if (ENDLESS.active) {
        API.showToast(`💀 Endless Run Ended at Wave ${ENDLESS.wave}! Best: Wave ${curSave().bestWave || 0}`);
        ENDLESS.active = false;
        updateGoalPill();
      }
    },
    onTick: (dt, t) => {
      if (!API) return;
      // Instant Cooldown sandbox flag
      if (isFreeMode() && freeSave.sandbox.instCd) API.resetCooldowns();

      // Interactive 3-Step Newcomer Bootcamp & Live 3D Waypoint Beam + Direction Coach
      if (!isFreeMode() && activeMode === 'story') {
        const pp = API.player.root.position;
        if (storySave.chapter === 1 && (storySave.tutStep || 0) < 3) {
          if (storySave.tutStep === 0) {
            if (lastTutPos) {
              const stepD = Math.hypot(pp.x - lastTutPos.x, pp.z - lastTutPos.z);
              if (stepD < 10) storySave.tutDist = (storySave.tutDist || 0) + stepD;
              if (storySave.tutDist >= 6) {
                storySave.tutStep = 1;
                lastTutYaw = API.camYaw;
                horrorSfx('chapter', curSave().reduceJumpscares);
                API.showToast('✅ Great movement! Step 2: Look around!');
                renderStoryCoach();
              }
            }
            lastTutPos = { x: pp.x, z: pp.z };
          } else if (storySave.tutStep === 1) {
            if (lastTutYaw !== null) {
              let dy = Math.abs((API.camYaw || 0) - lastTutYaw);
              if (dy > Math.PI) dy = Math.PI * 2 - dy;
              if (dy < 1.5) storySave.tutYawAcc = (storySave.tutYawAcc || 0) + dy;
              if (storySave.tutYawAcc >= 0.65) {
                storySave.tutStep = 2;
                horrorSfx('chapter', curSave().reduceJumpscares);
                API.showToast('✅ Awesome! Step 3: Fire 3 shots with your Blaster!');
                renderStoryCoach();
              }
            }
            lastTutYaw = API.camYaw;
          }
        }
        updateWaypointBeam(dt, t);
        coachUiAcc += dt;
        if (coachUiAcc > 0.25) {
          coachUiAcc = 0;
          renderStoryCoach();
          updateModeButtons();
        }
      }

      // Darkness curse overlay
      const darkEl = document.getElementById('darkness-curse');
      if (darknessTimer > 0) {
        darknessTimer = Math.max(0, darknessTimer - dt);
        const ov = darkEl || ensureOverlay('darkness-curse', '');
        ov.style.display = darknessTimer > 0 ? 'block' : 'none';
      } else if (darkEl) darkEl.style.display = 'none';

      // HUD Hijack & Tab Title restoration
      if (hudHijackTimer > 0) {
        hudHijackTimer -= dt;
        if (hudHijackTimer <= 0) {
          const hj = document.getElementById('hud-hijack-flash');
          if (hj) hj.className = '';
        }
      }
      if (tabGlitchTimer > 0) {
        tabGlitchTimer -= dt;
        if (tabGlitchTimer <= 0) document.title = ORIG_TITLE;
      }

      // Walk-up Camp Survivor Interaction & Unique Character Feel Animation in Hub
      if (API.state.sector === 0 && survivorMeshes.length) {
        const px = API.player.root.position.x, pz = API.player.root.position.z;
        survivorMeshes.forEach((s, idx) => {
          if (s.npc && window.NUGGIE_CHARACTERS) window.NUGGIE_CHARACTERS.animateFeel(s.npc, dt, t + idx * 1.1);
          if (s.talkedCd > 0) s.talkedCd -= dt;
          if (s.talkedCd <= 0 && Math.hypot(px - s.x, pz - s.z) < 2.5) {
            s.talkedCd = 14;
            const c = CAST[s.id];
            const actIdx = Math.min(c.lines.length - 1, Math.floor(((storySave.chapter || 1) - 1) / 8));
            showDialogueCard({ who: s.id, text: c.lines[actIdx] }, `${c.role} • Central Camp Hub`);
          }
        });
      }

      // Endless Wave Survival loop
      if (ENDLESS.active && API.state.sector === 1) {
        const alive = API.enemies.filter(e => e.hp > 0).length;
        if (alive === 0) {
          ENDLESS.betweenTimer -= dt;
          if (ENDLESS.betweenTimer <= 0) {
            if (ENDLESS.wave > 0) {
              const sv = curSave();
              if (ENDLESS.wave > (sv.bestWave || 0)) sv.bestWave = ENDLESS.wave;
              const payout = 450 + ENDLESS.wave * 220;
              API.state.coins += payout;
              API.state.hp = API.state.maxHp;
              if (ENDLESS.wave % 3 === 0) API.addUpgradeStars(2);
              saveAll();
              advanceStoryGoal('endlessWave', { wave: ENDLESS.wave });
              API.showToast(`✅ Wave ${ENDLESS.wave} Cleared! Full Heal + 🪙 ${payout.toLocaleString()}`);
            }
            ENDLESS.wave++;
            ENDLESS.betweenTimer = 2.6;
            spawnEndlessWave(ENDLESS.wave);
          }
        }
      }

      // Mind-Bending Boss Tricks & Reflection Stalker during Story Mode Acts III–VIII!
      if (!isFreeMode() && storySave.chapter >= 12) {
        trickTimer -= dt;
        const bossAlive = API.enemies.some(e => e.isBoss && e.hp > 0);
        if (bossAlive && trickTimer <= 0) {
          trickTimer = 14 + Math.random() * 10;
          const tricks = [
            () => triggerHudHijack('⚠️ SYSTEM ERROR: HP = 0'),
            () => triggerHudHijack('⚠️ BEHIND YOU'),
            () => triggerFakeAllyRadio('SC0UT P4NK0: Stop shooting! That\'s ME!'),
            () => triggerFakeAllyRadio('L4NT3RN P1P: Look up... the ceiling is moving...'),
            () => { darknessTimer = 2.6; horrorSfx('sting', curSave().reduceJumpscares); }
          ];
          tricks[Math.floor(Math.random() * tricks.length)]();
        }
        // Subtle heartbeat when Nightmare active and boss alive
        if (bossAlive && nightmareActive) {
          heartbeatTimer -= dt;
          if (heartbeatTimer <= 0) { heartbeatTimer = 3.2; horrorSfx('heartbeat', curSave().reduceJumpscares); }
        }
        // Living Reflection Stalker silhouette sighting in Acts II–IV
        if (storySave.chapter >= 7 && storySave.chapter <= 19 && API.state.sector !== 11) {
          stalkerTimer -= dt;
          if (stalkerTimer <= 0 && !stalkerMesh) {
            stalkerTimer = 42 + Math.random() * 25;
            const ang = Math.random() * Math.PI * 2;
            const sx = API.player.root.position.x + Math.cos(ang) * 26;
            const sz = API.player.root.position.z + Math.sin(ang) * 26;
            const st = window.NUGGIE_CHARACTERS && CAST.reflection
              ? window.NUGGIE_CHARACTERS.build(API.THREE, CAST.reflection, { isEnemy: true })
              : API.createNuggieCharacter(API.NUGGIE_SKINS[4], true, 1.08);
            st.root.position.set(sx, API.getTerrainHeight(sx, sz), sz);
            st.root.rotation.y = Math.atan2(API.player.root.position.x - sx, API.player.root.position.z - sz);
            API.levelGroup.add(st.root);
            stalkerMesh = st.root;
            stalkerMesh.__char = st;
            stalkerLife = 4.2;
            horrorSfx('heartbeat', curSave().reduceJumpscares);
            API.showToast('🪞 A motionless silhouette wearing your face watches from afar…');
          }
          if (stalkerMesh) {
            if (stalkerMesh.__char && window.NUGGIE_CHARACTERS) window.NUGGIE_CHARACTERS.animateFeel(stalkerMesh.__char, dt, t);
            stalkerLife -= dt;
            if (stalkerLife <= 0 || stalkerMesh.position.distanceTo(API.player.root.position) < 9) {
              if (stalkerMesh.position.distanceTo(API.player.root.position) < 9) triggerJumpscareFlash('YOU SAW ME');
              API.levelGroup.remove(stalkerMesh);
              stalkerMesh = null;
            }
          }
        }
      }
    }
  };

  // ---------------- BOOTSTRAP WHEN GAME API READY ----------------
  function bootStoryEngine() {
    API = window.NUGGIE_API;
    if (!API) return;
    if (!activeMode) {
      // Wait for studio intro to end, then show Mode Selector!
      const showPicker = () => setTimeout(() => { if (!activeMode) openModeSelector(); }, 250);
      if (window.__studioIntroEnded) showPicker();
      else window.addEventListener('studio-intro-ended', showPicker, { once: true });
      // Default HUD preview while intro runs
      activeMode = '';
      renderMapsDrawer();
      updateGoalPill();
      updateModeButtons();
    } else {
      applySaveToGame();
    }
    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        ['story-journal-modal', 'free-sandbox-modal', 'story-dialogue-modal', 'story-ending-modal'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.classList.remove('open');
        });
      }
    });
  }

  if (window.NUGGIE_API) bootStoryEngine();
  else window.addEventListener('nuggie-api-ready', bootStoryEngine, { once: true });
})();
