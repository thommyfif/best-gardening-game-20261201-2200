// Wedding Garden — the world: one rooftop, 12 beds, 14 days.
// State machine: 'start' -> 'playing' -> 'night' -> 'playing' ...
// -> 'won' | 'lost'. Water and soil carry between days; the festival
// order is the win condition, and the pigeon is the guest who will
// not leave.

import {
  CROPS, CROP_ORDER, SEASON_DAYS, START_COINS, TANK_MAX,
  WATER_PER_BED, WATER_DELIVERY_COST, WATER_DELIVERY_AMOUNT,
  RAIN_REFILL, GRID_COLS, GRID_ROWS, BEST_KEY,
  GARDEN_X, GARDEN_Y, BED_W, BED_H, BED_GAP_X, BED_GAP_Y,
} from './config.js';
import { makeRng } from './random.js';
import { sfx } from './audio.js';

export const WEATHER = {
  sunny:  { id: 'sunny',  name: 'Sunny',  dry: 28, icon: '☀' },
  cloudy: { id: 'cloudy', name: 'Cloudy', dry: 14, icon: '☁' },
  rain:   { id: 'rain',   name: 'Rain',   dry: 0,  icon: '☂' },
};

function rollWeather(rng) {
  const days = [];
  for (let d = 0; d < SEASON_DAYS; d++) {
    const r = rng.next();
    days.push(r < 0.55 ? 'sunny' : r < 0.78 ? 'cloudy' : 'rain');
  }
  // The festival day itself is always golden-hour sunny.
  days[SEASON_DAYS - 1] = 'sunny';
  return days;
}

function rollOrder(rng) {
  // The wedding feast asks for a mix across the whole season: something
  // fast, something slow, and one big slow crop, so no single planting
  // answers it. Quantities stay plantable inside 12 beds in 14 days.
  const order = {};
  order.radish = 6 + rng.int(0, 2);
  order.lettuce = 4 + rng.int(0, 2);
  order.chilli = 4 + rng.int(0, 2);
  order.tomato = 5 + rng.int(0, 1);
  order.pumpkin = 2 + rng.int(0, 1);
  return order;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const beds = [];
  for (let i = 0; i < GRID_COLS * GRID_ROWS; i++) {
    beds.push({
      crop: null, growth: 0, moisture: 55, weed: false,
      wilt: 0, pop: 0, flash: 0, sprout: 0,
    });
  }
  return {
    seed,
    rng,
    state: 'start', // start | playing | night | won | lost
    day: 1,
    coins: START_COINS,
    water: TANK_MAX,
    score: 0,
    best: loadBest(),
    seeds: { radish: 3, lettuce: 2, chilli: 0, tomato: 0, pumpkin: 0 },
    basket: { radish: 0, lettuce: 0, chilli: 0, tomato: 0, pumpkin: 0 },
    order: rollOrder(rng),
    weather: rollWeather(rng),
    beds,
    gardener: { col: 1, row: 1, x: 0, y: 0, tx: 0, ty: 0, facing: 1, walk: 0, squash: 0 },
    tool: 'can',
    selectedSeed: 'radish',
    pigeon: { bed: -1, timer: 0 },
    particles: [],
    floats: [],
    toasts: [],
    trauma: 0,
    hitStop: 0,
    hitStopId: 0,
    time: 0,
    muted: false,
    nightReport: null,
    reduceShake: false,
    reduceFlash: false,
    camera: null,
    dayTimer: 0,
    rainFx: 0,
  };
}

export function loadBest() {
  try {
    const v = Number(window.localStorage.getItem(BEST_KEY));
    return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
  } catch (e) {
    return 0;
  }
}

export function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(Math.floor(value))); } catch (e) { /* private mode */ }
}

// ---- helpers -----------------------------------------------------------

export function bedIndex(col, row) { return row * GRID_COLS + col; }

export function cropStage(bed) {
  if (!bed.crop) return -1;
  if (bed.growth >= 1) return 3;
  return Math.min(3, Math.floor(bed.growth * 4));
}

export function isRipe(bed) { return bed.crop !== null && bed.growth >= 1; }

export function feastProgress(world) {
  let need = 0;
  let have = 0;
  for (const id of CROP_ORDER) {
    need += world.order[id];
    have += Math.min(world.basket[id], world.order[id]);
  }
  return need === 0 ? 0 : have / need;
}

