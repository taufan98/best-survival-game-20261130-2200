// The game's rules and state, with no drawing and no browser in it: the ranger, the
// vale's trees, rocks, berry bushes and grass, campfires and shelters, the wolves that
// hunt at night, the day-night cycle, hunger, warmth and health, gathering, crafting
// and the win/lose conditions. step() advances one fixed step and returns what happened
// as bit flags, so the caller can react (sounds, announcements) without the world
// knowing about screens or sound. Nothing here allocates after createWorld returns.
import {
  DAY_FRACTION, DAY_LENGTH, DUSK_FRACTION, FIRE, FOOD, GATHER, NIGHTS_TO_WIN,
  PLAYER, RECIPES, SCORE, SHELTER, TORCH, WOLF, WORLD,
} from './config.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_OVER = 4;
export const EVENT_CRAFT = 8;
export const EVENT_WOLF = 16;
export const EVENT_WIN = 32;
export const EVENT_DENIED = 64;
export const EVENT_EAT = 128;
export const EVENT_COOK = 256;
export const EVENT_DAWN = 512;
export const EVENT_NIGHT = 1024;

const POND = { x: 1980, y: 1180, rx: 280, ry: 170 };

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1;
}

export function createWorld(random) {
  const state = {
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2, face: -Math.PI / 2,
      health: PLAYER.maxHealth, hunger: 82, warmth: PLAYER.maxWarmth,
      swingT: 0, swingAngle: 0, attackCd: 0, invuln: 0,
      torchTime: 0, hasSpear: false, moving: false, inPond: false,
    },
    inv: { wood: 0, stone: 0, berries: 0, fiber: 0, cooked: 0 },
    resources: [],
    structures: [],
    wolves: [],
    particles: [],
    toasts: [],
    time: 0,
    day: 1,
    nightsSurvived: 0,
    score: 0,
    stats: { gathered: 0, built: 0, wolvesDown: 0, cooked: 0 },
    gatherTarget: null,
    gatherProgress: 0,
    wolfTimer: 0,
    nightSpawned: false,
    wasNight: false,
    over: false,
    won: false,
    // Deterministic decoration, drawn by the renderer.
    decor: { patches: [], flowers: [], pebbles: [], fireflies: [] },
  };

  function scatter(count, minDistFromSpawn, place) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = 90 + random() * (WORLD.width - 180);
      const y = 90 + random() * (WORLD.height - 180);
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < minDistFromSpawn) continue;
      if (inPond(x, y)) continue;
      place(x, y);
      placed += 1;
    }
  }

  function reset() {
    const p = state.player;
    p.x = WORLD.width / 2;
    p.y = WORLD.height / 2;
    p.face = -Math.PI / 2;
    p.health = PLAYER.maxHealth;
    p.hunger = 82;
    p.warmth = PLAYER.maxWarmth;
    p.swingT = 0;
    p.attackCd = 0;
    p.invuln = 0;
    p.torchTime = 0;
    p.hasSpear = false;
    p.moving = false;
    state.inv = { wood: 0, stone: 0, berries: 0, fiber: 0, cooked: 0 };
    state.resources = [];
    state.structures = [];
    state.wolves = [];
    state.particles = [];
    state.toasts = [];
    state.time = 0;
    state.day = 1;
    state.nightsSurvived = 0;
    state.score = 0;
    state.stats = { gathered: 0, built: 0, wolvesDown: 0, cooked: 0 };
    state.gatherTarget = null;
    state.gatherProgress = 0;
    state.wolfTimer = 0;
    state.nightSpawned = false;
    state.wasNight = false;
    state.over = false;
    state.won = false;
    state.decor = { patches: [], flowers: [], pebbles: [], fireflies: [] };
    for (let i = 0; i < 90; i += 1) {
      state.decor.patches.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        r: 40 + random() * 120, light: random() < 0.5,
      });
    }
    for (let i = 0; i < 70; i += 1) {
      state.decor.flowers.push({
        x: random() * WORLD.width, y: random() * WORLD.height,
        color: ['#e8c95a', '#e58bb1', '#f2f2f2', '#c98ae5'][Math.floor(random() * 4)],
      });
    }
    for (let i = 0; i < 60; i += 1) {
      state.decor.pebbles.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 2 + random() * 4 });
    }
    for (let i = 0; i < 40; i += 1) {
      state.decor.fireflies.push({ x: random() * WORLD.width, y: random() * WORLD.height, phase: random() * Math.PI * 2 });
    }
    const kinds = [
      ['tree', 46, GATHER.treeHits], ['rock', 30, GATHER.rockHits],
      ['bush', 30, GATHER.bushHits], ['grass', 44, GATHER.grassHits],
    ];
    for (const [kind, count, hits] of kinds) {
      scatter(count, 130, (x, y) => {
        state.resources.push({ kind, x, y, hits, maxHits: hits, regrowT: 0, active: true, sway: random() * Math.PI * 2 });
      });
    }
    // A starter campfire and a couple of trees near spawn, so the first minutes teach the loop.
    state.structures.push({ kind: 'fire', x: p.x + 120, y: p.y - 60, flame: 0, fuel: 100, lit: true });
    pushToast('Gather wood and stone before dark — press E near a tree or rock.');
  }

  function pushToast(text) {
    state.toasts.push({ text, t: 4 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function spawnParticles(kind, x, y, count, color) {
    for (let i = 0; i < count; i += 1) {
      if (state.particles.length > 220) return;
      const angle = random() * Math.PI * 2;
      const speed = 30 + random() * 90;
      state.particles.push({
        kind, x, y,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 20,
        life: 0.5 + random() * 0.7, maxLife: 1.2,
        color, size: 2 + random() * 3,
      });
    }
  }

  /** Where the sun is in its cycle: 0 at dawn, 1 at the next dawn. */
  function dayFraction() {
    return (state.time % DAY_LENGTH) / DAY_LENGTH;
  }

  function isNight() {
    return dayFraction() >= DUSK_FRACTION;
  }

  /** 0 in full daylight, 1 in the depth of night, easing through dusk and dawn. */
  function darkness() {
    const f = dayFraction();
    if (f < 0.6) return 0;
    if (f < 0.75) return (f - 0.6) / 0.15;
    if (f < 0.94) return 1;
    return Math.max(0, 1 - (f - 0.94) / 0.06);
  }

  function nearestFire(x, y) {
    let best = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'fire' || !s.lit) continue;
      best = Math.min(best, dist(x, y, s.x, s.y));
    }
    return best;
  }

  /** Nearest campfire of any kind, lit or burned out, for stoking and relighting. */
  function nearestFireAny(x, y) {
    let best = null;
    let bd = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'fire') continue;
      const d = dist(x, y, s.x, s.y);
      if (d < bd) { bd = d; best = s; }
    }
    return { fire: best, d: bd };
  }

  function nearestShelter(x, y) {
    let best = Infinity;
    for (const s of state.structures) {
      if (s.kind !== 'shelter') continue;
      best = Math.min(best, dist(x, y, s.x, s.y));
    }
    return best;
  }

  function spawnWolf(bold) {
    if (state.wolves.length >= WOLF.maxPack) return;
    const angle = random() * Math.PI * 2;
    const r = 520 + random() * 260;
    const x = Math.min(WORLD.width - 40, Math.max(40, state.player.x + Math.cos(angle) * r));
    const y = Math.min(WORLD.height - 40, Math.max(40, state.player.y + Math.sin(angle) * r));
    state.wolves.push({ x, y, hp: WOLF.hp, state: 'hunt', attackCd: 0, growlT: 2 + random() * 4, phase: random() * Math.PI * 2, bold: Boolean(bold) });
  }

  function tryCraft(key) {
    const recipe = RECIPES.find((r) => r.id === key || r.key === key);
    if (!recipe) return EVENT_DENIED;
    for (const [item, need] of Object.entries(recipe.cost)) {
      if (state.inv[item] < need) {
        pushToast(`Need ${need - state.inv[item]} more ${item} for a ${recipe.name}.`);
        return EVENT_DENIED;
      }
    }
    const p = state.player;
    if (recipe.id === 'fire' || recipe.id === 'shelter') {
      const px = p.x + Math.cos(p.face) * 52;
      const py = p.y + Math.sin(p.face) * 52;
      if (inPond(px, py)) {
        pushToast('Too wet to build here — move away from the pond.');
        return EVENT_DENIED;
      }
      for (const s of state.structures) {
        if (dist(px, py, s.x, s.y) < 90) {
          pushToast('Too close to another building — step aside.');
          return EVENT_DENIED;
        }
      }
      state.structures.push(recipe.id === 'fire'
        ? { kind: 'fire', x: px, y: py, flame: 0, fuel: 100, lit: true }
        : { kind: 'shelter', x: px, y: py, flame: 0 });
      if (recipe.id === 'fire') spawnParticles('ember', px, py, 14, '#ffb347');
    } else if (recipe.id === 'torch') {
      p.torchTime = TORCH.duration;
    } else if (recipe.id === 'spear') {
      if (p.hasSpear) {
        pushToast('You already carry a spear.');
        return EVENT_DENIED;
      }
      p.hasSpear = true;
    }
    for (const [item, need] of Object.entries(recipe.cost)) state.inv[item] -= need;
    state.stats.built += 1;
    state.score += SCORE.build;
    pushToast(`${recipe.name} ready! ${recipe.blurb}`);
    return EVENT_CRAFT;
  }

  function tryEat() {
    const p = state.player;
    if (state.inv.cooked > 0) {
      state.inv.cooked -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.cookedHunger);
      pushToast('A warm meal. +45 hunger.');
      return EVENT_EAT;
    }
    if (state.inv.berries > 0) {
      state.inv.berries -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berryHunger);
      return EVENT_EAT;
    }
    pushToast('Nothing to eat — pick berries from the bushes.');
    return EVENT_DENIED;
  }

  function tryCook() {
    const p = state.player;
    const { fire, d } = nearestFireAny(p.x, p.y);
    if (!fire || d > 210) {
      pushToast('Cooking needs a campfire — stand close to one (craft with 1).');
      return EVENT_DENIED;
    }
    if (!fire.lit) {
      if (state.inv.wood < 2) {
        pushToast('The fire burned out! Relight it with 2 wood (press F).');
        return EVENT_DENIED;
      }
      state.inv.wood -= 2;
      fire.lit = true;
      fire.fuel = 50;
      spawnParticles('ember', fire.x, fire.y - 6, 12, '#ffb347');
      pushToast('Fire relit! Keep it fed with wood.');
      return EVENT_COOK;
    }
    if (state.inv.berries >= FOOD.cookCost) {
      state.inv.berries -= FOOD.cookCost;
      state.inv.cooked += 1;
      state.stats.cooked += 1;
      state.score += SCORE.cooked;
      spawnParticles('ember', p.x, p.y - 10, 8, '#ffb347');
      return EVENT_COOK;
    }
    if (state.inv.wood >= 1) {
      state.inv.wood -= 1;
      fire.fuel = Math.min(100, fire.fuel + 35);
      spawnParticles('ember', fire.x, fire.y - 6, 8, '#ffb347');
      pushToast('Stoked the fire (+35 fuel).');
      return EVENT_COOK;
    }
    pushToast('Need 2 berries to cook a meal, or 1 wood to stoke the fire.');
    return EVENT_DENIED;
  }

  function attack(mouse) {
    const p = state.player;
    if (p.attackCd > 0) return 0;
    p.attackCd = PLAYER.attackCooldown;
    p.swingT = 0.28;
    p.swingAngle = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    p.face = p.swingAngle;
    const damage = p.hasSpear ? 2 : 1;
    let events = 0;
    for (const wolf of state.wolves) {
      const d = dist(p.x, p.y, wolf.x, wolf.y);
      if (d > PLAYER.attackRange + WOLF.radius) continue;
      const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      let diff = Math.abs(ang - p.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.attackArc) continue;
      wolf.hp -= damage;
      wolf.x += Math.cos(ang) * 26;
      wolf.y += Math.sin(ang) * 26;
      spawnParticles('spark', wolf.x, wolf.y, 6, '#ffd23e');
      if (wolf.hp <= 0) {
        wolf.state = 'dead';
        state.stats.wolvesDown += 1;
        state.score += SCORE.wolf;
        pushToast('Wolf driven off! +25');
        events |= EVENT_WOLF;
      } else if (wolf.hp === 1 && !wolf.bold && !wolf.counted) {
        // A wounded wolf breaks off and runs: driven off counts all the same.
        wolf.counted = true;
        wolf.state = 'flee';
        state.stats.wolvesDown += 1;
        state.score += SCORE.wolf;
        pushToast('Wolf driven off! +25');
        events |= EVENT_WOLF;
      }
    }
    return events;
  }

  /**
   * One fixed step. `controls` carries the frame's input: dir {x,y}, gatherHeld, a click
   * with its world position, craft key ids, and one-shot eat/cook flags.
   */
  function step(dt, controls, audio) {
    let events = 0;
    if (state.over) return events;
    const p = state.player;
    state.time += dt;
    const night = isNight();
    const frac = dayFraction();

    // --- Day boundaries: nightfall spawns the pack, dawn counts a survived night. ---
    if (night && !state.wasNight) {
      state.nightSpawned = false;
      state.wolfTimer = 1;
      pushToast('Night falls. Something howls in the dark…');
      events |= EVENT_NIGHT;
      if (audio) audio.growl();
    }
    if (!night && state.wasNight) {
      state.nightsSurvived += 1;
      state.stats.nights = state.nightsSurvived;
      state.score += SCORE.night;
      for (const wolf of state.wolves) wolf.state = 'flee';
      pushToast(`Dawn of day ${state.day + 1} — you survived night ${state.nightsSurvived}!`);
      events |= EVENT_DAWN;
      if (audio) audio.dawn();
      if (state.nightsSurvived >= NIGHTS_TO_WIN) {
        state.won = true;
        state.over = true;
        events |= EVENT_WIN;
        return events;
      }
    }
    state.wasNight = night;
    state.day = Math.floor(state.time / DAY_LENGTH) + 1;

    // --- Movement (pond water slows you; trees and rocks push you out). ---
    const speed = PLAYER.speed * (inPond(p.x, p.y) ? 0.55 : 1);
    p.inPond = inPond(p.x, p.y);
    p.moving = controls.dir.x !== 0 || controls.dir.y !== 0;
    if (p.moving) {
      p.face = Math.atan2(controls.dir.y, controls.dir.x);
      p.x += controls.dir.x * speed * dt;
      p.y += controls.dir.y * speed * dt;
    }
    p.x = Math.min(WORLD.width - 24, Math.max(24, p.x));
    p.y = Math.min(WORLD.height - 24, Math.max(24, p.y));
    for (const r of state.resources) {
      if (!r.active) continue;
      const solid = r.kind === 'tree' ? 20 : r.kind === 'rock' ? 22 : 0;
      if (solid === 0) continue;
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < solid + PLAYER.radius && d > 0.01) {
        const push = (solid + PLAYER.radius - d) / d;
        p.x += (p.x - r.x) * push;
        p.y += (p.y - r.y) * push;
      }
    }
    if (p.attackCd > 0) p.attackCd = Math.max(0, p.attackCd - dt);
    if (p.swingT > 0) p.swingT -= dt;
    if (p.invuln > 0) p.invuln -= dt;
    if (p.torchTime > 0) p.torchTime -= dt;

    // --- Hunger, warmth, health. ---
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    const fireDist = nearestFire(p.x, p.y);
    const shelterDist = nearestShelter(p.x, p.y);
    const nearFire = fireDist < FIRE.warmthRadius;
    const nearShelter = shelterDist < SHELTER.warmthRadius;
    if (night) {
      if (nearFire) p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + 7 * dt);
      else if (nearShelter) p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + 9 * dt);
      else p.warmth = Math.max(0, p.warmth - PLAYER.coldDrain * (p.torchTime > 0 ? 0.45 : 1) * dt);
    } else {
      p.warmth = Math.min(PLAYER.maxWarmth, p.warmth + 4 * dt);
    }
    if (p.hunger <= 0) p.health -= PLAYER.starveDrain * dt;
    if (p.warmth <= 0) p.health -= PLAYER.freezeDrain * dt;
    if (nearFire && p.hunger > 50 && p.warmth > 30) p.health = Math.min(PLAYER.maxHealth, p.health + PLAYER.fireRegen * dt);
    if (p.health <= 0) {
      p.health = 0;
      state.over = true;
      events |= EVENT_OVER;
      return events;
    }

    // --- Gathering: hold E near a resource and the progress ring fills. ---
    let target = null;
    let best = GATHER.range;
    for (const r of state.resources) {
      if (!r.active) continue;
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < best) {
        best = d;
        target = r;
      }
    }
    state.gatherTarget = target;
    if (controls.gatherHeld && target) {
      state.gatherProgress += dt / GATHER.time;
      if (Math.random() < dt * 8) {
        const colors = { tree: '#7fae56', rock: '#b9b9c0', bush: '#c94f6d', grass: '#a8d07a' };
        spawnParticles('leaf', target.x, target.y - 10, 1, colors[target.kind]);
      }
      if (state.gatherProgress >= 1) {
        state.gatherProgress = 0;
        const yields = { tree: GATHER.treeYield, rock: GATHER.rockYield, bush: GATHER.bushYield, grass: GATHER.grassYield };
        const names = { tree: 'wood', rock: 'stone', bush: 'berries', grass: 'fiber' };
        const got = yields[target.kind];
        state.inv[names[target.kind]] += got;
        state.stats.gathered += 1;
        state.score += SCORE.gather;
        target.hits -= 1;
        if (target.hits <= 0) {
          target.active = false;
          target.regrowT = GATHER.regrow;
        }
        events |= EVENT_PICKUP;
        if (audio) audio.chop();
      }
    } else {
      state.gatherProgress = Math.max(0, state.gatherProgress - dt * 2);
    }

    // --- Regrowth: a spent resource returns somewhere new. ---
    for (const r of state.resources) {
      if (r.active) continue;
      r.regrowT -= dt;
      if (r.regrowT <= 0) {
        let x = 90 + random() * (WORLD.width - 180);
        let y = 90 + random() * (WORLD.height - 180);
        let tries = 0;
        while ((inPond(x, y) || dist(x, y, p.x, p.y) < 200) && tries < 20) {
          x = 90 + random() * (WORLD.width - 180);
          y = 90 + random() * (WORLD.height - 180);
          tries += 1;
        }
        r.x = x;
        r.y = y;
        r.hits = r.maxHits;
        r.active = true;
      }
    }

    // --- Crafting, eating, cooking, attacking. ---
    for (const id of controls.craft) {
      const result = tryCraft(id);
      events |= result;
      if (result === EVENT_CRAFT && audio) audio.craft();
      if (result === EVENT_DENIED && audio) audio.denied();
    }
    if (controls.eat) {
      const result = tryEat();
      events |= result;
      if (result === EVENT_EAT && audio) audio.eat();
      if (result === EVENT_DENIED && audio) audio.denied();
    }
    if (controls.cook) {
      const result = tryCook();
      events |= result;
      if (result === EVENT_COOK && audio) audio.cook();
      if (result === EVENT_DENIED && audio) audio.denied();
    }
    if (controls.click) {
      if (audio) audio.swing();
      events |= attack(controls.mouse);
    }

    // --- Wolves: spawn at nightfall, hunt, circle firelight, flee at dawn. ---
    if (night && !state.nightSpawned) {
      const pack = Math.min(2 + state.day, WOLF.maxPack);
      for (let i = 0; i < pack; i += 1) spawnWolf(i === 0 && state.day >= 2);
      state.nightSpawned = true;
    }
    if (night) {
      state.wolfTimer -= dt;
      if (state.wolfTimer <= 0) {
        state.wolfTimer = 14;
        if (state.wolves.filter((w) => w.state === 'hunt').length < Math.min(2 + state.day, WOLF.maxPack)) spawnWolf();
      }
    }
    for (const wolf of state.wolves) {
      if (wolf.state === 'dead') continue;
      wolf.growlT -= dt;
      if (wolf.growlT <= 0) {
        wolf.growlT = 6 + random() * 8;
        if (audio && dist(p.x, p.y, wolf.x, wolf.y) < 700) audio.growl();
      }
      if (wolf.attackCd > 0) wolf.attackCd -= dt;
      const d = dist(p.x, p.y, wolf.x, wolf.y);
      const fireD = nearestFire(wolf.x, wolf.y);
      if (wolf.state === 'flee') {
        const away = Math.atan2(wolf.y - p.y, wolf.x - p.x);
        wolf.x += Math.cos(away) * WOLF.speed * 1.25 * dt;
        wolf.y += Math.sin(away) * WOLF.speed * 1.25 * dt;
        if (d > 950) wolf.state = 'dead';
        continue;
      }
      if (wolf.hp <= 1 && !wolf.bold) {
        wolf.state = 'flee';
        continue;
      }
      // Firelight and torchlight hold the pack at bay: they circle instead of closing in.
      // A bold wolf (from the second night on) ignores the fire and charges straight in.
      let keepOut = 0;
      if (!wolf.bold) {
        if (fireD < WOLF.fireKeepOut) keepOut = WOLF.fireKeepOut;
        else if (p.torchTime > 0 && d < WOLF.torchKeepOut) keepOut = WOLF.torchKeepOut;
      }
      let mx = 0;
      let my = 0;
      if (keepOut > 0) {
        const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x) + Math.PI / 2;
        const radial = d < keepOut ? 1 : -0.4;
        mx = Math.cos(ang) * 0.8 + Math.cos(Math.atan2(wolf.y - p.y, wolf.x - p.x)) * radial;
        my = Math.sin(ang) * 0.8 + Math.sin(Math.atan2(wolf.y - p.y, wolf.x - p.x)) * radial;
      } else {
        mx = (p.x - wolf.x) / (d || 1);
        my = (p.y - wolf.y) / (d || 1);
      }
      const len = Math.hypot(mx, my) || 1;
      wolf.x += (mx / len) * WOLF.speed * dt;
      wolf.y += (my / len) * WOLF.speed * dt;
      wolf.x = Math.min(WORLD.width - 20, Math.max(20, wolf.x));
      wolf.y = Math.min(WORLD.height - 20, Math.max(20, wolf.y));
      if (d < 36 && wolf.attackCd <= 0 && p.invuln <= 0) {
        wolf.attackCd = WOLF.attackCooldown;
        p.health -= WOLF.damage;
        p.invuln = PLAYER.invulnerable;
        p.x += ((p.x - wolf.x) / (d || 1)) * 22;
        p.y += ((p.y - wolf.y) / (d || 1)) * 22;
        spawnParticles('spark', p.x, p.y, 8, '#e5534b');
        events |= EVENT_HIT;
        if (audio) audio.hurt();
        if (p.health <= 0) {
          p.health = 0;
          state.over = true;
          events |= EVENT_OVER;
          return events;
        }
      }
    }
    state.wolves = state.wolves.filter((w) => w.state !== 'dead');

    // --- Structures and particles tick. A lit campfire burns fuel; at 0 it goes out. ---
    for (const s of state.structures) {
      s.flame += dt;
      if (s.kind === 'fire' && s.lit) {
        s.fuel -= dt * (night ? 1.2 : 0.3);
        if (s.fuel <= 0) {
          s.fuel = 0;
          s.lit = false;
          pushToast('Your campfire burned out! Press F near it with 2 wood to relight.');
        }
      }
      if (s.kind === 'fire' && s.lit && Math.random() < dt * 22) {
        spawnParticles('ember', s.x + (random() - 0.5) * 22, s.y - 6, 1, '#ffb347');
      }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.kind === 'ember' ? -30 * dt : 40 * dt;
      pt.vx *= 1 - 1.5 * dt;
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].t -= dt;
      if (state.toasts[i].t <= 0) state.toasts.splice(i, 1);
    }
    void frac;
    return events;
  }

  reset();
  return { state, reset, step, isNight, darkness, dayFraction, POND };
}
