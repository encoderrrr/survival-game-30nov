// Emberwood — tuning and constants. One place holds every number the rest
// of the game reads, so balancing is a single-file job.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800, seed: 20261130 };

// A full day lasts this long in real seconds; night is the dangerous half.
export const DAY_SECONDS = 96;
export const NIGHT_SECONDS = 64;
export const CYCLE_SECONDS = DAY_SECONDS + NIGHT_SECONDS;

// How far the camera sees: the view is the whole screen, the world is bigger.
export const CAMERA = { margin: 40 };

export const PLAYER = {
  radius: 16,
  speed: 205,
  rainSpeed: 165,
  chopRange: 74,
  attackRange: 78,
  attackArc: 1.15,
  attackCooldown: 0.42,
  axeDamage: 34,
  sturdyDamage: 55,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  // Hunger drains slowly in the day, faster at night; warmth falls at night
  // and in the rain, and comes back beside a fire or inside a shelter.
  hungerDrainDay: 0.55,
  hungerDrainNight: 0.85,
  warmthDrainNight: 1.5,
  warmthDrainRain: 1.1,
  warmthRegenFire: 9,
  warmthRegenShelter: 6,
  healthRegenFed: 1.6,
  healthDrainStarving: 2.2,
  healthDrainFreezing: 2.6,
};

export const GATHER = {
  treeWood: 3,
  treeTime: 1.6,
  rockStone: 2,
  rockTime: 2.0,
  bushBerries: 4,
  bushTime: 1.1,
  bushRegrow: 45,
  stumpTime: 0.9,
};

// What each recipe costs, and what it gives. Crafting spends one resource
// to save another: wood and stone become fire, light and shelter.
export const RECIPES = {
  campfire: { key: '1', name: 'Campfire', wood: 8, stone: 4, berries: 0, food: 0, blurb: 'light + warmth, wolves keep off' },
  torch: { key: '2', name: 'Torch', wood: 2, stone: 0, berries: 1, food: 0, blurb: 'carry light, wolves give way' },
  shelter: { key: '3', name: 'Shelter', wood: 18, stone: 6, berries: 0, food: 0, blurb: 'rest heals, rain cannot chill you' },
  cook: { key: '4', name: 'Cook meal', wood: 0, stone: 0, berries: 2, food: 0, blurb: '2 berries -> 1 hearty meal' },
  sturdyAxe: { key: '5', name: 'Sturdy axe', wood: 6, stone: 4, berries: 0, food: 0, blurb: 'chop faster, hit harder' },
};

export const EAT = { berries: 14, food: 38 };

export const WOLF = {
  radius: 15,
  speed: 150,
  nightSpeed: 175,
  bite: 9,
  biteCooldown: 1.1,
  health: 70,
  fireKeepOut: 190,
  torchKeepOut: 120,
  maxNight: 4,
};

export const DEER = { radius: 14, speed: 190, health: 40, meat: 2 };

export const WEATHER = {
  rainChancePerDay: 0.55,
  rainMin: 18,
  rainMax: 34,
  fogAtDawn: 14,
};

// Scoring: a day survived is worth the most, then what you built, then
// what you drove off. The death screen shows the same breakdown.
export const SCORE = { perDay: 100, perCraft: 25, perWolf: 15, perDeer: 10 };

export const COLORS = {
  grass: '#4d7a3a',
  grassDark: '#3f6b31',
  dirt: '#7a5c3e',
  pine: '#2c5a2e',
  pineDark: '#234a26',
  oak: '#5d7d2e',
  trunk: '#5a3d24',
  rock: '#8a8d90',
  rockDark: '#6e7174',
  berry: '#a03a5e',
  water: '#3f6f8e',
  waterDeep: '#2e5a74',
  fire: '#ff9a2e',
  fireCore: '#ffd23e',
  night: 'rgba(8, 12, 34, 0.82)',
  dusk: 'rgba(30, 16, 44, 0.45)',
};