export function feastComplete(world) { return feastProgress(world) >= 1; }

export function orderTotal(world) {
  let n = 0;
  for (const id of CROP_ORDER) n += world.order[id];
  return n;
}

// ---- juice -------------------------------------------------------------

export function addTrauma(world, amount) {
  if (world.reduceShake) amount *= 0.25;
  world.trauma = Math.min(1, world.trauma + amount);
}

export function hitStop(world, seconds) {
  world.hitStopId += 1;
  const id = world.hitStopId;
  world.hitStop = Math.max(world.hitStop, seconds);
  // Restore in real time: a newer hit-stop owns the restore.
  setTimeout(() => {
    if (world.hitStopId === id) world.hitStop = 0;
  }, seconds * 1000);
}

export function burst(world, x, y, kind, n) {
  const colors = {
    water: ['#6ab7e8', '#9fd4f2', '#3f8fc4'],
    leaf: ['#7cc24a', '#a8d94e', '#3fae5a'],
    spark: ['#f2b544', '#ffe9a8', '#ffffff'],
    feather: ['#8a8fa8', '#c9cdd9', '#6a6f88'],
    soil: ['#5a3a28', '#7a5a40', '#8a6a4a'],
  }[kind] || ['#ffffff'];
  for (let i = 0; i < n; i++) {
    const a = world.rng.range(0, Math.PI * 2);
    const sp = world.rng.range(30, kind === 'water' ? 90 : 160);
    world.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (kind === 'water' ? 40 : 20),
      life: world.rng.range(0.35, 0.8), max: 0.8,
      size: world.rng.range(2, 5), color: colors[i % colors.length],
      gravity: kind === 'feather' ? 40 : 320,
    });
  }
  if (world.particles.length > 220) world.particles.splice(0, world.particles.length - 220);
}

export function floatText(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color || '#f7ead7', life: 1.1, max: 1.1 });
}

export function toast(world, text) {
  world.toasts.push({ text, life: 2.4, max: 2.4 });
  if (world.toasts.length > 3) world.toasts.shift();
}

// ---- actions -----------------------------------------------------------

export function bedCenter(col, row) {
  return {
    x: GARDEN_X + col * (BED_W + BED_GAP_X) + BED_W / 2,
    y: GARDEN_Y + row * (BED_H + BED_GAP_Y) + BED_H / 2,
  };
}

export function moveGardenerTo(world, col, row) {
  const c = Math.max(0, Math.min(GRID_COLS - 1, col));
  const r = Math.max(0, Math.min(GRID_ROWS - 1, row));
  // Stand at the bed's front-left corner so the crop stays visible.
  const bx = GARDEN_X + c * (BED_W + BED_GAP_X);
  const by = GARDEN_Y + r * (BED_H + BED_GAP_Y);
  world.gardener.col = c;
  world.gardener.row = r;
  world.gardener.tx = bx + 26;
  world.gardener.ty = by + BED_H - 4;
  world.gardener.facing = world.gardener.tx >= world.gardener.x ? 1 : -1;
}

export function useToolOn(world, col, row) {
  if (world.state !== 'playing') return false;
  moveGardenerTo(world, col, row);
  const bed = world.beds[bedIndex(col, row)];
  const p = bedCenter(col, row);
  if (world.tool === 'trowel') return useTrowel(world, bed, p);
  if (world.tool === 'can') return useCan(world, bed, p);
  return useBasket(world, bed, p);
}

function useTrowel(world, bed, p) {
  if (bed.weed) {
    bed.weed = false;
    bed.pop = 1;
    sfx.weed();
    burst(world, p.x, p.y - 10, 'leaf', 8);
    floatText(world, p.x, p.y - 40, 'weed cleared', '#a8d94e');
    return true;
  }
  if (bed.crop) { sfx.error(); toast(world, 'That bed is already planted'); return false; }
  const seed = world.selectedSeed;
  if (world.seeds[seed] <= 0) { sfx.error(); toast(world, 'No ' + CROPS[seed].name + ' seeds — buy some first'); return false; }
  world.seeds[seed] -= 1;
  bed.crop = seed;
  bed.growth = 0;
  bed.wilt = 0;
  bed.sprout = 1;
  bed.pop = 1;
  sfx.plant();
  burst(world, p.x, p.y, 'soil', 10);
  floatText(world, p.x, p.y - 40, CROPS[seed].name + ' planted', '#a8d94e');
  return true;
}

