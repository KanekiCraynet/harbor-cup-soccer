# Harbor Cup Soccer

[![make.fun bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/KanekiCraynet/harbor-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/KanekiCraynet/harbor-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Five-a-side street soccer for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). Harbor FC (blue) vs Ember FC (red) on a marked pitch with two goals, a cheering crowd, and a 2-minute match: kickoff, live play, goals, full-time whistle, result screen, rematch.

## How to play

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the highlighted player (always the teammate nearest the ball) |
| Space / K | Pass to the best-placed teammate ahead |
| Left click / J / Enter | Shoot — hold to charge power, release to shoot toward the clicked point |
| Shift (hold) | Sprint — drains stamina, which refills when you stop sprinting |
| P | Pause |
| R | Restart after full time (or from pause) |
| M | Mute |

The ball has real rolling friction, bounces off the touchlines, posts, and goal frames, and rises into the air on shots (growing with a shrinking shadow). Passes lead the receiver and can be intercepted. The AI presses the ball carrier, marks passing lanes, shoots in range, and its goalkeeper dives at close shots — but it makes mistakes, so a good player wins more often than not.

## Run locally

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests — the game is plain static files under `game/`, and all sound is synthesized with the Web Audio API.

## Screenshots

The four staged scenes are produced by playing the real rules forward from a fixed seed (`?shot=kickoff|play|goal|fulltime&seed=7` — see `shots.json` and `game/src/shots.js`):

1. `1-kickoff.jpg` — kickoff formation, 0-0, clock 2:00
2. `2-play.jpg` — mid-match pass under pressure, 1-0
3. `3-goal.jpg` — the GOAL! moment, crowd reacting
4. `4-fulltime.jpg` — full-time panel with final score and winner

## Layout

- `game/index.html` — page shell, canvas, status line
- `game/src/config.js` — pitch, teams, match length, tuning
- `game/src/random.js` — seeded random helper
- `game/src/input.js` — keyboard + mouse state
- `game/src/world.js` — teams, players, ball physics, goals, clock
- `game/src/ai.js` — teammate runs, opponent pressing/marking/shooting, goalkeeper, autopilot
- `game/src/audio.js` — synthesized kick, whistle, crowd swell
- `game/src/render.js` — pitch, goals, players, ball, crowd, scoreboard, screens
- `game/src/shots.js` — the four staged screenshot scenes
- `game/src/main.js` — boot, fixed-step loop, screen flow
- `serve.ts` — static server for local play
- `main.ts` — builds `/output` (game + screenshots + dossier.json)
- `vendor/makefun-game.ts` — the make.fun library, unchanged from the kit

## License

MIT — see [LICENSE](LICENSE).
