// Wedding Garden — input: keyboard, mouse and touch share one path.
// Pointer events are mapped back into the 1280x720 logical view so a
// tap on a bed works the same as a click, and arrow keys move the
// gardener between beds. Edge-triggered keys are consumed once per press.

import { VIEW_W, VIEW_H } from './config.js';

export function createInput(canvas, handlers) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: consumed by update()
  let pointer = { x: 0, y: 0, down: false };

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * VIEW_W,
      y: ((clientY - rect.top) / rect.height) * VIEW_H,
    };
  }

  function onKeyDown(e) {
    const k = e.key.toLowerCase();
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(k);
    keys.add(k);
    if (handlers.onKey) handlers.onKey(k, true);
  }

  function onKeyUp(e) {
    keys.delete(e.key.toLowerCase());
    if (handlers.onKey) handlers.onKey(e.key.toLowerCase(), false);
  }

  function onPointerDown(e) {
    const p = toLogical(e.clientX, e.clientY);
    pointer = { x: p.x, y: p.y, down: true };
    if (handlers.onPointerDown) handlers.onPointerDown(p.x, p.y);
  }

  function onPointerMove(e) {
    const p = toLogical(e.clientX, e.clientY);
    pointer = { x: p.x, y: p.y, down: pointer.down };
    if (handlers.onPointerMove) handlers.onPointerMove(p.x, p.y);
  }

  function onPointerUp(e) {
    const p = toLogical(e.clientX, e.clientY);
    pointer = { x: p.x, y: p.y, down: false };
    if (handlers.onPointerUp) handlers.onPointerUp(p.x, p.y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    keys,
    pointer: () => pointer,
    // True once per physical press; the caller consumes it.
    wasPressed(key) {
      if (pressed.has(key)) {
        pressed.delete(key);
        return true;
      }
      return false;
    },
    isDown(key) { return keys.has(key); },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    },
  };
}

// Which bed (col,row) sits under a logical point, or null.
export function bedAtPoint(x, y, garden) {
  const { GARDEN_X, GARDEN_Y, BED_W, BED_H, BED_GAP_X, BED_GAP_Y } = garden;
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const bx = GARDEN_X + col * (BED_W + BED_GAP_X);
      const by = GARDEN_Y + row * (BED_H + BED_GAP_Y);
      if (x >= bx && x <= bx + BED_W && y >= by && y <= by + BED_H) {
        return { col, row };
      }
    }
  }
  return null;
}
