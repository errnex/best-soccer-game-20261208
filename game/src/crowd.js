// The crowd: three rows of supporters in the stands above and below the pitch, with flags
// and banners among them. On a goal the crowd jumps — a wave rolls across the stands —
// and the lift is a function of the world's excitement (state.crowd), so a still frame of
// a goal still shows the crowd on its feet.
import { FIELD, PALETTE, PITCH } from './config.js';

const CROWD_COLOURS = [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD];
const FLAG_COLOURS = ['#f97316', '#0d9488', '#f2c94c', '#ffffff'];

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

/** Three rows above the pitch and three below (the boards take the strip by the pitch), plus a flag every dozen seats or so. */
export function buildCrowdDots() {
  const random = crowdRandom(20261208);
  const dots = [];
  const topRows = [60, 69, 78];
  const bottomRows = [690, 700, 710];
  let seat = 0;
  for (const y of [...topRows, ...bottomRows]) {
    for (let x = 56; x < FIELD.width - 36; x += 13) {
      seat += 1;
      dots.push({
        x: x + random() * 6,
        y: y + random() * 4,
        colour: CROWD_COLOURS[Math.floor(random() * CROWD_COLOURS.length)],
        phase: random() * Math.PI * 2,
        flag: seat % 17 === 0,
        flagColour: FLAG_COLOURS[Math.floor(random() * FLAG_COLOURS.length)],
      });
    }
  }
  return dots;
}

/** Paint the stands' crowd. `excitement` is 0..1 (world.state.crowd). */
export function drawCrowd(context, dots, excitement, animTime) {
  for (const dot of dots) {
    // A goal wave rolls left to right across the stands while the crowd is excited.
    const wave = excitement > 0.55
      ? Math.max(0, Math.sin(dot.x * 0.02 - animTime * 7 + dot.phase)) * 7 * excitement
      : 0;
    const lift = excitement * (2 + Math.abs(Math.sin(dot.phase)) * 4
      + Math.abs(Math.sin(animTime * 9 + dot.phase)) * 4) + wave;
    const y = dot.y - lift;
    if (dot.flag) {
      context.strokeStyle = '#e5e7eb';
      context.lineWidth = 1.5;
      context.beginPath();
      context.moveTo(dot.x, y);
      context.lineTo(dot.x, y - 12);
      context.stroke();
      context.fillStyle = dot.flagColour;
      context.beginPath();
      context.moveTo(dot.x, y - 12);
      context.lineTo(dot.x + 11, y - 8);
      context.lineTo(dot.x, y - 4);
      context.closePath();
      context.fill();
    } else {
      context.fillStyle = dot.colour;
      context.beginPath();
      context.arc(dot.x, y, 4.2, 0, Math.PI * 2);
      context.fill();
    }
  }
}

/** Advertising boards along the top and bottom of the pitch, with original derby text. */
export function drawBoards(context) {
  const texts = ['EMBER DERBY', 'FOXES v GULLS', 'DERBY NIGHT', '5-A-SIDE', 'EMBER DERBY', 'FOXES v GULLS'];
  const colours = [PALETTE.boardA, PALETTE.boardC, PALETTE.boardB, PALETTE.boardC, PALETTE.boardB, PALETTE.boardA];
  const width = PITCH.width / texts.length;
  context.font = `800 10px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`;
  context.textAlign = 'center';
  for (let index = 0; index < texts.length; index += 1) {
    const x = PITCH.x + index * width;
    for (const y of [PITCH.y - 13, PITCH.y + PITCH.height + 3]) {
      context.fillStyle = colours[index];
      context.fillRect(x + 1, y, width - 2, 10);
      context.fillStyle = PALETTE.boardText;
      context.fillText(texts[index], x + width / 2, y + 8);
    }
  }
}
