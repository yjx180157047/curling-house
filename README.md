# PERIHELION — Curling Around a Little Sun

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yjx180157047/curling-house/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yjx180157047/curling-house/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)


A complete, original curling game in static files (`game/index.html` +
`game/src/*.js`), zero dependencies, playable offline in desktop Chrome.

A little sun frozen into the ice bends every stone toward it. Aim away
from the house, curl and gravity do the rest — and sweep to straighten
the bend. 4 ends vs a CPU skip that searches real simulated shots
(draws, guards, takeouts), hammer and blank-end rules, hog/back lines,
six last-stone challenges, synthesized sound.

## Run it

Open `game/index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080
```

## Layout

- `game/index.html` — page, scoreboard (end, hammer, score, stones left)
- `game/src/config.js` — sheet geometry and tuning constants
- `game/src/physics.js` — friction, curl, gravity, collisions, scoring
- `game/src/ai-skip.js` — CPU shot search over the live physics
- `game/src/render-sheet.js` — aurora ice, house, sun, brush trails
- `game/src/audio.js` — synthesized WebAudio sound
- `game/src/main.js` — match flow, input, challenges
- `screenshots/` — 4 screenshots of the game (cover first)
- `vendor/makefun-game.ts` — make.fun kit library, copied unchanged
- `main.ts` — make.fun hand-in (copies game/ + screenshots/, writes dossier)
- `ENTRY.md` — entry description for the bounty

MIT licensed. Original idea, art, sound and names.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
