// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A night
// match under floodlights: gradient sky, three-row stands with flags, advertising boards, a
// striped pitch, two netted goals, big readable footballers with heads, sleeves and shirt
// numbers, a diving keeper, a ball with a trail, and a scoreboard bar with the clock, the half,
// the controlled player's stamina and name, and the match-event feed.
import {
  BALL, FIELD, FONT, GOAL, HALF_SECONDS, MATCH_SECONDS, PALETTE, PHASE, PITCH, PITCH_CX, PITCH_CY,
  PLAYER, TEAMS, WIN_SCORE,
} from './config.js';
import { followBallCamera } from './camera.js';
import { buildCrowdDots, drawBoards, drawCrowd } from './crowd.js';
import { drawBallTrail, drawFloodlights, drawGoalBurst, drawVignette } from './effects.js';
import { drawFeed } from './feed.js';
import {
  drawFullTime, drawGoalCelebration, drawHalfTime, drawKickoffCountdown,
} from './celebration.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const SKINS = [PALETTE.skinA, PALETTE.skinB, PALETTE.skinC, PALETTE.skinA, PALETTE.skinB];

function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

/** 1ST HALF until the 1:30 break, 2ND HALF after it. */
function halfLabel(state) {
  if (state.phase === PHASE.OVER) return 'FULL TIME';
  return state.time < HALF_SECONDS ? '1ST HALF' : '2ND HALF';
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const crowd = buildCrowdDots();
  let animTime = 0;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${weight || ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawStands(state) {
    // Night sky above the stands, stands above and below the pitch, dark wings at the sides.
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 56, FIELD.width, 40);
    context.fillRect(0, PITCH.y + PITCH.height, FIELD.width, 48);
    context.fillRect(0, PITCH.y, 48, PITCH.height);
    context.fillRect(PITCH.x + PITCH.width, PITCH.y, 48, PITCH.height);
    context.fillStyle = PALETTE.standLine;
    context.fillRect(0, 56, FIELD.width, 2);
    context.fillRect(0, PITCH.y + PITCH.height, FIELD.width, 2);
    drawCrowd(context, crowd, state.crowd, animTime);
    drawBoards(context);
  }

  function drawPitch() {
    // Mowing stripes.
    const stripe = 148;
    for (let index = 0; index < 8; index += 1) {
      context.fillStyle = index % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x + index * stripe, PITCH.y, stripe, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(PITCH_CX, PITCH.y);
    context.lineTo(PITCH_CX, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(PITCH_CX, PITCH_CY, 92, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, goal areas and spots, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const edge = left ? PITCH.x : PITCH.x + PITCH.width;
      const dir = left ? 1 : -1;
      context.strokeRect(left ? edge : edge - 150, PITCH_CY - 150, 150, 300);
      context.strokeRect(left ? edge : edge - 68, PITCH_CY - 92, 68, 184);
      context.beginPath();
      context.arc(edge + dir * 108, PITCH_CY, 4, 0, Math.PI * 2);
      context.fill();
      // Corner arcs: a quarter circle reaching into the pitch from each corner.
      const topArc = left ? [0, Math.PI / 2] : [Math.PI / 2, Math.PI];
      const bottomArc = left ? [-Math.PI / 2, 0] : [Math.PI, (Math.PI * 3) / 2];
      context.beginPath();
      context.arc(edge, PITCH.y, 24, topArc[0], topArc[1]);
      context.stroke();
      context.beginPath();
      context.arc(edge, PITCH.y + PITCH.height, 24, bottomArc[0], bottomArc[1]);
      context.stroke();
    }
  }

  function drawGoalNet(side) {
    const left = side === 0;
    const edge = left ? PITCH.x : PITCH.x + PITCH.width;
    const dir = left ? -1 : 1;
    const x0 = edge;
    const x1 = edge + dir * GOAL.depth;
    const y0 = PITCH_CY - GOAL.halfWidth;
    const y1 = PITCH_CY + GOAL.halfWidth;
    context.fillStyle = 'rgba(255, 255, 255, 0.10)';
    context.fillRect(Math.min(x0, x1), y0, GOAL.depth, GOAL.halfWidth * 2);
    context.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    context.lineWidth = 1;
    for (let gx = 0; gx <= GOAL.depth; gx += 7) {
      context.beginPath();
      context.moveTo(edge + dir * gx, y0);
      context.lineTo(edge + dir * gx, y1);
      context.stroke();
    }
    for (let gy = y0; gy <= y1; gy += 9) {
      context.beginPath();
      context.moveTo(Math.min(x0, x1), gy);
      context.lineTo(Math.max(x0, x1), gy);
      context.stroke();
    }
    // Posts and crossbar.
    context.fillStyle = '#ffffff';
    context.fillRect(edge - 3, y0 - 3, 6, 6);
    context.fillRect(edge - 3, y1 - 3, 6, 6);
    context.fillStyle = '#ffffff';
    context.fillRect(edge - 2, y0, 4, GOAL.halfWidth * 2);
  }

  function drawPlayerLabel(player, label) {
    context.font = `700 12px ${FONT}`;
    const width = context.measureText(label).width + 16;
    const x = player.x - width / 2;
    const y = player.y + PLAYER.radius + 8;
    context.fillStyle = 'rgba(10, 18, 26, 0.88)';
    context.fillRect(x, y, width, 18);
    context.strokeStyle = PALETTE.controlledRing;
    context.lineWidth = 1;
    context.strokeRect(x, y, width, 18);
    context.fillStyle = '#ffffff';
    context.textAlign = 'center';
    context.fillText(label, player.x, y + 13);
  }

  function drawPlayers(state) {
    for (let index = 0; index < state.players.length; index += 1) {
      const player = state.players[index];
      const team = TEAMS[player.team];
      const isKeeper = player.role === 0;
      const shirt = isKeeper ? PALETTE.keeperShirt : team.colour;
      const shirtDark = isKeeper ? PALETTE.keeperDark : team.dark;
      const speed = Math.hypot(player.vx, player.vy);
      // A diving keeper stretches out: an ellipse along its dive, not a circle.
      const diving = isKeeper && speed > 240;
      const diveAngle = diving ? Math.atan2(player.vy, player.vx) : 0;
      // Shadow.
      context.fillStyle = PALETTE.shadow;
      context.beginPath();
      context.ellipse(player.x, player.y + PLAYER.radius - 2, PLAYER.radius + 2, 6, 0, 0, Math.PI * 2);
      context.fill();
      // Shorts: a dark band below the shirt.
      context.fillStyle = '#1f2937';
      context.beginPath();
      context.ellipse(player.x, player.y + PLAYER.radius * 0.62, PLAYER.radius * 0.72, 6, 0, 0, Math.PI * 2);
      context.fill();
      // Shirt: a circle, or a stretched ellipse for a diving keeper.
      context.fillStyle = shirt;
      context.beginPath();
      if (diving) {
        context.ellipse(player.x, player.y, PLAYER.radius + 7, PLAYER.radius - 5, diveAngle, 0, Math.PI * 2);
      } else {
        context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      }
      context.fill();
      context.strokeStyle = shirtDark;
      context.lineWidth = 2.5;
      context.stroke();
      // Sleeves: trim-coloured caps at the shirt's sides.
      const perpX = -player.faceY;
      const perpY = player.faceX;
      for (const side of [-1, 1]) {
        context.fillStyle = team.trim;
        context.beginPath();
        context.arc(
          player.x + perpX * side * (PLAYER.radius - 2),
          player.y + perpY * side * (PLAYER.radius - 2),
          5, 0, Math.PI * 2,
        );
        context.fill();
      }
      // Head: a skin-toned circle in front of the shirt, toward where the player faces.
      const headX = player.x + player.faceX * 9;
      const headY = player.y + player.faceY * 9;
      context.fillStyle = SKINS[index % SKINS.length];
      context.beginPath();
      context.arc(headX, headY, 7.5, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      context.lineWidth = 1;
      context.stroke();
      // Hair: a dark cap on the back of the head, away from where the player faces.
      const backAngle = Math.atan2(-player.faceY, -player.faceX);
      context.fillStyle = '#1f2937';
      context.beginPath();
      context.moveTo(headX, headY);
      context.arc(headX, headY, 7.5, backAngle - 1.1, backAngle + 1.1);
      context.closePath();
      context.fill();
      // Shirt number, on the shirt below the head.
      text(String(player.number), player.x - player.faceX * 3, player.y - player.faceY * 3 + 6, 15, isKeeper ? '#1f2937' : '#ffffff', 'center', '800');
      // Direction tick: a small triangle ahead of the player.
      const dirX = player.x + player.faceX * (PLAYER.radius + 9);
      const dirY = player.y + player.faceY * (PLAYER.radius + 9);
      context.fillStyle = 'rgba(255, 255, 255, 0.85)';
      context.beginPath();
      context.moveTo(dirX + player.faceX * 6, dirY + player.faceY * 6);
      context.lineTo(dirX - player.faceY * 5 - player.faceX * 3, dirY + player.faceX * 5 - player.faceY * 3);
      context.lineTo(dirX + player.faceY * 5 - player.faceX * 3, dirY - player.faceX * 5 - player.faceY * 3);
      context.closePath();
      context.fill();
      // The player you control gets a gold ring and a marker.
      if (index === state.controlled && state.phase !== PHASE.OVER) {
        const pulse = 3 + Math.sin(animTime * 5) * 1;
        context.strokeStyle = PALETTE.controlledRing;
        context.lineWidth = pulse;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius + 6, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.controlledRing;
        context.beginPath();
        context.moveTo(player.x, player.y - PLAYER.radius - 15);
        context.lineTo(player.x - 6, player.y - PLAYER.radius - 25);
        context.lineTo(player.x + 6, player.y - PLAYER.radius - 25);
        context.closePath();
        context.fill();
      }
      // Name label under the ball carrier and under the controlled player.
      if (state.ball.owner === index || index === state.controlled) {
        drawPlayerLabel(player, `#${player.number} ${player.name.toUpperCase()}`);
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    drawBallTrail(context, ball);
    // Shadow stays on the ground and shrinks as the ball rises.
    const heightFactor = Math.max(0.35, 1 - ball.z / 420);
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(ball.x, ball.y + 3, BALL.radius * heightFactor + 2, 4 * heightFactor + 1, 0, 0, Math.PI * 2);
    context.fill();
    // The ball itself, lifted by its height.
    const by = ball.y - ball.z * 0.85;
    context.fillStyle = '#f8fafc';
    context.beginPath();
    context.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#1f2937';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = '#1f2937';
    context.beginPath();
    context.arc(ball.x, by, 3, 0, Math.PI * 2);
    context.fill();
    for (let dot = 0; dot < 5; dot += 1) {
      const angle = (dot / 5) * Math.PI * 2 + 0.6;
      context.beginPath();
      context.arc(ball.x + Math.cos(angle) * 6.5, by + Math.sin(angle) * 6.5, 1.8, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state) {
    const bar = context.createLinearGradient(0, 0, 0, 56);
    bar.addColorStop(0, '#131e28');
    bar.addColorStop(1, '#0c1219');
    context.fillStyle = bar;
    context.fillRect(0, 0, FIELD.width, 56);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, 56, FIELD.width, 2);
    context.textBaseline = 'alphabetic';

    // Home side, left.
    context.fillStyle = TEAMS[0].colour;
    context.fillRect(24, 16, 14, 24);
    text(TEAMS[0].name, 48, 35, 22, PALETTE.text, 'left', '700');
    text(String(state.score[0]), 330, 40, 34, PALETTE.text, 'center', '800');

    // Clock, centre: the time, the half, and the first-to-3 rule.
    const clock = state.phase === PHASE.OVER ? 'FT' : formatClock(MATCH_SECONDS - state.time);
    text(clock, FIELD.width / 2, 34, 30, PALETTE.text, 'center', '800');
    text(`${halfLabel(state)}  •  FIRST TO ${WIN_SCORE}`, FIELD.width / 2, 50, 11, PALETTE.muted, 'center', '600');

    // Away side, right.
    text(String(state.score[1]), FIELD.width - 330, 40, 34, PALETTE.text, 'center', '800');
    text(TEAMS[1].name, FIELD.width - 48, 35, 22, PALETTE.text, 'right', '700');
    context.fillStyle = TEAMS[1].colour;
    context.fillRect(FIELD.width - 38, 16, 14, 24);

    // Controlled player: name, number and stamina bar, under the home name.
    const controlled = state.players[state.controlled];
    const stamina = controlled ? controlled.stamina : 100;
    const who = controlled ? `#${controlled.number} ${controlled.name.toUpperCase()}  •  SPRINT` : 'SPRINT';
    text(who, 48, 52, 10, PALETTE.muted, 'left', '600');
    context.fillStyle = '#24313d';
    context.fillRect(196, 44, 120, 8);
    context.fillStyle = stamina > 30 ? PALETTE.gold : '#e5534b';
    context.fillRect(196, 44, 120 * (stamina / 100), 8);

    // Match stats, bottom right of the bar: shots, passes and keeper saves.
    const stats = state.stats;
    text(
      `SHOTS ${stats.shots[0]}-${stats.shots[1]}   PASSES ${stats.passes[0]}-${stats.passes[1]}   SAVES ${state.saves[0]}-${state.saves[1]}`,
      FIELD.width - 48, 52, 10, PALETTE.muted, 'right', '600',
    );
  }

  function drawBanner(state) {
    if (state.phase === PHASE.GOAL) {
      drawGoalCelebration(context, state, animTime);
    } else if (state.phase === PHASE.KICKOFF) {
      drawKickoffCountdown(context, state);
    } else if (state.phase === PHASE.HALF) {
      drawHalfTime(context, state);
    } else if (state.phase === PHASE.THROWIN && state.message) {
      context.fillStyle = 'rgba(10, 18, 26, 0.85)';
      context.fillRect(FIELD.width / 2 - 190, 112, 380, 34);
      text(state.message, FIELD.width / 2, 135, 20, PALETTE.text, 'center', '700');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 14, 11, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = '#16222e';
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.gold, 'center', '700');
  }

  const TITLE_LINES = [
    'Ember Foxes vs Harbour Gulls — 5-a-side, 3 minutes, first to 3.',
    'WASD / arrows to move. Shift to sprint — stamina drains, then recovers.',
    'X / K to pass, Space / J to shoot, click the pitch to aim a shot.',
    'The keeper dives for shots. Half time at 1:30. The crowd roars on goals.',
    '',
  ];
  const PAUSED_LINES = ['The match will wait for you.'];

  /** Paint one frame: the night stadium, the pitch, the players, the ball, then the HUD or a panel. */
  function draw(state, screen, best) {
    animTime += 1 / 60;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // The world (stands, pitch, players, ball) goes through the broadcast camera; the
    // HUD, banners and panels are painted on top, unzoomed.
    const camera = followBallCamera(state, screen);
    const scale = view.scale * camera.zoom;
    const tx = view.x + (FIELD.width / 2 - camera.cx * camera.zoom) * view.scale;
    const ty = view.y + (FIELD.height / 2 - camera.cy * camera.zoom) * view.scale;
    context.setTransform(scale, 0, 0, scale, tx, ty);
    drawStands(state);
    drawPitch();
    drawGoalNet(0);
    drawGoalNet(1);
    drawPlayers(state);
    drawBall(state);
    if (state.phase === PHASE.GOAL) {
      drawGoalBurst(context, state, Math.max(0, Math.min(1, 1 - state.phaseTimer / 2.6)));
    }
    drawFloodlights(context);
    drawVignette(context);
    // Back to the plain field transform for everything that sits on top of the game.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // The feed is a HUD element: it never zooms or crops with the camera, and it stays
    // out of the way of the full-time panel.
    if (screen !== SCREEN_OVER) drawFeed(context, state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = best || '';
      drawPanel('EMBER DERBY', TITLE_LINES, 'Press Space or click to kick off');
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      drawFullTime(context, state, best);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
