// PERIHELION — stone physics: friction, curl, the sun's gravity, collisions, scoring.
import { SHEET, PHYSICS } from './config.js';

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28,
           moving: false, out: false, touched: false, trail: [] };
}

// One physics step for a single stone. `sweeping` polishes the ice:
// less friction, and the curl + gravity bend visibly straighten.
export function stepStone(s, dt, sun, sweeping) {
  const speed = Math.hypot(s.vx, s.vy);
  if (speed < PHYSICS.stopSpeed) { s.vx = s.vy = 0; s.moving = false; return; }
  s.moving = true;
  const bendScale = sweeping ? 0.45 : 1;
  // Curl: lateral acceleration from handle spin, fading as the stone dies.
  const curl = PHYSICS.curlAccel * s.spin * Math.min(1, speed / 260) * bendScale;
  s.vx += (-s.vy / speed) * curl * dt;
  s.vy += (s.vx / speed) * curl * dt;
  // Gravity of the little sun, frozen into the middle of the sheet.
  const dx = sun.x - s.x, dy = sun.y - s.y;
  const d = Math.max(PHYSICS.gravityMinDist, Math.hypot(dx, dy));
  const g = Math.min(PHYSICS.gravityCap, PHYSICS.gravityCoeff / (d * d)) * bendScale;
  s.vx += (dx / d) * g * dt;
  s.vy += (dy / d) * g * dt;
  // Ice friction.
  const f = Math.exp(-(sweeping ? PHYSICS.sweepFriction : PHYSICS.friction) * dt);
  s.vx *= f; s.vy *= f;
  s.x += s.vx * dt; s.y += s.vy * dt;
  s.angle += s.spin * dt * 1.6;
}

// Elastic-ish stone collision with tangential grip (spin transfer).
export function collideStones(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy), min = SHEET.stoneR * 2;
  if (dist === 0 || dist >= min) return 0;
  const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return 0;
  const impulse = -(1 + PHYSICS.restitution) * vn / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  // Tangential friction spins both stones up a little.
  const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;
  a.spin += vt * 0.0016; b.spin -= vt * 0.0016;
  a.touched = b.touched = true;
  a.moving = Math.hypot(a.vx, a.vy) >= PHYSICS.stopSpeed;
  b.moving = Math.hypot(b.vx, b.vy) >= PHYSICS.stopSpeed;
  return Math.abs(vn);
}

export function stepWorld(stones, dt, sun, sweepingTeam) {
  let hardestHit = 0;
  const sub = 3, h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) if (!s.out) stepStone(s, h, sun, sweepingTeam === s.team && s.moving);
    for (let i = 0; i < stones.length; i++)
      for (let j = i + 1; j < stones.length; j++)
        if (!stones[i].out && !stones[j].out)
          hardestHit = Math.max(hardestHit, collideStones(stones[i], stones[j]));
  }
  return hardestHit;
}

export function anyMoving(stones) {
  return stones.some(s => !s.out && Math.hypot(s.vx, s.vy) >= PHYSICS.stopSpeed);
}

// Rules cleanup after a throw settles: out of the sheet, past the back
// line, or short of the hog line without touching anything = removed.
export function applySheetRules(stones, thrown) {
  const { ice } = SHEET;
  for (const s of stones) {
    if (s.out) continue;
    if (s.x < ice.x - 6 || s.x > SHEET.backX + SHEET.stoneR ||
        s.y < ice.y + 4 || s.y > ice.y + ice.h - 4) s.out = true;
  }
  if (thrown && !thrown.out && !thrown.touched && thrown.x < SHEET.hogX) thrown.out = true;
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.house.x, s.y - SHEET.house.y);
}

// Real curling scoring: only the closest team scores, one per stone
// in the house that beats the opponent's best.
export function scoreEnd(stones) {
  const inHouse = stones.filter(s => !s.out && distToButton(s) <= SHEET.house.r + SHEET.stoneR * 0.4)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inHouse.length) return { team: null, points: 0 };
  const winner = inHouse[0].team;
  const oppBest = inHouse.find(s => s.team !== winner);
  const limit = oppBest ? distToButton(oppBest) : Infinity;
  return { team: winner, points: inHouse.filter(s => s.team === winner && distToButton(s) < limit).length };
}

// Simulate a throw on a cloned world (aim preview + AI shot search share
// the exact live physics, so what you see is what you get).
export function simulateThrow(stones, team, angleDeg, power, spin, sun, dt = 1 / 120) {
  const world = stones.filter(s => !s.out).map(s => ({ ...s, vx: 0, vy: 0, trail: [] }));
  const a = angleDeg * Math.PI / 180, sp = PHYSICS.powerToSpeed(power);
  const thrown = makeStone(team, SHEET.hack.x, SHEET.hack.y);
  thrown.vx = Math.cos(a) * sp; thrown.vy = Math.sin(a) * sp; thrown.spin = spin;
  world.push(thrown);
  const path = [{ x: thrown.x, y: thrown.y }];
  for (let i = 0; i < 16 / dt && anyMoving(world); i++) {
    stepWorld(world, dt, sun, null);
    if (i % 6 === 0) path.push({ x: thrown.x, y: thrown.y });
    if (thrown.x > SHEET.backX + 60 || thrown.y < 20 || thrown.y > SHEET.height - 20) break;
  }
  applySheetRules(world, thrown);
  return { world, thrown, path };
}
