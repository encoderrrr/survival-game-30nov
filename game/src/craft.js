// Emberwood — crafting: wood and stone become a campfire, a torch, a
// shelter, a sturdier axe, and a cooked meal. Every recipe spends one
// resource to save another, and every build stays in the world.
import { RECIPES } from './config.js';

export const BUILD_CAMPFIRE = 'campfire';
export const BUILD_SHELTER = 'shelter';

/** The structures the player has built, drawn by the renderer. */
export function createStructures() {
  return { campfires: [], shelters: [] };
}

/** Does the player hold what this recipe costs? */
export function canCraft(player, name) {
  const recipe = RECIPES[name];
  if (!recipe) return false;
  if (name === 'torch' && player.torchLit) return false;
  if (name === 'sturdyAxe' && player.sturdyAxe) return false;
  if (name === 'cook' && !nearCampfire(player)) return false;
  return (
    player.wood >= recipe.wood &&
    player.stone >= recipe.stone &&
    player.berries >= recipe.berries
  );
}

/** Why a recipe cannot be crafted right now, for the toast line. */
export function craftBlockReason(player, name) {
  const recipe = RECIPES[name];
  if (!recipe) return 'no such recipe';
  if (name === 'torch' && player.torchLit) return 'torch already lit';
  if (name === 'sturdyAxe' && player.sturdyAxe) return 'axe already sturdy';
  if (name === 'cook' && !nearCampfire(player)) return 'cook at a campfire';
  if (player.wood < recipe.wood) return `need ${recipe.wood - player.wood} more wood`;
  if (player.stone < recipe.stone) return `need ${recipe.stone - player.stone} more stone`;
  if (player.berries < recipe.berries) return `need ${recipe.berries - player.berries} more berries`;
  return null;
}

function nearCampfire(player) {
  return player.nearFire === true;
}

/**
 * Spend the cost and build it. Returns what was built, or null when the
 * recipe is blocked. Campfires and shelters are placed in front of the
 * player; cooking turns berries into a meal; the torch lights.
 */
export function craft(player, structures, name) {
  if (!canCraft(player, name)) return null;
  const recipe = RECIPES[name];
  player.wood -= recipe.wood;
  player.stone -= recipe.stone;
  player.berries -= recipe.berries;
  player.crafted += 1;

  if (name === BUILD_CAMPFIRE) {
    const x = player.x + player.faceX * 52;
    const y = player.y + player.faceY * 52;
    structures.campfires.push({ x, y, flame: 0, smoke: 0 });
    player.campfires += 1;
    return { built: 'campfire', x, y };
  }
  if (name === BUILD_SHELTER) {
    const x = player.x + player.faceX * 70;
    const y = player.y + player.faceY * 70;
    structures.shelters.push({ x, y });
    player.shelters += 1;
    return { built: 'shelter', x, y };
  }
  if (name === 'torch') {
    player.torchLit = true;
    player.torchFuel = 120;
    return { built: 'torch' };
  }
  if (name === 'cook') {
    player.food += 1;
    return { built: 'meal' };
  }
  if (name === 'sturdyAxe') {
    player.sturdyAxe = true;
    return { built: 'sturdyAxe' };
  }
  return null;
}

/** The nearest campfire within its light, or null. */
export function nearestCampfire(structures, x, y, range) {
  let best = null;
  let bestDist = range;
  for (const fire of structures.campfires) {
    const dist = Math.hypot(fire.x - x, fire.y - y);
    if (dist < bestDist) {
      best = fire;
      bestDist = dist;
    }
  }
  return best;
}

/** Is the player inside any shelter's dry, warm roof? */
export function insideShelter(structures, x, y) {
  for (const shelter of structures.shelters) {
    if (Math.hypot(shelter.x - x, shelter.y - y) < 110) return shelter;
  }
  return null;
}

/** The five recipes in the order the HUD shows them. */
export function recipeList() {
  return ['campfire', 'torch', 'shelter', 'cook', 'sturdyAxe'];
}
