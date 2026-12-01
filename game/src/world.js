// Emberwood — the island itself: the clearing, the pond, the trees, rocks
// and berry bushes the woodcutter lives off, and the stumps left behind.
import { WORLD, GATHER } from './config.js';
import { float, int, mulberry32, pick } from './random.js';

export const KIND_TREE = 'tree';
export const KIND_ROCK = 'rock';
export const KIND_BUSH = 'bush';
export const KIND_STUMP = 'stump';

// The clearing in the middle stays open so the campfire has room to breathe.
const CLEARING = { x: WORLD.width / 2, y: WORLD.height / 2, radius: 260 };
const POND = { x: 420, y: 1330, rx: 230, ry: 150 };

function inClearing(x, y) {
  const dx = x - CLEARING.x;
  const dy = y - CLEARING.y;
  return dx * dx + dy * dy < CLEARING.radius * CLEARING.radius;
}

function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1;
}

export function isWater(x, y) {
  return inPond(x, y);
}

export function clearingCentre() {
  return { x: CLEARING.x, y: CLEARING.y };
}

export function pondShape() {
  return POND;
}

/** Grow the island from a seed: trees, rocks and bushes, none in the pond. */
export function buildWorld(seed) {
  const rng = mulberry32(seed);
  const trees = [];
  const rocks = [];
  const bushes = [];
  const stumps = [];

  for (let i = 0; i < 150; i += 1) {
    const x = float(rng, 70, WORLD.width - 70);
    const y = float(rng, 70, WORLD.height - 70);
    if (inPond(x, y) || inClearing(x, y)) continue;
    trees.push({
      kind: KIND_TREE,
      x,
      y,
      size: float(rng, 0.8, 1.25),
      pine: rng() < 0.6,
      sway: float(rng, 0, Math.PI * 2),
      alive: true,
    });
  }
  for (let i = 0; i < 34; i += 1) {
    const x = float(rng, 60, WORLD.width - 60);
    const y = float(rng, 60, WORLD.height - 60);
    if (inPond(x, y) || inClearing(x, y)) continue;
    rocks.push({ kind: KIND_ROCK, x, y, size: float(rng, 0.8, 1.4), alive: true });
  }
  for (let i = 0; i < 26; i += 1) {
    const x = float(rng, 80, WORLD.width - 80);
    const y = float(rng, 80, WORLD.height - 80);
    if (inPond(x, y) || inClearing(x, y)) continue;
    bushes.push({
      kind: KIND_BUSH,
      x,
      y,
      size: float(rng, 0.9, 1.2),
      berries: int(rng, 2, 4),
      regrow: 0,
      alive: true,
    });
  }

  // A few fallen logs and old stumps near the clearing, free wood for day one.
  for (let i = 0; i < 5; i += 1) {
    const angle = float(rng, 0, Math.PI * 2);
    const dist = float(rng, CLEARING.radius + 30, CLEARING.radius + 130);
    stumps.push({
      kind: KIND_STUMP,
      x: CLEARING.x + Math.cos(angle) * dist,
      y: CLEARING.y + Math.sin(angle) * dist,
      alive: true,
    });
  }

  return { trees, rocks, bushes, stumps, seed };
}

/** The nearest living gatherable of any kind within reach of a point. */
export function nearestGatherable(world, x, y, range) {
  let best = null;
  let bestDist = range;
  const lists = [world.trees, world.rocks, world.bushes, world.stumps];
  for (const list of lists) {
    for (const node of list) {
      if (!node.alive) continue;
      if (node.kind === KIND_BUSH && node.berries <= 0) continue;
      const dx = node.x - x;
      const dy = node.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist < bestDist) {
        best = node;
        bestDist = dist;
      }
    }
  }
  return best;
}

/** How long this node takes to work, in seconds. */
export function gatherTime(node) {
  if (node.kind === KIND_TREE) return GATHER.treeTime;
  if (node.kind === KIND_ROCK) return GATHER.rockTime;
  if (node.kind === KIND_BUSH) return GATHER.bushTime;
  return GATHER.stumpTime;
}

/** What working this node yields, once the work is done. */
export function gatherYield(node) {
  if (node.kind === KIND_TREE) return { wood: GATHER.treeWood };
  if (node.kind === KIND_ROCK) return { stone: GATHER.rockStone };
  if (node.kind === KIND_BUSH) return { berries: Math.min(GATHER.bushBerries, node.berries) };
  return { wood: 1 };
}

/** Apply a finished gather: the node is spent, a stump or bare bush remains. */
export function finishGather(world, node) {
  if (node.kind === KIND_TREE) {
    node.alive = false;
    world.stumps.push({ kind: KIND_STUMP, x: node.x, y: node.y, alive: true });
  } else if (node.kind === KIND_ROCK) {
    node.alive = false;
  } else if (node.kind === KIND_BUSH) {
    node.berries = 0;
    node.regrow = GATHER.bushRegrow;
  } else if (node.kind === KIND_STUMP) {
    node.alive = false;
  }
}

/** Berry bushes slowly grow their fruit back. */
export function updateWorld(world, dt) {
  for (const bush of world.bushes) {
    if (bush.berries <= 0 && bush.regrow > 0) {
      bush.regrow -= dt;
      if (bush.regrow <= 0) bush.berries = 3;
    }
  }
}

/** A random point on dry land, for spawning creatures away from the player. */
export function randomLandPoint(rng) {
  for (let tries = 0; tries < 20; tries += 1) {
    const x = float(rng, 80, WORLD.width - 80);
    const y = float(rng, 80, WORLD.height - 80);
    if (!inPond(x, y)) return { x, y };
  }
  return { x: WORLD.width / 2, y: 200 };
}

export function randomFlavour(rng) {
  return pick(rng, ['pine', 'oak', 'birch']);
}
