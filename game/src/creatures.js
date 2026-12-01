// Emberwood — the creatures: wolves that come out at night and circle the
// firelight, and deer that graze by day and bolt when you come too close.
import { WOLF, DEER, WORLD } from './config.js';
import { mulberry32, float } from './random.js';
import { randomLandPoint } from './world.js';

export const WOLF_APPROACH = 'approach';
export const WOLF_CIRCLE = 'circle';
export const WOLF_FLEE = 'flee';
export const DEER_GRAZE = 'graze';
export const DEER_FLEE = 'flee';

export function createCreatures(seed) {
  return {
    rng: mulberry32(seed ^ 0x5f3759df),
    wolves: [],
    deer: [],
  };
}

/** A wolf steps out of the dark at the edge of the world. */
export function spawnWolf(creatures, x, y) {
  creatures.wolves.push({
    x,
    y,
    vx: 0,
    vy: 0,
    health: WOLF.health,
    state: WOLF_APPROACH,
    biteTimer: 0,
    growlTimer: float(creatures.rng, 0.5, 3),
    phase: float(creatures.rng, 0, Math.PI * 2),
  });
}

/** Wolves for the night: one more each night, up to the cap. */
export function spawnNightWolves(creatures, player, nightNumber) {
  const count = Math.min(WOLF.maxNight, 1 + Math.floor(nightNumber / 2));
  for (let i = 0; i < count; i += 1) {
    const angle = float(creatures.rng, 0, Math.PI * 2);
    const dist = float(creatures.rng, 620, 780);
    const x = Math.max(60, Math.min(WORLD.width - 60, player.x + Math.cos(angle) * dist));
    const y = Math.max(60, Math.min(WORLD.height - 60, player.y + Math.sin(angle) * dist));
    spawnWolf(creatures, x, y);
  }
  return count;
}

/** A deer wanders in to graze somewhere the player is not. */
export function spawnDeer(creatures) {
  const point = randomLandPoint(creatures.rng);
  creatures.deer.push({
    x: point.x,
    y: point.y,
    vx: 0,
    vy: 0,
    health: DEER.health,
    state: DEER_GRAZE,
    grazeTimer: float(creatures.rng, 2, 6),
    wanderX: 0,
    wanderY: 0,
    phase: float(creatures.rng, 0, Math.PI * 2),
  });
}

/**
 * Move the wolves. They close in, but a campfire's light holds them at its
 * edge and a lit torch pushes them back; a wounded wolf flees. Returns the
 * wolves that bit the player this step (their damage), for the main loop.
 */
export function updateWolves(creatures, player, structures, dt, isNight) {
  const bites = [];
  const fireRange = WOLF.fireKeepOut;
  for (const wolf of creatures.wolves) {
    wolf.biteTimer -= dt;
    wolf.growlTimer -= dt;
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;

    // Firelight and torchlight are the only safe ground.
    let nearestFire = Infinity;
    for (const fire of structures.campfires) {
      nearestFire = Math.min(nearestFire, Math.hypot(fire.x - wolf.x, fire.y - wolf.y));
    }
    const torchKeepsOut = player.torchLit && dist < WOLF.torchKeepOut;

    if (wolf.health <= WOLF.health * 0.35) {
      wolf.state = WOLF_FLEE;
    } else if (nearestFire < fireRange || torchKeepsOut) {
      wolf.state = WOLF_CIRCLE;
    } else {
      wolf.state = WOLF_APPROACH;
    }

    const speed = (isNight ? WOLF.nightSpeed : WOLF.speed) * (wolf.state === WOLF_FLEE ? 1.25 : 1);
    if (wolf.state === WOLF_APPROACH) {
      wolf.x += ux * speed * dt;
      wolf.y += uy * speed * dt;
    } else if (wolf.state === WOLF_FLEE) {
      wolf.x -= ux * speed * dt;
      wolf.y -= uy * speed * dt;
    } else {
      // Circle the firelight's edge, waiting for it to die down.
      const tangent = wolf.phase + dt * 0.7;
      wolf.phase = tangent;
      const cx = player.x + Math.cos(tangent) * Math.max(150, nearestFire < 9999 ? nearestFire : 190);
      const cy = player.y + Math.sin(tangent) * Math.max(150, nearestFire < 9999 ? nearestFire : 190);
      wolf.x += (cx - wolf.x) * dt * 0.8;
      wolf.y += (cy - wolf.y) * dt * 0.8;
    }

    wolf.x = Math.max(30, Math.min(WORLD.width - 30, wolf.x));
    wolf.y = Math.max(30, Math.min(WORLD.height - 30, wolf.y));

    if (dist < 46 && wolf.biteTimer <= 0 && wolf.state !== WOLF_FLEE) {
      wolf.biteTimer = WOLF.biteCooldown;
      bites.push({ wolf, damage: WOLF.bite });
    }
  }
  creatures.wolves = creatures.wolves.filter((wolf) => wolf.health > 0);
  return bites;
}

/** Deer graze, wander, and bolt when the woodcutter or a wolf comes close. */
export function updateDeer(creatures, player, dt) {
  for (const deer of creatures.deer) {
    deer.grazeTimer -= dt;
    const dist = Math.hypot(player.x - deer.x, player.y - deer.y);
    if (dist < 130 || deer.state === DEER_FLEE) {
      deer.state = DEER_FLEE;
      const ux = (deer.x - player.x) / (dist || 1);
      const uy = (deer.y - player.y) / (dist || 1);
      deer.x += ux * DEER.speed * dt;
      deer.y += uy * DEER.speed * dt;
      if (dist > 420) deer.state = DEER_GRAZE;
    } else if (deer.grazeTimer <= 0) {
      deer.grazeTimer = float(creatures.rng, 2, 6);
      const angle = float(creatures.rng, 0, Math.PI * 2);
      deer.wanderX = Math.cos(angle) * 40;
      deer.wanderY = Math.sin(angle) * 40;
    } else {
      deer.x += deer.wanderX * dt * 0.4;
      deer.y += deer.wanderY * dt * 0.4;
    }
    deer.x = Math.max(30, Math.min(WORLD.width - 30, deer.x));
    deer.y = Math.max(30, Math.min(WORLD.height - 30, deer.y));
  }
  creatures.deer = creatures.deer.filter((deer) => deer.health > 0);
}

/**
 * The axe swing: everything living inside the arc in front of the player
 * takes damage. Returns what was hit, for sounds, particles and score.
 */
export function axeHit(creatures, player, damage) {
  const hits = [];
  const aimX = player.faceX;
  const aimY = player.faceY;
  const range = 84;
  const check = (list, kind) => {
    for (const creature of list) {
      const dx = creature.x - player.x;
      const dy = creature.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist > range + 14) continue;
      const dot = (dx * aimX + dy * aimY) / (dist || 1);
      if (dot < 0.55) continue;
      creature.health -= damage;
      hits.push({ creature, kind, killed: creature.health <= 0 });
    }
  };
  check(creatures.wolves, 'wolf');
  check(creatures.deer, 'deer');
  creatures.wolves = creatures.wolves.filter((wolf) => wolf.health > 0);
  creatures.deer = creatures.deer.filter((deer) => deer.health > 0);
  return hits;
}
