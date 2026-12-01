// Emberwood — gathering: hold E beside a tree, a rock, a berry bush or a
// stump and the woodcutter works it until it gives up what it holds.
import { PLAYER } from './config.js';
import { finishGather, gatherTime, gatherYield, nearestGatherable } from './world.js';

export function createGather() {
  return { target: null, progress: 0, needed: 1, active: false };
}

/**
 * Work the nearest gatherable while E is held. Returns an event when a
 * gather finishes ({ yield, node }) or when the target is lost (null).
 * The swing animation and the chop sound are driven from progress.
 */
export function updateGather(gather, player, world, input, dt) {
  if (!input.gather) {
    gather.target = null;
    gather.progress = 0;
    gather.active = false;
    return null;
  }
  const target = nearestGatherable(world, player.x, player.y, PLAYER.chopRange);
  if (target === null) {
    gather.target = null;
    gather.progress = 0;
    gather.active = false;
    return null;
  }
  if (gather.target !== target) {
    gather.target = target;
    gather.progress = 0;
    gather.needed = gatherTime(target) / (player.sturdyAxe ? 1.6 : 1);
  }
  gather.active = true;
  gather.progress += dt;
  // Face the work.
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const len = Math.hypot(dx, dy) || 1;
  player.faceX = dx / len;
  player.faceY = dy / len;
  player.swing = (player.swing + dt * 3.2) % (Math.PI * 2);
  if (gather.progress >= gather.needed) {
    const result = gatherYield(target);
    finishGather(world, target);
    gather.target = null;
    gather.progress = 0;
    gather.active = false;
    player.swing = 0;
    return { result, node: target };
  }
  return null;
}

/** The work ring's share, 0 to 1, for the progress arc over the target. */
export function gatherProgress(gather) {
  if (!gather.active || !gather.target) return 0;
  return Math.min(1, gather.progress / gather.needed);
}
