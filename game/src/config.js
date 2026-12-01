// Every tuning number and colour in one place. The world is a 2560x1600 vale; the
// renderer shows a 1280x720 window of it through a camera that follows the ranger.

export const WORLD = { width: 2560, height: 1600 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: 120 s of daylight, a 15 s dusk, 45 s of night. Night is when it gets dangerous. */
export const DAY_LENGTH = 180;
export const DAY_FRACTION = 120 / DAY_LENGTH;
export const DUSK_FRACTION = 135 / DAY_LENGTH;
/** Survive this many nights and dawn breaks on the win screen. */
export const NIGHTS_TO_WIN = 3;

export const PLAYER = {
  radius: 16,
  speed: 205,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  /** Hunger lost per second; a full belly lasts about four minutes. */
  hungerDrain: 0.42,
  /** Warmth lost per second at night, away from fire, shelter or torch. */
  coldDrain: 2.2,
  /** Health lost per second while starving or freezing. */
  starveDrain: 2.0,
  freezeDrain: 3.0,
  /** Health regained per second while fed, warm and by a fire. */
  fireRegen: 2.5,
  attackRange: 78,
  attackArc: 1.15,
  attackCooldown: 0.38,
  invulnerable: 0.7,
};

export const GATHER = {
  /** Seconds of holding E to finish one gather. */
  time: 1.1,
  /** How close you must stand to gather. */
  range: 78,
  treeYield: 2,
  rockYield: 2,
  bushYield: 2,
  grassYield: 2,
  /** Hits a resource survives before it is spent. */
  treeHits: 3,
  rockHits: 3,
  bushHits: 2,
  grassHits: 1,
  /** Seconds before a spent resource regrows somewhere new. */
  regrow: 45,
};

/** Crafting recipes: key, name, cost, and what it does. */
export const RECIPES = [
  { key: '1', id: 'fire', name: 'Campfire', cost: { wood: 5, stone: 3 }, blurb: 'Light + warmth. Wolves will not cross its glow.' },
  { key: '2', id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, blurb: 'Carry light. Slows the cold, keeps wolves at arm\u2019s length.' },
  { key: '3', id: 'spear', name: 'Wooden Spear', cost: { wood: 3, stone: 2 }, blurb: 'Double attack damage. Wolves go down in two hits.' },
  { key: '4', id: 'shelter', name: 'Lean-to Shelter', cost: { wood: 8, fiber: 4 }, blurb: 'A roof to rest under: warmth comes back fast nearby.' },
];

export const FOOD = {
  berryHunger: 16,
  cookedHunger: 45,
  /** Berries spent per cooked meal at a campfire. */
  cookCost: 2,
};

export const WOLF = {
  radius: 15,
  hp: 3,
  speed: 138,
  damage: 9,
  attackCooldown: 1.1,
  /** Wolves will not step inside a campfire's glow. */
  fireKeepOut: 215,
  /** A lit torch keeps them this far away. */
  torchKeepOut: 105,
  /** At most this many wolves hunting at once. */
  maxPack: 5,
};

export const FIRE = { lightRadius: 230, warmthRadius: 240 };
export const SHELTER = { warmthRadius: 170 };
export const TORCH = { lightRadius: 165, duration: 75 };

export const SCORE = { gather: 10, build: 50, wolf: 25, cooked: 15, night: 100 };

export const PALETTE = {
  backdrop: '#0b1020',
  grass: '#4d7a3a',
  grassDark: '#42682f',
  grassLight: '#5d8f45',
  dirt: '#8a6b48',
  dirtDark: '#75593c',
  pond: '#3f7d9e',
  pondDeep: '#2f5f7d',
  pine: '#2c5a34',
  pineDark: '#22482a',
  pineSnow: '#3d7350',
  trunk: '#6b4a2f',
  rock: '#8d8d94',
  rockDark: '#6f6f76',
  berry: '#c94f6d',
  bush: '#3c6b35',
  grassTuft: '#7fae56',
  flower: '#e8c95a',
  playerCloak: '#b8452e',
  playerHood: '#8f3320',
  playerSkin: '#e8b98a',
  wolf: '#5c6470',
  wolfDark: '#454b56',
  wolfEye: '#ffd23e',
  fireCore: '#ffd23e',
  fireMid: '#ff8c2e',
  fireOuter: '#e5532e',
  ember: '#ffb347',
  panel: '#1c2438',
  panelEdge: '#3a4a6b',
  text: '#f2ead8',
  muted: '#b9c0a8',
  health: '#e5534b',
  hunger: '#f2a541',
  warmth: '#4fc3f7',
  night: '#070d1f',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-vale.best';
