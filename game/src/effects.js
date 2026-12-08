// Visual effects: the ball's motion trail and rising-shot arc, the floodlight glow over
// a night match, and the confetti burst that erupts from the goal mouth on a goal.
import { FIELD, PALETTE, PITCH, PITCH_CX, PITCH_CY } from './config.js';

const BURST_COLOURS = ['#f2c94c', '#f97316', '#0d9488', '#ffffff', '#f472b6'];

/** A deterministic hash so the confetti burst is the same every time it is painted. */
function hash(index) {
  let a = (index * 2654435761) | 0;
  a = Math.imul(a ^ (a >>> 15), 2246822519);
  a = Math.imul(a ^ (a >>> 13), 3266489917);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}

/** Floodlight glow cones from the four corners, over a night sky. */
export function drawFloodlights(context) {
  for (const [x, y] of [[70, 30], [FIELD.width - 70, 30], [70, FIELD.height - 12], [FIELD.width - 70, FIELD.height - 12]]) {
    const glow = context.createRadialGradient(x, y, 4, x, y, 130);
    glow.addColorStop(0, 'rgba(255, 244, 200, 0.55)');
    glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, 130, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#fef3c7';
    context.beginPath();
    context.arc(x, y, 7, 0, Math.PI * 2);
    context.fill();
  }
  // Soft light cones washing down onto the pitch from the top corners.
  for (const x of [120, FIELD.width - 120]) {
    const cone = context.createLinearGradient(x, 60, x, PITCH.y + 260);
    cone.addColorStop(0, 'rgba(255, 248, 220, 0.10)');
    cone.addColorStop(1, 'rgba(255, 248, 220, 0)');
    context.fillStyle = cone;
    context.beginPath();
    context.moveTo(x - 26, 60);
    context.lineTo(x + 26, 60);
    context.lineTo(x + 190, PITCH.y + 260);
    context.lineTo(x - 190, PITCH.y + 260);
    context.closePath();
    context.fill();
  }
}

/** A fading trail behind a fast ball, and a dotted arc while a shot is in the air. */
export function drawBallTrail(context, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 350 && ball.z < 60) {
    for (let step = 1; step <= 5; step += 1) {
      const fade = 0.24 - step * 0.04;
      context.fillStyle = `rgba(255, 255, 255, ${fade})`;
      context.beginPath();
      context.arc(ball.x - (ball.vx / speed) * step * 15, ball.y - (ball.vy / speed) * step * 15, 10 - step * 1.2, 0, Math.PI * 2);
      context.fill();
    }
  }
  if (ball.z > 20 && ball.owner < 0) {
    // Dotted arc from where the shot was struck to where the ball is now.
    context.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    context.lineWidth = 2;
    context.setLineDash([4, 8]);
    context.beginPath();
    context.moveTo(ball.kickX, ball.kickY);
    context.quadraticCurveTo(
      (ball.kickX + ball.x) / 2,
      Math.min(ball.kickY, ball.y) - 40 - ball.z * 0.4,
      ball.x,
      ball.y - ball.z * 0.85,
    );
    context.stroke();
    context.setLineDash([]);
  }
}

/**
 * Confetti bursting from the goal the ball went into. `progress` is 0..1 through the
 * 2.6 s celebration; the pieces fly out, then fall.
 */
export function drawGoalBurst(context, state, progress) {
  const scoringRight = state.goalTeam === 0;
  const mouthX = scoringRight ? PITCH.x + PITCH.width : PITCH.x;
  const mouthY = PITCH_CY;
  for (let index = 0; index < 80; index += 1) {
    const h1 = hash(index);
    const h2 = hash(index + 1000);
    const h3 = hash(index + 2000);
    const angle = (h1 - 0.5) * Math.PI * 1.5 + (scoringRight ? Math.PI : 0);
    const distance = progress * (50 + h2 * 300);
    const x = mouthX + Math.cos(angle) * distance;
    const y = mouthY + Math.sin(angle) * distance * 0.7 + progress * progress * 130;
    context.fillStyle = BURST_COLOURS[index % BURST_COLOURS.length];
    context.globalAlpha = 1 - progress * 0.55;
    context.fillRect(x - 3, y - 2, 6 + h3 * 4, 4);
  }
  context.globalAlpha = 1;
}

/** A soft vignette so the pitch edges fall away and the action in the middle pops. */
export function drawVignette(context) {
  const gradient = context.createRadialGradient(
    PITCH_CX, PITCH_CY, 320, PITCH_CX, PITCH_CY, 760,
  );
  gradient.addColorStop(0, 'rgba(0, 0, 0, 0)');
  gradient.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, FIELD.width, FIELD.height);
}
