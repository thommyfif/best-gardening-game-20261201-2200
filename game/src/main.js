// Wedding Garden — entry point: fixed-timestep loop, input wiring and
// the debug hooks the play-test drives (window.__game,
// window.render_game_to_text, window.advanceTime).

import { VIEW_W, VIEW_H, STEP, TOOLS, TOOL_ORDER, CROP_ORDER, GRID_COLS, GRID_ROWS } from './config.js';
import { seedFromUrl } from './random.js';
import { createInput, bedAtPoint } from './input.js';
import { setMuted, isMuted, sfx } from './audio.js';
import {
  createWorld, updateWorld, useToolOn, moveGardenerTo, shooPigeon,
  buySeed, buyWater, sellSurplus, endDay, startNextDay, feastProgress,
  bedIndex, isRipe,
} from './world.js';
import { renderWorld, LAYOUT, bedRect } from './render.js';
import { applyShot, prewarm, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seed = seedFromUrl();
const world = createWorld(seed);
world.muted = false;
world.reduceShake = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
world.reduceFlash = world.reduceShake;

// Gardener starts at the first bed's front-left corner.
{
  const start = bedRect(1, 1);
  world.gardener.x = start.x + 26;
  world.gardener.y = start.y + start.h - 4;
  world.gardener.tx = world.gardener.x;
  world.gardener.ty = world.gardener.y;
}

// ---- shot presets ------------------------------------------------------

const shotName = params.get('shot');
if (shotName && SHOT_NAMES.includes(shotName)) {
  applyShot(world, shotName);
  const pre = Number(params.get('prewarm') || 0);
  if (Number.isFinite(pre) && pre > 0) prewarm(world, updateWorld, pre);
}

// ---- input -------------------------------------------------------------

function pointIn(r, x, y) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function cycleSeed(dir) {
  const i = CROP_ORDER.indexOf(world.selectedSeed);
  const next = (i + dir + CROP_ORDER.length) % CROP_ORDER.length;
  world.selectedSeed = CROP_ORDER[next];
  sfx.click();
}

function selectTool(id) {
  if (TOOLS[id]) {
    world.tool = id;
    sfx.click();
  }
}

function startGame() {
  if (world.state === 'start') {
    world.state = 'playing';
    sfx.click();
  } else if (world.state === 'won' || world.state === 'lost') {
    restart();
  } else if (world.state === 'night') {
    startNextDay(world);
  }
}

function restart() {
  const fresh = createWorld((seed + 1) >>> 0);
  fresh.muted = world.muted;
  fresh.reduceShake = world.reduceShake;
  fresh.reduceFlash = world.reduceFlash;
  // Swap every field so the existing references keep working.
  for (const k of Object.keys(world)) delete world[k];
  Object.assign(world, fresh);
  world.state = 'playing';
  const start = bedRect(1, 1);
  world.gardener.x = start.x + 26;
  world.gardener.y = start.y + start.h - 4;
  world.gardener.tx = world.gardener.x;
  world.gardener.ty = world.gardener.y;
  sfx.click();
}

function toggleMute() {
  world.muted = !world.muted;
  setMuted(world.muted);
  sfx.click();
}

function toggleCalm() {
  world.reduceShake = !world.reduceShake;
  world.reduceFlash = !world.reduceFlash;
  sfx.click();
}

function handlePointer(x, y) {
  if (pointIn(LAYOUT.mute, x, y)) { toggleMute(); return; }
  if (pointIn(LAYOUT.calm, x, y)) { toggleCalm(); return; }

  if (world.state === 'start' || world.state === 'won' || world.state === 'lost') {
    startGame();
    return;
  }
  if (world.state === 'night') { startNextDay(world); return; }

  // Pigeon first: tapping Gus shoos him.
  if (world.pigeon.bed >= 0) {
    const col = world.pigeon.bed % GRID_COLS;
    const row = Math.floor(world.pigeon.bed / GRID_COLS);
    const r = bedRect(col, row);
    if (pointIn({ x: r.x + r.w - 70, y: r.y, w: 70, h: 70 }, x, y)) {
      shooPigeon(world);
      return;
    }
  }

  // Tool buttons.
  for (const t of LAYOUT.tools) {
    if (pointIn(t, x, y)) { selectTool(t.id); return; }
  }
  // Seed rows: first tap selects, second tap (same seed) buys one.
  for (const row of LAYOUT.seedRows) {
    if (pointIn(row, x, y)) {
      if (world.selectedSeed === row.id) buySeed(world, row.id);
      else { world.selectedSeed = row.id; sfx.click(); }
      return;
    }
  }
  if (pointIn(LAYOUT.buyWater, x, y)) { buyWater(world); return; }
  if (pointIn(LAYOUT.sellSurplus, x, y)) { sellSurplus(world); return; }
  if (pointIn(LAYOUT.endDay, x, y)) { endDay(world); return; }

  // A bed: move there and use the tool.
  const bed = bedAtPoint(x, y, {
    GARDEN_X: 36, GARDEN_Y: 118, BED_W: 196, BED_H: 128, BED_GAP_X: 18, BED_GAP_Y: 16,
  });
  if (bed) useToolOn(world, bed.col, bed.row);
}

const input = createInput(canvas, {
  onPointerDown: (x, y) => handlePointer(x, y),
});

function handleKey(k, down) {
  if (!down) return;
  if (k === ' ' || k === 'enter') {
    if (world.state === 'playing' && k === 'enter') { endDay(world); return; }
    startGame();
    return;
  }
  if (world.state !== 'playing') return;
  if (k === 'arrowup' || k === 'w') moveGardenerTo(world, world.gardener.col, world.gardener.row - 1);
  else if (k === 'arrowdown' || k === 's') moveGardenerTo(world, world.gardener.col, world.gardener.row + 1);
  else if (k === 'arrowleft' || k === 'a') moveGardenerTo(world, world.gardener.col - 1, world.gardener.row);
  else if (k === 'arrowright' || k === 'd') moveGardenerTo(world, world.gardener.col + 1, world.gardener.row);
  else if (k === '1' || k === '2' || k === '3') selectTool(TOOL_ORDER[Number(k) - 1]);
  else if (k === 'q') cycleSeed(-1);
  else if (k === 'e' || k === 'tab') cycleSeed(1);
  else if (k === 'm') toggleMute();
  else if (k === 'r') toggleCalm();
  else if (k === 'p') { /* pause is implicit: the loop keeps rendering, sim pauses on hidden */ }
}

// Keyboard is polled once per frame so a held key does not repeat an
// edge action, and the fixed-step update consumes each press once.
function pollKeys() {
  const g = world.gardener;
  // Space is the one verb key: on a bed it uses the tool, elsewhere it
  // starts the game / dismisses a screen. Consume it exactly once here.
  if (input.wasPressed(' ')) {
    if (world.state === 'playing') useToolOn(world, g.col, g.row);
    else startGame();
  }
  if (input.wasPressed('enter')) handleKey('enter', true);
  if (input.wasPressed('arrowup') || input.wasPressed('w')) handleKey('arrowup', true);
  if (input.wasPressed('arrowdown') || input.wasPressed('s')) handleKey('arrowdown', true);
  if (input.wasPressed('arrowleft') || input.wasPressed('a')) handleKey('arrowleft', true);
  if (input.wasPressed('arrowright') || input.wasPressed('d')) handleKey('arrowright', true);
  if (input.wasPressed('1')) handleKey('1', true);
  if (input.wasPressed('2')) handleKey('2', true);
  if (input.wasPressed('3')) handleKey('3', true);
  if (input.wasPressed('q')) handleKey('q', true);
  if (input.wasPressed('e') || input.wasPressed('tab')) handleKey('e', true);
  if (input.wasPressed('m')) handleKey('m', true);
  if (input.wasPressed('r')) handleKey('r', true);
}

// ---- fixed-timestep loop ------------------------------------------------

let last = performance.now();
let acc = 0;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!document.hidden) {
    acc += elapsed;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      pollKeys();
      updateWorld(world, STEP);
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 8) acc = 0;
  }
  renderWorld(ctx, world);
  requestAnimationFrame(frame);
}

function resizeCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = Math.floor(VIEW_W * scale) + 'px';
  canvas.style.height = Math.floor(VIEW_H * scale) + 'px';
  canvas.width = Math.floor(VIEW_W * dpr);
  canvas.height = Math.floor(VIEW_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener('resize', resizeCanvas);
resizeCanvas();
requestAnimationFrame(frame);

// ---- debug hooks for the play-test --------------------------------------

window.__game = {
  get state() { return world.state; },
  get score() { return world.score; },
  get best() { return world.best; },
  get day() { return world.day; },
  get coins() { return world.coins; },
  get water() { return world.water; },
  get feast() { return feastProgress(world); },
  get gardener() { return { col: world.gardener.col, row: world.gardener.row }; },
  get tool() { return world.tool; },
  get basket() { return { ...world.basket }; },
  get seeds() { return { ...world.seeds }; },
  world,
};

window.render_game_to_text = function render_game_to_text() {
  const ripe = world.beds.filter(isRipe).length;
  const planted = world.beds.filter((b) => b.crop).length;
  return [
    'state=' + world.state,
    'day=' + world.day + '/14',
    'score=' + world.score,
    'coins=' + world.coins,
    'water=' + world.water,
    'feast=' + Math.round(feastProgress(world) * 100) + '%',
    'planted=' + planted + '/12 ripe=' + ripe,
    'tool=' + world.tool + ' seed=' + world.selectedSeed,
    'gardener=' + world.gardener.col + ',' + world.gardener.row,
    'pigeon=' + (world.pigeon.bed >= 0 ? 'on bed ' + world.pigeon.bed : 'away'),
  ].join(' | ');
};

window.advanceTime = function advanceTime(ms) {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) {
    pollKeys();
    updateWorld(world, STEP);
  }
  renderWorld(ctx, world);
};
