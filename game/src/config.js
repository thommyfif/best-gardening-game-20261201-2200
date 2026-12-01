// Wedding Garden — configuration: one rooftop, one season, one feast.
// Every number that tunes the game lives here so the other files only
// read it, never re-decide it.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEASON_DAYS = 14;
export const START_COINS = 30;
export const TANK_MAX = 60;
export const WATER_PER_BED = 10;
export const WATER_DELIVERY_COST = 15;
export const WATER_DELIVERY_AMOUNT = 40;
export const RAIN_REFILL = 40;

// The garden: 4 columns x 3 rows of beds on the rooftop.
export const GRID_COLS = 4;
export const GRID_ROWS = 3;
export const BED_W = 196;
export const BED_H = 128;
export const BED_GAP_X = 18;
export const BED_GAP_Y = 16;
export const GARDEN_X = 36;
export const GARDEN_Y = 118;

// Crops. days = sunny days at full moisture from seed to ripe.
// sell = coins the market stall pays per unit.
export const CROPS = {
  radish:  { id: 'radish',  name: 'Radish',  days: 2, cost: 3,  sell: 6,  leaf: '#3fae5a', fruit: '#e14b6a', seed: 2 },
  lettuce: { id: 'lettuce', name: 'Lettuce', days: 3, cost: 4,  sell: 9,  leaf: '#7cc24a', fruit: '#a8d94e', seed: 3 },
  chilli:  { id: 'chilli',  name: 'Chilli',  days: 4, cost: 6,  sell: 14, leaf: '#2f8f4e', fruit: '#d9382b', seed: 4 },
  tomato:  { id: 'tomato',  name: 'Tomato',  days: 5, cost: 8,  sell: 20, leaf: '#2e7d46', fruit: '#e8483f', seed: 5 },
  pumpkin: { id: 'pumpkin', name: 'Pumpkin', days: 7, cost: 10, sell: 30, leaf: '#3d8b40', fruit: '#ef8f2e', seed: 6 },
};
export const CROP_ORDER = ['radish', 'lettuce', 'chilli', 'tomato', 'pumpkin'];

// Tools the gardener carries. The watering can is the hero of the game:
// it is drawn in the gardener's hands whenever it is selected.
export const TOOLS = {
  trowel: { id: 'trowel', name: 'Trowel', key: '1', hint: 'Plant seed · clear weed' },
  can:    { id: 'can',    name: 'Watering can', key: '2', hint: 'Water a bed' },
  basket: { id: 'basket', name: 'Harvest basket', key: '3', hint: 'Pick ripe crops' },
};
export const TOOL_ORDER = ['trowel', 'can', 'basket'];

// Palette: dusk rooftop — terracotta, warm amber string lights, leaf
// green. The ground is the rooftop's own dusk, not a cream default.
export const PALETTE = {
  skyTop: '#2b2a4e',
  skyMid: '#7a4a6b',
  skyLow: '#e08a4e',
  roof: '#4a3340',
  roofEdge: '#33222e',
  bedSoil: '#5a3a28',
  bedSoilDry: '#7a5a40',
  bedRim: '#8a6a4a',
  bedRimWet: '#6a4a34',
  panel: '#241c2e',
  panelEdge: '#4a3a52',
  ink: '#f7ead7',
  inkDim: '#cbb59a',
  gold: '#f2b544',
  green: '#7cc24a',
  red: '#e8483f',
  blue: '#6ab7e8',
};

export const BEST_KEY = 'wedding-garden-best';

// Fixed-step loop: simulate at 60 Hz, render every animation frame.
export const STEP = 1 / 60;
