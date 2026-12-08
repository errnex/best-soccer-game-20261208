// The game's rules and state, with no drawing and no browser in it: two five-a-side teams, the
// ball's flight (including lift on a shot), passing, tackling, stamina, throw-ins, kickoffs,
// goals, the clock and the full-time whistle. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about screens.
import {
  AI, BALL, GOAL, HALF_SECONDS, MATCH_SECONDS, PITCH, PITCH_CX, PITCH_CY, PHASE, PLAYER, ROLE_DF, ROLE_FW,
  ROLE_GK, ROLE_MF, ROLE_NAMES, SHIRT_NUMBERS, SQUAD_NAMES, STEP, TEAM_SIZE, TEAMS, WIN_SCORE,
} from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_THROWIN = 4;
export const EVENT_SHOT = 8;
export const EVENT_PASS = 16;

const ROLES = [ROLE_GK, ROLE_DF, ROLE_DF, ROLE_MF, ROLE_FW];

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The goal line a team attacks: team 0 attacks right, team 1 attacks left. */
function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

/** The goal line a team defends. */
function ownGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

/** A team's base formation spot, by squad slot 0..4. */
function basePosition(team, slot) {
  const left = team === 0;
  const x0 = PITCH.x;
  const x1 = PITCH.x + PITCH.width;
  const mirror = (x) => (left ? x : x0 + x1 - x);
  switch (slot) {
    case 0: return { x: mirror(x0 + 64), y: PITCH_CY };
    case 1: return { x: mirror(x0 + 300), y: PITCH_CY - 165 };
    case 2: return { x: mirror(x0 + 300), y: PITCH_CY + 165 };
    case 3: return { x: mirror(x0 + 500), y: PITCH_CY };
    default: return { x: mirror(x0 + 790), y: PITCH_CY };
  }
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < TEAM_SIZE; slot += 1) {
      players.push({
        team, slot, role: ROLES[slot], number: SHIRT_NUMBERS[slot],
        name: SQUAD_NAMES[team][slot],
        x: 0, y: 0, vx: 0, vy: 0, faceX: team === 0 ? 1 : -1, faceY: 0,
        stamina: PLAYER.staminaMax, sprinting: false,
        tackleCd: 0, captureCd: 0, passCd: 0, shootCd: 0, holdTime: 0,
      });
    }
  }
  const ball = { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0, owner: -1, lastTouch: 0, kickX: 0, kickY: 0, freeTime: 99 };
  const state = {
    players, ball,
    score: [0, 0], time: 0, phase: PHASE.KICKOFF, phaseTimer: 2.4,
    goalTeam: -1, goalScorer: -1, crowd: 0, message: '',
    controlled: 4, possessionTime: 0, lastShooter: -1,
    stats: { shots: [0, 0], passes: [0, 0] },
    /** Match-event feed, newest last: { time, text }. Kept short on purpose. */
    events: [],
    /** Goals in order: { team, scorer, time } — feeds the feed and the full-time screen. */
    scorers: [],
    saves: [0, 0],
    halfDone: false,
  };

  /** Elapsed match time as m:ss, for the feed. */
  function clockShort(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    return `${Math.floor(total / 60)}:${total % 60 < 10 ? '0' : ''}${total % 60}`;
  }

  /** Append one line to the match-event feed, keeping only the last six. */
  function pushEvent(text) {
    state.events.push({ time: state.time, text });
    if (state.events.length > 6) state.events.shift();
  }

  function resetPositions(kickoffTeam) {
    for (const player of players) {
      const base = basePosition(player.team, player.slot);
      player.x = base.x;
      player.y = base.y;
      player.vx = 0;
      player.vy = 0;
      player.faceX = player.team === 0 ? 1 : -1;
      player.faceY = 0;
      player.tackleCd = 0;
      player.captureCd = 0;
      player.passCd = 0;
      player.shootCd = 0;
      player.holdTime = 0;
      player.stamina = PLAYER.staminaMax;
    }
    ball.x = PITCH_CX;
    ball.y = PITCH_CY;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.lastTouch = kickoffTeam;
    // The kickoff team's forward starts with the ball at the centre spot.
    const taker = players[kickoffTeam * TEAM_SIZE + 4];
    taker.x = PITCH_CX + (kickoffTeam === 0 ? -26 : 26);
    taker.y = PITCH_CY;
    ball.owner = taker.team * TEAM_SIZE + 4;
    state.possessionTime = 0;
  }

  function reset() {
    state.score[0] = 0;
    state.score[1] = 0;
    state.time = 0;
    state.crowd = 0;
    state.goalTeam = -1;
    state.goalScorer = -1;
    state.message = '';
    state.stats.shots[0] = 0;
    state.stats.shots[1] = 0;
    state.stats.passes[0] = 0;
    state.stats.passes[1] = 0;
    state.controlled = 4;
    state.events.length = 0;
    state.scorers.length = 0;
    state.saves[0] = 0;
    state.saves[1] = 0;
    state.halfDone = false;
    resetPositions(0);
    state.phase = PHASE.KICKOFF;
    state.phaseTimer = 2.4;
    pushEvent('Kick-off — Ember Foxes v Harbour Gulls');
  }

  function kickoff(kickoffTeam) {
    resetPositions(kickoffTeam);
    state.phase = PHASE.KICKOFF;
    state.phaseTimer = 2.4;
    state.message = '';
  }

  /** Where a player holds when it is not chasing the ball: its formation spot, pulled toward the ball. */
  function anchor(player) {
    const base = basePosition(player.team, player.slot);
    const shift = AI.shiftTowardBall;
    let x = base.x + (ball.x - PITCH_CX) * shift;
    let y = base.y + (ball.y - PITCH_CY) * shift;
    if (player.role === ROLE_GK) {
      const dir = player.team === 0 ? 1 : -1;
      x = ownGoalX(player.team) + 56 * dir;
      y = PITCH_CY + clamp(ball.y - PITCH_CY, -GOAL.halfWidth, GOAL.halfWidth) * 0.55;
    }
    return {
      x: clamp(x, PITCH.x + 40, PITCH.x + PITCH.width - 40),
      y: clamp(y, PITCH.y + 40, PITCH.y + PITCH.height - 40),
    };
  }

  function moveToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      player.vx = 0;
      player.vy = 0;
      return;
    }
    const stepSpeed = Math.min(speed, dist / dt);
    player.vx = (dx / dist) * stepSpeed;
    player.vy = (dy / dist) * stepSpeed;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.faceX = dx / dist;
    player.faceY = dy / dist;
  }

  function updateStamina(player, sprinting, dt) {
    player.sprinting = sprinting;
    if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    else player.stamina = Math.min(PLAYER.staminaMax, player.stamina + PLAYER.staminaRegen * dt);
  }

  function clampToPitch(player) {
    player.x = clamp(player.x, PITCH.x + PLAYER.radius, PITCH.x + PITCH.width - PLAYER.radius);
    player.y = clamp(player.y, PITCH.y + PLAYER.radius, PITCH.y + PITCH.height - PLAYER.radius);
  }

  /** Keep bodies from standing inside each other. */
  function separate() {
    for (let a = 0; a < players.length; a += 1) {
      for (let b = a + 1; b < players.length; b += 1) {
        const pa = players[a];
        const pb = players[b];
        const dx = pb.x - pa.x;
        const dy = pb.y - pa.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (dist > 0.01 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          pa.x -= nx * push;
          pa.y -= ny * push;
          pb.x += nx * push;
          pb.y += ny * push;
        }
      }
    }
  }

  /** The best teammate to pass to, given the direction the passer wants to play. */
  function pickPassTarget(passer, dirX, dirY) {
    let best = null;
    let bestScore = -Infinity;
    for (const mate of players) {
      if (mate.team !== passer.team || mate === passer) continue;
      const dx = mate.x - passer.x;
      const dy = mate.y - passer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 30) continue;
      const align = (dx * dirX + dy * dirY) / dist;
      // Prefer a team-mate in the wanted direction, ahead of the ball, not too close, and
      // not standing on top of a defender who would swallow the pass.
      let score = align * 2 - dist / 900 + (mate.role === ROLE_FW ? 0.25 : 0);
      const marker = nearestOpponent(mate);
      if (marker && distance(mate.x, mate.y, marker.x, marker.y) < 70) score -= 1.5;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function passBall(passer, dirX, dirY) {
    const target = pickPassTarget(passer, dirX, dirY);
    if (target === null) return false;
    const dx = target.x - passer.x;
    const dy = target.y - passer.y;
    const dist = Math.hypot(dx, dy);
    // Lead the runner: aim where they will be when the ball arrives.
    const speed = Math.min(680, BALL.passSpeed + dist * BALL.passSpeedPerMetre);
    const travel = dist / speed;
    const aimX = target.x + target.vx * travel;
    const aimY = target.y + target.vy * travel;
    const adx = aimX - passer.x;
    const ady = aimY - passer.y;
    const alen = Math.hypot(adx, ady) || 1;
    ball.owner = -1;
    ball.vx = (adx / alen) * speed;
    ball.vy = (ady / alen) * speed;
    ball.vz = 0;
    ball.lastTouch = passer.team;
    ball.kickX = passer.x;
    ball.kickY = passer.y;
    ball.freeTime = 0;
    passer.passCd = 0.7;
    state.stats.passes[passer.team] += 1;
    state.possessionTime = 0;
    return true;
  }

  function shootBall(shooter, aimX, aimY) {
    const dx = aimX - shooter.x;
    const dy = aimY - shooter.y;
    const dist = Math.hypot(dx, dy) || 1;
    // A shot is never perfectly placed: from distance it can drift wide of the post.
    const spread = (random() - 0.5) * (dist > 260 ? 64 : 30);
    const tx = aimX;
    const ty = aimY + spread;
    const tdx = tx - shooter.x;
    const tdy = ty - shooter.y;
    const tdist = Math.hypot(tdx, tdy) || 1;
    const speed = dist > 300 ? BALL.shotSpeed * 0.92 : BALL.shotSpeed;
    ball.owner = -1;
    ball.vx = (tdx / tdist) * speed;
    ball.vy = (tdy / tdist) * speed;
    ball.vz = Math.min(BALL.shotLiftMax, BALL.shotLift + dist * BALL.shotLiftPerMetre);
    ball.lastTouch = shooter.team;
    ball.kickX = shooter.x;
    ball.kickY = shooter.y;
    ball.freeTime = 0;
    shooter.shootCd = 1.2;
    state.stats.shots[shooter.team] += 1;
    state.lastShooter = players.indexOf(shooter);
    state.possessionTime = 0;
    return true;
  }

  /** Where a shot should go: a corner away from the keeper, or a clicked spot. */
  function shootTarget(shooter, click) {
    const goalX = attackGoalX(shooter.team);
    if (click) {
      const dir = shooter.team === 0 ? 1 : -1;
      const cx = dir > 0 ? Math.min(click.x, goalX) : Math.max(click.x, goalX);
      const cy = clamp(click.y, PITCH_CY - GOAL.halfWidth + 8, PITCH_CY + GOAL.halfWidth - 8);
      return { x: cx, y: cy };
    }
    const keeper = players[shooter.team === 0 ? TEAM_SIZE : 0];
    const side = keeper.y > PITCH_CY ? -1 : 1;
    return {
      x: goalX,
      y: PITCH_CY + side * (GOAL.halfWidth - 12) + (random() - 0.5) * 14,
    };
  }

  function aiCarrier(player, dt) {
    const goalX = attackGoalX(player.team);
    const distGoal = distance(player.x, player.y, goalX, PITCH_CY);
    const nearestFoe = nearestOpponent(player);
    const foeDist = nearestFoe ? distance(player.x, player.y, nearestFoe.x, nearestFoe.y) : 999;
    if (player.role === ROLE_GK) {
      player.holdTime += dt;
      if (player.holdTime > AI.keeperHoldSeconds && player.passCd <= 0) {
        const dirX = player.team === 0 ? 1 : -1;
        if (passBall(player, dirX, 0)) player.holdTime = 0;
      }
      return;
    }
    if (foeDist < 75 && player.passCd <= 0 && random() < dt * AI.passUnderPressure) {
      const dirX = player.team === 0 ? 1 : -1;
      passBall(player, dirX, (PITCH_CY - player.y) / PITCH.height);
      return;
    }
    if (distGoal < AI.shootRange && player.shootCd <= 0 && random() < dt * AI.shootChance) {
      const target = shootTarget(player, null);
      shootBall(player, target.x, target.y);
      return;
    }
    // Dribble at the goal, veering away from the nearest defender.
    let ty = PITCH_CY;
    if (nearestFoe) ty = player.y + (player.y > nearestFoe.y ? 60 : -60);
    ty = clamp(ty, PITCH.y + 50, PITCH.y + PITCH.height - 50);
    const speed = PLAYER.walkSpeed * PLAYER.carrySpeed * 1.05;
    moveToward(player, goalX, ty, speed, dt);
  }

  function nearestOpponent(player) {
    let best = null;
    let bestDist = Infinity;
    for (const other of players) {
      if (other.team === player.team) continue;
      const d = distance(player.x, player.y, other.x, other.y);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }
    return best;
  }

  function nearestTeammateToBall(team, outfieldOnly) {
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      if (player.team !== team) continue;
      if (outfieldOnly && player.role === ROLE_GK) continue;
      const d = distance(player.x, player.y, ball.x, ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    return best;
  }

  function aiMove(player, dt) {
    const carrier = ball.owner >= 0 ? players[ball.owner] : null;
    const myTeamHasBall = carrier !== null && carrier.team === player.team;
    const ballFree = carrier === null;
    let speed = PLAYER.walkSpeed;
    let target = anchor(player);

    if (player.role === ROLE_GK) {
      // A keeper rushes a loose ball rolling at its goal, else holds its line — and when a
      // shot is coming it dives for where the ball will cross the line, not where it is now.
      const dir = player.team === 0 ? 1 : -1;
      const goalX = ownGoalX(player.team);
      const ballComing = ballFree && ball.vx * dir < -60
        && Math.abs(ball.x - goalX) < 430 && Math.abs(ball.y - PITCH_CY) < 200;
      if (ballComing) {
        const timeToLine = Math.abs((goalX - ball.x) / ball.vx);
        const crossY = ball.y + ball.vy * timeToLine;
        // Stand almost on the line: a keeper 40-odd pixels in front of it watches the ball
        // cross a full reach away from its gloves.
        target = { x: goalX + 18 * dir, y: clamp(crossY, PITCH_CY - 95, PITCH_CY + 95) };
        speed = PLAYER.sprintSpeed;
      }
    } else if (ballFree) {
      const chaser = nearestTeammateToBall(player.team, true);
      if (chaser === player) {
        target = { x: ball.x, y: ball.y };
        speed = PLAYER.sprintSpeed;
      }
    } else if (myTeamHasBall) {
      // Support: hold a shifted formation spot, not on top of the carrier.
      if (carrier === player) return;
      target = anchor(player);
    } else {
      // Defending: the nearest outfield player presses the carrier, the rest drop back.
      const presser = nearestTeammateToBall(player.team, true);
      if (presser === player) {
        target = { x: carrier.x, y: carrier.y };
        speed = PLAYER.sprintSpeed;
      } else {
        target = anchor(player);
        target.x += (ownGoalX(player.team) - target.x) * 0.12;
      }
    }
    const sprinting = speed > PLAYER.walkSpeed && player.stamina > 20
      && distance(player.x, player.y, target.x, target.y) > 120;
    updateStamina(player, sprinting, dt);
    moveToward(player, target.x, target.y, sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed, dt);
  }

  function stepBall(dt) {
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      ball.x = owner.x + owner.faceX * 23;
      ball.y = owner.y + owner.faceY * 23;
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    ball.freeTime += dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 90) ball.vz = -ball.vz * 0.42;
      else ball.vz = 0;
      const drag = Math.max(0, 1 - BALL.friction * dt);
      ball.vx *= drag;
      ball.vy *= drag;
    } else {
      const drag = Math.max(0, 1 - BALL.airDrag * dt);
      ball.vx *= drag;
      ball.vy *= drag;
    }
    if (Math.hypot(ball.vx, ball.vy) < 4 && ball.z === 0) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  function tryCapture() {
    if (ball.owner >= 0 || ball.z > 24) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      if (player.captureCd > 0) continue;
      if (speed > 750 && player.role !== ROLE_GK) continue;
      if (speed > 950) continue;
      // A defender standing on the kicker's toes cannot swallow a pass the instant it
      // leaves the foot: the ball must travel clear of the kick point first.
      if (player.team !== ball.lastTouch && ball.freeTime < 0.4
        && distance(player.x, player.y, ball.kickX, ball.kickY) < 65) continue;
      const d = distance(player.x, player.y, ball.x, ball.y);
      // A keeper stretches further for a fast ball: a diving save.
      const reach = player.role === ROLE_GK
        ? PLAYER.captureRadius + (speed > 500 ? 18 : 5)
        : PLAYER.captureRadius;
      if (d < reach && d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best !== null) {
      ball.owner = players.indexOf(best);
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      ball.lastTouch = best.team;
      state.possessionTime = 0;
      if (best.role === ROLE_GK) {
        best.holdTime = 0;
        // A keeper smothering a fast ball is a save: the crowd notices.
        if (speed > 500) {
          state.saves[best.team] += 1;
          state.crowd = Math.min(1, state.crowd + 0.5);
          pushEvent(`SAVE — ${best.name} dives to stop the shot`);
        }
      }
    }
  }

  function tryTackles(dt, controlledIndex) {
    if (ball.owner < 0 || state.possessionTime < 0.35) return;
    const carrier = players[ball.owner];
    for (const player of players) {
      if (player.team === carrier.team || player.tackleCd > 0) continue;
      if (distance(player.x, player.y, ball.x, ball.y) > PLAYER.tackleRadius) continue;
      const isHuman = players.indexOf(player) === controlledIndex;
      if (isHuman || random() < dt * AI.tackleChance) {
        carrier.captureCd = PLAYER.captureCooldown;
        player.tackleCd = PLAYER.tackleCooldown;
        ball.owner = players.indexOf(player);
        ball.lastTouch = player.team;
        state.possessionTime = 0;
        if (player.role === ROLE_GK) player.holdTime = 0;
        return;
      }
    }
  }

  /** Returns an EVENT_* flag when the ball leaves play. */
  function checkBounds() {
    // Goal lines: inside the mouth and under the bar is a goal, otherwise the wall.
    if (ball.x < PITCH.x || ball.x > PITCH.x + PITCH.width) {
      const inMouth = Math.abs(ball.y - PITCH_CY) < GOAL.halfWidth;
      if (inMouth && ball.z < GOAL.barHeight) {
        const scoringTeam = ball.x < PITCH.x ? 1 : 0;
        return { goal: scoringTeam };
      }
      ball.x = clamp(ball.x, PITCH.x, PITCH.x + PITCH.width);
      ball.vx = -ball.vx * 0.5;
      return null;
    }
    // Sidelines: a low ball is a throw-in for the team that did not touch it last.
    if (ball.y < PITCH.y || ball.y > PITCH.y + PITCH.height) {
      if (ball.z >= 40) {
        ball.y = clamp(ball.y, PITCH.y, PITCH.y + PITCH.height);
        ball.vy = -ball.vy * 0.5;
        return null;
      }
      return { throwin: true };
    }
    return null;
  }

  function doGoal(scoringTeam) {
    state.score[scoringTeam] += 1;
    state.goalTeam = scoringTeam;
    state.goalScorer = state.lastShooter;
    state.crowd = 1;
    state.message = `GOAL! ${TEAMS[scoringTeam].name} make it ${state.score[0]}-${state.score[1]}.`;
    const scorer = state.goalScorer >= 0 ? players[state.goalScorer] : null;
    state.scorers.push({ team: scoringTeam, scorer: state.goalScorer, time: state.time });
    pushEvent(scorer
      ? `GOAL — #${scorer.number} ${scorer.name} scores (${state.score[0]}-${state.score[1]})`
      : `GOAL — ${TEAMS[scoringTeam].name} (${state.score[0]}-${state.score[1]})`);
    ball.x = scoringTeam === 0 ? PITCH.x + PITCH.width - 10 : PITCH.x + 10;
    ball.y = clamp(ball.y, PITCH_CY - GOAL.halfWidth + 6, PITCH_CY + GOAL.halfWidth - 6);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = -1;
    state.phase = PHASE.GOAL;
    state.phaseTimer = 2.6;
  }

  function doThrowin() {
    const receivingTeam = ball.lastTouch === 0 ? 1 : 0;
    const spotY = ball.y < PITCH_CY ? PITCH.y : PITCH.y + PITCH.height;
    const spotX = clamp(ball.x, PITCH.x + 60, PITCH.x + PITCH.width - 60);
    const taker = nearestTeammateToBall(receivingTeam, false);
    taker.x = spotX;
    taker.y = spotY + (spotY < PITCH_CY ? 26 : -26);
    taker.vx = 0;
    taker.vy = 0;
    taker.captureCd = 0;
    ball.x = spotX;
    ball.y = spotY;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    ball.owner = players.indexOf(taker);
    ball.lastTouch = receivingTeam;
    state.possessionTime = 0;
    state.message = `Throw-in to ${TEAMS[receivingTeam].name}.`;
    pushEvent(`Throw-in to ${TEAMS[receivingTeam].name}`);
    state.phase = PHASE.THROWIN;
    state.phaseTimer = 0.9;
  }

  function endMatch() {
    state.phase = PHASE.OVER;
    state.phaseTimer = 0;
    const [home, away] = state.score;
    state.message = home === away
      ? `Full time: ${home}-${away}, all square.`
      : `Full time: ${TEAMS[home > away ? 0 : 1].name} win ${home}-${away}.`;
  }

  function updateControlled() {
    let wanted = state.controlled;
    if (ball.owner >= 0) {
      const owner = players[ball.owner];
      if (owner.team === 0 && owner.role !== ROLE_GK) wanted = ball.owner;
    } else {
      const nearest = nearestTeammateToBall(0, true);
      if (nearest !== null) wanted = players.indexOf(nearest);
    }
    state.controlled = wanted;
  }

  /**
   * One fixed step. `input` is { move, sprint, shoot, pass, click } or null in attract mode
   * (title screen), where the AI plays both sides and the clock does not run.
   */
  function step(dt, input, attract) {
    let events = 0;
    state.crowd = Math.max(0, state.crowd - dt * 0.12);
    for (const player of players) {
      player.tackleCd = Math.max(0, player.tackleCd - dt);
      player.captureCd = Math.max(0, player.captureCd - dt);
      player.passCd = Math.max(0, player.passCd - dt);
      player.shootCd = Math.max(0, player.shootCd - dt);
    }

    if (state.phase === PHASE.KICKOFF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = PHASE.PLAY;
      return events;
    }
    if (state.phase === PHASE.GOAL) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        if (state.score[0] >= WIN_SCORE || state.score[1] >= WIN_SCORE) {
          endMatch();
          events |= EVENT_OVER;
        } else kickoff(state.goalTeam === 0 ? 1 : 0);
      }
      return events;
    }
    if (state.phase === PHASE.THROWIN) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) state.phase = PHASE.PLAY;
      return events;
    }
    if (state.phase === PHASE.HALF) {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = PHASE.PLAY;
        state.message = '';
        pushEvent('Second half under way');
      }
      return events;
    }
    if (state.phase === PHASE.OVER) return events;

    // PLAY
    if (!attract) {
      state.time += dt;
      if (state.time >= MATCH_SECONDS) {
        state.time = MATCH_SECONDS;
        endMatch();
        return EVENT_OVER;
      }
      // Half time at the halfway point of the 3-minute match.
      if (!state.halfDone && state.time >= HALF_SECONDS) {
        state.halfDone = true;
        state.phase = PHASE.HALF;
        state.phaseTimer = 2.5;
        state.message = 'Half time';
        pushEvent(`Half time — ${TEAMS[0].short} ${state.score[0]}-${state.score[1]} ${TEAMS[1].short}`);
        return events;
      }
    }
    state.possessionTime += dt;

    if (!attract && input) updateControlled();
    const controlledIndex = attract || !input ? -1 : state.controlled;

    for (let index = 0; index < players.length; index += 1) {
      const player = players[index];
    if (!attract && input && index === controlledIndex) {
        const move = input ? input.move : { x: 0, y: 0 };
        const moving = move.x !== 0 || move.y !== 0;
        const wantSprint = input ? input.sprint : false;
        const sprinting = wantSprint && moving && player.stamina > 0;
        updateStamina(player, sprinting, dt);
        let speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
        if (ball.owner === index) speed *= PLAYER.carrySpeed;
        player.vx = move.x * speed;
        player.vy = move.y * speed;
        player.x += player.vx * dt;
        player.y += player.vy * dt;
        if (moving) {
          player.faceX = move.x;
          player.faceY = move.y;
        }
        clampToPitch(player);
      } else if (ball.owner === index) {
        aiCarrier(player, dt);
        clampToPitch(player);
      } else {
        aiMove(player, dt);
        clampToPitch(player);
      }
    }
    separate();

    // The controlled player's shoot / pass, taken once per press.
    if (!attract && input && ball.owner === controlledIndex) {
      const carrier = players[controlledIndex];
      if (input.shoot) {
        const target = shootTarget(carrier, input.click);
        shootBall(carrier, target.x, target.y);
        events |= EVENT_SHOT;
      } else if (input.pass) {
        const dirX = input.move.x !== 0 || input.move.y !== 0 ? input.move.x : carrier.faceX;
        const dirY = input.move.x !== 0 || input.move.y !== 0 ? input.move.y : carrier.faceY;
        if (passBall(carrier, dirX, dirY)) events |= EVENT_PASS;
      }
    }

    stepBall(dt);
    tryCapture();
    tryTackles(dt, controlledIndex);

    const bound = checkBounds();
    if (bound !== null) {
      if (bound.goal !== undefined) {
        doGoal(bound.goal);
        events |= EVENT_GOAL;
        if (state.score[0] >= WIN_SCORE || state.score[1] >= WIN_SCORE) {
          // The whistle blows after the celebration, in the GOAL phase above.
        }
      } else if (bound.throwin) {
        doThrowin();
        events |= EVENT_THROWIN;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, kickoff };
}

export { ROLE_NAMES };
