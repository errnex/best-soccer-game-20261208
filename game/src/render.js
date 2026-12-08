// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. A striped
// pitch with marked areas, two netted goals, a crowd that jumps when a goal goes in, readable kits
// with shirt numbers, a ball that lifts off the ground on a shot, and a scoreboard bar with the
// clock and the controlled player's stamina.
import {
  BALL, FIELD, FONT, GOAL, MATCH_SECONDS, PALETTE, PHASE, PITCH, PITCH_CX, PITCH_CY, PLAYER,
  TEAMS, WIN_SCORE,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

/** A tiny deterministic generator so the crowd sits in the same seats every frame. */
function crowdRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_COLOURS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];

function buildCrowd() {
  const random = crowdRandom(20261208);
  const dots = [];
  for (let row = 0; row < 2; row += 1) {
    for (let x = 60; x < FIELD.width - 40; x += 15) {
      dots.push({ x: x + random() * 8, y: 64 + row * 15 + random() * 6, colour: CROWD_COLOURS[Math.floor(random() * 4)], phase: random() * Math.PI * 2 });
    }
  }
  for (let row = 0; row < 2; row += 1) {
    for (let x = 60; x < FIELD.width - 40; x += 15) {
      dots.push({ x: x + random() * 8, y: 680 + row * 15 + random() * 6, colour: CROWD_COLOURS[Math.floor(random() * 4)], phase: random() * Math.PI * 2 });
    }
  }
  return dots;
}

