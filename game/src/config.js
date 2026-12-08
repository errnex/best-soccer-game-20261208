// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical area;
// the renderer scales it to the window, so no rule below depends on the screen size.
// The pitch sits below the scoreboard bar, with a crowd stand above and below it.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A match lasts 3 minutes; the first team to 3 goals also ends it at once. */
export const MATCH_SECONDS = 180;
export const WIN_SCORE = 3;

/** The pitch rectangle, inside the stands. Goals sit on its left and right edges. */
export const PITCH = { x: 48, y: 96, width: 1184, height: 576 };
export const PITCH_CX = PITCH.x + PITCH.width / 2;
export const PITCH_CY = PITCH.y + PITCH.height / 2;

export const GOAL = {
  /** Half the width of the goal mouth, in pitch units. */
  halfWidth: 62,
  /** How deep the net sticks out past the goal line. */
  depth: 26,
  /** The crossbar height, in ball-height units: a ball below it can score. */
  barHeight: 34,
};

export const TEAMS = [
  { name: 'Ember Foxes', short: 'EMB', colour: '#f97316', dark: '#c2410c', trim: '#fff7ed' },
  { name: 'Harbour Gulls', short: 'HAR', colour: '#0d9488', dark: '#0f766e', trim: '#ecfeff' },
];

/** Five a side: a keeper, two defenders, a midfielder and a forward. */
export const TEAM_SIZE = 5;
export const ROLE_GK = 0;
export const ROLE_DF = 1;
export const ROLE_MF = 2;
export const ROLE_FW = 3;
export const ROLE_NAMES = ['GK', 'DF', 'MF', 'FW'];
export const SHIRT_NUMBERS = [1, 4, 2, 8, 9];

/** Squad names, by team then slot — shown on the HUD, the feed and the goal banner. */
export const SQUAD_NAMES = [
  ['K. Ash', 'D. Flint', 'M. Coal', 'J. Spark', 'A. Blaze'],
  ['S. Tide', 'R. Gull', 'N. Reef', 'O. Spray', 'P. Storm'],
];

/** Half time blows at the halfway point of the 3-minute match. */
export const HALF_SECONDS = MATCH_SECONDS / 2;

export const PLAYER = {
  radius: 19,
  walkSpeed: 215,
  sprintSpeed: 305,
  carrySpeed: 0.82,
  staminaMax: 100,
  sprintDrain: 34,
  staminaRegen: 17,
  /** How close a player must be to trap a loose ball. */
  captureRadius: 27,
  /** How close a defender must be to win the ball off a carrier. */
  tackleRadius: 25,
  /** After losing the ball, a player cannot trap it again for this long. */
  captureCooldown: 0.55,
  /** After a tackle, the tackler cannot tackle again for this long. */
  tackleCooldown: 0.8,
};

export const BALL = {
  radius: 11,
  /** Rolling friction, per second, while the ball is on the ground. */
  friction: 1.35,
  /** Air drag while the ball is up. */
  airDrag: 0.12,
  gravity: 950,
  passSpeed: 560,
  passSpeedPerMetre: 0.35,
  shotSpeed: 820,
  /** A shot's lift grows with distance so long balls rise and dip. */
  shotLift: 150,
  shotLiftPerMetre: 0.32,
  shotLiftMax: 430,
};

export const AI = {
  /** How far from its anchor a support player drifts toward the ball. */
  shiftTowardBall: 0.28,
  /** A carrier shoots when closer than this to the goal it attacks. */
  shootRange: 250,
  /** How often a carrier under pressure tries a pass, per second. */
  passUnderPressure: 2.2,
  /** How often a free carrier shoots from range, per second. */
  shootChance: 0.7,
  /** How often a defender in tackling range wins the ball, per second. */
  tackleChance: 2.0,
  /** A keeper with the ball passes after this many seconds. */
  keeperHoldSeconds: 0.8,
};

export const PHASE = {
  PLAY: 'play',
  KICKOFF: 'kickoff',
  GOAL: 'goal',
  THROWIN: 'throwin',
  HALF: 'half',
  OVER: 'over',
};

export const PALETTE = {
  backdrop: '#0b1f14',
  stand: '#12291b',
  standLine: '#1d3d2a',
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: '#f4fff6',
  hud: '#101820',
  hudEdge: '#24313d',
  text: '#f2f5f3',
  muted: '#9fb3a8',
  gold: '#f2c94c',
  panel: '#101820',
  panelEdge: '#2b3a46',
  ball: '#f8fafc',
  shadow: 'rgba(0, 0, 0, 0.35)',
  controlledRing: '#ffd60a',
  crowdA: '#e8b4b8',
  crowdB: '#a7c7e7',
  crowdC: '#f2d492',
  crowdD: '#b5e3b5',
  skyTop: '#0a1424',
  skyBottom: '#132a1e',
  keeperShirt: '#facc15',
  keeperDark: '#a16207',
  skinA: '#f1c27d',
  skinB: '#c68642',
  skinC: '#8d5524',
  boardA: '#f97316',
  boardB: '#0d9488',
  boardC: '#1e293b',
  boardText: '#ffffff',
  feedPanel: 'rgba(10, 18, 26, 0.86)',
  feedEdge: '#2b3a46',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'ember-derby.best';
