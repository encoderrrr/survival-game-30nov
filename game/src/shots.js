// Emberwood — the staged screenshot scenes behind ?shot=day|night|craft|title.
// Each one sets the same live game to a chosen moment — a real state of the
// real rules, frozen for the camera — so a screenshot shows what a short
// game actually looks like, and the same seed always stages the same frame.
import { DAY_SECONDS, NIGHT_SECONDS } from './config.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';
import { craft } from './craft.js';
import { spawnWolf, spawnDeer } from './creatures.js';

/** Put the player, a fire and a deer where the day scene wants them. */
function stageDay(game) {
  game.clock.time = DAY_SECONDS * 0.45;
  game.clock.raining = false;
  game.clock.fog = 0;
  const player = game.player;
  player.wood = 14;
  player.stone = 8;
  player.berries = 6;
  player.food = 1;
  player.health = 92;
  player.hunger = 78;
  player.warmth = 88;
  // A campfire already built, a tree already felled beside it.
  player.faceX = 1;
  player.faceY = 0.3;
  craft(player, game.structures, 'campfire');
  const stump = game.world.stumps[0];
  if (stump) {
    player.x = stump.x + 90;
    player.y = stump.y + 40;
  }
  // A deer grazing in view, and a wolf's shape at the tree line, far off.
  spawnDeer(game.creatures);
  const deer = game.creatures.deer[0];
  if (deer) {
    deer.x = player.x + 260;
    deer.y = player.y - 130;
  }
  game.camera.x = Math.max(0, Math.min(2600 - 1280, player.x - 640));
  game.camera.y = Math.max(0, Math.min(1800 - 720, player.y - 360));
  game.screen = SCREEN_PLAY;
}

/** Night, the fire lit, the torch lit, wolves closing in on the light. */
function stageNight(game) {
  game.clock.time = DAY_SECONDS + NIGHT_SECONDS * 0.45;
  game.clock.raining = false;
  game.clock.fog = 0;
  const player = game.player;
  player.wood = 12;
  player.stone = 6;
  player.berries = 3;
  player.food = 2;
  player.health = 71;
  player.hunger = 54;
  player.warmth = 63;
  player.torchLit = true;
  player.torchFuel = 90;
  player.faceX = 0.7;
  player.faceY = -0.7;
  craft(player, game.structures, 'campfire');
  const fire = game.structures.campfires[0];
  if (fire) {
    player.x = fire.x + 60;
    player.y = fire.y + 70;
  }
  // Three wolves at the edge of the firelight, closing in.
  const angles = [0.4, 2.4, 4.4];
  angles.forEach((angle, i) => {
    const fx = fire ? fire.x : player.x;
    const fy = fire ? fire.y : player.y;
    spawnWolf(game.creatures, fx + Math.cos(angle) * 165, fy + Math.sin(angle) * 155);
    const wolf = game.creatures.wolves[i];
    if (wolf) wolf.health = 70 - i * 12;
  });
  game.camera.x = Math.max(0, Math.min(2600 - 1280, player.x - 640));
  game.camera.y = Math.max(0, Math.min(1800 - 720, player.y - 360));
  game.screen = SCREEN_PLAY;
}

/** A built camp: shelter up, fire burning, a full pack, the bench open. */
function stageCraft(game) {
  game.clock.time = DAY_SECONDS * 0.6;
  game.clock.raining = false;
  game.clock.fog = 0;
  const player = game.player;
  player.wood = 30;
  player.stone = 14;
  player.berries = 8;
  player.food = 3;
  player.health = 96;
  player.hunger = 84;
  player.warmth = 95;
  player.sturdyAxe = true;
  player.crafted = 4;
  // The fire to the side, the shelter below, so neither hides the other.
  player.faceX = 1;
  player.faceY = 0;
  craft(player, game.structures, 'campfire');
  player.faceX = 0;
  player.faceY = 1;
  craft(player, game.structures, 'shelter');
  const shelter = game.structures.shelters[0];
  if (shelter) {
    player.x = shelter.x + 30;
    player.y = shelter.y + 90;
  }
  spawnDeer(game.creatures);
  const deer = game.creatures.deer[0];
  if (deer) {
    deer.x = player.x - 300;
    deer.y = player.y - 160;
  }
  game.camera.x = Math.max(0, Math.min(2600 - 1280, player.x - 640));
  game.camera.y = Math.max(0, Math.min(1800 - 720, player.y - 360));
  game.screen = SCREEN_PLAY;
}

/** The title over the world at dawn, fog still on the clearing. */
function stageTitle(game) {
  game.clock.time = 2;
  game.clock.fog = 0.55;
  game.clock.raining = false;
  game.camera.x = Math.max(0, Math.min(2600 - 1280, game.player.x - 640));
  game.camera.y = Math.max(0, Math.min(1800 - 720, game.player.y - 360));
  game.screen = SCREEN_TITLE;
}

/**
 * Set the game to the named scene (day, night, craft or title) and return
 * the screen to draw. Any other name stages the day scene.
 */
export function stageShot(name, game) {
  game.reset();
  if (name === 'night') stageNight(game);
  else if (name === 'craft') stageCraft(game);
  else if (name === 'title') stageTitle(game);
  else stageDay(game);
  return game.screen;
}