function formatClock(secondsLeft) {
  const total = Math.max(0, Math.ceil(secondsLeft));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const crowd = buildCrowd();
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
    context.fillStyle = PALETTE.stand;
    context.fillRect(0, 56, FIELD.width, 40);
    context.fillRect(0, PITCH.y + PITCH.height, FIELD.width, 48);
    context.fillStyle = PALETTE.standLine;
    context.fillRect(0, 56, FIELD.width, 2);
    context.fillRect(0, PITCH.y + PITCH.height, FIELD.width, 2);
    const bounce = state.crowd;
    for (const dot of crowd) {
      // Lifted while the crowd is excited: a fixed per-dot lift plus the jumping wave, so a
      // still frame of a goal still shows the crowd on its feet.
      const lift = bounce * (2 + Math.abs(Math.sin(dot.phase)) * 4 + Math.abs(Math.sin(animTime * 9 + dot.phase)) * 4);
      context.fillStyle = dot.colour;
      context.beginPath();
      context.arc(dot.x, dot.y - lift, 4.5, 0, Math.PI * 2);
      context.fill();
    }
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

  function drawPlayers(state) {
    for (let index = 0; index < state.players.length; index += 1) {
      const player = state.players[index];
      const team = TEAMS[player.team];
      // Shadow.
      context.fillStyle = PALETTE.shadow;
      context.beginPath();
      context.ellipse(player.x, player.y + PLAYER.radius - 2, PLAYER.radius, 5, 0, 0, Math.PI * 2);
      context.fill();
      // Body.
      context.fillStyle = team.colour;
      context.beginPath();
      context.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = team.dark;
      context.lineWidth = 2.5;
      context.stroke();
      // Shirt number.
      text(String(player.number), player.x, player.y + 1, 14, '#ffffff', 'center', '700');
      // Keeper wears a sash.
      if (player.role === 0) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 2;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius - 4, -0.6, 0.6);
        context.stroke();
      }
      // The player you control gets a gold ring and a marker.
      if (index === state.controlled && state.phase !== PHASE.OVER) {
        const pulse = 3 + Math.sin(animTime * 5) * 1;
        context.strokeStyle = PALETTE.controlledRing;
        context.lineWidth = pulse;
        context.beginPath();
        context.arc(player.x, player.y, PLAYER.radius + 5, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = PALETTE.controlledRing;
        context.beginPath();
        context.moveTo(player.x, player.y - PLAYER.radius - 14);
        context.lineTo(player.x - 6, player.y - PLAYER.radius - 24);
        context.lineTo(player.x + 6, player.y - PLAYER.radius - 24);
        context.closePath();
        context.fill();
      }
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Motion trail on a fast ball.
    if (speed > 420 && ball.z < 60) {
      for (let step = 1; step <= 3; step += 1) {
        const fade = 0.22 - step * 0.06;
        context.fillStyle = `rgba(255, 255, 255, ${fade})`;
        context.beginPath();
        context.arc(ball.x - (ball.vx / speed) * step * 14, ball.y - (ball.vy / speed) * step * 14, BALL.radius - step, 0, Math.PI * 2);
        context.fill();
      }
    }
    // Shadow stays on the ground and shrinks as the ball rises.
    const heightFactor = Math.max(0.35, 1 - ball.z / 420);
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(ball.x, ball.y + 3, BALL.radius * heightFactor + 2, 4 * heightFactor + 1, 0, 0, Math.PI * 2);
    context.fill();
    // The ball itself, lifted by its height.
    const by = ball.y - ball.z * 0.85;
    context.fillStyle = BALL_COLOUR;
    context.beginPath();
    context.arc(ball.x, by, BALL.radius, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#1f2937';
    context.lineWidth = 1.5;
    context.stroke();
    context.fillStyle = '#1f2937';
    context.beginPath();
    context.arc(ball.x, by, 2.6, 0, Math.PI * 2);
    context.fill();
    for (let dot = 0; dot < 4; dot += 1) {
      const angle = (dot / 4) * Math.PI * 2 + 0.6;
      context.beginPath();
      context.arc(ball.x + Math.cos(angle) * 5, by + Math.sin(angle) * 5, 1.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, 56);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, 56, FIELD.width, 2);
    context.textBaseline = 'alphabetic';

    // Home side, left.
    context.fillStyle = TEAMS[0].colour;
    context.fillRect(24, 16, 14, 24);
    text(TEAMS[0].name, 48, 35, 22, PALETTE.text, 'left', '700');
    text(String(state.score[0]), 330, 40, 34, PALETTE.text, 'center', '800');

    // Clock, centre.
    const clock = state.phase === PHASE.OVER ? 'FT' : formatClock(MATCH_SECONDS - state.time);
    text(clock, FIELD.width / 2, 34, 30, PALETTE.text, 'center', '800');
    text(`FIRST TO ${WIN_SCORE}`, FIELD.width / 2, 50, 11, PALETTE.muted, 'center', '600');

    // Away side, right.
    text(String(state.score[1]), FIELD.width - 330, 40, 34, PALETTE.text, 'center', '800');
    text(TEAMS[1].name, FIELD.width - 48, 35, 22, PALETTE.text, 'right', '700');
    context.fillStyle = TEAMS[1].colour;
    context.fillRect(FIELD.width - 38, 16, 14, 24);

    // Stamina bar for the player you control, under the home name.
    const controlled = state.players[state.controlled];
    const stamina = controlled ? controlled.stamina : 100;
    text('SPRINT', 48, 52, 10, PALETTE.muted, 'left', '600');
    context.fillStyle = '#24313d';
    context.fillRect(96, 44, 130, 8);
    context.fillStyle = stamina > 30 ? PALETTE.gold : '#e5534b';
    context.fillRect(96, 44, 130 * (stamina / 100), 8);

    // Match stats, bottom right of the bar.
    const stats = state.stats;
    text(`SHOTS ${stats.shots[0]}-${stats.shots[1]}   PASSES ${stats.passes[0]}-${stats.passes[1]}`, FIELD.width - 48, 52, 10, PALETTE.muted, 'right', '600');
  }

  function drawBanner(state) {
    if (state.phase === PHASE.GOAL) {
      const pulse = 1 + Math.sin(animTime * 6) * 0.03;
      context.save();
      context.translate(FIELD.width / 2, 300);
      context.scale(pulse, pulse);
      context.textBaseline = 'alphabetic';
      text('GOAL!', 0, 0, 84, PALETTE.gold, 'center', '800');
      text(`${TEAMS[state.goalTeam].name}  ${state.score[0]} - ${state.score[1]}`, 0, 44, 26, PALETTE.text, 'center', '700');
      context.restore();
    } else if (state.phase === PHASE.KICKOFF && state.message === '') {
      text('KICK OFF', FIELD.width / 2, 300, 44, PALETTE.text, 'center', '800');
    } else if (state.phase === PHASE.THROWIN && state.message) {
      text(state.message, FIELD.width / 2, 130, 22, PALETTE.text, 'center', '700');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(8, 14, 11, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center', '800');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, PALETTE.gold, 'center', '700');
  }

  const TITLE_LINES = [
    'Ember Foxes vs Harbour Gulls — five-a-side, 3 minutes, first to 3.',
    'Move with WASD or arrows. Shift to sprint — watch your stamina.',
    'X / K to pass, Space / J to shoot, click the pitch to aim a shot.',
    '',
  ];
  const PAUSED_LINES = ['The match will wait for you.'];
  const OVER_LINES = ['', '', ''];

  /** Paint one frame: the stands, the pitch, the players, the ball, then the HUD or a panel. */
  function draw(state, screen, best) {
    animTime += 1 / 60;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(state);
    drawPitch();
    drawGoalNet(0);
    drawGoalNet(1);
    drawPlayers(state);
    drawBall(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = best || '';
      drawPanel('EMBER DERBY', TITLE_LINES, 'Press Space or click to kick off');
      return;
    }
    drawHud(state);
    drawBanner(state);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const [home, away] = state.score;
      OVER_LINES[0] = `${TEAMS[0].name} ${home} - ${away} ${TEAMS[1].name}`;
      OVER_LINES[1] = home === away ? 'Honours even.' : `${TEAMS[home > away ? 0 : 1].name} take the derby.`;
      OVER_LINES[2] = best || '';
      drawPanel('FULL TIME', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}

const BALL_COLOUR = '#f8fafc';
