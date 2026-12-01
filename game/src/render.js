// Wedding Garden — rendering: everything is drawn on one canvas,
// beds and plants first, HUD panels after, overlays last. The garden
// is the hero; panels are quiet so the beds carry the picture.

import {
  VIEW_W, VIEW_H, PALETTE, CROPS, CROP_ORDER, TOOLS, TOOL_ORDER,
  GRID_COLS, GRID_ROWS, BED_W, BED_H, BED_GAP_X, BED_GAP_Y,
  GARDEN_X, GARDEN_Y, SEASON_DAYS, TANK_MAX,
} from './config.js';
import { bedIndex, cropStage, feastProgress, WEATHER } from './world.js';

// ---- layout (shared with main.js for click hit-testing) ----------------

export const LAYOUT = {
  topBar: { x: 0, y: 0, w: VIEW_W, h: 62 },
  calendar: { x: 36, y: 70, w: 838, h: 40 },
  garden: { x: GARDEN_X, y: GARDEN_Y, w: GRID_COLS * BED_W + (GRID_COLS - 1) * BED_GAP_X, h: GRID_ROWS * BED_H + (GRID_ROWS - 1) * BED_GAP_Y },
  panel: { x: 892, y: 70, w: 352, h: 464 },
  bottomBar: { x: 0, y: 548, w: VIEW_W, h: 172 },
  tools: [
    { id: 'trowel', x: 36, y: 596, w: 190, h: 96 },
    { id: 'can', x: 242, y: 596, w: 190, h: 96 },
    { id: 'basket', x: 448, y: 596, w: 190, h: 96 },
  ],
  endDay: { x: 1052, y: 596, w: 192, h: 96 },
  mute: { x: 1180, y: 8, w: 44, h: 44 },
  calm: { x: 1128, y: 8, w: 44, h: 44 },
  seedRows: [], // filled by drawPanel: {id, x, y, w, h}
  buyWater: { x: 908, y: 452, w: 164, h: 34 },
  sellSurplus: { x: 1080, y: 452, w: 164, h: 34 },
};

export function bedRect(col, row) {
  return {
    x: GARDEN_X + col * (BED_W + BED_GAP_X),
    y: GARDEN_Y + row * (BED_H + BED_GAP_Y),
    w: BED_W,
    h: BED_H,
  };
}

// ---- small drawing helpers --------------------------------------------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function easeOutBack(t) {
  const c = 1.70158;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

// ---- backdrop ----------------------------------------------------------

