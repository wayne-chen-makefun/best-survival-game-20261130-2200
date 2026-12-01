// config.js — Pinehollow tuning numbers and world constants.
// Every number the game balances on lives here so a playtest can retune
// the survival curve without touching the rules in game.js.

export const CFG = {
  // Canvas / world
  viewW: 1280,
  viewH: 720,
  worldW: 2400,
  worldH: 1600,

  // Player
  playerRadius: 18,
  playerSpeed: 235, // px per second
  playerMaxHp: 100,
  playerMaxHunger: 100,
  hungerDrainPerSec: 0.62, // ~160 s from full to empty
  starveDps: 3, // hp lost per second while hunger is 0
  swingCooldown: 0.34, // seconds between axe swings
  swingRange: 62, // reach of the axe from the player's centre
  swingArc: 1.9, // radians of the swing arc
  swingDamage: 12,
  chopWoodPerHit: 2,
  treeHits: 3,
  treeFallBonusWood: 2,
  berryEatHunger: 26,
  berryEatHp: 3,

  // Gathering
  treeCount: 64,
  bushCount: 26,
  rockCount: 30,
  bushBerries: 3,
  bushRegrowSec: 22,
  berryDropChance: 0.35, // a slain wolf drops a berry

  // Day / night — one full day is 90 s: 45 s day, 5 s dusk, 35 s night, 5 s dawn
  dayLength: 45,
  duskLength: 5,
  nightLength: 35,
  dawnLength: 5,

  // Wolves
  wolfBaseCount: 2, // +2 per day survived, capped
  wolfMaxCount: 12,
  wolfHp: 30,
  wolfHpPerDay: 6,
  wolfSpeed: 128,
  wolfSpeedPerDay: 6,
  wolfRadius: 16,
  wolfBiteDamage: 8,
  wolfBiteCooldown: 1.0,
  wolfAttackRange: 34,
  wolfSpawnMargin: 120, // spawn this far outside the camera view

  // Building
  campfireWoodCost: 8,
  campfireLightRadius: 300,
  campfireDamageRadius: 150,
  campfireDps: 12,
  campfireHealRadius: 190,
  campfireHealPerSec: 2,
  maxCampfires: 5,
  trapWoodCost: 4,
  trapRadius: 26,
  trapDamage: 26,
  maxTraps: 8,

  // Scoring
  scorePerDay: 100,
  scorePerKill: 15,
};

// Phases of one day, in order, with their lengths in seconds.
export const PHASES = [
  { name: 'day', length: CFG.dayLength },
  { name: 'dusk', length: CFG.duskLength },
  { name: 'night', length: CFG.nightLength },
  { name: 'dawn', length: CFG.dawnLength },
];

export const DAY_TOTAL = PHASES.reduce((s, p) => s + p.length, 0);
