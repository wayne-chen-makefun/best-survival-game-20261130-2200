// game.js — Pinehollow's rules: title → playing → game over, the day/night
// cycle, night wolf waves, gathering, building, hunger and the score.
// The renderer reads this state; main.js owns the loop and the keys.

import { CFG, PHASES, DAY_TOTAL } from './config.js';
import { World } from './world.js';
import { Player, Wolf, separateWolves } from './entities.js';

export class Game {
  constructor(seed = 1) {
    this.seed = seed;
    this.world = new World(seed);
    this.player = new Player(this.world.spawn.x, this.world.spawn.y);
    this.wolves = [];
    this.particles = []; // {x, y, vx, vy, life, maxLife, size, color}
    this.floaters = []; // {x, y, life, text, color} — floating "+2 wood" labels
    this.phase = 'title'; // 'title' | 'playing' | 'over'
    this.day = 1;
    this.phaseIndex = 0; // index into PHASES
    this.phaseT = 0; // seconds into the current phase
    this.nightSpawned = 0; // wolves spawned so far this night
    this.nightToSpawn = 0;
    this.spawnT = 0;
    this.kills = 0;
    this.woodGathered = 0;
    this.berriesGathered = 0;
    this.timePlayed = 0;
    this.causeOfDeath = '';
    this.banner = ''; // centre-screen announcement
    this.bannerT = 0;
    this.shake = 0;
    this.crackleAcc = 0;
    this.events = []; // plain log the tests and the UI can read
  }

  get phaseName() {
    return PHASES[this.phaseIndex].name;
  }

  get isNight() {
    return this.phaseName === 'night' || this.phaseName === 'dusk';
  }

  // 0 = high noon, 1 = deep night. Drives the renderer's darkness.
  darkness() {
    const t = this.phaseT / PHASES[this.phaseIndex].length;
    switch (this.phaseName) {
      case 'day':
        return 0;
      case 'dusk':
        return t * 0.85;
      case 'night':
        return 0.85;
      case 'dawn':
        return 0.85 * (1 - t);
      default:
        return 0;
    }
  }

  get score() {
    return (this.day - 1) * CFG.scorePerDay + this.kills * CFG.scorePerKill;
  }

  log(event) {
    this.events.push(event);
  }

  start() {
    this.phase = 'playing';
    this.phaseIndex = 0;
    this.phaseT = 0;
    this.day = 1;
    this.showBanner('Day 1 — gather wood and berries before dark');
    this.log('start');
  }

  restart() {
    const fresh = new Game(this.seed);
    Object.assign(this, fresh);
    this.phase = 'playing';
    this.phaseIndex = 0;
    this.phaseT = 0;
    this.day = 1;
    this.showBanner('Day 1 — gather wood and berries before dark');
    this.log('restart');
  }

  showBanner(text) {
    this.banner = text;
    this.bannerT = 3.2;
  }

