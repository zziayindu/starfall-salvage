// Starfall Salvage — rendering. One job: draw everything, from the
// starfield to the HUD to the title and game-over screens, on one canvas.
// The HUD is drawn in-canvas so every screenshot carries it: score at the
// top centre, hull hearts top-left, wave top-right, combo under the score.
import { CONFIG, PALETTE } from './config.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawHeart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 16, size / 16);
  ctx.beginPath();
  ctx.moveTo(8, 14);
  ctx.bezierCurveTo(0, 8, 0, 2, 4, 2);
  ctx.bezierCurveTo(6, 2, 8, 4, 8, 5);
  ctx.bezierCurveTo(8, 4, 10, 2, 12, 2);
  ctx.bezierCurveTo(16, 2, 16, 8, 8, 14);
  ctx.closePath();
  ctx.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
  ctx.fill();
  ctx.restore();
}

function drawShard(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.spin);
  ctx.fillStyle = item.kind === 'nova' ? PALETTE.nova : PALETTE.shard;
  ctx.beginPath();
  ctx.moveTo(0, -item.r);
  ctx.lineTo(item.r * 0.7, 0);
  ctx.lineTo(0, item.r);
  ctx.lineTo(-item.r * 0.7, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = item.kind === 'nova' ? PALETTE.novaCore : PALETTE.shardCore;
  ctx.beginPath();
  ctx.moveTo(0, -item.r * 0.45);
  ctx.lineTo(item.r * 0.32, 0);
  ctx.lineTo(0, item.r * 0.45);
  ctx.lineTo(-item.r * 0.32, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (item.kind === 'nova') {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(item.wobble * 5);
    ctx.strokeStyle = PALETTE.nova;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(item.x, item.y, item.r + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawScrap(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  ctx.rotate(item.spin);
  ctx.fillStyle = PALETTE.scrapDark;
  ctx.beginPath();
  const spikes = 7;
  for (let i = 0; i < spikes * 2; i++) {
    const a = (i / (spikes * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? item.r : item.r * 0.55;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.scrap;
  ctx.beginPath();
  ctx.arc(0, 0, item.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd7db';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', 0, 1);
  ctx.restore();
}

function drawPowerup(ctx, item) {
  ctx.save();
  ctx.translate(item.x, item.y);
  const colour = item.kind === 'magnet' ? PALETTE.magnet : PALETTE.shield;
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.arc(0, 0, item.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#06101f';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(item.kind === 'magnet' ? 'M' : 'S', 0, 1);
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, item.r + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSkiff(ctx, x, magnetOn, shieldOn) {
  const y = CONFIG.skiffY;
  const w = CONFIG.skiffWidth + (magnetOn ? CONFIG.magnetWidthBonus : 0);
  const h = CONFIG.skiffHeight;
  ctx.save();
  // Wide-net glow when the magnet is active.
  if (magnetOn) {
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = PALETTE.magnet;
    roundRect(ctx, x - w / 2, y - 12, w, 10, 5);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  // Hull.
  ctx.fillStyle = PALETTE.skiffDark;
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y + h / 2);
  ctx.lineTo(x - w / 2 + 10, y - h / 2);
  ctx.lineTo(x + w / 2 - 10, y - h / 2);
  ctx.lineTo(x + w / 2, y + h / 2);
  ctx.closePath();
  ctx.fill();
  // Deck stripe and cockpit.
  ctx.fillStyle = PALETTE.skiff;
  ctx.fillRect(x - w / 2 + 6, y - 2, w - 12, 5);
  ctx.beginPath();
  ctx.arc(x, y - h / 2 + 2, 9, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#e8fbff';
  ctx.beginPath();
  ctx.arc(x, y - h / 2 + 1, 4, 0, Math.PI * 2);
  ctx.fill();
  // Net prongs.
  ctx.strokeStyle = PALETTE.net;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 4, y - h / 2);
  ctx.lineTo(x - w / 2 - 4, y - h / 2 - 14);
  ctx.moveTo(x + w / 2 - 4, y - h / 2);
  ctx.lineTo(x + w / 2 + 4, y - h / 2 - 14);
  ctx.stroke();
  // Shield bubble.
  if (shieldOn) {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = PALETTE.shield;
    ctx.beginPath();
    ctx.arc(x, y - 2, w / 2 + 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawHud(ctx, world) {
  const W = CONFIG.width;
  ctx.save();
  ctx.textBaseline = 'top';
  // Hull hearts, top-left.
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HULL', 18, 14);
  for (let i = 0; i < CONFIG.maxHull; i++) {
    drawHeart(ctx, 76 + i * 26, 22, 18, i < world.hull);
  }
  // Score, top centre, biggest text on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('SCORE', W / 2, 10);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(world.score.toLocaleString('en-US'), W / 2, 26);
  // Combo bar under the score.
  if (world.combo > 1) {
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`COMBO ×${world.combo}`, W / 2, 70);
    const barW = 120;
    ctx.fillStyle = '#26305a';
    ctx.fillRect(W / 2 - barW / 2, 92, barW, 6);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillRect(W / 2 - barW / 2, 92, (barW * world.combo) / CONFIG.comboWindow, 6);
  }
  // Wave, top-right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dimText;
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('WAVE', W - 18, 14);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(String(world.wave), W - 18, 26);
  // Active power-up timers, under the wave.
  let py = 74;
  ctx.font = 'bold 14px sans-serif';
  if (world.magnetTimer > 0) {
    ctx.fillStyle = PALETTE.magnet;
    ctx.fillText(`WIDE NET ${Math.ceil(world.magnetTimer)}s`, W - 18, py);
    py += 20;
  }
  if (world.shieldTimer > 0) {
    ctx.fillStyle = PALETTE.shield;
    ctx.fillText(`SHIELD ${Math.ceil(world.shieldTimer)}s`, W - 18, py);
  }
  ctx.restore();
}

function drawCentreText(ctx, lines, y) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let cy = y;
  for (const line of lines) {
    ctx.fillStyle = line.colour;
    ctx.font = line.font;
    ctx.fillText(line.text, CONFIG.width / 2, cy);
    cy += line.gap;
  }
  ctx.restore();
}

export function makeRenderer(canvas, stars) {
  const ctx = canvas.getContext('2d');

  function drawBackground(time) {
    const grad = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
    grad.addColorStop(0, PALETTE.bgTop);
    grad.addColorStop(1, PALETTE.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    // Twinkling stars.
    for (const s of stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(time * s.speed + s.phase));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#cdd8ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Distant planet.
    ctx.fillStyle = '#1b2a5e';
    ctx.beginPath();
    ctx.arc(830, 120, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#24387a';
    ctx.beginPath();
    ctx.arc(814, 108, 40, 0, Math.PI * 2);
    ctx.fill();
    // Ground: the salvage yard floor.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, CONFIG.groundY, CONFIG.width, CONFIG.height - CONFIG.groundY);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, CONFIG.groundY, CONFIG.width, 3);
    ctx.fillStyle = '#0d1330';
    for (let x = 30; x < CONFIG.width; x += 120) {
      ctx.fillRect(x, CONFIG.groundY + 18, 54, 10);
    }
  }

  function drawWorld(world, time) {
    drawBackground(time);
    // Items.
    for (const item of world.items) {
      if (item.kind === 'shard' || item.kind === 'nova') drawShard(ctx, item);
      else if (item.kind === 'scrap') drawScrap(ctx, item);
      else drawPowerup(ctx, item);
    }
    drawSkiff(ctx, world.skiffX, world.magnetTimer > 0, world.shieldTimer > 0);
    // Particles.
    for (const p of world.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Score popups.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of world.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.colour;
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
    drawHud(ctx, world);
    // Wave banner.
    if (world.bannerTimer > 0) {
      const a = Math.min(1, world.bannerTimer);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 44px sans-serif';
      ctx.fillText(world.banner, CONFIG.width / 2, 250);
      ctx.restore();
    }
    // Damage flash.
    if (world.flash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.35, world.flash);
      ctx.fillStyle = PALETTE.danger;
      ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
      ctx.restore();
    }
  }

  function drawTitle(world, time) {
    drawWorld(world, time);
    // Dim the field behind the title card.
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 20, 0.55)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    drawCentreText(ctx, [
      { text: CONFIG.title, colour: PALETTE.text, font: 'bold 64px sans-serif', gap: 66 },
      { text: CONFIG.subtitle, colour: PALETTE.gold, font: 'bold 19px sans-serif', gap: 44 },
      { text: 'MOVE  mouse or  ← →  ·  CATCH shards for points', colour: PALETTE.text, font: '18px sans-serif', gap: 30 },
      { text: 'GOLD NOVAS are worth 5× — but they EXPLODE on the ground', colour: PALETTE.nova, font: '18px sans-serif', gap: 30 },
      { text: 'SCRAP damages your hull · chain catches to raise the COMBO', colour: PALETTE.text, font: '18px sans-serif', gap: 58 },
      { text: 'CLICK  or press  SPACE  to launch', colour: PALETTE.shard, font: 'bold 24px sans-serif', gap: 30 },
      { text: 'P pause · M mute · R restart', colour: PALETTE.dimText, font: '15px sans-serif', gap: 0 },
    ], 150);
    ctx.restore();
  }

  function drawPaused(world) {
    drawWorld(world, 0);
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 20, 0.6)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    drawCentreText(ctx, [
      { text: 'PAUSED', colour: PALETTE.text, font: 'bold 52px sans-serif', gap: 50 },
      { text: 'press P to resume', colour: PALETTE.dimText, font: '20px sans-serif', gap: 0 },
    ], 280);
    ctx.restore();
  }

  function drawGameOver(world) {
    drawWorld(world, 0);
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 20, 0.72)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    drawCentreText(ctx, [
      { text: 'GAME OVER', colour: PALETTE.danger, font: 'bold 58px sans-serif', gap: 62 },
      { text: world.overReason, colour: PALETTE.dimText, font: '19px sans-serif', gap: 56 },
      { text: 'FINAL SCORE', colour: PALETTE.dimText, font: 'bold 16px sans-serif', gap: 26 },
      { text: world.score.toLocaleString('en-US'), colour: PALETTE.gold, font: 'bold 64px sans-serif', gap: 62 },
      {
        text: `WAVE ${world.wave}  ·  ${world.shardsCaught} shards  ·  ${world.novasCaught} novas  ·  best combo ×${world.bestCombo}`,
        colour: PALETTE.text, font: '19px sans-serif', gap: 52,
      },
      { text: 'press R or CLICK to salvage again', colour: PALETTE.shard, font: 'bold 22px sans-serif', gap: 0 },
    ], 130);
    ctx.restore();
  }

  return { drawWorld, drawTitle, drawPaused, drawGameOver };
}
