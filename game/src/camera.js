// The broadcast camera: a follow-the-ball zoom that keeps both goals in frame. The
// renderer paints the world through this transform and the HUD on top of it, unzoomed.
// The current frame is kept here so pointer input can invert it back to pitch coordinates.
import { FIELD, PHASE } from './config.js';

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

/** The transform the renderer last applied: { zoom, cx, cy } in 1280x720 field space. */
export const cameraState = { zoom: 1, cx: FIELD.width / 2, cy: FIELD.height / 2 };

/**
 * Pick the frame for this state: wide (zoom 1) on the title and full-time screens, a
 * gentle 1.05x follow on the ball in open play, tighter on a goal so the scorer and the
 * net fill the frame. The centre is clamped so the view never leaves the field.
 */
export function followBallCamera(state, screen) {
  let zoom = 1;
  let targetX = FIELD.width / 2;
  let targetY = FIELD.height / 2;
  if (screen === 'play') {
    if (state.phase === PHASE.GOAL) {
      zoom = 1.05;
      targetX = state.ball.x > FIELD.width / 2 ? 800 : 440;
      targetY = FIELD.height / 2;
    } else if (state.phase === PHASE.PLAY) {
      zoom = 1.05;
      targetX = FIELD.width / 2 + clamp(state.ball.x - FIELD.width / 2, -80, 80) * 0.15;
      targetY = FIELD.height / 2 + clamp(state.ball.y - FIELD.height / 2, -72, 72) * 0.15;
    } else {
      zoom = 1.02;
    }
  }
  const cx = clamp(targetX, (FIELD.width / 2) / zoom, FIELD.width - (FIELD.width / 2) / zoom);
  const cy = clamp(targetY, (FIELD.height / 2) / zoom, FIELD.height - (FIELD.height / 2) / zoom);
  cameraState.zoom = zoom;
  cameraState.cx = cx;
  cameraState.cy = cy;
  return cameraState;
}

/** Invert the camera: a point in field space back to pitch coordinates (for clicks). */
export function invertCameraPoint(x, y) {
  const { zoom, cx, cy } = cameraState;
  return {
    x: (x - FIELD.width / 2) / zoom + cx,
    y: (y - FIELD.height / 2) / zoom + cy,
  };
}
