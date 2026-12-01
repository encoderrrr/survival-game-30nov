// Emberwood — the lone woodcutter: where he stands, what he carries, and
// the three bars that decide whether he sees another dawn.
import { PLAYER, WORLD, EAT, SCORE } from './config.js';
import { clearingCentre, isWater } from './world.js';

export function createPlayer() {
  const centre = clearingCentre();
  return {
    x: centre.x,
    y: centre.y + 60,
    vx: 0,
    vy: 0,
    faceX: 0,
    faceY: 1,
    moving: false,
    swing: 0,
    swingDir: 0,
    attackCooldown: 0,
    health: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    warmth: PLAYER.maxWarmth,
    wood: 0,
    stone: 0,
    berries: 0,
    food: 0,
    torchLit: false,
    torchFuel: 0,
    sturdyAxe: false,
    campfires: 0,
    shelters: 0,
    crafted: 0,
    wolvesDriven: 0,
    deerTaken: 0,
    daysSurvived: 0,
    dead: false,
  };
}

/** Walk the player; rain slows him, water blocks him, the world bounds him. */
export function movePlayer(player, input, dt, raining) {
  let dx = 0;
  let dy = 0;
  if (input.left) dx -= 1;
  if (input.right) dx += 1;
  if (input.up) dy -= 1;
  if (input.down) dy += 1;
  const len = Math.hypot(dx, dy);
  player.moving = len > 0;
  if (len === 0) return;
  const speed = raining ? PLAYER.rainSpeed : PLAYER.speed;
  dx = (dx / len) * speed * dt;
  dy = (dy / len) * speed * dt;
  const nextX = Math.max(PLAYER.radius, Math.min(WORLD.width - PLAYER.radius, player.x + dx));
  const nextY = Math.max(PLAYER.radius, Math.min(WORLD.height - PLAYER.radius, player.y + dy));
  // The pond is solid: slide along its edge instead of wading in.
  if (!isWater(nextX, player.y)) player.x = nextX;
  if (!isWater(player.x, nextY)) player.y = nextY;
  player.faceX = dx / Math.hypot(dx, dy);
  player.faceY = dy / Math.hypot(dx, dy);
}

/**
 * Drain hunger and warmth, heal when fed and warm, hurt when starving or
 * freezing. Returns a note when a bar hits a new low, for the toast line.
 */
export function drainPlayer(player, dt, isNight, raining, nearFire, inShelter) {
  if (player.dead) return null;
  player.hunger -= (isNight ? PLAYER.hungerDrainNight : PLAYER.hungerDrainDay) * dt;
  if (player.hunger < 0) player.hunger = 0;

  let warmthChange = 0;
  if (isNight) warmthChange -= PLAYER.warmthDrainNight;
  if (raining) warmthChange -= PLAYER.warmthDrainRain;
  if (nearFire) warmthChange += PLAYER.warmthRegenFire;
  if (inShelter) warmthChange += PLAYER.warmthRegenShelter;
  if (player.torchLit) warmthChange += 1.5;
  player.warmth = Math.max(0, Math.min(PLAYER.maxWarmth, player.warmth + warmthChange * dt));

  if (player.hunger > 40 && player.warmth > 40 && player.health < PLAYER.maxHealth) {
    player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.healthRegenFed * dt);
  }
  let hurt = 0;
  if (player.hunger <= 0) hurt += PLAYER.healthDrainStarving;
  if (player.warmth <= 0) hurt += PLAYER.healthDrainFreezing;
  if (hurt > 0) {
    player.health -= hurt * dt;
    if (player.health <= 0) {
      player.health = 0;
      player.dead = true;
      return 'cold';
    }
  }
  if (player.warmth <= 0) return 'freezing';
  if (player.hunger <= 0) return 'starving';
  return null;
}

/** Bite the player; returns true when the bite kills him. */
export function hurtPlayer(player, damage) {
  if (player.dead) return true;
  player.health -= damage;
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
    return true;
  }
  return false;
}

/** Eat from the pack: berries are a snack, a cooked meal is a feast. */
export function eatFromPack(player, kind) {
  if (kind === 'berries' && player.berries > 0) {
    player.berries -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.berries);
    return 'berries';
  }
  if (kind === 'food' && player.food > 0) {
    player.food -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + EAT.food);
    player.health = Math.min(PLAYER.maxHealth, player.health + 6);
    return 'food';
  }
  return null;
}

/** The score the death screen shows, with its breakdown. */
export function scoreBreakdown(player) {
  const days = player.daysSurvived * SCORE.perDay;
  const craft = player.crafted * SCORE.perCraft;
  const wolves = player.wolvesDriven * SCORE.perWolf;
  const deer = player.deerTaken * SCORE.perDeer;
  return {
    days,
    craft,
    wolves,
    deer,
    total: days + craft + wolves + deer,
  };
}

export function axeDamage(player) {
  return player.sturdyAxe ? PLAYER.sturdyDamage : PLAYER.axeDamage;
}
