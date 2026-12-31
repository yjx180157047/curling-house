// PERIHELION — sheet geometry and tuning constants (one clear job: numbers).
export const SHEET = {
  width: 1160, height: 640,
  ice: { x: 46, y: 74, w: 1068, h: 492 },
  hack: { x: 148, y: 320 },
  house: { x: 918, y: 320, r: 112 },
  hogX: 372, backX: 1046, teeX: 918,
  stoneR: 17,
};
export const MATCH = { ends: 4, stonesPerEnd: 4 };
export const PHYSICS = {
  friction: 0.52,          // exponential ice friction (1/s)
  sweepFriction: 0.34,     // while sweeping: stone runs farther
  curlAccel: 26,           // px/s^2 at full spin, fades as stone slows
  gravityCoeff: 880000,    // the little sun pulls: a = coeff / d^2
  gravityCap: 58,
  gravityMinDist: 96,
  restitution: 0.92,
  stopSpeed: 7,
  powerToSpeed: p => 190 + p * 4.55,   // power 0..100
};
// The sun sits off the centre line and swaps sides every end,
// so no two ends bend the same way.
export function sunForEnd(end) {
  return { x: 548, y: end % 2 === 1 ? 158 : 482, r: 26 };
}
export const TEAMS = {
  red:  { name: 'YOU · EMBER',  color: '#ff5a4e', dark: '#a8231a', glow: 'rgba(255,90,78,.55)' },
  blue: { name: 'CPU · GLACIER', color: '#3fa9ff', dark: '#14558f', glow: 'rgba(63,169,255,.55)' },
};
