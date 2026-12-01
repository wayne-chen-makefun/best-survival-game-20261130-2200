// entities.js — the ranger and the wolves.
// The player gathers, builds and swings an axe; wolves hunt the player
// at night and are the game's threat. Both are plain state + step().

import { CFG } from './config.js';

export class Player {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.radius = CFG.playerRadius;
    this.hp = CFG.playerMaxHp;
    this.hunger = CFG.playerMaxHunger;
    this.wood = 0;
    this.berries = 0;
    this.facing = -Math.PI / 2; // starts looking up the valley
    this.swingT = 0; // seconds left of the current swing animation
    this.swingCooldown = 0;
    this.hurtT = 0; // brief red flash after taking a bite
    this.walkPhase = 0;
    this.moving = false;
    this.kills = 0;
  }

  get alive() {
    return this.hp > 0;
  }

  move(vx, vy, dt, world) {
    if (vx === 0 && vy === 0) {
      this.moving = false;
      return;
    }
    this.moving = true;
    this.facing = Math.atan2(vy, vx);
    this.walkPhase += dt * 11;
    this.x += vx * CFG.playerSpeed * dt;
    this.y += vy * CFG.playerSpeed * dt;
    world.resolveCollision(this, this.radius);
  }

  step(dt) {
    if (this.swingCooldown > 0) this.swingCooldown -= dt;
    if (this.swingT > 0) this.swingT -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    this.hunger = Math.max(0, this.hunger - CFG.hungerDrainPerSec * dt);
    if (this.hunger <= 0) this.hp = Math.max(0, this.hp - CFG.starveDps * dt);
  }

  canSwing() {
    return this.swingCooldown <= 0;
  }

  swing() {
    this.swingCooldown = CFG.swingCooldown;
    this.swingT = 0.22;
  }

  // Axe tip position at the middle of the swing, for hit tests.
  axeTip() {
    const reach = CFG.swingRange;
    return { x: this.x + Math.cos(this.facing) * reach, y: this.y + Math.sin(this.facing) * reach };
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.hurtT = 0.35;
  }

  heal(amount) {
    this.hp = Math.min(CFG.playerMaxHp, this.hp + amount);
  }

  eatBerry() {
    if (this.berries <= 0) return false;
    this.berries -= 1;
    this.hunger = Math.min(CFG.playerMaxHunger, this.hunger + CFG.berryEatHunger);
    this.heal(CFG.berryEatHp);
    return true;
  }
}

let wolfId = 0;

export class Wolf {
  constructor(x, y, day) {
    this.id = wolfId++;
    this.x = x;
    this.y = y;
    this.radius = CFG.wolfRadius;
    this.maxHp = CFG.wolfHp + CFG.wolfHpPerDay * (day - 1);
    this.hp = this.maxHp;
    this.speed = CFG.wolfSpeed + CFG.wolfSpeedPerDay * (day - 1);
    this.biteCooldown = 0;
    this.hitT = 0; // white flash after being hit
    this.walkPhase = Math.random() * 6;
    this.separationX = 0;
    this.separationY = 0;
  }

  get alive() {
    return this.hp > 0;
  }

  step(dt, player, wolves, world) {
    if (this.biteCooldown > 0) this.biteCooldown -= dt;
    if (this.hitT > 0) this.hitT -= dt;
    this.walkPhase += dt * 9;

    // Chase the player, pushed apart from other wolves so they don't stack.
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    let mx = dx / d;
    let my = dy / d;
    mx += this.separationX;
    my += this.separationY;
    const m = Math.hypot(mx, my) || 1;
    this.x += (mx / m) * this.speed * dt;
    this.y += (my / m) * this.speed * dt;
    this.x = Math.max(20, Math.min(CFG.worldW - 20, this.x));
    this.y = Math.max(20, Math.min(CFG.worldH - 20, this.y));

    // Bite when close enough.
    if (d <= CFG.wolfAttackRange + player.radius && this.biteCooldown <= 0) {
      this.biteCooldown = CFG.wolfBiteCooldown;
      return { bite: true, damage: CFG.wolfBiteDamage };
    }
    return { bite: false, damage: 0 };
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.hitT = 0.18;
  }
}

// Spread wolves apart: each wolf gets a push vector away from its neighbours,
// and overlapping pairs are pushed apart positionally so a pack rings the
// player instead of stacking into one blob.
export function separateWolves(wolves) {
  for (const w of wolves) {
    w.separationX = 0;
    w.separationY = 0;
  }
  for (let i = 0; i < wolves.length; i++) {
    for (let j = i + 1; j < wolves.length; j++) {
      const a = wolves[i];
      const b = wolves[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.radius + b.radius + 6;
      if (d > 0.001 && d < min) {
        const push = (min - d) / min;
        const nx = dx / d;
        const ny = dy / d;
        a.separationX -= nx * push * 2.2;
        a.separationY -= ny * push * 2.2;
        b.separationX += nx * push * 2.2;
        b.separationY += ny * push * 2.2;
        // Positional de-overlap: half the overlap each way.
        const shift = (min - d) / 2;
        a.x -= nx * shift;
        a.y -= ny * shift;
        b.x += nx * shift;
        b.y += ny * shift;
      }
    }
  }
}