function useCan(world, bed, p) {
  if (world.water < WATER_PER_BED) {
    sfx.error();
    toast(world, 'Tank is empty — wait for rain or buy a delivery');
    return false;
  }
  if (bed.moisture >= 98 && !bed.crop) {
    sfx.error();
    toast(world, 'That soil is already soaked');
    return false;
  }
  world.water -= WATER_PER_BED;
  bed.moisture = 100;
  bed.pop = 1;
  bed.flash = 1;
  sfx.water();
  burst(world, p.x, p.y - 20, 'water', 16);
  addTrauma(world, 0.08);
  floatText(world, p.x, p.y - 40, '+water', '#6ab7e8');
  return true;
}

function useBasket(world, bed, p) {
  if (!isRipe(bed)) {
    if (bed.crop) { sfx.error(); toast(world, CROPS[bed.crop].name + ' is not ripe yet'); }
    else { sfx.error(); toast(world, 'Nothing to pick here'); }
    return false;
  }
  const id = bed.crop;
  world.basket[id] += 1;
  world.score += CROPS[id].sell;
  bed.crop = null;
  bed.growth = 0;
  bed.wilt = 0;
  bed.pop = 1;
  sfx.harvest();
  burst(world, p.x, p.y - 20, 'leaf', 12);
  burst(world, p.x, p.y - 20, 'spark', 6);
  addTrauma(world, 0.18);
  hitStop(world, 0.06);
  floatText(world, p.x, p.y - 44, '+' + CROPS[id].sell + ' ' + CROPS[id].name, '#f2b544');
  if (feastComplete(world)) {
    deliverFeast(world);
  }
  return true;
}

export function shooPigeon(world) {
  if (world.pigeon.bed < 0) return false;
  const col = world.pigeon.bed % GRID_COLS;
  const row = Math.floor(world.pigeon.bed / GRID_COLS);
  const p = bedCenter(col, row);
  world.pigeon.bed = -1;
  world.pigeon.timer = 0;
  sfx.shoo();
  burst(world, p.x, p.y - 30, 'feather', 18);
  addTrauma(world, 0.3);
  hitStop(world, 0.05);
  floatText(world, p.x, p.y - 50, 'Shooed!', '#c9cdd9');
  toast(world, 'Gus the pigeon flapped off — for now');
  return true;
}

export function buySeed(world, id) {
  if (world.state !== 'playing') return false;
  const crop = CROPS[id];
  if (world.coins < crop.cost) { sfx.error(); toast(world, 'Not enough coins for ' + crop.name + ' seeds'); return false; }
  world.coins -= crop.cost;
  world.seeds[id] += 1;
  sfx.coin();
  return true;
}

export function buyWater(world) {
  if (world.state !== 'playing') return false;
  if (world.water >= TANK_MAX) { sfx.error(); toast(world, 'Tank is already full'); return false; }
  if (world.coins < WATER_DELIVERY_COST) { sfx.error(); toast(world, 'Not enough coins for a water delivery'); return false; }
  world.coins -= WATER_DELIVERY_COST;
  world.water = Math.min(TANK_MAX, world.water + WATER_DELIVERY_AMOUNT);
  sfx.water();
  toast(world, 'Water delivery arrived (+' + WATER_DELIVERY_AMOUNT + ')');
  return true;
}

export function sellSurplus(world) {
  if (world.state !== 'playing') return false;
  let earned = 0;
  let sold = 0;
  for (const id of CROP_ORDER) {
    const extra = world.basket[id] - world.order[id];
    if (extra > 0) {
      earned += extra * CROPS[id].sell;
      sold += extra;
      world.basket[id] = world.order[id];
    }
  }
  if (sold === 0) { sfx.error(); toast(world, 'Nothing spare to sell — the feast comes first'); return false; }
  world.coins += earned;
  world.score += earned;
  sfx.coin();
  toast(world, 'Sold ' + sold + ' spare crops at the market stall: +' + earned + ' coins');
  return true;
}

function deliverFeast(world) {
  world.state = 'won';
  if (world.score > world.best) {
    world.best = world.score;
    saveBest(world.best);
  }
  sfx.win();
}

// ---- the day -----------------------------------------------------------

