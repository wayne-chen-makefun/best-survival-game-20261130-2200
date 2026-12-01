// world.js — the Pinehollow valley: seeded generation of trees, berry
// bushes and rocks, plus the campfires and spike traps the player builds.
// A mulberry32 generator keeps a screenshot seed reproducible.

import { CFG } from './config.js';

// Deterministic PRNG: same seed, same valley.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function farFromSpawn(rng, x, y, cx, cy, minDist) {
  return Math.hypot(x - cx, y - cy) >= minDist;
}

export class World {
  constructor(seed) {
    this.seed = seed;
    const rng = mulberry32(seed);
    this.spawn = { x: CFG.worldW / 2, y: CFG.worldH / 2 };
    const margin = 70;

    // Speckled ground: precomputed dots so the grass never shimmers.
    this.groundDots = [];
    for (let i = 0; i < 900; i++) {
      this.groundDots.push({
        x: margin + rng() * (CFG.worldW - margin * 2),
        y: margin + rng() * (CFG.worldH - margin * 2),
        r: 1 + rng() * 2.4,
        shade: rng(),
      });
    }
    this.dirtPatches = [];
    for (let i = 0; i < 26; i++) {
      this.dirtPatches.push({
        x: margin + rng() * (CFG.worldW - margin * 2),
        y: margin + rng() * (CFG.worldH - margin * 2),
        rx: 26 + rng() * 60,
        ry: 18 + rng() * 40,
      });
    }

    this.trees = [];
    let guard = 0;
    while (this.trees.length < CFG.treeCount && guard++ < 4000) {
      const x = margin + rng() * (CFG.worldW - margin * 2);
      const y = margin + rng() * (CFG.worldH - margin * 2);
      if (!farFromSpawn(rng, x, y, this.spawn.x, this.spawn.y, 150)) continue;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 74)) continue;
      this.trees.push({ x, y, hp: CFG.treeHits, maxHp: CFG.treeHits, size: 0.85 + rng() * 0.4, sway: rng() * Math.PI * 2 });
    }

    this.bushes = [];
    guard = 0;
    while (this.bushes.length < CFG.bushCount && guard++ < 4000) {
      const x = margin + rng() * (CFG.worldW - margin * 2);
      const y = margin + rng() * (CFG.worldH - margin * 2);
      if (!farFromSpawn(rng, x, y, this.spawn.x, this.spawn.y, 120)) continue;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 60)) continue;
      if (this.bushes.some((b) => Math.hypot(b.x - x, b.y - y) < 90)) continue;
      this.bushes.push({ x, y, berries: CFG.bushBerries, regrow: 0, size: 0.9 + rng() * 0.35 });
    }

    this.rocks = [];
    guard = 0;
    while (this.rocks.length < CFG.rockCount && guard++ < 4000) {
      const x = margin + rng() * (CFG.worldW - margin * 2);
      const y = margin + rng() * (CFG.worldH - margin * 2);
      if (!farFromSpawn(rng, x, y, this.spawn.x, this.spawn.y, 110)) continue;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < 55)) continue;
      this.rocks.push({ x, y, r: 12 + rng() * 14, shade: rng() });
    }

    this.campfires = []; // {x, y, flame (0..1 phase), crackleT}
    this.traps = []; // {x, y}
  }

  // Trees and rocks are solid: push a circle out of them.
  resolveCollision(p, radius) {
    for (const t of this.trees) {
      const dx = p.x - t.x;
      const dy = p.y - t.y;
      const d = Math.hypot(dx, dy);
      const min = radius + 13 * t.size;
      if (d > 0.001 && d < min) {
        p.x = t.x + (dx / d) * min;
        p.y = t.y + (dy / d) * min;
      }
    }
    for (const r of this.rocks) {
      const dx = p.x - r.x;
      const dy = p.y - r.y;
      const d = Math.hypot(dx, dy);
      const min = radius + r.r * 0.8;
      if (d > 0.001 && d < min) {
        p.x = r.x + (dx / d) * min;
        p.y = r.y + (dy / d) * min;
      }
    }
    p.x = Math.max(24, Math.min(CFG.worldW - 24, p.x));
    p.y = Math.max(24, Math.min(CFG.worldH - 24, p.y));
  }

  addCampfire(x, y) {
    if (this.campfires.length >= CFG.maxCampfires) return false;
    this.campfires.push({ x, y, flame: Math.random() * 10, crackleT: 0 });
    return true;
  }

  addTrap(x, y) {
    if (this.traps.length >= CFG.maxTraps) return false;
    this.traps.push({ x, y });
    return true;
  }

  // Berry regrowth ticks with real time.
  update(dt) {
    for (const b of this.bushes) {
      if (b.berries < CFG.bushBerries) {
        b.regrow += dt;
        if (b.regrow >= CFG.bushRegrowSec) {
          b.berries = CFG.bushBerries;
          b.regrow = 0;
        }
      }
    }
    for (const f of this.campfires) {
      f.flame += dt;
      f.crackleT += dt;
    }
  }
}
