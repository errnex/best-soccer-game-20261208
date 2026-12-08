// Keyboard and pointer input. Held keys give a steering vector; one-shot presses (shoot, pass,
// start or restart, pause) are queued as bit flags and taken once by the loop, so a press between
// two frames is never lost and never counted twice. A mouse click on the pitch shoots the ball
// toward the clicked spot; a click anywhere else confirms (start / restart).

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SHOOT = new Set(['Space', 'KeyJ']);
const PASS = new Set(['KeyX', 'KeyK']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

/** A click's pitch position, in the game's 1280x720 logical coordinates. The broadcast
 * camera zooms the world, so a click is mapped back through the camera before it is used
 * to aim a shot. */
import { invertCameraPoint } from './camera.js';

export function createClickMapper(canvas) {
  return function mapClick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const fieldX = ((clientX - rect.left) / rect.width) * 1280;
    const fieldY = ((clientY - rect.top) / rect.height) * 720;
    return invertCameraPoint(fieldX, fieldY);
  };
}

export function createInput(target, mapClick) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let sprint = false;
  let actions = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (SPRINT.has(event.code)) sprint = true;
    else if (SHOOT.has(event.code)) {
      if (!event.repeat) {
        actions |= ACTION_SHOOT;
        if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
      }
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SPRINT.has(event.code)) sprint = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    sprint = false;
  });
  target.addEventListener('pointerdown', (event) => {
    actions |= ACTION_CONFIRM;
    click = mapClick(event.clientX, event.clientY);
  });

  return {
    /** The steering vector, normalised: -1..1 on each axis, 0 when still. */
    move() {
      const x = (right ? 1 : 0) - (left ? 1 : 0);
      const y = (down ? 1 : 0) - (up ? 1 : 0);
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    sprinting() {
      return sprint;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The last click's pitch position, if any since the last call. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
