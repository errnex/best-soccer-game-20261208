// Goal and full-time presentation: the GOAL banner with the scorer's name, the half-time
// screen, the kick-off countdown, and the full-time panel with the scorers and the man of
// the match. All of it is drawn from the world's real state — score, scorers, saves.
import { FIELD, FONT, PALETTE, TEAMS } from './config.js';

function text(context, value, x, y, size, color, align, weight) {
  context.font = `${weight ? `${weight} ` : ''}${size}px ${FONT}`;
  context.fillStyle = color;
  context.textAlign = align;
  context.fillText(value, x, y);
}

/** The player with the most goals; ties go to the first to score, none scored yet goes to the #9. */
export function manOfTheMatch(state) {
  const goals = new Map();
  for (const entry of state.scorers) {
    goals.set(entry.scorer, (goals.get(entry.scorer) ?? 0) + 1);
  }
  let best = -1;
  let bestGoals = 0;
  for (const [index, count] of goals) {
    if (count > bestGoals) {
      bestGoals = count;
      best = index;
    }
  }
  if (best < 0) return state.players[4];
  return state.players[best];
}

/** "GOAL!" plus scorer, new score and a crowd line, on a dark pill so it reads anywhere. */
export function drawGoalCelebration(context, state, animTime) {
  const scorer = state.goalScorer >= 0 ? state.players[state.goalScorer] : null;
  const pulse = 1 + Math.sin(animTime * 6) * 0.03;
  context.save();
  context.translate(FIELD.width / 2, 285);
  context.scale(pulse, pulse);
  context.fillStyle = 'rgba(8, 14, 11, 0.78)';
  context.fillRect(-310, -82, 620, 156);
  context.strokeStyle = PALETTE.gold;
  context.lineWidth = 3;
  context.strokeRect(-310, -82, 620, 156);
  text(context, 'GOAL!', 0, -6, 78, PALETTE.gold, 'center', '800');
  text(
    context,
    scorer ? `#${scorer.number} ${scorer.name} scores for ${TEAMS[state.goalTeam].name}` : `${TEAMS[state.goalTeam].name} score`,
    0, 34, 24, PALETTE.text, 'center', '700',
  );
  text(context, `${TEAMS[0].short} ${state.score[0]} - ${state.score[1]} ${TEAMS[1].short}   •   THE CROWD ERUPTS`, 0, 66, 16, PALETTE.muted, 'center', '600');
  context.restore();
}

/** "KICK-OFF IN 3 / 2 / 1" over the two teams, counting down the kick-off phase. */
export function drawKickoffCountdown(context, state) {
  const count = Math.max(1, Math.ceil(state.phaseTimer));
  text(context, `KICK-OFF IN ${count}`, FIELD.width / 2, 285, 52, PALETTE.text, 'center', '800');
  text(context, `${TEAMS[0].name} v ${TEAMS[1].name} — first to 3, 3 minutes`, FIELD.width / 2, 325, 20, PALETTE.muted, 'center', '600');
}

/** Half time: the score at the break and the second-half prompt. */
export function drawHalfTime(context, state) {
  context.fillStyle = 'rgba(8, 14, 11, 0.72)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  text(context, 'HALF TIME', FIELD.width / 2, 300, 56, PALETTE.text, 'center', '800');
  text(context, `${TEAMS[0].name} ${state.score[0]} - ${state.score[1]} ${TEAMS[1].name}`, FIELD.width / 2, 350, 28, PALETTE.gold, 'center', '700');
  text(context, 'Second half coming up — catch your breath', FIELD.width / 2, 390, 20, PALETTE.muted, 'center', '600');
}

/**
 * Full time, bright and readable: winner, final score, every scorer, the man of the
 * match, and the play-again prompt. No dim wash over the whole frame.
 */
export function drawFullTime(context, state, best) {
  const [home, away] = state.score;
  const winner = home === away ? null : TEAMS[home > away ? 0 : 1];
  const motm = manOfTheMatch(state);
  const motmGoals = state.scorers.filter((entry) => entry.scorer === state.players.indexOf(motm)).length;
  const width = 680;
  const lines = [];
  lines.push(`${TEAMS[0].name} ${home} - ${away} ${TEAMS[1].name}`);
  lines.push(winner ? `${winner.name} take the derby.` : 'Honours even — a derby draw.');
  for (const entry of state.scorers) {
    const scorer = state.players[entry.scorer];
    lines.push(`#${scorer.number} ${scorer.name} (${TEAMS[entry.team].short})`);
  }
  if (state.scorers.length === 0) lines.push('No goals — defences on top all night.');
  lines.push(`Man of the match: #${motm.number} ${motm.name}${motmGoals > 0 ? ` — ${motmGoals} goal${motmGoals > 1 ? 's' : ''}` : ''}`);
  if (best) lines.push(best);
  const height = 150 + lines.length * 34 + 70;
  const x = (FIELD.width - width) / 2;
  const y = (FIELD.height - height) / 2;
  context.fillStyle = 'rgba(8, 14, 11, 0.55)';
  context.fillRect(0, 0, FIELD.width, FIELD.height);
  context.fillStyle = '#16222e';
  context.fillRect(x, y, width, height);
  context.strokeStyle = PALETTE.gold;
  context.lineWidth = 3;
  context.strokeRect(x, y, width, height);
  text(context, 'FULL TIME', FIELD.width / 2, y + 72, 48, PALETTE.text, 'center', '800');
  for (let index = 0; index < lines.length; index += 1) {
    const isScore = index === 0;
    const isMotm = lines[index].startsWith('Man of the match');
    text(
      context,
      lines[index],
      FIELD.width / 2,
      y + 122 + index * 34,
      isScore ? 26 : 20,
      isScore ? PALETTE.gold : isMotm ? PALETTE.text : PALETTE.muted,
      'center',
      isScore || isMotm ? '700' : '600',
    );
  }
  text(context, 'Press Space or click to play again', FIELD.width / 2, y + height - 36, 24, PALETTE.gold, 'center', '700');
}
