# PERIHELION — Curling Around a Little Sun

A complete, original curling game for the desktop browser. A small sun is
frozen into the middle of the sheet, and its gravity bends every stone
toward it — so a draw is never just a draw: you aim away from the house,
let the sun pull your stone around the guard, and sweep to straighten the
bend when you have overcooked it. The sun swaps sides every end.

## The match

- 4 ends, 4 stones per team per end, alternating throws, hammer (last
  stone) passes to the team that did not score; blank ends keep the hammer.
- Real curling scoring: only the team closest to the button scores, one
  point per stone in the house beating the opponent's best. Hog-line and
  back-line rules remove dead stones; takeouts, guards, draws and freezes
  are all live tactics.
- Physics: exponential ice friction, handle-spin curl that fades as the
  stone dies, inverse-square gravity from the sun, restitution-0.92 stone
  collisions with tangential grip and spin transfer. Sweeping polishes the
  ice — the stone runs farther and its curl + gravity bend visibly
  straighten, leaving brush marks on the sheet.
- The dotted aim preview is the exact live simulation, so the weight you
  set is the shot you get.
- End, hammer, score and the aim readout (angle / power / curl) are drawn
  on the canvas itself, so the state of the match is always on screen.

## Opponent and modes

- The CPU skip reads the house and searches hundreds of real simulated
  shots (draws, guards, takeouts) before calling its shot, sweeps its own
  draws, and makes human-sized errors. Three difficulties: Club / Skip /
  Champion.
- Six last-stone challenges (steal the button, the takeout, around the
  guard, score two, freeze to it, blank the end) — one stone, a called
  result, instant retry.

## Controls

Mouse aims, scroll wheel sets weight, buttons or A/S/D set the handle,
THROW or Enter releases, hold Space (or the SWEEP button) to sweep.
Arrow keys fine-tune. Synthesized WebAudio sound, mutable.

## Tech

Zero dependencies, no build step, no network: `game/index.html` plus
split source files under `game/src/` — `config.js` (sheet geometry and
tuning), `physics.js` (friction, curl, gravity, collisions, scoring),
`ai-skip.js` (shot search), `render-sheet.js` (aurora ice, house, brush
trails), `audio.js` (synthesized sound), `main.js` (match flow, hammer,
input, challenges). Open `game/index.html` in desktop Chrome and play
offline.
