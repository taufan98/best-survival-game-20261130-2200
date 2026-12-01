# Emberfall Vale — a survival game

[![make.fun](https://img.shields.io/badge/make.fun-bounty-blue)](https://make.fun/c/best-survival-game-20261130-2200)
[![make.fun](https://img.shields.io/badge/make.fun-survival%20game-green)](https://make.fun/c/best-survival-game-20261130-2200)
[![make.fun](https://img.shields.io/badge/make.fun-free%20entry-orange)](https://make.fun/c/best-survival-game-20261130-2200)

An original 2D top-down survival game, built for the [make.fun "Make the best survival game" bounty](https://make.fun/c/best-survival-game-20261130-2200). No library, no network requests — hand-written canvas rendering and a fixed-step simulation in plain ES modules, played offline in a desktop browser. All art is drawn in code and all sounds are synthesised with WebAudio.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server.

## The game

You are a ranger in Emberfall Vale. Survive **three nights** — gather by day, keep the fire fed, and do not let the wolves in.

- **Gather** — hold **E** near pine trees (wood), boulders (stone), berry bushes (berries) and grass tufts (fiber). Spent resources regrow elsewhere.
- **Craft** — **1** Campfire (5 wood + 3 stone), **2** Torch (2 wood + 1 fiber), **3** Wooden Spear (3 wood + 2 stone), **4** Lean-to Shelter (8 wood + 4 fiber).
- **Eat & cook** — **Q** eats berries or a cooked meal. **F** near a lit campfire cooks 2 berries into a meal — or stokes the fire with 1 wood. A burned-out fire relights with 2 wood.
- **Day & night** — a full day lasts 3 minutes. At night the cold drains your warmth, fireflies come out, and wolves hunt. Campfire light holds the pack at bay — except the bold wolf, from the second night on, which charges straight through it.
- **Fight** — click to swing at the mouse cursor. A spear kills a wolf in two hits; a wounded wolf breaks off and runs.
- **Survive** — hunger drains, warmth drains in the cold, health drains when either hits zero. Rest by a fire while fed and warm to heal. Dawn of day four is the win.

The HUD shows health, hunger and warmth, the day and time of day on a sun/moon dial, nights survived, a five-slot inventory, the crafting bar with costs, a live minimap, and the current objective.

## Controls

| Input | Action |
|---|---|
| WASD / arrows | Move |
| E (hold) | Gather |
| Mouse click | Attack toward the cursor |
| Q | Eat |
| F | Cook / stoke / relight at a campfire |
| 1–4 | Craft |
| P / Esc | Pause |
| M | Mute |
| Space / Enter | Start / restart |

## Screenshots

Staged from the game's own code with `?shot=` (`shots.json`):

1. `1-cover.jpg` — morning at camp: fire lit, shelter up, the vale to gather.
2. `2-night.jpg` — night: wolves circling the firelight, torch in hand.
3. `3-gather.jpg` — gathering stone by the pond, progress ring filling.
4. `4-win.jpg` — dawn of day four: three nights survived.

## Files

- `game/index.html` + `game/src/` — the game: `config.js` (tuning), `world.js` (rules), `render.js` (canvas + HUD), `input.js`, `audio.js` (synth SFX), `shots.js` (screenshot scenes), `main.js` (loop).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
- `serve.ts` — a tiny static server for local play-testing.
