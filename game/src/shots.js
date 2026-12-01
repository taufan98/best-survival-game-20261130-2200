// The screenshot scenes behind ?shot=cover|night|gather|win. Each one stages a real game
// state — a fresh world, then placed resources, structures, wolves and inventory — and
// runs it forward a few seconds so flames flicker and embers drift, so the frame is what
// a short game really looks like and the same seed always gives the same frame.
import { DAY_LENGTH, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

function runSeconds(world, seconds, controls) {
  for (let i = 0; i < seconds / STEP; i += 1) {
    world.step(STEP, controls || { dir: { x: 0, y: 0 }, gatherHeld: false, click: false, mouse: { x: 0, y: 0 }, craft: [], eat: false, cook: false }, null);
  }
}

function stockUp(world) {
  world.state.inv = { wood: 12, stone: 8, berries: 9, fiber: 6, cooked: 2 };
  world.state.stats.gathered = 14;
  world.state.stats.built = 2;
  world.state.score = 340;
}

function buildCamp(world) {
  const p = world.state.player;
  world.state.structures.push({ kind: 'shelter', x: p.x - 90, y: p.y - 90, flame: 0 });
  world.state.structures.push({ kind: 'fire', x: p.x + 110, y: p.y + 40, flame: 0, fuel: 82, lit: true });
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * score to show. Any other name is the cover.
 */
export function stageShot(name, world) {
  world.reset();
  const p = world.state.player;
  if (name === 'night') {
    // Deep night: the fire is the only warm place, and the pack is circling it.
    world.state.time = DAY_LENGTH * 0.86;
    stockUp(world);
    buildCamp(world);
    p.torchTime = 60;
    p.hasSpear = true;
    p.hunger = 64;
    p.warmth = 71;
    const fire = world.state.structures.find((s) => s.kind === 'fire');
    const angles = [0.4, 2.1, 3.6, 5.2];
    for (let i = 0; i < 4; i += 1) {
      const a = angles[i];
      world.state.wolves.push({
        x: fire.x + Math.cos(a) * 250, y: fire.y + Math.sin(a) * 250,
        hp: i === 0 ? 2 : 3, state: 'hunt', attackCd: 0, growlT: 3, phase: i * 1.7,
      });
    }
    runSeconds(world, 2);
    return { screen: SCREEN_PLAY, best: 340 };
  }
  if (name === 'gather') {
    // Mid-morning, mid-chop: the ring is half full and leaves are flying.
    world.state.time = DAY_LENGTH * 0.22;
    stockUp(world);
    buildCamp(world);
    let tree = null;
    for (const r of world.state.resources) {
      if (r.kind === 'tree' && Math.hypot(r.x - p.x, r.y - p.y) < 700) { tree = r; break; }
    }
    if (tree) {
      p.x = tree.x - 46;
      p.y = tree.y + 20;
      p.face = 0;
      world.state.gatherTarget = tree;
      world.state.gatherProgress = 0.55;
    }
    runSeconds(world, 1.5, { dir: { x: 0, y: 0 }, gatherHeld: true, click: false, mouse: { x: 0, y: 0 }, craft: [], eat: false, cook: false });
    // Hold the ring where the still frame reads best.
    world.state.gatherProgress = 0.55;
    return { screen: SCREEN_PLAY, best: 340 };
  }
  if (name === 'win') {
    // Dawn of day four: three nights survived, the win panel over a quiet vale.
    world.state.time = DAY_LENGTH * 3.02;
    world.state.nightsSurvived = 3;
    world.state.day = 4;
    stockUp(world);
    buildCamp(world);
    p.hasSpear = true;
    p.health = 78;
    p.hunger = 58;
    world.state.stats.wolvesDown = 6;
    world.state.stats.cooked = 3;
    world.state.score = 1240;
    world.state.won = true;
    world.state.over = true;
    runSeconds(world, 1);
    return { screen: SCREEN_WIN, best: 1240 };
  }
  // Cover: a bright morning at camp — fire lit, shelter up, the vale full of things to gather.
  world.state.time = DAY_LENGTH * 0.16;
  stockUp(world);
  buildCamp(world);
  p.hasSpear = true;
  runSeconds(world, 2);
  return { screen: SCREEN_PLAY, best: 340 };
}
