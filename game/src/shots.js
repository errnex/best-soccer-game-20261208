// The screenshot scenes behind ?shot=cover|play|goal|end. Each one sets the real world to a
// moment of a real match — a score, a clock, players in shape and a ball in flight — then plays
// the real rules forward for a few steps, so the frame is what the game itself draws and the
// same seed always gives the same frame.
import { PHASE, PITCH, PITCH_CX, PITCH_CY, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

function place(state, index, x, y) {
  state.players[index].x = x;
  state.players[index].y = y;
  state.players[index].vx = 0;
  state.players[index].vy = 0;
}

function setBall(state, x, y, z, vx, vy, vz) {
  state.ball.x = x;
  state.ball.y = y;
  state.ball.z = z;
  state.ball.vx = vx;
  state.ball.vy = vy;
  state.ball.vz = vz;
  state.ball.owner = -1;
}

function runSteps(world, seconds) {
  for (let index = 0; index < seconds / STEP; index += 1) world.step(STEP, null, true);
}

/**
 * Give a staged scene the match history it would really have: feed lines, the scorers
 * list the full-time screen reads, and the keeper-save counts on the HUD.
 */
function seedHistory(state, events, scorers, saves) {
  state.events.length = 0;
  for (const [time, text] of events) state.events.push({ time, text });
  state.scorers.length = 0;
  for (const [team, scorer, time] of scorers) state.scorers.push({ team, scorer, time });
  state.saves[0] = saves[0];
  state.saves[1] = saves[1];
}

/** Cover: 1-0 to the Foxes, a shot flying at the Gulls' goal late in the second half. */
function stageCover(world) {
  const state = world.state;
  world.reset();
  state.score[0] = 1;
  state.score[1] = 0;
  state.time = 68;
  state.phase = PHASE.PLAY;
  seedHistory(state,
    [[0, 'Kick-off — Ember Foxes v Harbour Gulls'], [41, 'GOAL — #9 A. Blaze scores (1-0)'], [52, 'SAVE — S. Tide dives to stop the shot']],
    [[0, 4, 41]],
    [0, 1]);
  place(state, 4, 1000, 400);
  place(state, 3, 880, 462);
  place(state, 2, 760, 560);
  place(state, 5, 1175, 416);
  place(state, 6, 1075, 298);
  place(state, 7, 1092, 482);
  place(state, 8, 950, 358);
  place(state, 9, 990, 540);
  // The ball starts clear of every player so no one traps it mid-flight.
  setBall(state, 1060, 365, 15, 560, 5, 170);
  state.stats.shots[0] = 3;
  state.stats.shots[1] = 1;
  state.stats.passes[0] = 9;
  state.stats.passes[1] = 7;
  state.controlled = 4;
  runSteps(world, 0.22);
  return { screen: SCREEN_PLAY, best: '' };
}

/** Open play: 0-0, a pass travelling through midfield toward the Foxes' forward. */
function stagePlay(world) {
  const state = world.state;
  world.reset();
  state.score[0] = 0;
  state.score[1] = 0;
  state.time = 55;
  state.phase = PHASE.PLAY;
  seedHistory(state,
    [[0, 'Kick-off — Ember Foxes v Harbour Gulls'], [28, 'Throw-in to Ember Foxes'], [47, 'SAVE — K. Ash dives to stop the shot']],
    [],
    [1, 0]);
  place(state, 3, 565, 385);
  place(state, 4, 840, 295);
  place(state, 1, 430, 520);
  place(state, 8, 760, 382);
  place(state, 6, 950, 320);
  place(state, 7, 900, 540);
  place(state, 9, 700, 470);
  setBall(state, 640, 352, 0, 480, -100, 0);
  state.stats.shots[0] = 0;
  state.stats.shots[1] = 0;
  state.stats.passes[0] = 4;
  state.stats.passes[1] = 5;
  state.controlled = 3;
  runSteps(world, 0.25);
  return { screen: SCREEN_PLAY, best: '' };
}

/** A goal: 2-1 to the Foxes, the crowd on its feet, the ball in the net. */
function stageGoal(world) {
  const state = world.state;
  world.reset();
  state.score[0] = 2;
  state.score[1] = 1;
  state.time = 133;
  state.phase = PHASE.GOAL;
  state.phaseTimer = 1.4;
  state.goalTeam = 0;
  state.goalScorer = 4;
  state.crowd = 1;
  state.message = 'GOAL! Ember Foxes make it 2-1.';
  seedHistory(state,
    [[0, 'Kick-off — Ember Foxes v Harbour Gulls'], [65, 'GOAL — #9 A. Blaze scores (1-0)'], [90, 'Half time — EMB 1-0 HAR'], [107, 'GOAL — #9 P. Storm scores (1-1)'], [118, 'SAVE — K. Ash dives to stop the shot'], [133, 'GOAL — #9 A. Blaze scores (2-1)']],
    [[0, 4, 65], [1, 9, 107], [0, 4, 133]],
    [1, 0]);
  place(state, 4, 1115, 380);
  place(state, 3, 1050, 452);
  place(state, 2, 920, 540);
  place(state, 5, 1190, 448);
  place(state, 6, 1080, 328);
  place(state, 8, 990, 420);
  place(state, 9, 860, 300);
  setBall(state, PITCH.x + PITCH.width - 8, PITCH_CY - 16, 0, 0, 0, 0);
  state.stats.shots[0] = 5;
  state.stats.shots[1] = 2;
  state.stats.passes[0] = 14;
  state.stats.passes[1] = 11;
  state.controlled = 4;
  runSteps(world, 0.1);
  return { screen: SCREEN_PLAY, best: '' };
}

/** Full time: 2-1 to the Foxes, the result panel over the pitch. */
function stageEnd(world) {
  const state = world.state;
  world.reset();
  state.score[0] = 2;
  state.score[1] = 1;
  state.time = 180;
  state.phase = PHASE.OVER;
  state.message = 'Full time: Ember Foxes win 2-1.';
  seedHistory(state,
    [[0, 'Kick-off — Ember Foxes v Harbour Gulls'], [65, 'GOAL — #9 A. Blaze scores (1-0)'], [90, 'Half time — EMB 1-0 HAR'], [107, 'GOAL — #9 P. Storm scores (1-1)'], [118, 'SAVE — K. Ash dives to stop the shot'], [133, 'GOAL — #9 A. Blaze scores (2-1)']],
    [[0, 4, 65], [1, 9, 107], [0, 4, 133]],
    [1, 0]);
  state.ball.x = PITCH_CX;
  state.ball.y = PITCH_CY;
  state.ball.owner = -1;
  state.stats.shots[0] = 6;
  state.stats.shots[1] = 3;
  state.stats.passes[0] = 21;
  state.stats.passes[1] = 18;
  state.controlled = 4;
  return { screen: SCREEN_OVER, best: 'Best result: Foxes 3-0 Gulls' };
}

/**
 * Set `world` to the named scene (cover, play, goal or end; any other name is cover) and return
 * the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'goal') return stageGoal(world);
  if (name === 'end') return stageEnd(world);
  return stageCover(world);
}
