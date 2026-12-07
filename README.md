# Sunset Strikers — The Golden Hour Cup

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bangpateng/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bangpateng/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original 5-a-side soccer game that runs offline in a desktop browser from
static files — built for the [make.fun "Make the best soccer game"](https://make.fun/c/best-soccer-game-20261207-1600)
bounty. Ember FC (you, in orange) take on Azure FC under a setting sun, with
ninety match-minutes squeezed into two and a half real ones.

## Play it

Serve `game/` with any static server and open `game/index.html`, for example:

```sh
npx serve game
# or: python3 -m http.server --directory game 8080
```

No build step, no network requests, no tracking. All art is drawn on canvas
and all sound is synthesised live with WebAudio.

## The game

- **Complete match**: kickoff, live scoreboard and match clock, throw-ins,
  corners and goal kicks, goal celebrations, full time with a result screen
  and stats, and a rematch.
- **Depth**: ground passes, through balls, charged shots that rise with
  power, tackling and pressing, and stamina that matters — sprint too much
  and your shooting and pace fade.
- **Feel**: passes that travel, shots that climb, a goalkeeper who dives,
  and a crowd that bounces and roars when the ball crosses the line.
- **Controls**: WASD/arrows to move, Shift to sprint, X to pass/tackle,
  C for a through ball, hold Space to charge a shot, Q/Tab to switch player,
  click a team-mate to pass to them or a spot to shoot at it, P to pause,
  M to mute, R for a rematch.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  the output directory and writes `dossier.json` with `buildDossier`.
- `game/index.html` — the page; everything it loads lives under `game/`.
- `game/src/config.js` — the numbers every module agrees on.
- `game/src/match.js` — the match: states, clock, score, restarts, the
  human's controls.
- `game/src/ai.js` — team-mate runs, opponent pressing/passing/shooting,
  goalkeeper dives.
- `game/src/players.js` — players, stamina, passing, shooting, tackling.
- `game/src/ball.js` — ball physics, height, and the goal line.
- `game/src/crowd.js` — the stands: fans who react to the game.
- `game/src/render.js` — everything the eye sees, drawn on one canvas.
- `game/src/audio.js` — synthesised kicks, whistles, cheers and horns.
- `game/src/input.js` — keyboard + mouse state.
- `game/src/main.js` — the loop that wires the modules together.
- `vendor/makefun-game.ts` — make.fun's dossier library, copied from the
  kit unchanged.
- `screenshots/` — real renders of this game's own code in a browser.

## License

MIT — see [LICENSE](LICENSE).