  addParticles(x, y, count, color, speed = 90) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 30,
        life: 0.5 + Math.random() * 0.4,
        maxLife: 0.9,
        size: 2 + Math.random() * 3,
        color,
      });
    }
  }

  addFloater(x, y, text, color = '#ffe9a8') {
    this.floaters.push({ x, y, life: 1.1, text, color });
  }

  // ---- actions ----------------------------------------------------------

  trySwing(audio) {
    const p = this.player;
    if (!p.canSwing()) return;
    p.swing();
    audio.swing();
    const tip = p.axeTip();
    let hitSomething = false;

    // Chop the nearest tree inside the swing arc.
    let bestTree = null;
    let bestD = Infinity;
    for (const t of this.world.trees) {
      const d = Math.hypot(t.x - p.x, t.y - p.y);
      if (d > CFG.swingRange + 26) continue;
      const ang = Math.atan2(t.y - p.y, t.x - p.x);
      let diff = Math.abs(ang - p.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > CFG.swingArc / 2 + 0.5) continue;
      if (d < bestD) {
        bestD = d;
        bestTree = t;
      }
    }
    if (bestTree) {
      hitSomething = true;
      bestTree.hp -= 1;
      p.wood += CFG.chopWoodPerHit;
      this.woodGathered += CFG.chopWoodPerHit;
      this.addParticles(bestTree.x, bestTree.y - 20, 8, '#c98f4a', 120);
      this.addFloater(bestTree.x, bestTree.y - 46, `+${CFG.chopWoodPerHit} wood`, '#ffd27a');
      audio.chop();
      if (bestTree.hp <= 0) {
        p.wood += CFG.treeFallBonusWood;
        this.woodGathered += CFG.treeFallBonusWood;
        this.addParticles(bestTree.x, bestTree.y - 10, 18, '#7fae5a', 150);
        this.addFloater(bestTree.x, bestTree.y - 70, `tree down +${CFG.treeFallBonusWood}`, '#b8e986');
        audio.treeFall();
        this.world.trees.splice(this.world.trees.indexOf(bestTree), 1);
      }
    }

    // Pick berries from the nearest bush inside the swing arc.
    if (!bestTree) {
      let bestBush = null;
      let bestBd = Infinity;
      for (const b of this.world.bushes) {
        if (b.berries <= 0) continue;
        const d = Math.hypot(b.x - p.x, b.y - p.y);
        if (d > CFG.swingRange + 22) continue;
        if (d < bestBd) {
          bestBd = d;
          bestBush = b;
        }
      }
      if (bestBush) {
        hitSomething = true;
        bestBush.berries -= 1;
        bestBush.regrow = 0;
        p.berries += 1;
        this.berriesGathered += 1;
        this.addParticles(bestBush.x, bestBush.y - 8, 6, '#e5484d', 80);
        this.addFloater(bestBush.x, bestBush.y - 30, '+1 berry', '#ff8f94');
        audio.pickup();
      }
    }

    // Hit every wolf inside the swing arc.
    for (const w of [...this.wolves]) {
      const d = Math.hypot(w.x - p.x, w.y - p.y);
      if (d > CFG.swingRange + w.radius) continue;
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(ang - p.facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > CFG.swingArc / 2 + 0.6) continue;
      hitSomething = true;
      w.takeDamage(CFG.swingDamage);
      this.addParticles(w.x, w.y, 7, '#ff5a4d', 140);
      audio.wolfHit();
      if (!w.alive) this.killWolf(w, audio);
    }

    if (!hitSomething) this.shake = Math.max(this.shake, 0.06);
  }

  killWolf(w, audio) {
    this.wolves.splice(this.wolves.indexOf(w), 1);
    this.kills += 1;
    this.player.kills += 1;
    this.addParticles(w.x, w.y, 16, '#9aa3b2', 160);
    this.addFloater(w.x, w.y - 24, `+${CFG.scorePerKill} pts`, '#ffe9a8');
    audio.wolfDie();
    if (Math.random() < CFG.berryDropChance) {
      this.player.berries += 1;
      this.addFloater(w.x, w.y - 44, '+1 berry', '#ff8f94');
    }
    this.log('kill');
  }

  tryBuildCampfire(audio) {
    const p = this.player;
    if (p.wood < CFG.campfireWoodCost) {
      audio.denied();
      this.showBanner(`Need ${CFG.campfireWoodCost} wood for a campfire (you have ${p.wood})`);
      return false;
    }
    const fx = p.x + Math.cos(p.facing) * 52;
    const fy = p.y + Math.sin(p.facing) * 52;
    if (!this.world.addCampfire(fx, fy)) {
      audio.denied();
      this.showBanner('No room for more campfires');
      return false;
    }
    p.wood -= CFG.campfireWoodCost;
    this.addParticles(fx, fy, 14, '#ff9a3d', 110);
    audio.build();
    this.log('campfire');
    return true;
  }

  tryBuildTrap(audio) {
    const p = this.player;
    if (p.wood < CFG.trapWoodCost) {
      audio.denied();
      this.showBanner(`Need ${CFG.trapWoodCost} wood for a spike trap (you have ${p.wood})`);
      return false;
    }
    const fx = p.x + Math.cos(p.facing) * 48;
    const fy = p.y + Math.sin(p.facing) * 48;
    if (!this.world.addTrap(fx, fy)) {
      audio.denied();
      this.showBanner('No room for more traps');
      return false;
    }
    p.wood -= CFG.trapWoodCost;
    audio.build();
    this.log('trap');
    return true;
  }

  // ---- night waves ------------------------------------------------------

  beginNight(audio) {
    this.nightToSpawn = Math.min(CFG.wolfBaseCount + (this.day - 1) * 2, CFG.wolfMaxCount);
    this.nightSpawned = 0;
    this.spawnT = 0;
    this.showBanner(`Night ${this.day} — ${this.nightToSpawn} wolves are coming`);
    audio.nightDrone();
    audio.howl();
    this.log('night');
  }

  spawnWolf() {
    const p = this.player;
    // Spawn just outside the camera view so wolves walk in, never pop in.
    // The world edge can clamp a spawn point close to the player, so try
    // several angles and keep the first that stays far away.
    let best = null;
    let bestD = -1;
    for (let attempt = 0; attempt < 6; attempt++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 760 + Math.random() * 160;
      const x = Math.max(30, Math.min(CFG.worldW - 30, p.x + Math.cos(angle) * dist));
      const y = Math.max(30, Math.min(CFG.worldH - 30, p.y + Math.sin(angle) * dist));
      const d = Math.hypot(x - p.x, y - p.y);
      if (d >= 500) {
        best = { x, y };
        break;
      }
      if (d > bestD) {
        bestD = d;
        best = { x, y };
      }
    }
    this.wolves.push(new Wolf(best.x, best.y, this.day));
    this.nightSpawned += 1;
  }

  // ---- per-frame update -------------------------------------------------

  update(dt, input, audio) {
    if (this.phase !== 'playing') return;
    this.timePlayed += dt;
    if (this.bannerT > 0) this.bannerT -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);

    // Day / night clock.
    this.phaseT += dt;
    const phaseLen = PHASES[this.phaseIndex].length;
    if (this.phaseT >= phaseLen) {
      this.phaseT = 0;
      this.phaseIndex = (this.phaseIndex + 1) % PHASES.length;
      const next = this.phaseName;
      if (next === 'night') this.beginNight(audio);
      if (next === 'dawn') {
        this.day += 1;
        this.showBanner(`Day ${this.day} — the sun is up. Gather and rebuild.`);
        audio.dayChime();
        this.log('dawn');
      }
      if (next === 'day' && this.phaseIndex === 0) {
        // dawn already announced the new day; nothing extra here.
      }
    }

    // Spawn the night's wolves one at a time.
    if (this.phaseName === 'night' && this.nightSpawned < this.nightToSpawn) {
      this.spawnT += dt;
      if (this.spawnT >= 1.1) {
        this.spawnT = 0;
        this.spawnWolf();
      }
    }

    // Movement.
    const mv = input.moveVector();
    this.player.move(mv.x, mv.y, dt, this.world);
    this.player.step(dt);

    // Actions.
    if (input.wasPressed('Space')) this.trySwing(audio);
    if (input.wasPressed('KeyE')) {
      if (this.player.eatBerry()) {
        audio.eat();
        this.addFloater(this.player.x, this.player.y - 34, 'ate a berry', '#b8e986');
      } else {
        audio.denied();
        this.showBanner('No berries — swing at a berry bush to pick some');
      }
    }
    if (input.wasPressed('Digit1')) this.tryBuildCampfire(audio);
    if (input.wasPressed('Digit2')) this.tryBuildTrap(audio);

    // Campfire: hurts wolves, heals the player nearby, crackles.
    for (const f of this.world.campfires) {
      for (const w of [...this.wolves]) {
        const d = Math.hypot(w.x - f.x, w.y - f.y);
        if (d < CFG.campfireDamageRadius) {
          w.takeDamage(CFG.campfireDps * dt);
          if (Math.random() < dt * 8) this.addParticles(w.x, w.y - 8, 1, '#ff9a3d', 60);
          if (!w.alive) this.killWolf(w, audio);
        }
      }
      const pd = Math.hypot(this.player.x - f.x, this.player.y - f.y);
      if (pd < CFG.campfireHealRadius) this.player.heal(CFG.campfireHealPerSec * dt);
      if (f.crackleT >= 1) {
        f.crackleT = 0;
        audio.crackle();
      }
    }

    // Spike traps: a wolf that steps on one takes damage and breaks it.
    for (const t of [...this.world.traps]) {
      for (const w of [...this.wolves]) {
        if (Math.hypot(w.x - t.x, w.y - t.y) < CFG.trapRadius + w.radius * 0.5) {
          w.takeDamage(CFG.trapDamage);
          this.addParticles(t.x, t.y, 10, '#d8d8d8', 130);
          audio.wolfHit();
          this.world.traps.splice(this.world.traps.indexOf(t), 1);
          if (!w.alive) this.killWolf(w, audio);
          break;
        }
      }
    }

    // Wolves hunt.
    separateWolves(this.wolves);
    for (const w of [...this.wolves]) {
      const result = w.step(dt, this.player, this.wolves, this.world);
      if (result.bite) {
        this.player.takeDamage(result.damage);
        this.shake = 0.25;
        audio.hurt();
        this.addParticles(this.player.x, this.player.y, 8, '#ff5a4d', 120);
        this.log('bite');
      }
    }

    this.world.update(dt);

    // Particles and floaters.
    for (const pt of [...this.particles]) {
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 160 * dt;
      if (pt.life <= 0) this.particles.splice(this.particles.indexOf(pt), 1);
    }
    for (const fl of [...this.floaters]) {
      fl.life -= dt;
      fl.y -= 34 * dt;
      if (fl.life <= 0) this.floaters.splice(this.floaters.indexOf(fl), 1);
    }

    // Death: starved or mauled.
    if (!this.player.alive) {
      this.phase = 'over';
      this.causeOfDeath = this.player.hunger <= 0
        ? 'Starved in the valley'
        : 'Mauled by wolves in the dark';
      audio.gameOver();
      this.log('gameover');
    }
  }
}
