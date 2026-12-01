// Drawing only: the vale, its trees and wolves, the ranger, the campfires, the night
// lighting, and the HUD and panels. The camera follows the ranger across the 2560x1600
// world; the HUD is drawn in screen space on top. Text that holds a number is rebuilt
// only when the number changes, so a frame allocates nothing.
import { FIRE, FONT, GATHER, PALETTE, PLAYER, RECIPES, SHELTER, TORCH, VIEW, WOLF, WORLD } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const BAR = { w: 210, h: 18, gap: 8 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas, world) {
  const context = canvas.getContext('2d');
  const light = document.createElement('canvas');
  const lightCtx = light.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const camera = { x: 0, y: 0, scale: 1 };
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const dayLabel = cachedLabel('Day ');
  const invLabels = {};
  for (const key of ['wood', 'stone', 'berries', 'fiber', 'cooked']) invLabels[key] = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    light.width = width;
    light.height = height;
    view.scale = Math.min(width / VIEW.width, height / VIEW.height);
    view.x = (width - VIEW.width * view.scale) / 2;
    view.y = (height - VIEW.height * view.scale) / 2;
    camera.scale = view.scale;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function updateCamera(state) {
    camera.x = Math.min(WORLD.width - VIEW.width, Math.max(0, state.player.x - VIEW.width / 2));
    camera.y = Math.min(WORLD.height - VIEW.height, Math.max(0, state.player.y - VIEW.height / 2));
  }

  function worldToScreen(x, y) {
    return { x: (x - camera.x) * camera.scale, y: (y - camera.y) * camera.scale };
  }

  // ---- terrain ----

  function drawTerrain(state) {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, WORLD.width, WORLD.height);
    for (const patch of state.decor.patches) {
      context.fillStyle = patch.light ? PALETTE.grassLight : PALETTE.grassDark;
      context.globalAlpha = 0.55;
      context.beginPath();
      context.ellipse(patch.x, patch.y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
    // The pond: shore, deep water, and a slow shimmer.
    const pond = world.POND;
    context.fillStyle = '#c9a86a';
    context.beginPath();
    context.ellipse(pond.x, pond.y, pond.rx + 14, pond.ry + 12, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pondDeep;
    context.beginPath();
    context.ellipse(pond.x, pond.y - 8, pond.rx * 0.62, pond.ry * 0.55, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.25)';
    context.lineWidth = 2;
    const t = state.time;
    for (let i = 0; i < 3; i += 1) {
      context.beginPath();
      context.ellipse(pond.x - 60 + i * 60, pond.y + Math.sin(t * 0.7 + i * 2) * 8, 34 - i * 7, 7, 0, 0, Math.PI * 2);
      context.stroke();
    }
    for (const f of state.decor.flowers) {
      context.fillStyle = f.color;
      context.beginPath();
      context.arc(f.x, f.y, 3, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.grassTuft;
      context.fillRect(f.x - 1, f.y + 2, 2, 5);
    }
    for (const peb of state.decor.pebbles) {
      context.fillStyle = '#7a7a72';
      context.beginPath();
      context.arc(peb.x, peb.y, peb.r, 0, Math.PI * 2);
      context.fill();
    }
  }

  // ---- entities, drawn in y order so nearer things overlap farther ones ----

  function drawTree(r, time) {
    const sway = Math.sin(time * 1.1 + r.sway) * 2;
    context.fillStyle = PALETTE.trunk;
    context.fillRect(r.x - 5, r.y - 8, 10, 22);
    const layers = [
      { y: -58, w: 30 }, { y: -38, w: 42 }, { y: -16, w: 54 },
    ];
    for (const layer of layers) {
      context.fillStyle = PALETTE.pine;
      context.beginPath();
      context.moveTo(r.x - layer.w + sway, r.y + layer.y + 22);
      context.lineTo(r.x + sway, r.y + layer.y);
      context.lineTo(r.x + layer.w + sway, r.y + layer.y + 22);
      context.closePath();
      context.fill();
    }
    context.fillStyle = PALETTE.pineSnow;
    context.beginPath();
    context.moveTo(r.x - 12 + sway, r.y - 44);
    context.lineTo(r.x + sway, r.y - 58);
    context.lineTo(r.x + 12 + sway, r.y - 44);
    context.closePath();
    context.fill();
  }

  function drawRock(r) {
    context.fillStyle = PALETTE.rockDark;
    context.beginPath();
    context.moveTo(r.x - 24, r.y + 8);
    context.lineTo(r.x - 14, r.y - 20);
    context.lineTo(r.x + 6, r.y - 26);
    context.lineTo(r.x + 24, r.y - 6);
    context.lineTo(r.x + 18, r.y + 10);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.rock;
    context.beginPath();
    context.moveTo(r.x - 18, r.y + 4);
    context.lineTo(r.x - 10, r.y - 16);
    context.lineTo(r.x + 4, r.y - 20);
    context.lineTo(r.x + 16, r.y - 4);
    context.lineTo(r.x + 10, r.y + 6);
    context.closePath();
    context.fill();
    context.fillStyle = '#c9c9cf';
    context.beginPath();
    context.moveTo(r.x - 8, r.y - 14);
    context.lineTo(r.x + 2, r.y - 18);
    context.lineTo(r.x + 8, r.y - 8);
    context.closePath();
    context.fill();
  }

  function drawBush(r) {
    const left = r.hits / r.maxHits;
    context.fillStyle = PALETTE.bush;
    for (const [dx, dy, rad] of [[-14, 0, 14], [0, -8, 17], [14, 0, 14], [0, 4, 15]]) {
      context.beginPath();
      context.arc(r.x + dx, r.y + dy, rad, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = PALETTE.berry;
    const berries = Math.round(7 * left);
    for (let i = 0; i < berries; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      context.beginPath();
      context.arc(r.x + Math.cos(a) * 13, r.y - 2 + Math.sin(a) * 8, 3.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGrassTuft(r, time) {
    const sway = Math.sin(time * 1.6 + r.sway) * 3;
    context.strokeStyle = PALETTE.grassTuft;
    context.lineWidth = 3;
    context.lineCap = 'round';
    for (const [dx, h] of [[-8, 18], [0, 24], [8, 18]]) {
      context.beginPath();
      context.moveTo(r.x + dx, r.y + 4);
      context.quadraticCurveTo(r.x + dx + sway, r.y - h / 2, r.x + dx + sway * 1.6, r.y - h);
      context.stroke();
    }
  }

  function drawFire(s, time) {
    const flick = Math.sin(time * 11 + s.flame * 3) * 2 + Math.sin(time * 23) * 1.5;
    context.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      context.beginPath();
      context.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 6, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#3a2a1a';
    context.beginPath();
    context.ellipse(s.x, s.y, 17, 9, 0, 0, Math.PI * 2);
    context.fill();
    if (!s.lit) {
      // Burned out: cold ash and a thin wisp of smoke.
      context.fillStyle = '#555550';
      context.beginPath();
      context.ellipse(s.x, s.y, 12, 5, 0, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 0.4;
      context.fillStyle = '#cfcfc9';
      const wisp = (Math.sin(time * 1.4) * 4);
      context.beginPath();
      context.arc(s.x + wisp, s.y - 22 - ((time * 8) % 14), 4, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;
      return;
    }
    // Three flame tongues, flickering.
    const flames = [
      { c: PALETTE.fireOuter, h: 30, w: 13 },
      { c: PALETTE.fireMid, h: 22, w: 9 },
      { c: PALETTE.fireCore, h: 13, w: 5 },
    ];
    for (const f of flames) {
      context.fillStyle = f.c;
      context.beginPath();
      context.moveTo(s.x - f.w, s.y - 2);
      context.quadraticCurveTo(s.x - f.w * 0.4 + flick, s.y - f.h * 0.7, s.x + flick * 0.5, s.y - f.h);
      context.quadraticCurveTo(s.x + f.w * 0.4 + flick, s.y - f.h * 0.7, s.x + f.w, s.y - 2);
      context.closePath();
      context.fill();
    }
    // Fuel bar over a lit fire.
    context.fillStyle = 'rgba(0,0,0,0.55)';
    context.fillRect(s.x - 22, s.y - 52, 44, 6);
    context.fillStyle = s.fuel > 25 ? PALETTE.fireMid : PALETTE.health;
    context.fillRect(s.x - 21, s.y - 51, 42 * Math.max(0, s.fuel / 100), 4);
  }

  function drawShelter(s) {
    context.strokeStyle = '#5d4126';
    context.lineWidth = 5;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(s.x - 34, s.y + 12);
    context.lineTo(s.x - 30, s.y - 34);
    context.moveTo(s.x + 34, s.y + 12);
    context.lineTo(s.x + 30, s.y - 34);
    context.stroke();
    context.fillStyle = '#a87c4a';
    context.beginPath();
    context.moveTo(s.x - 42, s.y - 30);
    context.lineTo(s.x + 42, s.y - 30);
    context.lineTo(s.x + 34, s.y + 12);
    context.lineTo(s.x - 34, s.y + 12);
    context.closePath();
    context.fill();
    context.fillStyle = '#8a6238';
    for (let i = -3; i <= 3; i += 1) {
      context.fillRect(s.x + i * 11 - 2, s.y - 28, 4, 36);
    }
    context.fillStyle = '#7a5a3a';
    context.beginPath();
    context.ellipse(s.x, s.y + 8, 22, 6, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawPlayer(p, time) {
    const blink = p.invuln > 0 && Math.floor(p.invuln * 10) % 2 === 0;
    if (blink) return;
    const bob = p.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 1;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Spear, carried over the shoulder.
    if (p.hasSpear) {
      const a = p.face + 0.5;
      context.strokeStyle = '#8a6238';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(p.x - Math.cos(a) * 22, p.y - Math.sin(a) * 22 - 4);
      context.lineTo(p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 22 - 4);
      context.stroke();
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      context.moveTo(p.x + Math.cos(a) * 30, p.y + Math.sin(a) * 30 - 4);
      context.lineTo(p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 22 - 8);
      context.lineTo(p.x + Math.cos(a) * 22, p.y + Math.sin(a) * 22);
      context.closePath();
      context.fill();
    }
    // Cloak body.
    context.fillStyle = PALETTE.playerCloak;
    context.beginPath();
    context.moveTo(p.x, p.y - 16 + bob * 0.4);
    context.quadraticCurveTo(p.x + 15, p.y - 6, p.x + 13, p.y + 12);
    context.quadraticCurveTo(p.x, p.y + 16, p.x - 13, p.y + 12);
    context.quadraticCurveTo(p.x - 15, p.y - 6, p.x, p.y - 16 + bob * 0.4);
    context.fill();
    // Belt and satchel.
    context.fillStyle = '#5d4126';
    context.fillRect(p.x - 12, p.y + 2, 24, 4);
    context.fillStyle = '#8a6238';
    context.fillRect(p.x + 6, p.y + 4, 8, 9);
    // Hooded head, facing the walk direction.
    const fx = Math.cos(p.face) * 4;
    const fy = Math.sin(p.face) * 3;
    context.fillStyle = PALETTE.playerHood;
    context.beginPath();
    context.arc(p.x + fx * 0.5, p.y - 18 + bob * 0.4, 10, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.playerSkin;
    context.beginPath();
    context.arc(p.x + fx, p.y - 17 + bob * 0.4, 6.5, 0, Math.PI * 2);
    context.fill();
    // Torch flame in hand.
    if (p.torchTime > 0) {
      const tx = p.x - Math.cos(p.face) * 18;
      const ty = p.y - Math.sin(p.face) * 18 - 6;
      context.strokeStyle = '#8a6238';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(tx, ty + 10);
      context.lineTo(tx, ty - 4);
      context.stroke();
      const fl = Math.sin(time * 13) * 2;
      context.fillStyle = PALETTE.fireMid;
      context.beginPath();
      context.moveTo(tx - 5, ty - 4);
      context.quadraticCurveTo(tx + fl, ty - 18, tx, ty - 20);
      context.quadraticCurveTo(tx - fl, ty - 18, tx + 5, ty - 4);
      context.closePath();
      context.fill();
    }
    // Swing arc while attacking.
    if (p.swingT > 0) {
      const prog = 1 - p.swingT / 0.28;
      const a0 = p.swingAngle - 1.1 + prog * 1.6;
      context.strokeStyle = 'rgba(255,255,255,0.85)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(p.x, p.y, 58, a0, a0 + 0.7);
      context.stroke();
      context.strokeStyle = 'rgba(255,210,62,0.7)';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(p.x, p.y, 48, a0, a0 + 0.7);
      context.stroke();
    }
  }

  function drawWolf(w, time, night) {
    const run = Math.sin(time * 10 + w.phase) * 3;
    context.fillStyle = 'rgba(0,0,0,0.3)';
    context.beginPath();
    context.ellipse(w.x, w.y + 12, 18, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Tail, body, head.
    const dir = Math.atan2(world.state.player.y - w.y, world.state.player.x - w.x);
    const tx = Math.cos(dir + Math.PI) * 20;
    const ty = Math.sin(dir + Math.PI) * 20;
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 6;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(w.x + tx * 0.7, w.y + ty * 0.7 - 4);
    context.quadraticCurveTo(w.x + tx * 1.2, w.y + ty * 1.2 - 10, w.x + tx, w.y + ty - 16);
    context.stroke();
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.ellipse(w.x, w.y, 22, 12, dir * 0.15, 0, Math.PI * 2);
    context.fill();
    const hx = w.x + Math.cos(dir) * 20;
    const hy = w.y + Math.sin(dir) * 8 - 4;
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.moveTo(hx - 6, hy - 6);
    context.lineTo(hx - 10, hy - 16);
    context.lineTo(hx - 1, hy - 9);
    context.moveTo(hx + 6, hy - 6);
    context.lineTo(hx + 10, hy - 16);
    context.lineTo(hx + 1, hy - 9);
    context.fill();
    context.fillStyle = PALETTE.wolf;
    context.beginPath();
    context.arc(hx, hy, 9, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.wolfDark;
    context.beginPath();
    context.ellipse(hx + Math.cos(dir) * 8, hy + Math.sin(dir) * 3 + 2, 6, 4.5, dir, 0, Math.PI * 2);
    context.fill();
    // Legs.
    context.strokeStyle = PALETTE.wolfDark;
    context.lineWidth = 4;
    for (const [lx, ly] of [[-10, 6], [10, 6], [-10, -2], [10, -2]]) {
      context.beginPath();
      context.moveTo(w.x + lx, w.y + ly);
      context.lineTo(w.x + lx + run * (ly > 0 ? 1 : -1) * 0.5, w.y + 12);
      context.stroke();
    }
    // Eyes glow at night.
    context.fillStyle = night ? PALETTE.wolfEye : '#1a1a1a';
    const ex = Math.cos(dir + 0.5) * 5;
    const ey = Math.sin(dir + 0.5) * 3;
    context.beginPath();
    context.arc(hx + ex, hy + ey - 3, 2.2, 0, Math.PI * 2);
    context.arc(hx - ex * 0.4, hy - ey * 0.4 - 3, 2.2, 0, Math.PI * 2);
    context.fill();
    // Wounds show as the pack thins.
    if (w.hp < WOLF.hp) {
      context.fillStyle = PALETTE.health;
      context.fillRect(w.x - 14, w.y - 30, 28 * (w.hp / WOLF.hp), 4);
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      context.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      context.fillStyle = pt.color;
      if (pt.kind === 'ember') {
        context.beginPath();
        context.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
    }
    context.globalAlpha = 1;
  }

  function drawFireflies(state, darknessValue) {
    if (darknessValue < 0.3) return;
    for (const f of state.decor.fireflies) {
      const dx = f.x - state.player.x;
      const dy = f.y - state.player.y;
      if (dx * dx + dy * dy > 700 * 700) continue;
      const glow = (Math.sin(state.time * 2 + f.phase) + 1) / 2;
      context.globalAlpha = glow * darknessValue * 0.9;
      context.fillStyle = '#d8ff7a';
      context.beginPath();
      context.arc(f.x + Math.sin(state.time + f.phase) * 8, f.y + Math.cos(state.time * 0.7 + f.phase) * 6, 2.4, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawWorld(state, darknessValue) {
    updateCamera(state);
    context.setTransform(view.scale, 0, 0, view.scale, view.x - camera.x * view.scale, view.y - camera.y * view.scale);
    drawTerrain(state);
    // One y-sorted pass: resources, structures, wolves and the ranger overlap properly.
    const drawables = [];
    for (const r of state.resources) if (r.active) drawables.push({ y: r.y, draw: () => {
      if (r.kind === 'tree') drawTree(r, state.time);
      else if (r.kind === 'rock') drawRock(r);
      else if (r.kind === 'bush') drawBush(r);
      else drawGrassTuft(r, state.time);
    } });
    for (const s of state.structures) drawables.push({ y: s.y + 12, draw: () => {
      if (s.kind === 'fire') drawFire(s, state.time);
      else drawShelter(s);
    } });
    for (const w of state.wolves) drawables.push({ y: w.y + 12, draw: () => drawWolf(w, state.time, darknessValue > 0.5) });
    drawables.push({ y: state.player.y + 14, draw: () => drawPlayer(state.player, state.time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawParticles(state);
    drawFireflies(state, darknessValue);
    // Gather progress ring over the resource being worked.
    if (state.gatherTarget && state.gatherProgress > 0) {
      const r = state.gatherTarget;
      context.strokeStyle = 'rgba(0,0,0,0.5)';
      context.lineWidth = 6;
      context.beginPath();
      context.arc(r.x, r.y - 34, 14, 0, Math.PI * 2);
      context.stroke();
      context.strokeStyle = '#ffd23e';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(r.x, r.y - 34, 14, -Math.PI / 2, -Math.PI / 2 + state.gatherProgress * Math.PI * 2);
      context.stroke();
    }
    // Night lighting: a dark overlay with holes punched for every light.
    if (darknessValue > 0.02) {
      lightCtx.setTransform(1, 0, 0, 1, 0, 0);
      lightCtx.globalCompositeOperation = 'source-over';
      lightCtx.clearRect(0, 0, light.width, light.height);
      lightCtx.fillStyle = `rgba(6,10,28,${(darknessValue * 0.86).toFixed(3)})`;
      lightCtx.fillRect(0, 0, light.width, light.height);
      lightCtx.globalCompositeOperation = 'destination-out';
      const punch = (wx, wy, radius, strength) => {
        const s = worldToScreen(wx, wy);
        const g = lightCtx.createRadialGradient(s.x, s.y, 8, s.x, s.y, radius * camera.scale);
        g.addColorStop(0, `rgba(0,0,0,${strength})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        lightCtx.fillStyle = g;
        lightCtx.beginPath();
        lightCtx.arc(s.x, s.y, radius * camera.scale, 0, Math.PI * 2);
        lightCtx.fill();
      };
      const p = state.player;
      punch(p.x, p.y, 150, 0.75);
      if (p.torchTime > 0) punch(p.x, p.y, TORCH.lightRadius, 0.95);
      for (const s of state.structures) {
        if (s.kind === 'fire') {
          if (s.lit) punch(s.x, s.y, FIRE.lightRadius, 0.97);
        } else punch(s.x, s.y, 130, 0.6);
      }
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.drawImage(light, 0, 0);
    }
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  // ---- HUD (screen space) ----

  function bar(x, y, value, max, color, label) {
    // Label inside the bar on the left, value inside on the right: one self-contained row.
    context.fillStyle = 'rgba(10,14,26,0.72)';
    roundRect(x - 4, y - 4, BAR.w + 8, BAR.h + 8, 6);
    context.fill();
    context.fillStyle = '#2a3247';
    context.fillRect(x, y, BAR.w, BAR.h);
    context.fillStyle = color;
    context.fillRect(x, y, Math.max(0, (BAR.w * value) / max), BAR.h);
    context.strokeStyle = 'rgba(255,255,255,0.35)';
    context.lineWidth = 1;
    context.strokeRect(x + 0.5, y + 0.5, BAR.w - 1, BAR.h - 1);
    text(label, x + 7, y + BAR.h / 2 + 1, 12, '#ffffff', 'left', 'middle');
    text(String(Math.ceil(value)), x + BAR.w - 7, y + BAR.h / 2 + 1, 12, '#ffffff', 'right', 'middle');
  }

  function drawHud(state, best, darknessValue) {
    const p = state.player;
    // Top-left vitals: three labelled rows, then torch/spear status, then the inventory.
    bar(20, 20, p.health, PLAYER.maxHealth, PALETTE.health, '❤ Health');
    bar(20, 20 + (BAR.h + BAR.gap), p.hunger, PLAYER.maxHunger, PALETTE.hunger, '🍖 Hunger');
    bar(20, 20 + (BAR.h + BAR.gap) * 2, p.warmth, PLAYER.maxWarmth, PALETTE.warmth, '🔥 Warmth');
    let statusY = 20 + (BAR.h + BAR.gap) * 2 + BAR.h + 8;
    if (p.torchTime > 0) { text(`Torch ${Math.ceil(p.torchTime)}s`, 20, statusY + 4, 14, PALETTE.ember, 'left', 'top'); statusY += 20; }
    if (p.hasSpear) { text('🗡 Spear ready', 20, statusY + 4, 14, PALETTE.text, 'left', 'top'); statusY += 20; }
    const invY = statusY + 10;

    // Top-centre: day and the sun/moon dial.
    const frac = world.dayFraction();
    const night = darknessValue > 0.5;
    const phase = night ? 'Night' : frac > 0.6 ? 'Dusk' : frac > 0.35 ? 'Afternoon' : frac < 0.08 ? 'Dawn' : 'Morning';
    text(dayLabel(state.day) + ` — ${phase}`, VIEW.width / 2, 26, 22, PALETTE.text, 'center', 'top');
    context.fillStyle = 'rgba(10,14,26,0.72)';
    context.beginPath();
    context.arc(VIEW.width / 2, 62, 17, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(VIEW.width / 2, 62, 17, 0, Math.PI * 2);
    context.stroke();
    const dialAngle = -Math.PI / 2 + frac * Math.PI * 2;
    context.fillStyle = night ? '#e8e4c9' : '#ffd23e';
    context.beginPath();
    context.arc(VIEW.width / 2 + Math.cos(dialAngle) * 11, 62 + Math.sin(dialAngle) * 11, 5, 0, Math.PI * 2);
    context.fill();
    // Nights survived: three moons.
    for (let i = 0; i < 3; i += 1) {
      text(i < state.nightsSurvived ? '🌙' : '☆', VIEW.width / 2 - 26 + i * 26, 92, 18, i < state.nightsSurvived ? '#ffd23e' : PALETTE.muted, 'center', 'top');
    }

    // Top-right: score.
    text(scoreLabel(state.score), VIEW.width - 20, 26, 22, PALETTE.text, 'right', 'top');
    text(bestLabel(best), VIEW.width - 20, 54, 14, PALETTE.muted, 'right', 'top');

    // Inventory, under the vitals on the top-left.
    const items = [
      { key: 'wood', icon: '🪵', name: 'Wood' },
      { key: 'stone', icon: '🪨', name: 'Stone' },
      { key: 'berries', icon: '🫐', name: 'Berries' },
      { key: 'fiber', icon: '🌿', name: 'Fiber' },
      { key: 'cooked', icon: '🍲', name: 'Meals' },
    ];
    let ix = 20;
    for (const item of items) {
      context.fillStyle = 'rgba(10,14,26,0.72)';
      roundRect(ix - 4, invY, 62, 52, 8);
      context.fill();
      text(item.icon, ix + 27, invY + 26, 20, PALETTE.text, 'center', 'top');
      text(String(state.inv[item.key]), ix + 27, invY + 46, 14, PALETTE.text, 'center', 'top');
      ix += 70;
    }

    // Bottom-centre crafting bar.
    const cw = 168;
    const total = RECIPES.length * (cw + 8) - 8;
    let cx = (VIEW.width - total) / 2;
    const cy = VIEW.height - 72;
    for (const recipe of RECIPES) {
      const afford = Object.entries(recipe.cost).every(([k, v]) => state.inv[k] >= v);
      context.fillStyle = afford ? 'rgba(46,74,40,0.85)' : 'rgba(10,14,26,0.72)';
      roundRect(cx, cy, cw, 54, 8);
      context.fill();
      context.strokeStyle = afford ? '#7fae56' : PALETTE.panelEdge;
      context.lineWidth = 1.5;
      roundRect(cx, cy, cw, 54, 8);
      context.stroke();
      text(`[${recipe.key}] ${recipe.name}`, cx + 10, cy + 19, 14, PALETTE.text, 'left', 'top');
      const costText = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      text(costText, cx + 10, cy + 39, 12, afford ? '#a8d07a' : PALETTE.muted, 'left', 'top');
      cx += cw + 8;
    }

    // Minimap, bottom-right.
    const mw = 170;
    const mh = 106;
    const mx = VIEW.width - mw - 20;
    const my = VIEW.height - mh - 20;
    context.fillStyle = 'rgba(10,14,26,0.78)';
    roundRect(mx - 4, my - 4, mw + 8, mh + 8, 8);
    context.fill();
    const sx = mw / WORLD.width;
    const sy = mh / WORLD.height;
    context.fillStyle = PALETTE.grassDark;
    context.fillRect(mx, my, mw, mh);
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(mx + world.POND.x * sx, my + world.POND.y * sy, world.POND.rx * sx, world.POND.ry * sy, 0, 0, Math.PI * 2);
    context.fill();
    for (const s of state.structures) {
      context.fillStyle = s.kind === 'fire' ? PALETTE.fireMid : '#a87c4a';
      context.beginPath();
      context.arc(mx + s.x * sx, my + s.y * sy, 4, 0, Math.PI * 2);
      context.fill();
    }
    for (const w of state.wolves) {
      context.fillStyle = '#ff5a4e';
      context.beginPath();
      context.arc(mx + w.x * sx, my + w.y * sy, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.fillStyle = '#ffffff';
    context.beginPath();
    context.arc(mx + p.x * sx, my + p.y * sy, 4, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.6)';
    context.strokeRect(mx + camera.x * sx, my + camera.y * sy, VIEW.width * sx, VIEW.height * sy);

    // Objective + toasts.
    const objective = state.nightsSurvived >= 3
      ? 'You survived!'
      : `Survive ${3 - state.nightsSurvived} more night${3 - state.nightsSurvived === 1 ? '' : 's'} — gather by day, keep the fire lit`;
    text(objective, VIEW.width / 2, 116, 15, PALETTE.muted, 'center', 'top');
    state.toasts.forEach((toast, i) => {
      context.globalAlpha = Math.min(1, toast.t);
      context.fillStyle = 'rgba(10,14,26,0.8)';
      const w = context.measureText(toast.text).width + 28;
      roundRect(VIEW.width / 2 - w / 2, 140 + i * 34, w, 26, 13);
      context.fill();
      text(toast.text, VIEW.width / 2, 140 + i * 34 + 18, 14, PALETTE.text, 'center', 'top');
      context.globalAlpha = 1;
    });
    // Controls hint.
    text('WASD move · E gather · Click attack · Q eat · F cook / stoke fire · 1–4 craft · P pause · M mute', VIEW.width / 2, VIEW.height - 16, 12, 'rgba(242,234,216,0.55)', 'center', 'top');
  }

  // ---- panels ----

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 30 + 74;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    context.fillStyle = 'rgba(8,12,24,0.55)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 14);
    context.fill();
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, width, height, 14);
    context.stroke();
    text(title, VIEW.width / 2, y + 62, 44, PALETTE.text, 'center', 'top');
    lines.forEach((line, i) => {
      text(line, VIEW.width / 2, y + 122 + i * 30, 18, PALETTE.muted, 'center', 'top');
    });
    text(prompt, VIEW.width / 2, y + height - 34, 20, PALETTE.fireCore, 'center', 'top');
  }

  function statsLines(state) {
    return [
      `Days survived: ${state.day}  ·  Nights survived: ${state.nightsSurvived} / 3`,
      `Gathered ${state.stats.gathered} times  ·  Built ${state.stats.built} things  ·  Cooked ${state.stats.cooked} meals`,
      `Wolves driven off: ${state.stats.wolvesDown}`,
    ];
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    const darknessValue = world.darkness();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    drawWorld(state, darknessValue);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    if (screen === SCREEN_TITLE) {
      drawPanel('Emberfall Vale', [
        'A ranger, a vale, three nights. Gather by day,',
        'keep the fire fed with wood, and do not let the wolves in.',
        '',
        'WASD / arrows — move    E — gather    Click — attack',
        'Q — eat    F — cook / stoke the fire    1–4 — craft',
        '',
        `Best score: ${best}`,
      ], 'Press Space or click to begin', PALETTE.fireMid);
      return;
    }
    drawHud(state, best, darknessValue);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The wolves will wait. The fire will not.'], 'Press P to keep surviving');
    } else if (screen === SCREEN_OVER) {
      drawPanel('The vale claims another', statsLines(state), 'Press Space or click to try again', PALETTE.health);
    } else if (screen === SCREEN_WIN) {
      drawPanel('Three nights survived!', [
        'Dawn breaks over Emberfall Vale, and you are still here.',
        ...statsLines(state),
      ], 'Press Space or click to play again', PALETTE.fireCore);
    }
  }

  /** CSS-pixel mouse position to world coordinates (the input module's inverse). */
  function screenToWorld(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (cssX * ratio - view.x) / view.scale + camera.x,
      y: (cssY * ratio - view.y) / view.scale + camera.y,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, camera, screenToWorld };
}
