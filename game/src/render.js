// Emberwood — everything the eye sees: the island, its creatures, the fire
// and the night, and the HUD that reads in the same art as the world.
import { VIEW, WORLD, COLORS, PLAYER, RECIPES, WOLF } from './config.js';
import { recipeList } from './craft.js';
import { darkness, clockLabel } from './daynight.js';
import { gatherProgress } from './gather.js';
import { pondShape } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const light = document.createElement('canvas');
  light.width = VIEW.width;
  light.height = VIEW.height;
  return {
    canvas,
    ctx,
    light,
    lightCtx: light.getContext('2d'),
    time: 0,
    shake: 0,
    flash: 0,
  };
}

/** A stable hash for a tile, so grass speckles never shimmer. */
function tileHash(tx, ty, seed) {
  let h = (tx * 374761393 + ty * 668265263 + seed * 974634) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawGround(renderer, camera, world) {
  const { ctx } = renderer;
  ctx.fillStyle = COLORS.grass;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const tile = 64;
  const x0 = Math.max(0, Math.floor(camera.x / tile));
  const x1 = Math.min(Math.ceil(WORLD.width / tile), Math.ceil((camera.x + VIEW.width) / tile));
  const y0 = Math.max(0, Math.floor(camera.y / tile));
  const y1 = Math.min(Math.ceil(WORLD.height / tile), Math.ceil((camera.y + VIEW.height) / tile));
  for (let ty = y0; ty < y1; ty += 1) {
    for (let tx = x0; tx < x1; tx += 1) {
      const h = tileHash(tx, ty, world.seed);
      if (h < 0.45) {
        ctx.fillStyle = h < 0.22 ? COLORS.grassDark : '#55853f';
        const px = tx * tile - camera.x + h * 40;
        const py = ty * tile - camera.y + tileHash(ty, tx, world.seed) * 40;
        ctx.beginPath();
        ctx.ellipse(px, py, 14 + h * 18, 8 + h * 8, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      if (h > 0.9) {
        ctx.fillStyle = '#6b9a4a';
        ctx.beginPath();
        ctx.arc(tx * tile - camera.x + 32, ty * tile - camera.y + 32, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  // The clearing is worn dirt where the woodcutter works.
  const cx = WORLD.width / 2 - camera.x;
  const cy = WORLD.height / 2 - camera.y;
  const dirt = ctx.createRadialGradient(cx, cy, 40, cx, cy, 260);
  dirt.addColorStop(0, 'rgba(122, 92, 62, 0.55)');
  dirt.addColorStop(1, 'rgba(122, 92, 62, 0)');
  ctx.fillStyle = dirt;
  ctx.beginPath();
  ctx.arc(cx, cy, 260, 0, Math.PI * 2);
  ctx.fill();

  // The pond, deep blue with a lighter rim.
  const pond = pondShape();
  const px = pond.x - camera.x;
  const py = pond.y - camera.y;
  ctx.fillStyle = COLORS.waterDeep;
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.water;
  ctx.beginPath();
  ctx.ellipse(px, py, pond.rx - 16, pond.ry - 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(px - 40, py - 20, 70, 22, -0.3, 0, Math.PI * 2);
  ctx.stroke();
}

function drawTree(ctx, tree, camera, time) {
  const x = tree.x - camera.x;
  const y = tree.y - camera.y;
  if (x < -80 || x > VIEW.width + 80 || y < -100 || y > VIEW.height + 80) return;
  const s = tree.size;
  const sway = Math.sin(time * 0.8 + tree.sway) * 2;
  ctx.fillStyle = COLORS.trunk;
  ctx.fillRect(x - 4 * s, y - 6, 8 * s, 16);
  if (tree.pine) {
    ctx.fillStyle = COLORS.pineDark;
    ctx.beginPath();
    ctx.moveTo(x - 26 * s + sway, y - 8);
    ctx.lineTo(x + sway * 0.5, y - 78 * s);
    ctx.lineTo(x + 26 * s + sway, y - 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.pine;
    ctx.beginPath();
    ctx.moveTo(x - 20 * s + sway, y - 30);
    ctx.lineTo(x + sway * 0.5, y - 92 * s);
    ctx.lineTo(x + 20 * s + sway, y - 30);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = COLORS.oak;
    ctx.beginPath();
    ctx.arc(x - 14 * s + sway, y - 34 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + 14 * s + sway, y - 34 * s, 20 * s, 0, Math.PI * 2);
    ctx.arc(x + sway, y - 52 * s, 24 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6d8f38';
    ctx.beginPath();
    ctx.arc(x - 8 * s, y - 44 * s, 10 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, rock, camera) {
  const x = rock.x - camera.x;
  const y = rock.y - camera.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const s = rock.size;
  ctx.fillStyle = COLORS.rockDark;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, 26 * s, 18 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.rock;
  ctx.beginPath();
  ctx.ellipse(x - 2, y, 22 * s, 15 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a9adb0';
  ctx.beginPath();
  ctx.ellipse(x - 6, y - 5, 9 * s, 5 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
}

function drawBush(ctx, bush, camera, time) {
  const x = bush.x - camera.x;
  const y = bush.y - camera.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const s = bush.size;
  ctx.fillStyle = '#3c6b2f';
  ctx.beginPath();
  ctx.arc(x - 12 * s, y - 6, 14 * s, 0, Math.PI * 2);
  ctx.arc(x + 12 * s, y - 6, 14 * s, 0, Math.PI * 2);
  ctx.arc(x, y - 16, 17 * s, 0, Math.PI * 2);
  ctx.fill();
  if (bush.berries > 0) {
    const bob = Math.sin(time * 2 + bush.x) * 1.5;
    ctx.fillStyle = COLORS.berry;
    for (let i = 0; i < bush.berries; i += 1) {
      const bx = x - 14 + i * 9;
      const by = y - 12 + (i % 2) * 8 + bob;
      ctx.beginPath();
      ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawStump(ctx, stump, camera) {
  const x = stump.x - camera.x;
  const y = stump.y - camera.y;
  if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) return;
  ctx.fillStyle = COLORS.trunk;
  ctx.beginPath();
  ctx.ellipse(x, y, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 11, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, y - 2, 6, 3.5, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawCampfire(ctx, fire, camera, time) {
  const x = fire.x - camera.x;
  const y = fire.y - camera.y;
  if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) return;
  const flicker = Math.sin(time * 11 + fire.x) * 0.5 + Math.sin(time * 23) * 0.5;
  ctx.fillStyle = COLORS.rockDark;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 22, y + Math.sin(a) * 14, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#4a3220';
  ctx.beginPath();
  ctx.ellipse(x, y, 16, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  const h = 34 + flicker * 4;
  ctx.fillStyle = COLORS.fire;
  ctx.beginPath();
  ctx.moveTo(x - 12, y);
  ctx.quadraticCurveTo(x - 8 + flicker * 3, y - h, x, y - h - 8);
  ctx.quadraticCurveTo(x + 8 + flicker * 3, y - h, x + 12, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.fireCore;
  ctx.beginPath();
  ctx.moveTo(x - 6, y);
  ctx.quadraticCurveTo(x - 3, y - h * 0.55, x, y - h * 0.62);
  ctx.quadraticCurveTo(x + 3, y - h * 0.55, x + 6, y);
  ctx.closePath();
  ctx.fill();
}

function drawShelter(ctx, shelter, camera) {
  const x = shelter.x - camera.x;
  const y = shelter.y - camera.y;
  if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) return;
  ctx.fillStyle = '#6b4a2a';
  ctx.beginPath();
  ctx.moveTo(x - 52, y + 22);
  ctx.lineTo(x, y - 52);
  ctx.lineTo(x + 52, y + 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6238';
  ctx.beginPath();
  ctx.moveTo(x - 40, y + 22);
  ctx.lineTo(x, y - 38);
  ctx.lineTo(x + 40, y + 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2e2114';
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 22);
  ctx.lineTo(x, y - 12);
  ctx.lineTo(x + 18, y + 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 52, y + 22);
  ctx.lineTo(x + 52, y + 22);
  ctx.stroke();
}

function drawPlayer(ctx, player, camera, time) {
  const x = player.x - camera.x;
  const y = player.y - camera.y;
  const bob = player.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 1;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a green tunic, a brown belt, a head with a wide-brimmed hat.
  ctx.fillStyle = '#3f6b34';
  ctx.beginPath();
  ctx.ellipse(x, y + 2 + bob * 0.3, 13, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(x - 13, y + 2, 26, 4);
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath();
  ctx.arc(x, y - 14 + bob * 0.3, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7a5c2e';
  ctx.beginPath();
  ctx.ellipse(x, y - 20 + bob * 0.3, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x, y - 22 + bob * 0.3, 8, Math.PI, 0);
  ctx.fill();
  // The axe, carried on the facing side; it swings when he works or fights.
  const aim = Math.atan2(player.faceY, player.faceX);
  const swingAngle = player.swing > 0 ? Math.sin(player.swing) * 0.9 : 0;
  const axeAngle = aim - 0.5 + swingAngle;
  const hx = x + Math.cos(axeAngle) * 18;
  const hy = y + Math.sin(axeAngle) * 18;
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(hx, hy);
  ctx.stroke();
  ctx.fillStyle = player.sturdyAxe ? '#c8ccd0' : '#8a8d90';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(axeAngle) * 6, hy + Math.sin(axeAngle) * 6, 7, 0, Math.PI * 2);
  ctx.fill();
  // A lit torch in the other hand, a small flame.
  if (player.torchLit) {
    const tx = x - Math.cos(aim) * 16;
    const ty = y - Math.sin(aim) * 16;
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.fillStyle = COLORS.fire;
    ctx.beginPath();
    ctx.arc(tx, ty - 6, 5 + Math.sin(time * 13) * 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, wolf, camera, time) {
  const x = wolf.x - camera.x;
  const y = wolf.y - camera.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const run = Math.sin(time * 10 + wolf.phase) * 3;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a5e66';
  ctx.beginPath();
  ctx.ellipse(x, y, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 18, y - 4, 9, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(x + 14, y - 10);
  ctx.lineTo(x + 18, y - 20);
  ctx.lineTo(x + 22, y - 10);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#4a4e56';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 2);
  ctx.quadraticCurveTo(x - 28, y - 8 + run, x - 26, y - 16 + run);
  ctx.stroke();
  // Eyes: they glow in the dark, and that is the warning.
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(x + 21, y - 6, 2.2, 0, Math.PI * 2);
  ctx.arc(x + 21, y - 1, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (wolf.health < WOLF.health) {
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(x - 16, y - 30, 32, 4);
    ctx.fillStyle = '#e74c3c';
    ctx.fillRect(x - 16, y - 30, 32 * (wolf.health / WOLF.health), 4);
  }
}

function drawDeer(ctx, deer, camera, time) {
  const x = deer.x - camera.x;
  const y = deer.y - camera.y;
  if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) return;
  const graze = deer.state === 'graze' ? Math.sin(time * 1.5 + deer.phase) * 4 : 0;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#a07a4a';
  ctx.beginPath();
  ctx.ellipse(x, y, 16, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 15, y - 6 + graze, 7, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + 12, y - 12 + graze);
  ctx.lineTo(x + 8, y - 20 + graze);
  ctx.moveTo(x + 16, y - 12 + graze);
  ctx.lineTo(x + 20, y - 20 + graze);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + 17, y - 7 + graze, 1.6, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, particles, camera) {
  for (const p of particles) {
    const x = p.x - camera.x;
    const y = p.y - camera.y;
    if (x < -20 || x > VIEW.width + 20 || y < -20 || y > VIEW.height + 20) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    if (p.shape === 'ember') {
      ctx.beginPath();
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(x - p.size / 2, y - p.size / 2, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;
}

function drawRain(ctx, drops, camera) {
  ctx.strokeStyle = 'rgba(180, 200, 220, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const drop of drops) {
    const x = drop.x - camera.x * 0.2;
    const y = drop.y;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
}

function drawFog(ctx, fog) {
  if (fog <= 0.01) return;
  ctx.fillStyle = `rgba(210, 220, 225, ${fog * 0.5})`;
  for (let i = 0; i < 9; i += 1) {
    const x = ((i * 397) % VIEW.width) - 100;
    const y = 120 + ((i * 173) % 480);
    ctx.beginPath();
    ctx.ellipse(x, y, 260, 46, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Darkness with holes of light punched out around fires, the torch, the player. */
function drawDarkness(renderer, game, camera, dark) {
  const { lightCtx, light } = renderer;
  lightCtx.clearRect(0, 0, VIEW.width, VIEW.height);
  lightCtx.fillStyle = `rgba(6, 10, 30, ${dark})`;
  lightCtx.fillRect(0, 0, VIEW.width, VIEW.height);
  lightCtx.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, radius, strength) => {
    const x = wx - camera.x;
    const y = wy - camera.y;
    const g = lightCtx.createRadialGradient(x, y, 10, x, y, radius);
    g.addColorStop(0, `rgba(0, 0, 0, ${strength})`);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    lightCtx.fillStyle = g;
    lightCtx.beginPath();
    lightCtx.arc(x, y, radius, 0, Math.PI * 2);
    lightCtx.fill();
  };
  for (const fire of game.structures.campfires) {
    punch(fire.x, fire.y, 230, 0.98);
  }
  if (game.player.torchLit) punch(game.player.x, game.player.y, 150, 0.95);
  punch(game.player.x, game.player.y, 95, 0.7);
  lightCtx.globalCompositeOperation = 'source-over';
  renderer.ctx.drawImage(light, 0, 0);
}

// ---- HUD ----

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  ctx.textAlign = 'right';
  ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
}

function drawHud(renderer, game) {
  const { ctx } = renderer;
  const player = game.player;
  ctx.textBaseline = 'alphabetic';
  // Top-left: the three bars that decide the run.
  bar(ctx, 16, 16, 220, 18, player.health / 100, '#c0392b', 'HEALTH', `${Math.ceil(player.health)}`);
  bar(ctx, 16, 40, 220, 18, player.hunger / 100, '#e67e22', 'HUNGER', `${Math.ceil(player.hunger)}`);
  bar(ctx, 16, 64, 220, 18, player.warmth / 100, '#2980b9', 'WARMTH', `${Math.ceil(player.warmth)}`);
  // Top-centre: the day and the clock.
  const label = clockLabel(game.clock);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(VIEW.width / 2 - 110, 12, 220, 46);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(`DAY ${label.day}`, VIEW.width / 2, 32);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = label.night ? '#aab4ff' : '#ffe9a8';
  ctx.fillText(`${label.time}  ${label.night ? 'night — wolves abroad' : 'daylight'}`, VIEW.width / 2, 52);
  // Top-right: the pack.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(VIEW.width - 236, 12, 220, 108);
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23e';
  ctx.textAlign = 'left';
  ctx.fillText('PACK', VIEW.width - 224, 30);
  ctx.fillStyle = '#fff';
  ctx.font = '14px system-ui, sans-serif';
  const pack = [
    `Wood ${player.wood}`,
    `Stone ${player.stone}`,
    `Berries ${player.berries}`,
    `Meals ${player.food}`,
  ];
  pack.forEach((line, i) => ctx.fillText(line, VIEW.width - 224, 52 + i * 17));
  // Bottom: the crafting bench.
  const slots = recipeList();
  const slotW = 196;
  const totalW = slots.length * slotW + (slots.length - 1) * 8;
  const startX = (VIEW.width - totalW) / 2;
  const y = VIEW.height - 66;
  slots.forEach((name, i) => {
    const recipe = RECIPES[name];
    const x = startX + i * (slotW + 8);
    const affordable = game.canCraft[name];
    ctx.fillStyle = affordable ? 'rgba(20, 40, 24, 0.85)' : 'rgba(0, 0, 0, 0.6)';
    ctx.fillRect(x, y, slotW, 54);
    ctx.strokeStyle = affordable ? '#7fc76a' : '#555';
    ctx.lineWidth = affordable ? 2 : 1;
    ctx.strokeRect(x + 0.5, y + 0.5, slotW, 54);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, x + 8, y + 18);
    ctx.fillStyle = affordable ? '#fff' : '#999';
    ctx.font = '11px system-ui, sans-serif';
    const cost = [];
    if (recipe.wood) cost.push(`${recipe.wood} wood`);
    if (recipe.stone) cost.push(`${recipe.stone} stone`);
    if (recipe.berries) cost.push(`${recipe.berries} berries`);
    ctx.fillText(cost.length ? cost.join(' + ') : 'free at a fire', x + 8, y + 36);
    ctx.fillStyle = '#bbb';
    ctx.fillText(recipe.blurb, x + 8, y + 49);
  });
  // Toasts above the bench.
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui, sans-serif';
  game.toasts.forEach((toast, i) => {
    ctx.globalAlpha = Math.min(1, toast.life / 1.2);
    ctx.fillStyle = toast.color || '#fff';
    ctx.fillText(toast.text, VIEW.width / 2, VIEW.height - 84 - i * 22);
  });
  ctx.globalAlpha = 1;
  // Controls hint, top-left under the bars, clear of the crafting bench.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(12, 90, 470, 20);
  ctx.fillStyle = '#ddd';
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WASD move · E gather · Click swing axe · 1-5 craft · Q eat berries · F eat meal · M mute', 18, 104);
}

function drawCrosshair(ctx, input, screen) {
  if (screen !== SCREEN_PLAY) return;
  const x = input.mouseX;
  const y = input.mouseY;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 13, y);
  ctx.lineTo(x - 5, y);
  ctx.moveTo(x + 5, y);
  ctx.lineTo(x + 13, y);
  ctx.moveTo(x, y - 13);
  ctx.lineTo(x, y - 5);
  ctx.moveTo(x, y + 5);
  ctx.lineTo(x, y + 13);
  ctx.stroke();
}

/** Wolf eyes glow in the dark: drawn after the darkness, so a threat reads. */
function drawWolfEyes(ctx, game, camera) {
  for (const wolf of game.creatures.wolves) {
    const x = wolf.x - camera.x + 21;
    const y = wolf.y - camera.y;
    ctx.fillStyle = 'rgba(255, 90, 60, 0.25)';
    ctx.beginPath();
    ctx.arc(x, y - 6, 7, 0, Math.PI * 2);
    ctx.arc(x, y - 1, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff5a3c';
    ctx.beginPath();
    ctx.arc(x, y - 6, 2.4, 0, Math.PI * 2);
    ctx.arc(x, y - 1, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(10, 18, 10, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('EMBERWOOD', VIEW.width / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('a lone woodcutter, a long night', VIEW.width / 2, 292);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#e8e8e8';
  ctx.fillText('Gather wood, stone and berries. Build a fire before dark.', VIEW.width / 2, 340);
  ctx.fillText('Wolves come out at night — the firelight is the only safe ground.', VIEW.width / 2, 366);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  const blink = Math.sin(game.time * 3) > -0.2;
  if (blink) ctx.fillText('Press ENTER to begin', VIEW.width / 2, 430);
  ctx.fillStyle = '#ccc';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD move · E gather · Click swing axe · 1-5 craft · Q eat berries · F eat meal', VIEW.width / 2, 480);
  ctx.fillText('Survive as many days as you can. Your score is days, builds and wolves driven off.', VIEW.width / 2, 504);
}

function drawDeath(ctx, game) {
  ctx.fillStyle = 'rgba(8, 4, 4, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff8a7a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('THE WOODS TAKE YOU', VIEW.width / 2, 220);
  ctx.fillStyle = '#fff';
  ctx.font = '20px Georgia, serif';
  ctx.fillText(`You survived ${game.player.daysSurvived} day${game.player.daysSurvived === 1 ? '' : 's'} in Emberwood.`, VIEW.width / 2, 272);
  const score = game.score;
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`Days ${score.days}  ·  Crafted ${score.craft}  ·  Wolves ${score.wolves}  ·  Deer ${score.deer}`, VIEW.width / 2, 312);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText(`Score ${score.total}`, VIEW.width / 2, 360);
  ctx.fillStyle = '#e8e8e8';
  ctx.font = '17px system-ui, sans-serif';
  const blink = Math.sin(game.time * 3) > -0.2;
  if (blink) ctx.fillText('Press R to try again', VIEW.width / 2, 420);
}

/** Draw one frame of the game, whatever screen it is on. */
export function render(renderer, game) {
  const { ctx } = renderer;
  renderer.time = game.time;
  const camera = game.camera;
  ctx.save();
  if (renderer.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * renderer.shake, (Math.random() - 0.5) * renderer.shake);
  }
  drawGround(renderer, camera, game.world);

  // Draw in depth order: the world sorted by y, so trees cover what is behind them.
  const drawables = [];
  for (const tree of game.world.trees) if (tree.alive) drawables.push({ y: tree.y, fn: () => drawTree(ctx, tree, camera, game.time) });
  for (const rock of game.world.rocks) if (rock.alive) drawables.push({ y: rock.y, fn: () => drawRock(ctx, rock, camera) });
  for (const bush of game.world.bushes) drawables.push({ y: bush.y, fn: () => drawBush(ctx, bush, camera, game.time) });
  for (const stump of game.world.stumps) if (stump.alive) drawables.push({ y: stump.y, fn: () => drawStump(ctx, stump, camera) });
  for (const fire of game.structures.campfires) drawables.push({ y: fire.y, fn: () => drawCampfire(ctx, fire, camera, game.time) });
  for (const shelter of game.structures.shelters) drawables.push({ y: shelter.y, fn: () => drawShelter(ctx, shelter, camera) });
  for (const deer of game.creatures.deer) drawables.push({ y: deer.y, fn: () => drawDeer(ctx, deer, camera, game.time) });
  for (const wolf of game.creatures.wolves) drawables.push({ y: wolf.y, fn: () => drawWolf(ctx, wolf, camera, game.time) });
  drawables.push({ y: game.player.y, fn: () => drawPlayer(ctx, game.player, camera, game.time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.fn();

  drawParticles(ctx, game.particles, camera);

  // The gather ring over the target being worked.
  const progress = gatherProgress(game.gather);
  if (progress > 0 && game.gather.target) {
    const x = game.gather.target.x - camera.x;
    const y = game.gather.target.y - camera.y;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(x, y, 30, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
    ctx.stroke();
  }

  // Weather and light sit on top of the world, under the HUD.
  if (game.clock.raining) drawRain(ctx, game.rainDrops, camera);
  const dark = darkness(game.clock);
  if (dark > 0.02) drawDarkness(renderer, game, camera, dark);
  if (dark > 0.3) drawWolfEyes(ctx, game, camera);
  if (game.clock.fog > 0.02) drawFog(ctx, game.clock.fog);

  // A red flash when the player is hurt, a vignette when he is dying.
  if (renderer.flash > 0) {
    ctx.fillStyle = `rgba(200, 30, 20, ${renderer.flash * 0.35})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (game.player.health < 30 && game.screen === SCREEN_PLAY) {
    const pulse = 0.12 + Math.sin(game.time * 4) * 0.06;
    const vignette = ctx.createRadialGradient(
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.3,
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.75,
    );
    vignette.addColorStop(0, 'rgba(160, 0, 0, 0)');
    vignette.addColorStop(1, `rgba(160, 0, 0, ${pulse})`);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  ctx.restore();

  if (game.screen === SCREEN_PLAY || game.screen === SCREEN_OVER) drawHud(renderer, game);
  drawCrosshair(ctx, game.input, game.screen);
  if (game.screen === SCREEN_TITLE) drawTitle(ctx, game);
  if (game.screen === SCREEN_OVER) drawDeath(ctx, game);
}
