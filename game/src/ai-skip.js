// PERIHELION — the CPU skip: reads the house, searches real simulated
// shots (draw / guard / takeout) and picks the best plan, with human error.
import { SHEET } from './config.js';
import { simulateThrow, scoreEnd, distToButton } from './physics.js';

function judgePosition(world, team) {
  const foe = team === 'red' ? 'blue' : 'red';
  const scored = scoreEnd(world);
  let value = 0;
  if (scored.team === team) value += scored.points * 100;
  if (scored.team === foe) value -= scored.points * 115; // hate giving up points
  for (const s of world) {
    if (s.out) continue;
    const d = distToButton(s);
    if (d <= SHEET.house.r) value += (s.team === team ? 1 : -1) * (34 - d * 0.22);
    // Guards in front of the house protect a lead.
    if (s.x > SHEET.hogX && s.x < SHEET.house.x - SHEET.house.r && Math.abs(s.y - SHEET.house.y) < 90)
      value += s.team === team ? 7 : -7;
  }
  return value;
}

// difficulty: 0 club, 1 skip, 2 champion — error shrinks, search widens.
export function chooseAiShot(stones, team, sun, difficulty, stonesLeft) {
  const foeBest = stones.filter(s => !s.out && s.team !== team && distToButton(s) <= SHEET.house.r)
    .sort((a, b) => distToButton(a) - distToButton(b))[0];
  const plans = [];
  // Draws to the button / front of house, both curls, several weights.
  for (const spin of [-1, -0.5, 0, 0.5, 1])
    for (const power of [47, 50, 52.5, 55, 58])
      for (const angle of [-12, -9, -6, -3, 0, 3, 6, 9, 12])
        plans.push({ kind: 'draw', angle, power, spin });
  // Takeouts at the opponent's shot stone, with extra weight.
  if (foeBest) {
    const base = Math.atan2(foeBest.y - SHEET.hack.y, foeBest.x - SHEET.hack.x) * 180 / Math.PI;
    for (const spin of [-0.6, 0, 0.6])
      for (const power of [74, 82, 90])
        for (const off of [-2.5, -1.2, 0, 1.2, 2.5])
          plans.push({ kind: 'takeout', angle: base + off, power, spin });
  }
  // Guards when ahead late in the end.
  if (stonesLeft <= 2)
    for (const spin of [-0.7, 0.7])
      for (const power of [46, 50, 54])
        for (const angle of [-4, 0, 4])
          plans.push({ kind: 'guard', angle, power, spin });

  let best = null;
  for (const plan of plans) {
    const { world, thrown } = simulateThrow(stones, team, plan.angle, plan.power, plan.spin, sun, 1 / 60);
    if (thrown.out && plan.kind !== 'takeout') continue;
    const value = judgePosition(world, team) + (plan.kind === 'takeout' && foeBest && world.every(s => s !== foeBest || s.out) ? 6 : 0);
    if (!best || value > best.value) best = { ...plan, value };
  }
  if (!best) best = { kind: 'draw', angle: 0, power: 62, spin: 0 };
  // Human error by difficulty; the champion is nearly a metronome.
  const err = [3.4, 1.9, 0.8][difficulty];
  best.angle += (Math.random() * 2 - 1) * err;
  best.power = Math.max(20, Math.min(100, best.power + (Math.random() * 2 - 1) * err * 1.7));
  best.call = { draw: 'CPU calls a draw to the button', takeout: 'CPU calls the takeout!',
                guard: 'CPU lays a guard' }[best.kind];
  return best;
}
