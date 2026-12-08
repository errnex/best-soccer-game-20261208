[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/errnex/best-soccer-game-20261208/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/errnex/best-soccer-game-20261208/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Ember Derby

A five-a-side soccer game: the Ember Foxes against the Harbour Gulls, three minutes, first to three goals. Pass to shape the move, sprint to beat a man, shoot for the far corner — the ball lifts off the ground on a shot, the keeper dives for where it will cross the line, and the crowd jumps when one goes in.

## How to play

- Move: WASD or arrow keys. The player you control wears a gold ring and switches automatically to the Fox nearest the ball.
- Sprint: hold Shift. Sprinting drains stamina (the gold bar under the home name); it comes back when you ease off.
- Pass: X or K. The ball is played to the best team-mate in the direction you are moving or facing, leading their run.
- Shoot: Space or J, or click anywhere on the pitch to shoot at that spot. A shot rises, dips, and can clear the bar if you overcook it.
- Pause: P or Esc. Press Space or click to kick off and to play again at full time.

The Gulls are run by simple AI: they press the carrier, pass under pressure, shoot from range, and their keeper rushes loose balls and dives at shots. Throw-ins follow the sidelines, goals are followed by a celebration and a kickoff to the team that conceded, and the match ends at full time or the moment a team reaches three goals.

## Run locally

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: every file the game loads lives under `game/`.

## Layout

- `game/index.html` — the page and the canvas.
- `game/src/config.js` — every tuning number, team and colour in one place.
- `game/src/world.js` — the rules: players, ball flight, passing, tackling, stamina, throw-ins, goals, the clock.
- `game/src/render.js` — drawing only: pitch, stands and crowd, goals, kits, the ball, the scoreboard.
- `game/src/input.js` — keyboard and mouse.
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/main.js` — boot, the fixed-step loop and the screens.
- `game/src/random.js` — the seeded random generator.
- `tools/shots.mjs` — the headless-Chrome screenshot tool (CDP).
