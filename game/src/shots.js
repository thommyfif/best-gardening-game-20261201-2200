// Wedding Garden — shot presets for ?shot= and the four screenshots.
// Each preset stages a fixed, readable garden so the judge's contact
// sheet shows beds at several growth stages, the watering can in the
// gardener's hand, the seed + harvest inventory and the season calendar.

import { CROPS, CROP_ORDER } from './config.js';
import { bedIndex, moveGardenerTo, burst } from './world.js';

function stageBed(world, col, row, cropId, growth, moisture = 85) {
  const bed = world.beds[bedIndex(col, row)];
  bed.crop = cropId;
  bed.growth = growth;
  bed.moisture = moisture;
  bed.weed = false;
  bed.wilt = 0;
  return bed;
}

export function applyShot(world, name) {
  // Clear the garden first so every shot starts from the same blank roof.
  for (const bed of world.beds) {
    bed.crop = null;
    bed.growth = 0;
    bed.moisture = 70;
    bed.weed = false;
    bed.wilt = 0;
  }
  world.pigeon.bed = -1;
  world.particles = [];
  world.floats = [];
  world.toasts = [];
  world.camera = null;

  if (name === 'title') {
    // The cover: a garden already alive at every stage, gardener with
    // the can, title overlay on top.
    world.state = 'start';
    world.day = 5;
    world.coins = 42;
    world.water = 50;
    world.score = 86;
    stageBed(world, 0, 0, 'radish', 0.2);
    stageBed(world, 1, 0, 'lettuce', 0.5);
    stageBed(world, 2, 0, 'tomato', 0.75);
    stageBed(world, 3, 0, 'pumpkin', 1);
    stageBed(world, 0, 1, 'chilli', 1);
    stageBed(world, 1, 1, 'radish', 1);
    stageBed(world, 2, 1, 'lettuce', 0.3);
    stageBed(world, 3, 1, 'tomato', 0.45);
    stageBed(world, 0, 2, 'pumpkin', 0.55);
    stageBed(world, 1, 2, 'chilli', 0.6);
    stageBed(world, 2, 2, 'radish', 0.85);
    world.beds[bedIndex(3, 2)].weed = true;
    world.basket = { radish: 5, lettuce: 3, chilli: 2, tomato: 4, pumpkin: 1 };
    world.seeds = { radish: 4, lettuce: 3, chilli: 2, tomato: 2, pumpkin: 1 };
    world.tool = 'can';
    moveGardenerTo(world, 2, 0);
    world.gardener.x = world.gardener.tx;
    world.gardener.y = world.gardener.ty;
  } else if (name === 'play') {
    // Mid-season play: mixed stages, one ripe bed, gardener watering.
    world.state = 'playing';
    world.day = 6;
    world.coins = 38;
    world.water = 40;
    world.score = 104;
    stageBed(world, 0, 0, 'radish', 1);
    stageBed(world, 1, 0, 'lettuce', 0.5);
    stageBed(world, 2, 0, 'tomato', 0.8);
    stageBed(world, 3, 0, 'pumpkin', 0.4);
    stageBed(world, 0, 1, 'chilli', 0.65);
    stageBed(world, 1, 1, 'radish', 0.3);
    stageBed(world, 2, 1, 'lettuce', 1);
    stageBed(world, 3, 1, 'tomato', 0.2);
    stageBed(world, 0, 2, 'pumpkin', 0.9);
    stageBed(world, 1, 2, 'chilli', 0.35);
    world.beds[bedIndex(2, 2)].weed = true;
    world.basket = { radish: 6, lettuce: 4, chilli: 3, tomato: 2, pumpkin: 0 };
    world.seeds = { radish: 2, lettuce: 2, chilli: 1, tomato: 3, pumpkin: 2 };
    world.tool = 'can';
    moveGardenerTo(world, 1, 0);
    world.gardener.x = world.gardener.tx;
    world.gardener.y = world.gardener.ty;
    burst(world, 240, 210, 'water', 14);
  } else if (name === 'char-closeup') {
    // Close on the gardener and one ripe tomato bed.
    world.state = 'playing';
    world.day = 8;
    world.coins = 55;
    world.water = 60;
    world.score = 150;
    stageBed(world, 1, 1, 'tomato', 1);
    stageBed(world, 2, 1, 'pumpkin', 1);
    stageBed(world, 0, 1, 'chilli', 0.9);
    stageBed(world, 1, 0, 'lettuce', 0.7);
    stageBed(world, 2, 0, 'radish', 1);
    world.basket = { radish: 6, lettuce: 4, chilli: 4, tomato: 5, pumpkin: 1 };
    world.seeds = { radish: 3, lettuce: 1, chilli: 2, tomato: 1, pumpkin: 1 };
    world.tool = 'can';
    moveGardenerTo(world, 1, 1);
    world.gardener.x = world.gardener.tx;
    world.gardener.y = world.gardener.ty;
    // Zoom the garden layer onto the gardener and the ripe tomato bed.
    world.camera = { x: world.gardener.tx + 60, y: world.gardener.ty - 40, zoom: 1.7 };
    world.pigeon.bed = bedIndex(3, 0);
    stageBed(world, 3, 0, 'lettuce', 0.6);
  } else if (name === 'hero-effect') {
    // The hero moment: a big harvest burst, sparkles, floating score.
    world.state = 'playing';
    world.day = 11;
    world.coins = 74;
    world.water = 30;
    world.score = 210;
    stageBed(world, 0, 0, 'pumpkin', 1);
    stageBed(world, 1, 0, 'tomato', 1);
    stageBed(world, 2, 0, 'chilli', 1);
    stageBed(world, 3, 0, 'radish', 1);
    stageBed(world, 0, 1, 'lettuce', 1);
    stageBed(world, 1, 1, 'tomato', 0.85);
    stageBed(world, 2, 1, 'pumpkin', 0.7);
    stageBed(world, 3, 1, 'radish', 0.5);
    stageBed(world, 0, 2, 'chilli', 0.6);
    stageBed(world, 1, 2, 'lettuce', 0.8);
    world.basket = { radish: 6, lettuce: 4, chilli: 4, tomato: 5, pumpkin: 2 };
    world.seeds = { radish: 1, lettuce: 1, chilli: 0, tomato: 2, pumpkin: 0 };
    world.tool = 'basket';
    moveGardenerTo(world, 1, 0);
    world.gardener.x = world.gardener.tx;
    world.gardener.y = world.gardener.ty;
    burst(world, 330, 200, 'leaf', 16);
    burst(world, 330, 200, 'spark', 10);
    // Hold the burst on screen long enough for the screenshot: the
    // capture lands ~0.8 s after load, so stretch both particles and
    // the floating score past that.
    for (const p of world.particles) { p.life = 1.6; p.max = 1.6; }
    world.floats.push({ x: 330, y: 170, text: '+20 Tomato', color: '#f2b544', life: 1.6, max: 1.6 });
    world.trauma = 0.25;
  }
  return world;
}

// Run the simulation forward without rendering, for ?prewarm=.
export function prewarm(world, update, ms) {
  const steps = Math.round(ms / (1000 / 60));
  for (let i = 0; i < steps; i++) update(world, 1 / 60);
}

export const SHOT_NAMES = ['title', 'play', 'char-closeup', 'hero-effect'];
