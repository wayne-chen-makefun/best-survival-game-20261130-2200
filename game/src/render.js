// render.js — everything Pinehollow shows is drawn in code: the valley,
// its pines and fires, the ranger and the wolves, the night lighting and
// the HUD. No images, no fonts fetched from anywhere.

import { CFG, PHASES, DAY_TOTAL } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = CFG.viewW;
    this.lightCanvas.height = CFG.viewH;
    this.time = 0;
  }

  // Camera: keep the player centred, clamped to the world edges.
  cameraFor(game) {
    const p = game.player;
    const x = Math.max(0, Math.min(CFG.worldW - CFG.viewW, p.x - CFG.viewW / 2));
    const y = Math.max(0, Math.min(CFG.worldH - CFG.viewH, p.y - CFG.viewH / 2));
    return { x, y };
  }

  draw(game) {
    this.time += 1 / 60;
    const ctx = this.ctx;
    const cam = this.cameraFor(game);
    let sx = 0;
    let sy = 0;
    if (game.shake > 0) {
      sx = (Math.random() - 0.5) * game.shake * 40;
      sy = (Math.random() - 0.5) * game.shake * 40;
    }
    ctx.save();
    ctx.translate(-cam.x + sx, -cam.y + sy);

    this.drawGround(ctx, game, cam);
    this.drawWorldObjects(ctx, game);
    this.drawCampfires(ctx, game);
    this.drawTraps(ctx, game);
    this.drawPlayer(ctx, game);
    this.drawWolves(ctx, game);
    this.drawParticles(ctx, game);
    this.drawFloaters(ctx, game);

    ctx.restore();

    this.drawNight(ctx, game, cam);
    if (game.phase === 'playing' || game.phase === 'over') this.drawHUD(ctx, game);
    if (game.phase === 'title') this.drawTitle(ctx, game);
    if (game.phase === 'over') this.drawGameOver(ctx, game);
    if (game.bannerT > 0 && game.phase === 'playing') this.drawBanner(ctx, game);
  }

  drawGround(ctx, game, cam) {
    ctx.fillStyle = '#3d6b35';
    ctx.fillRect(cam.x - 20, cam.y - 20, CFG.viewW + 40, CFG.viewH + 40);
    // Dirt patches.
    for (const d of game.world.dirtPatches) {
      if (d.x + d.rx < cam.x || d.x - d.rx > cam.x + CFG.viewW) continue;
      if (d.y + d.ry < cam.y || d.y - d.ry > cam.y + CFG.viewH) continue;
      ctx.fillStyle = 'rgba(122, 94, 58, 0.35)';
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, d.rx, d.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Grass speckles.
    for (const g of game.world.groundDots) {
      if (g.x < cam.x || g.x > cam.x + CFG.viewW) continue;
      if (g.y < cam.y || g.y > cam.y + CFG.viewH) continue;
      ctx.fillStyle = g.shade < 0.5 ? 'rgba(46, 110, 44, 0.7)' : 'rgba(96, 150, 70, 0.7)';
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // World edge: a ring of dark pines marks the valley boundary.
    ctx.strokeStyle = '#2c5227';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, CFG.worldW - 26, CFG.worldH - 26);
  }

  drawWorldObjects(ctx, game) {
    // Berry bushes under the trees so the canopy never hides the food.
    for (const b of game.world.bushes) this.drawBush(ctx, b);
    for (const r of game.world.rocks) this.drawRock(ctx, r);
    // Trees sorted by y so nearer trunks overlap farther canopies.
    const trees = [...game.world.trees].sort((a, b) => a.y - b.y);
    for (const t of trees) this.drawTree(ctx, t, game.timePlayed);
  }

  drawTree(ctx, t, time) {
    const s = t.size;
    const sway = Math.sin(time * 0.9 + t.sway) * 0.02;
    ctx.save();
    ctx.translate(t.x, t.y);
    ctx.rotate(sway);
    ctx.scale(s, s);
    // Trunk.
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(-4, -6, 8, 16);
    // Three stacked pine tiers.
    const tiers = [
      { y: -58, w: 46, h: 34 },
      { y: -40, w: 58, h: 36 },
      { y: -20, w: 70, h: 38 },
    ];
    for (const tier of tiers) {
      ctx.fillStyle = '#2a5c2e';
      ctx.beginPath();
      ctx.moveTo(0, tier.y - tier.h / 2);
      ctx.lineTo(-tier.w / 2, tier.y + tier.h / 2);
      ctx.lineTo(tier.w / 2, tier.y + tier.h / 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(120, 190, 100, 0.5)';
      ctx.beginPath();
      ctx.moveTo(0, tier.y - tier.h / 2);
      ctx.lineTo(-tier.w / 4, tier.y + tier.h / 2);
      ctx.lineTo(0, tier.y + tier.h / 2 - 4);
      ctx.closePath();
      ctx.fill();
    }
    // Hit flash when freshly chopped.
    ctx.restore();
    if (t.hp < t.maxHp) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 * (t.maxHp - t.hp)})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 30 * s, 30 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBush(ctx, b) {
    const s = b.size;
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(b.x, b.y, 20 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3d8540';
    ctx.beginPath();
    ctx.arc(b.x - 8 * s, b.y - 4 * s, 12 * s, 0, Math.PI * 2);
    ctx.arc(b.x + 9 * s, b.y - 2 * s, 11 * s, 0, Math.PI * 2);
    ctx.fill();
    // Berries, one dot each, so the count is readable.
    for (let i = 0; i < b.berries; i++) {
      const a = (i / Math.max(1, CFG.bushBerries)) * Math.PI * 2 + 0.6;
      const bx = b.x + Math.cos(a) * 11 * s;
      const by = b.y - 4 * s + Math.sin(a) * 7 * s;
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.arc(bx, by, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9aa0';
      ctx.beginPath();
      ctx.arc(bx - 1.2, by - 1.2, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawRock(ctx, r) {
    ctx.fillStyle = r.shade < 0.5 ? '#8a8f96' : '#767b84';
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.72, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.ellipse(r.x - r.r * 0.25, r.y - r.r * 0.3, r.r * 0.45, r.r * 0.25, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  drawCampfires(ctx, game) {
    for (const f of game.world.campfires) {
      // Stone ring.
      ctx.fillStyle = '#7d7f85';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 14, 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Logs.
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(f.x - 12, f.y + 4);
      ctx.lineTo(f.x + 12, f.y - 2);
      ctx.moveTo(f.x - 12, f.y - 2);
      ctx.lineTo(f.x + 12, f.y + 4);
      ctx.stroke();
      // Flame: two flickering tongues.
      const fl = 1 + Math.sin(f.flame * 9) * 0.18 + Math.sin(f.flame * 23) * 0.08;
      ctx.fillStyle = '#ff7a1a';
      ctx.beginPath();
      ctx.moveTo(f.x - 10, f.y);
      ctx.quadraticCurveTo(f.x - 6, f.y - 26 * fl, f.x, f.y - 30 * fl);
      ctx.quadraticCurveTo(f.x + 6, f.y - 26 * fl, f.x + 10, f.y);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd23d';
      ctx.beginPath();
      ctx.moveTo(f.x - 6, f.y);
      ctx.quadraticCurveTo(f.x - 3, f.y - 16 * fl, f.x, f.y - 19 * fl);
      ctx.quadraticCurveTo(f.x + 3, f.y - 16 * fl, f.x + 6, f.y);
      ctx.closePath();
      ctx.fill();
      // Warm glow on the ground.
      const glow = ctx.createRadialGradient(f.x, f.y, 8, f.x, f.y, 90);
      glow.addColorStop(0, 'rgba(255, 170, 60, 0.28)');
      glow.addColorStop(1, 'rgba(255, 170, 60, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 90, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawTraps(ctx, game) {
    for (const t of game.world.traps) {
      ctx.fillStyle = '#c9cdd4';
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(t.x + i * 9 - 4, t.y + 8);
        ctx.lineTo(t.x + i * 9, t.y - 12);
        ctx.lineTo(t.x + i * 9 + 4, t.y + 8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#5c4a33';
      ctx.fillRect(t.x - 16, t.y + 6, 32, 4);
    }
  }

  drawPlayer(ctx, game) {
    const p = game.player;
    const bob = p.moving ? Math.sin(p.walkPhase) * 2 : 0;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.4);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 14, 16, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak body, teal with a hood.
    ctx.fillStyle = p.hurtT > 0 ? '#ff6b5e' : '#2e7f7a';
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#256865';
    ctx.beginPath();
    ctx.arc(0, 4, p.radius - 5, 0, Math.PI);
    ctx.fill();
    // Hood + face, turned toward facing.
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    ctx.fillStyle = '#1f5c59';
    ctx.beginPath();
    ctx.arc(fx * 4, fy * 4 - 4, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(fx * 7, fy * 7 - 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    // Axe: held out along facing, sweeping while swinging.
    const swingAngle = p.swingT > 0 ? (0.22 - p.swingT) / 0.22 : 0;
    const axeAngle = p.facing + (p.swingT > 0 ? -0.9 + swingAngle * 1.8 : 0.35);
    const hx = Math.cos(axeAngle) * 26;
    const hy = Math.sin(axeAngle) * 26;
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(fx * 8, fy * 8);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#c9cdd4';
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
    // Swing arc flash.
    if (p.swingT > 0) {
      ctx.strokeStyle = `rgba(255, 240, 180, ${0.7 * (p.swingT / 0.22)})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, CFG.swingRange, p.facing - 0.9, p.facing + 0.9);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawWolves(ctx, game) {
    for (const w of game.wolves) {
      const bob = Math.sin(w.walkPhase) * 2;
      ctx.save();
      ctx.translate(w.x, w.y + bob * 0.3);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(0, 12, 15, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      const ang = Math.atan2(game.player.y - w.y, game.player.x - w.x);
      ctx.rotate(ang);
      // Body.
      ctx.fillStyle = w.hitT > 0 ? '#e8ecf2' : '#6d7683';
      ctx.beginPath();
      ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      // Head, ears, snout.
      ctx.beginPath();
      ctx.arc(20, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(16, -8);
      ctx.lineTo(19, -16);
      ctx.lineTo(23, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#565e6b';
      ctx.beginPath();
      ctx.ellipse(-16, 0, 9, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
      // Eyes: red glints in the dark.
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(23, -3.5, 1.8, 0, Math.PI * 2);
      ctx.arc(23, 3.5, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Health bar when hurt.
      if (w.hp < w.maxHp) {
        const bw = 36;
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(w.x - bw / 2, w.y - 30, bw, 5);
        ctx.fillStyle = '#ff5a4d';
        ctx.fillRect(w.x - bw / 2, w.y - 30, bw * (w.hp / w.maxHp), 5);
      }
    }
  }

  drawParticles(ctx, game) {
    for (const pt of game.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(ctx, game) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const fl of game.floaters) {
      ctx.globalAlpha = Math.min(1, fl.life);
      ctx.fillStyle = fl.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.lineWidth = 3;
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  drawNight(ctx, game, cam) {
    const dark = game.darkness();
    if (dark <= 0.01) return;
    const lc = this.lightCanvas.getContext('2d');
    lc.clearRect(0, 0, CFG.viewW, CFG.viewH);
    lc.fillStyle = `rgba(8, 14, 44, ${dark})`;
    lc.fillRect(0, 0, CFG.viewW, CFG.viewH);
    // Punch holes of light around the player and every campfire.
    lc.globalCompositeOperation = 'destination-out';
    const punch = (wx, wy, r, strength) => {
      const sx = wx - cam.x;
      const sy = wy - cam.y;
      const g = lc.createRadialGradient(sx, sy, 10, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(sx, sy, r, 0, Math.PI * 2);
      lc.fill();
    };
    punch(game.player.x, game.player.y, 210, 0.85);
    for (const f of game.world.campfires) punch(f.x, f.y, CFG.campfireLightRadius, 0.95);
    lc.globalCompositeOperation = 'source-over';
    ctx.drawImage(this.lightCanvas, 0, 0);
    // Stars and a moon at night.
    if (game.phaseName === 'night') {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 40; i++) {
        const sx = (i * 137.5) % CFG.viewW;
        const sy = (i * 89.3) % 200;
        ctx.globalAlpha = 0.3 + 0.5 * Math.abs(Math.sin(this.time * 0.7 + i));
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
      // Moon, low on the left where the HUD does not reach.
      ctx.fillStyle = '#f4f1de';
      ctx.beginPath();
      ctx.arc(72, 188, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(200,200,180,0.6)';
      ctx.beginPath();
      ctx.arc(65, 182, 5, 0, Math.PI * 2);
      ctx.arc(79, 195, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  bar(ctx, x, y, w, h, frac, fill, label) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#222';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 6, y + h - 4);
  }

  drawHUD(ctx, game) {
    const p = game.player;
    ctx.save();
    // Top-left: health and hunger.
    this.bar(ctx, 18, 16, 230, 18, p.hp / CFG.playerMaxHp, '#e5484d', `HP ${Math.ceil(p.hp)}`);
    this.bar(ctx, 18, 42, 230, 18, p.hunger / CFG.playerMaxHunger, '#f5a623', `FOOD ${Math.ceil(p.hunger)}`);
    // Top-left under bars: carried resources.
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'left';
    ctx.fillText(`Wood ${p.wood}    Berries ${p.berries}`, 18, 86);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('1 campfire (8 wood)   2 spike trap (4 wood)   E eat berry', 18, 108);

    // Top-right: day, clock and score.
    ctx.textAlign = 'right';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`Day ${game.day}`, CFG.viewW - 18, 34);
    const phaseLabel = { day: 'Day', dusk: 'Dusk', night: 'Night', dawn: 'Dawn' }[game.phaseName];
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(phaseLabel, CFG.viewW - 18, 58);
    ctx.fillText(`Score ${game.score}   •   ${game.kills} wolves`, CFG.viewW - 18, 82);
    // Day clock: a small dial with a sun/moon hand.
    const cx = CFG.viewW - 44;
    const cy = 128;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.stroke();
    const total = DAY_TOTAL;
    const elapsed = PHASES.slice(0, game.phaseIndex).reduce((s, ph) => s + ph.length, 0) + game.phaseT;
    const a = -Math.PI / 2 + (elapsed / total) * Math.PI * 2;
    ctx.fillStyle = game.isNight ? '#f4f1de' : '#ffd23d';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 6, 0, Math.PI * 2);
    ctx.fill();
    if (game.isNight) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`Wolves out: ${game.wolves.length} / ${game.nightToSpawn}`, CFG.viewW - 18, 168);
    }
    // Bottom hint.
    ctx.textAlign = 'center';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('WASD move  •  SPACE chop / attack  •  E eat  •  1 campfire  •  2 trap  •  M mute', CFG.viewW / 2, CFG.viewH - 12);
    ctx.restore();
  }

  drawBanner(ctx, game) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, game.bannerT);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 5;
    ctx.strokeText(game.banner, CFG.viewW / 2, 190);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(game.banner, CFG.viewW / 2, 190);
    ctx.restore();
  }

  drawTitle(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 18, 10, 0.55)';
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 74px Georgia, serif';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 6;
    ctx.strokeText('PINEHOLLOW', CFG.viewW / 2, 190);
    ctx.fillText('PINEHOLLOW', CFG.viewW / 2, 190);
    ctx.fillStyle = '#e8f5d8';
    ctx.font = '22px Georgia, serif';
    ctx.fillText('— survive the valley, one day at a time —', CFG.viewW / 2, 232);
    ctx.fillStyle = '#fff';
    ctx.font = '17px system-ui, sans-serif';
    const lines = [
      'Day: chop pines for wood, pick berries to stay fed.',
      'Night: wolves come out of the dark. Build campfires and spike traps,',
      'or swing your axe — and see how many days you can last.',
      '',
      'WASD / arrows — move      SPACE — chop / attack      E — eat a berry',
      '1 — campfire (8 wood)      2 — spike trap (4 wood)      M — mute',
    ];
    lines.forEach((line, i) => ctx.fillText(line, CFG.viewW / 2, 292 + i * 28));
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('Press ENTER or click START to begin', CFG.viewW / 2, 500);
    ctx.restore();
  }

  drawGameOver(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 4, 4, 0.62)';
    ctx.fillRect(0, 0, CFG.viewW, CFG.viewH);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff6b5e';
    ctx.font = 'bold 56px Georgia, serif';
    ctx.fillText('THE VALLEY CLAIMS YOU', CFG.viewW / 2, 220);
    ctx.fillStyle = '#fff';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(game.causeOfDeath, CFG.viewW / 2, 262);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText(`You survived ${game.day - 1} day${game.day - 1 === 1 ? '' : 's'}  •  ${game.kills} wolves slain`, CFG.viewW / 2, 330);
    ctx.fillStyle = '#fff';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Final score: ${game.score}    (wood gathered ${game.woodGathered}, berries picked ${game.berriesGathered})`, CFG.viewW / 2, 372);
    ctx.fillStyle = '#ffd23d';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('Press R to try again', CFG.viewW / 2, 440);
    ctx.restore();
  }
}