function drawSky(ctx, world) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Stars fading into the dusk.
  ctx.fillStyle = 'rgba(255,240,200,0.7)';
  const stars = [[90, 40], [220, 26], [420, 52], [640, 30], [900, 44], [1120, 28], [1210, 60], [330, 80], [760, 70]];
  for (const [sx, sy] of stars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(world.time * 1.4 + sx);
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;

  // Rooftop skyline across the street.
  ctx.fillStyle = '#241a30';
  const roofs = [[0, 470, 150, 90], [150, 500, 120, 60], [270, 460, 170, 100], [1010, 480, 130, 80], [1140, 455, 140, 105]];
  for (const [rx, ry, rw, rh] of roofs) ctx.fillRect(rx, ry, rw, rh);
  ctx.fillStyle = 'rgba(242,181,68,0.85)';
  for (const [rx, ry] of [[40, 500], [90, 520], [310, 490], [380, 510], [1050, 510], [1180, 490]]) {
    ctx.fillRect(rx, ry, 7, 9);
  }

  // String lights over the rooftop.
  ctx.strokeStyle = 'rgba(40,26,40,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(640, 150, VIEW_W, 92);
  ctx.stroke();
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const x = t * VIEW_W;
    const y = 96 + Math.sin(t * Math.PI) * 44;
    const glow = 0.55 + 0.45 * Math.sin(world.time * 2 + i * 1.3);
    ctx.fillStyle = `rgba(242,181,68,${0.5 + 0.4 * glow})`;
    ctx.beginPath();
    ctx.arc(x, y + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // The rooftop floor.
  ctx.fillStyle = PALETTE.roof;
  ctx.fillRect(0, 540, VIEW_W, VIEW_H - 540);
  ctx.fillStyle = PALETTE.roofEdge;
  ctx.fillRect(0, 540, VIEW_W, 4);
}

// ---- plants ------------------------------------------------------------

function drawPlant(ctx, crop, stage, cx, cy, s, time, sparkle) {
  // s = overall scale; plants are drawn rooted at (cx, cy) on the soil.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const leaf = crop.leaf;
  const fruit = crop.fruit;
  const sway = Math.sin(time * 1.6 + cx * 0.05) * 0.06;
  ctx.rotate(sway);

  if (stage === 0) {
    // Seed: a little mound and two first leaves.
    ctx.fillStyle = '#6a4a34';
    ctx.beginPath(); ctx.ellipse(0, 0, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = leaf; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-5, -10, -9, -12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(5, -10, 9, -12); ctx.stroke();
  } else if (stage === 1) {
    // Sprout: a ring of small leaves.
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * 0.5;
      ctx.strokeStyle = leaf; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 8, Math.sin(a) * 12, Math.cos(a) * 15, Math.sin(a) * 20);
      ctx.stroke();
    }
  } else if (stage === 2) {
    drawBush(ctx, crop, false);
  } else {
    drawBush(ctx, crop, true);
  }
  ctx.restore();

  if (stage === 3 && sparkle) {
    const tw = 0.5 + 0.5 * Math.sin(time * 3 + cx);
    ctx.fillStyle = `rgba(255,233,168,${0.35 + 0.45 * tw})`;
    ctx.beginPath(); ctx.arc(cx + 18, cy - 34, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx - 20, cy - 22, 2.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawBush(ctx, crop, ripe) {
  const leaf = crop.leaf;
  const fruit = crop.fruit;
  ctx.fillStyle = leaf;
  if (crop.id === 'pumpkin') {
    // Wide low leaves and one big pumpkin.
    for (const [lx, ly, r] of [[-16, -8, 12], [14, -10, 13], [0, -16, 14]]) {
      ctx.beginPath(); ctx.ellipse(lx, ly, r, r * 0.7, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (ripe) {
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.ellipse(4, -4, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c96a1e'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(4, -16); ctx.quadraticCurveTo(8, -22, 4, -26); ctx.stroke();
    }
  } else if (crop.id === 'lettuce') {
    // Pale rosette.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 8, -8 + Math.sin(a) * 5, 9, 6, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = fruit;
    ctx.beginPath(); ctx.ellipse(0, -10, 9, 7, 0, 0, Math.PI * 2); ctx.fill();
  } else if (crop.id === 'tomato') {
    // Tall vine on a stake.
    ctx.strokeStyle = '#7a5a40'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(14, 2); ctx.lineTo(14, -34); ctx.stroke();
    ctx.strokeStyle = leaf; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i - 1.5) * 0.55;
      ctx.beginPath(); ctx.moveTo(0, -6);
      ctx.quadraticCurveTo(Math.cos(a) * 10, -6 + Math.sin(a) * 14, Math.cos(a) * 18, -6 + Math.sin(a) * 24);
      ctx.stroke();
    }
    if (ripe) {
      ctx.fillStyle = fruit;
      for (const [fx, fy] of [[-10, -16], [8, -22], [-2, -30]]) {
        ctx.beginPath(); ctx.arc(fx, fy, 6.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.arc(fx - 2, fy - 2, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = fruit;
      }
    }
  } else if (crop.id === 'chilli') {
    ctx.fillStyle = leaf;
    for (const [lx, ly, r] of [[-12, -10, 10], [10, -12, 10], [0, -20, 11]]) {
      ctx.beginPath(); ctx.ellipse(lx, ly, r, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (ripe) {
      ctx.fillStyle = fruit;
      for (const [fx, fy, rot] of [[-8, -14, 0.5], [6, -18, -0.4], [0, -8, 0.2]]) {
        ctx.save(); ctx.translate(fx, fy); ctx.rotate(rot);
        ctx.beginPath(); ctx.ellipse(0, 0, 3.5, 8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  } else {
    // Radish: green tops, red shoulders peeking from the soil.
    ctx.strokeStyle = leaf; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (i - 1.5) * 0.45;
      ctx.beginPath(); ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(Math.cos(a) * 7, -2 + Math.sin(a) * 10, Math.cos(a) * 12, -2 + Math.sin(a) * 16);
      ctx.stroke();
    }
    if (ripe) {
      ctx.fillStyle = fruit;
      ctx.beginPath(); ctx.arc(-6, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(7, 1, 6, 0, Math.PI * 2); ctx.fill();
    }
  }
}

function drawWeed(ctx, cx, cy, time) {
  ctx.strokeStyle = '#5d7a3a';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  const sway = Math.sin(time * 2 + cx) * 0.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sway);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(i * 8, -14, i * 12, -26 - Math.abs(i) * -4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPigeon(ctx, x, y, time) {
  const bob = Math.sin(time * 6) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#8a8fa8';
  ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -10, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#5f7a4a';
  ctx.beginPath(); ctx.arc(15, -12, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8b23a';
  ctx.beginPath(); ctx.moveTo(18, -11); ctx.lineTo(23, -9); ctx.lineTo(18, -8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#22222e';
  ctx.beginPath(); ctx.arc(13, -12, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#6a6f88'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-4, 10); ctx.lineTo(-4, 16); ctx.moveTo(4, 10); ctx.lineTo(4, 16); ctx.stroke();
  ctx.restore();
}

// ---- the gardener ------------------------------------------------------

function drawGardener(ctx, world) {
  const g = world.gardener;
  const x = g.x;
  const y = g.y;
  const walking = g.walk > 0;
  const bob = walking ? Math.sin(g.walk) * 2 : Math.sin(world.time * 2) * 0.8;
  const squash = 1 + (g.squash || 0) * 0.12;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(1, squash);

  // Shadow.
  ctx.fillStyle = 'rgba(20,12,24,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 2, 20, 5, 0, 0, Math.PI * 2); ctx.fill();

  // Legs.
  ctx.strokeStyle = '#3a2a3e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const step = walking ? Math.sin(g.walk) * 6 : 0;
  ctx.beginPath(); ctx.moveTo(-4, -22); ctx.lineTo(-4 + step, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -22); ctx.lineTo(4 - step, 0); ctx.stroke();

  // Apron body.
  ctx.fillStyle = '#4a7a5a';
  rr(ctx, -11, -48, 22, 28, 7); ctx.fill();
  ctx.fillStyle = '#f2e3c8';
  rr(ctx, -8, -46, 16, 12, 4); ctx.fill();

  // Head + straw hat.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(0, -56, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(0, -62, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -64, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#c96a3a';
  ctx.fillRect(-9, -64, 18, 2.5);

  // Arms + the tool in hand.
  const armSwing = walking ? Math.sin(g.walk) * 4 : 0;
  ctx.strokeStyle = '#e8b98a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-8, -44); ctx.lineTo(-16, -30 + armSwing); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(8, -44); ctx.lineTo(16, -30 - armSwing); ctx.stroke();

  if (world.tool === 'can') {
    // The watering can, held out in front, tilted when watering.
    ctx.save();
    ctx.translate(20, -30);
    ctx.rotate(-0.25);
    ctx.fillStyle = '#5a8fc4';
    rr(ctx, -12, -10, 22, 16, 4); ctx.fill();
    ctx.fillStyle = '#3f6f9f';
    ctx.fillRect(-14, -12, 6, 4);
    ctx.strokeStyle = '#5a8fc4'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(10, -6); ctx.lineTo(24, -14); ctx.stroke();
    ctx.fillStyle = '#7ab5e0';
    ctx.beginPath(); ctx.arc(26, -15, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  } else if (world.tool === 'trowel') {
    ctx.save();
    ctx.translate(18, -28);
    ctx.rotate(0.5);
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, 10); ctx.stroke();
    ctx.fillStyle = '#b9c4cc';
    ctx.beginPath(); ctx.moveTo(-5, 10); ctx.lineTo(5, 10); ctx.lineTo(0, 22); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    // Basket on the arm.
    ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(20, -24, 10, 7, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#e8483f';
    ctx.beginPath(); ctx.arc(16, -27, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#a8d94e';
    ctx.beginPath(); ctx.arc(23, -28, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// ---- garden ------------------------------------------------------------

function drawGarden(ctx, world) {
  const t = world.time;
  // Shake: trauma squared, summed sines, real-time decay in world.js.
  const shake = world.trauma * world.trauma * (world.reduceShake ? 0.25 : 1);
  const shx = shake * 10 * (Math.sin(t * 31) + Math.sin(t * 47) * 0.5);
  const shy = shake * 8 * (Math.sin(t * 39) + Math.sin(t * 53) * 0.5);
  ctx.save();
  ctx.translate(shx, shy);

  for (let row = 0; row < GRID_ROWS; row++) {
    for (let col = 0; col < GRID_COLS; col++) {
      const bed = world.beds[bedIndex(col, row)];
      const r = bedRect(col, row);
      const selected = world.gardener.col === col && world.gardener.row === row;
      const pop = bed.pop > 0 ? easeOutBack(1 - bed.pop) : 1;
      const wet = bed.moisture / 100;

      // Bed frame.
      ctx.fillStyle = selected ? '#a87a4a' : PALETTE.bedRim;
      rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 10); ctx.fill();
      // Soil: darker and richer when wet.
      const soilTop = bed.moisture > 50 ? PALETTE.bedSoil : PALETTE.bedSoilDry;
      ctx.fillStyle = soilTop;
      rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
      // Furrows.
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.lineWidth = 3;
      for (let f = 1; f <= 3; f++) {
        ctx.beginPath(); ctx.moveTo(r.x + 10, r.y + (r.h / 4) * f); ctx.lineTo(r.x + r.w - 10, r.y + (r.h / 4) * f); ctx.stroke();
      }
      // Moisture sheen.
      if (wet > 0.5) {
        ctx.fillStyle = `rgba(106,183,232,${0.12 * wet})`;
        rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
      }

      const cx = r.x + r.w / 2;
      const cy = r.y + r.h - 18;
      if (bed.crop) {
        const crop = CROPS[bed.crop];
        const stage = cropStage(bed);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(pop, pop);
        ctx.translate(-cx, -cy);
        drawPlant(ctx, crop, stage, cx, cy, 1.15, t, stage === 3);
        ctx.restore();
        if (stage === 3) {
          // Ripe tag.
          ctx.fillStyle = 'rgba(242,181,68,0.95)';
          rr(ctx, cx - 26, r.y + 8, 52, 20, 10); ctx.fill();
          text(ctx, 'RIPE', cx, r.y + 19, 12, '#241c2e', 'center', '800');
        }
        if (bed.wilt > 0) {
          text(ctx, 'thirsty…', cx, r.y + r.h - 6, 12, '#e8a34a', 'center');
        }
      } else if (!bed.weed) {
        text(ctx, 'empty bed', cx, cy - 6, 13, 'rgba(247,234,215,0.4)', 'center');
      }
      if (bed.weed) {
        drawWeed(ctx, cx - 30, cy, t);
        drawWeed(ctx, cx + 34, cy - 6, t + 2);
      }

      // Moisture meter on the bed's edge.
      ctx.fillStyle = 'rgba(20,12,24,0.5)';
      rr(ctx, r.x + 8, r.y + r.h - 12, 60, 6, 3); ctx.fill();
      ctx.fillStyle = wet > 0.5 ? '#6ab7e8' : wet > 0.2 ? '#e8a34a' : '#e8483f';
      rr(ctx, r.x + 8, r.y + r.h - 12, 60 * wet, 6, 3); ctx.fill();

      if (selected) {
        ctx.strokeStyle = 'rgba(242,181,68,0.95)';
        ctx.lineWidth = 3;
        rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 10); ctx.stroke();
      }

      // Gus the pigeon, camping on his bed.
      if (world.pigeon.bed === bedIndex(col, row)) {
        drawPigeon(ctx, cx + 40, r.y + 34, t);
        text(ctx, 'Gus', cx + 40, r.y + 62, 11, '#c9cdd9', 'center');
      }
    }
  }

  drawGardener(ctx, world);

  // Particles and floating texts live in garden space.
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of world.floats) {
    ctx.globalAlpha = Math.max(0, f.life / f.max);
    text(ctx, f.text, f.x, f.y, 15, f.color, 'center', '800');
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

// ---- HUD ---------------------------------------------------------------

function drawTopBar(ctx, world) {
  const bar = LAYOUT.topBar;
  ctx.fillStyle = 'rgba(20,14,28,0.72)';
  ctx.fillRect(bar.x, bar.y, bar.w, bar.h);
  text(ctx, 'WEDDING GARDEN', 36, 26, 24, PALETTE.ink, 'left', '800');
  text(ctx, 'one rooftop · one feast · day ' + world.day + ' of ' + SEASON_DAYS, 36, 48, 13, PALETTE.inkDim);

  // Coins + water tank.
  text(ctx, '◉ ' + world.coins, 700, 26, 20, PALETTE.gold, 'left', '800');
  text(ctx, 'coins', 700, 48, 12, PALETTE.inkDim);
  const tankX = 800;
  text(ctx, '💧 tank', tankX, 26, 14, PALETTE.blue);
  ctx.fillStyle = 'rgba(247,234,215,0.2)';
  rr(ctx, tankX, 36, 150, 12, 6); ctx.fill();
  ctx.fillStyle = PALETTE.blue;
  rr(ctx, tankX, 36, 150 * (world.water / TANK_MAX), 12, 6); ctx.fill();
  text(ctx, world.water + '/' + TANK_MAX, tankX + 158, 42, 12, PALETTE.ink, 'left', '700');

  // Score.
  text(ctx, 'score ' + world.score, 1010, 26, 18, PALETTE.ink, 'left', '800');
  text(ctx, 'best ' + Math.max(world.best, world.score), 1010, 48, 12, PALETTE.inkDim);

  // Toggles.
  drawToggle(ctx, LAYOUT.calm, world.reduceFlash ? 'CALM ✓' : 'CALM', 'reduce shake + flash (R)');
  drawToggle(ctx, LAYOUT.mute, world.muted ? '🔇' : '🔊', 'sound (M)');
}

function drawToggle(ctx, r, label, hint) {
  ctx.fillStyle = 'rgba(247,234,215,0.12)';
  rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(247,234,215,0.3)';
  ctx.lineWidth = 1;
  rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.stroke();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 13, PALETTE.ink, 'center', '700');
}

function drawCalendar(ctx, world) {
  const cal = LAYOUT.calendar;
  text(ctx, 'SEASON', cal.x, cal.y - 2, 11, PALETTE.inkDim, 'left', '800');
  const cellW = 56;
  for (let d = 0; d < SEASON_DAYS; d++) {
    const x = cal.x + 62 + d * cellW;
    const isToday = d === world.day - 1;
    const isPast = d < world.day - 1;
    const isFestival = d === SEASON_DAYS - 1;
    const wId = world.weather[d];
    ctx.fillStyle = isToday ? 'rgba(242,181,68,0.9)' : isPast ? 'rgba(247,234,215,0.10)' : 'rgba(247,234,215,0.18)';
    rr(ctx, x, cal.y, cellW - 4, 40, 8); ctx.fill();
    const ink = isToday ? '#241c2e' : PALETTE.ink;
    text(ctx, String(d + 1), x + (cellW - 4) / 2, cal.y + 12, 12, ink, 'center', '800');
    text(ctx, isFestival ? '⚑' : WEATHER[wId].icon, x + (cellW - 4) / 2, cal.y + 28, 13, ink, 'center');
  }
}

function drawPanel(ctx, world) {
  const p = LAYOUT.panel;
  ctx.fillStyle = 'rgba(20,14,28,0.78)';
  rr(ctx, p.x, p.y, p.w, p.h, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1;
  rr(ctx, p.x, p.y, p.w, p.h, 12); ctx.stroke();

  let y = p.y + 16;
  text(ctx, 'SEED POUCH — click to buy, click again to plant', p.x + 16, y, 12, PALETTE.inkDim, 'left', '800');
  y += 22;
  LAYOUT.seedRows = [];
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const rowY = y;
    const selected = world.selectedSeed === id;
    ctx.fillStyle = selected ? 'rgba(242,181,68,0.22)' : 'rgba(247,234,215,0.06)';
    rr(ctx, p.x + 12, rowY, p.w - 24, 30, 7); ctx.fill();
    if (selected) {
      ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 1.5;
      rr(ctx, p.x + 12, rowY, p.w - 24, 30, 7); ctx.stroke();
    }
    // Mini plant glyph.
    drawPlant(ctx, crop, 2, p.x + 34, rowY + 24, 0.55, world.time, false);
    text(ctx, crop.name + ' · ' + crop.days + 'd', p.x + 52, rowY + 15, 14, PALETTE.ink, 'left', '700');
    text(ctx, '×' + world.seeds[id] + ' seeds', p.x + 190, rowY + 15, 13, PALETTE.inkDim);
    text(ctx, '◉' + crop.cost, p.x + p.w - 24, rowY + 15, 13, PALETTE.gold, 'right', '700');
    LAYOUT.seedRows.push({ id, x: p.x + 12, y: rowY, w: p.w - 24, h: 30 });
    y += 34;
  }

  y += 6;
  text(ctx, 'HARVEST BASKET', p.x + 16, y, 12, PALETTE.inkDim, 'left', '800');
  y += 20;
  for (const id of CROP_ORDER) {
    const crop = CROPS[id];
    const have = world.basket[id];
    const need = world.order[id];
    const ok = have >= need;
    text(ctx, crop.name, p.x + 16, y, 13, ok ? PALETTE.green : PALETTE.ink);
    text(ctx, have + ' / ' + need, p.x + p.w - 16, y, 13, ok ? PALETTE.green : PALETTE.ink, 'right', '700');
    y += 18;
  }

  // Feast progress bar.
  const prog = feastProgress(world);
  y += 4;
  ctx.fillStyle = 'rgba(247,234,215,0.15)';
  rr(ctx, p.x + 16, y, p.w - 32, 12, 6); ctx.fill();
  ctx.fillStyle = prog >= 1 ? PALETTE.green : PALETTE.gold;
  rr(ctx, p.x + 16, y, (p.w - 32) * prog, 12, 6); ctx.fill();
  text(ctx, 'feast ' + Math.round(prog * 100) + '% — the wedding needs it all', p.x + 16, y + 26, 12, PALETTE.inkDim);
  y += 44;

  // Water + market buttons.
  drawMiniButton(ctx, LAYOUT.buyWater, '💧 Buy water ◉' + 15);
  drawMiniButton(ctx, LAYOUT.sellSurplus, 'Sell spare crops');
}

function drawMiniButton(ctx, r, label) {
  ctx.fillStyle = 'rgba(242,181,68,0.9)';
  rr(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
  text(ctx, label, r.x + r.w / 2, r.y + r.h / 2 + 1, 13, '#241c2e', 'center', '800');
}

function drawBottomBar(ctx, world) {
  const bar = LAYOUT.bottomBar;
  text(ctx, 'TOOLS — click a bed to use the tool · arrows move · Space uses tool · 1/2/3 switch · Enter ends the day', 36, 566, 13, PALETTE.inkDim);
  for (const t of LAYOUT.tools) {
    const tool = TOOLS[t.id];
    const selected = world.tool === t.id;
    ctx.fillStyle = selected ? 'rgba(242,181,68,0.92)' : 'rgba(20,14,28,0.78)';
    rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.fill();
    ctx.strokeStyle = selected ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = selected ? 2.5 : 1;
    rr(ctx, t.x, t.y, t.w, t.h, 12); ctx.stroke();
    const ink = selected ? '#241c2e' : PALETTE.ink;
    const dim = selected ? '#5a4020' : PALETTE.inkDim;
    text(ctx, tool.key + ' · ' + tool.name, t.x + 16, t.y + 26, 16, ink, 'left', '800');
    text(ctx, tool.hint, t.x + 16, t.y + 52, 12, dim);
    if (t.id === 'can') text(ctx, 'tank ' + world.water + '/' + TANK_MAX, t.x + 16, t.y + 76, 12, selected ? '#5a4020' : PALETTE.blue, 'left', '700');
    if (t.id === 'trowel') text(ctx, 'seed: ' + CROPS[world.selectedSeed].name, t.x + 16, t.y + 76, 12, selected ? '#5a4020' : PALETTE.green, 'left', '700');
  }

  // End Day button.
  const e = LAYOUT.endDay;
  ctx.fillStyle = 'rgba(232,72,63,0.92)';
  rr(ctx, e.x, e.y, e.w, e.h, 12); ctx.fill();
  text(ctx, '☾ END DAY', e.x + e.w / 2, e.y + 34, 18, '#fff', 'center', '800');
  text(ctx, 'day ' + world.day + ' → ' + Math.min(SEASON_DAYS, world.day + 1), e.x + e.w / 2, e.y + 62, 12, 'rgba(255,255,255,0.85)', 'center');
  text(ctx, 'tomorrow: ' + WEATHER[world.weather[Math.min(SEASON_DAYS - 1, world.day)]].name, e.x + e.w / 2, e.y + 80, 11, 'rgba(255,255,255,0.75)', 'center');
}

// ---- overlays ----------------------------------------------------------

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(16,10,24,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

function panelBox(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(24,17,32,0.96)';
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 16); ctx.stroke();
}

function drawStart(ctx, world) {
  dim(ctx, 0.45);
  panelBox(ctx, 300, 130, 680, 440);
  text(ctx, 'WEDDING GARDEN', 640, 180, 44, PALETTE.gold, 'center', '800');
  text(ctx, 'One rooftop. One season. One wedding feast.', 640, 222, 18, PALETTE.ink, 'center');
  const lines = [
    'The couple downstairs marries in 14 days, and the feast is on you.',
    'Plant, water and pick across 12 rooftop beds. Rain refills the tank;',
    'sun dries the soil. Weeds creep in overnight — and Gus the pigeon',
    'has moved in and will not leave unless you shoo him.',
    '',
    'Grow exactly what the wedding ordered. Sell the spare at the stall.',
    'Deliver the full basket and the feast is saved.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 262 + i * 24, 15, PALETTE.inkDim, 'center'));
  text(ctx, 'Click a bed to plant · water · harvest   —   or arrows + Space', 640, 452, 15, PALETTE.ink, 'center', '700');
  text(ctx, 'Press SPACE or tap to start', 640, 500, 18, PALETTE.gold, 'center', '800');
  if (world.best > 0) text(ctx, 'best score so far: ' + world.best, 640, 534, 14, PALETTE.inkDim, 'center');
}

function drawNight(ctx, world) {
  dim(ctx, 0.55);
  const r = world.nightReport || { grown: 0, ripened: 0, weeds: 0, wilted: 0, rained: false };
  panelBox(ctx, 380, 170, 520, 360);
  text(ctx, 'Night falls on the rooftop', 640, 210, 26, PALETTE.ink, 'center', '800');
  text(ctx, 'Day ' + (world.day - 1) + ' is done — the garden slept, and so did you.', 640, 244, 15, PALETTE.inkDim, 'center');
  const lines = [
    (r.rained ? '☂ Rain soaked every bed and refilled the tank.' : '☀ The soil dried a little overnight.'),
    r.grown + ' crops grew a stage.',
    r.ripened > 0 ? r.ripened + ' crop' + (r.ripened > 1 ? 's' : '') + ' ripened — pick them tomorrow.' : 'Nothing ripened yet.',
    r.weeds > 0 ? r.weeds + ' weed' + (r.weeds > 1 ? 's' : '') + ' crept in — clear them with the trowel.' : 'No new weeds tonight.',
    r.wilted > 0 ? r.wilted + ' thirsty crop' + (r.wilted > 1 ? 's' : '') + ' lost a stage to the dry soil.' : 'No crop went thirsty.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 286 + i * 30, 15, PALETTE.ink, 'center'));
  text(ctx, 'Tomorrow: ' + WEATHER[world.weather[Math.min(SEASON_DAYS - 1, world.day - 1)]].name + '  ·  Day ' + world.day + ' of ' + SEASON_DAYS, 640, 452, 15, PALETTE.gold, 'center', '700');
  text(ctx, 'Press ENTER or tap to start day ' + world.day, 640, 496, 17, PALETTE.ink, 'center', '800');
}

function drawEnd(ctx, world, won) {
  dim(ctx, 0.6);
  panelBox(ctx, 300, 150, 680, 400);
  if (won) {
    text(ctx, 'THE FEAST IS SAVED', 640, 200, 40, PALETTE.gold, 'center', '800');
    text(ctx, 'The wedding table overflows — every dish the couple asked for', 640, 244, 17, PALETTE.ink, 'center');
    text(ctx, 'came from your rooftop. The street eats well tonight.', 640, 270, 17, PALETTE.ink, 'center');
  } else {
    text(ctx, 'THE WEDDING WAITED', 640, 200, 40, PALETTE.red, 'center', '800');
    text(ctx, 'Festival morning came and the basket was short.', 640, 244, 17, PALETTE.ink, 'center');
    text(ctx, 'The couple married anyway — but the feast was not yours.', 640, 270, 17, PALETTE.ink, 'center');
  }
  text(ctx, 'feast ' + Math.round(feastProgress(world) * 100) + '% complete', 640, 320, 18, PALETTE.ink, 'center', '700');
  text(ctx, 'score ' + world.score + '   ·   best ' + world.best, 640, 356, 18, PALETTE.ink, 'center', '700');
  if (world.score >= world.best && world.score > 0) text(ctx, '★ new best score ★', 640, 392, 16, PALETTE.gold, 'center', '800');
  text(ctx, 'Press SPACE or tap to plant again', 640, 470, 18, PALETTE.gold, 'center', '800');
}

function drawToasts(ctx, world) {
  world.toasts.forEach((t, i) => {
    const alpha = Math.min(1, t.life / 0.6);
    ctx.globalAlpha = alpha;
    const w = ctx.measureText(t.text).width + 32;
    ctx.fillStyle = 'rgba(20,14,28,0.9)';
    rr(ctx, 640 - 200, 108 + i * 36, 400, 28, 14); ctx.fill();
    text(ctx, t.text, 640, 123 + i * 36, 14, PALETTE.ink, 'center', '700');
    ctx.globalAlpha = 1;
  });
}

// ---- main entry ----------------------------------------------------------

export function renderWorld(ctx, world) {
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawSky(ctx, world);
  // A shot preset may ask for a closer look: zoom the garden layer only,
  // the HUD stays full-frame and crisp.
  if (world.camera) {
    ctx.save();
    ctx.translate(world.camera.x, world.camera.y);
    ctx.scale(world.camera.zoom, world.camera.zoom);
    ctx.translate(-world.camera.x, -world.camera.y);
    drawGarden(ctx, world);
    ctx.restore();
  } else {
    drawGarden(ctx, world);
  }
  drawCalendar(ctx, world);
  drawPanel(ctx, world);
  drawBottomBar(ctx, world);
  drawTopBar(ctx, world);
  drawToasts(ctx, world);
  if (world.state === 'start') drawStart(ctx, world);
  else if (world.state === 'night') drawNight(ctx, world);
  else if (world.state === 'won') drawEnd(ctx, world, true);
  else if (world.state === 'lost') drawEnd(ctx, world, false);
  ctx.restore();
}