export function endDay(world) {
  if (world.state !== 'playing') return;
  const today = WEATHER[world.weather[world.day - 1]];
  const report = { grown: 0, ripened: 0, weeds: 0, wilted: 0, rained: today.id === 'rain' };

  for (const bed of world.beds) {
    if (bed.weed) continue;
    if (bed.crop) {
      const pigeonHere = world.pigeon.bed === world.beds.indexOf(bed);
      if (pigeonHere) continue; // Gus eats the day's growth
      if (bed.moisture >= 20) {
        const before = bed.growth;
        bed.growth = Math.min(1, bed.growth + 1 / CROPS[bed.crop].days);
        if (bed.growth > before) report.grown += 1;
        if (bed.growth >= 1 && before < 1) report.ripened += 1;
        bed.wilt = 0;
      } else {
        bed.wilt += 1;
        if (bed.wilt >= 2) {
          bed.growth = Math.max(0, bed.growth - 0.25);
          bed.wilt = 0;
          report.wilted += 1;
        }
      }
    }
    // Soil dries overnight; rain soaks it instead.
    bed.moisture = today.id === 'rain' ? 100 : Math.max(0, bed.moisture - today.dry);
  }

  if (today.id === 'rain') {
    world.water = Math.min(TANK_MAX, world.water + RAIN_REFILL);
    world.rainFx = 1;
  }

  // Weeds creep in overnight.
  for (let i = 0; i < world.beds.length; i++) {
    const bed = world.beds[i];
    if (!bed.weed && world.rng.chance(bed.crop ? 0.12 : 0.2)) {
      bed.weed = true;
      report.weeds += 1;
    }
  }

  // Gus the pigeon picks a bed to camp on.
  if (world.pigeon.bed < 0 && world.rng.chance(0.4)) {
    const planted = world.beds.map((b, i) => (b.crop ? i : -1)).filter((i) => i >= 0);
    if (planted.length > 0) {
      world.pigeon.bed = world.rng.pick(planted);
      world.pigeon.timer = 0;
    }
  }

  world.day += 1;
  world.nightReport = report;
  if (world.day > SEASON_DAYS) {
    // The festival morning: the basket is judged.
    if (feastComplete(world)) {
      deliverFeast(world);
    } else {
      world.state = 'lost';
      if (world.score > world.best) {
        world.best = world.score;
        saveBest(world.best);
      }
      sfx.lose();
    }
    return;
  }
  world.state = 'night';
  sfx.dayEnd();
}

export function startNextDay(world) {
  if (world.state !== 'night') return;
  world.state = 'playing';
  world.nightReport = null;
  sfx.click();
}

// ---- per-frame update --------------------------------------------------

export function updateWorld(world, dt) {
  world.time += dt;
  if (world.hitStop > 0) return; // frozen pose during hit-stop
  if (world.trauma > 0) world.trauma = Math.max(0, world.trauma - dt * 1.4);
  if (world.rainFx > 0) world.rainFx = Math.max(0, world.rainFx - dt * 0.4);

  // Gardener walks toward the target bed.
  const g = world.gardener;
  const dx = g.tx - g.x;
  const dy = g.ty - g.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 2) {
    const speed = 260;
    g.x += (dx / dist) * speed * dt;
    g.y += (dy / dist) * speed * dt;
    g.walk += dt * 10;
    g.facing = dx >= 0 ? 1 : -1;
  } else {
    g.walk = 0;
  }
  if (g.squash > 0) g.squash = Math.max(0, g.squash - dt * 4);

  for (const bed of world.beds) {
    if (bed.pop > 0) bed.pop = Math.max(0, bed.pop - dt * 3);
    if (bed.flash > 0) bed.flash = Math.max(0, bed.flash - dt * 2.5);
    if (bed.sprout > 0) bed.sprout = Math.max(0, bed.sprout - dt * 2);
  }

  for (let i = world.particles.length - 1; i >= 0; i--) {
    const p = world.particles[i];
    p.life -= dt;
    if (p.life <= 0) { world.particles.splice(i, 1); continue; }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = world.floats.length - 1; i >= 0; i--) {
    const f = world.floats[i];
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) world.floats.splice(i, 1);
  }
  for (let i = world.toasts.length - 1; i >= 0; i--) {
    world.toasts[i].life -= dt;
    if (world.toasts[i].life <= 0) world.toasts.splice(i, 1);
  }

  if (world.pigeon.bed >= 0) world.pigeon.timer += dt;
}
