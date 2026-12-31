// PERIHELION — match flow: ends, hammer, turns, input, challenges.
import { SHEET, MATCH, sunForEnd, TEAMS } from './config.js';
import { makeStone, stepWorld, anyMoving, applySheetRules, scoreEnd, simulateThrow, distToButton } from './physics.js';
import { chooseAiShot } from './ai-skip.js';
import { drawScene } from './render-sheet.js';
import { sfx, setMuted } from './audio.js';

const $ = id => document.getElementById(id);
const canvas = $('ice'), ctx = canvas.getContext('2d');

const state = {
  phase: 'aim',           // aim | sliding | ai-thinking | end-over | match-over
  stones: [], brushMarks: [], particles: [], preview: null, shotStone: null,
  end: 1, thrownThisEnd: { red: 0, blue: 0 }, score: { red: 0, blue: 0 },
  hammer: 'red', turn: 'red', difficulty: 1, sweeping: false, sweepTeam: null,
  aim: { angle: 12, power: 59, spin: -1 }, message: '', challenge: null,
};
state.sun = sunForEnd(1);

function setMessage(text) { state.message = text; $('message').textContent = text; }

function refreshHud() {
  $('score-red').textContent = state.score.red;
  $('score-blue').textContent = state.score.blue;
  $('end-label').textContent = `END ${state.end} / ${MATCH.ends}`;
  $('hammer-label').textContent = `🔨 Hammer: ${state.hammer === 'red' ? 'YOU' : 'CPU'}`;
  const pips = team => '●'.repeat(MATCH.stonesPerEnd - state.thrownThisEnd[team]) +
                       '○'.repeat(state.thrownThisEnd[team]);
  $('stones-red').textContent = pips('red');
  $('stones-blue').textContent = pips('blue');
  $('turn-label').textContent = state.phase === 'match-over' ? 'MATCH OVER'
    : state.turn === 'red' ? '🔴 Your throw' : '🔵 CPU throw';
  $('angle').value = state.aim.angle; $('power').value = state.aim.power;
  $('angle-val').textContent = `${state.aim.angle.toFixed(1)}°`;
  $('power-val').textContent = `${Math.round(state.aim.power)}%`;
  document.querySelectorAll('[data-spin]').forEach(b =>
    b.classList.toggle('active', Number(b.dataset.spin) === state.aim.spin));
  $('throw').disabled = state.phase !== 'aim' || state.turn !== 'red';
}

function updatePreview() {
  if (state.phase !== 'aim' || state.turn !== 'red') { state.preview = null; return; }
  state.preview = simulateThrow(state.stones, 'red', state.aim.angle,
                                state.aim.power, state.aim.spin, state.sun).path;
}

function startEnd(firstThrower) {
  state.stones = []; state.brushMarks = []; state.particles = [];
  state.thrownThisEnd = { red: 0, blue: 0 };
  state.sun = sunForEnd(state.end);
  state.turn = firstThrower; state.phase = 'aim'; state.challenge = null;
  // Default aim mirrors with the sun so the opening preview bends home.
  state.aim = state.sun.y < SHEET.house.y
    ? { angle: 12, power: 59, spin: -1 } : { angle: -12, power: 59, spin: 1 };
  setMessage(`End ${state.end}: the sun sits ${state.sun.y < SHEET.house.y ? 'north' : 'south'} — ` +
             `stones bend toward it. ${firstThrower === 'red' ? 'You throw first; CPU holds hammer.' : 'CPU throws first; you hold hammer.'}`);
  refreshHud(); updatePreview();
  if (state.turn === 'blue') scheduleAi();
}

function newMatch() {
  state.end = 1; state.score = { red: 0, blue: 0 }; state.hammer = 'red';
  startEnd('blue'); // CPU first, you hold the hammer in end 1
}

// Six last-stone problems: a set house, one throw, a called result.
const CHALLENGES = [
  { name: '1 · Steal the button', setup: [['blue', 918, 300], ['red', 760, 250]],
    goal: 'Finish closest to the button', test: w => scoreEnd(w).team === 'red' },
  { name: '2 · The takeout', setup: [['blue', 905, 322], ['blue', 950, 350], ['red', 800, 420]],
    goal: 'Score the end — knock blue out', test: w => scoreEnd(w).team === 'red' },
  { name: '3 · Around the guard', setup: [['blue', 800, 320], ['blue', 930, 318]],
    goal: 'Curl around the guard and out-draw blue', test: w => scoreEnd(w).team === 'red' },
  { name: '4 · Score two', setup: [['red', 900, 300], ['blue', 955, 345]],
    goal: 'Score 2 points with the hammer', test: w => { const s = scoreEnd(w); return s.team === 'red' && s.points >= 2; } },
  { name: '5 · Freeze to it', setup: [['blue', 918, 320], ['red', 700, 200]],
    goal: 'Stop touching blue on the button (within 40px)', test: w => {
      const mine = w.filter(s => s.team === 'red' && !s.out);
      return mine.some(s => Math.hypot(s.x - 918, s.y - 320) <= 40); } },
  { name: '6 · Blank the end', setup: [['blue', 918, 320]],
    goal: 'Remove blue and leave the house empty (keep hammer)',
    test: w => scoreEnd(w).team === null },
];
function startChallenge(i) {
  const c = CHALLENGES[i];
  state.challenge = c; state.end = 1; state.score = { red: 0, blue: 0 }; state.hammer = 'red';
  state.stones = c.setup.map(([team, x, y]) => makeStone(team, x, y));
  state.thrownThisEnd = { red: MATCH.stonesPerEnd - 1, blue: MATCH.stonesPerEnd };
  state.sun = sunForEnd(1); state.turn = 'red'; state.phase = 'aim';
  setMessage(`Challenge ${c.name} — ${c.goal}. One stone. Sweep with SPACE / hold SWEEP.`);
  refreshHud(); updatePreview();
}

function throwStone(team, angle, power, spin) {
  const stone = makeStone(team, SHEET.hack.x, SHEET.hack.y);
  const a = angle * Math.PI / 180, sp = 190 + power * 4.55;
  stone.vx = Math.cos(a) * sp; stone.vy = Math.sin(a) * sp; stone.spin = spin;
  stone.moving = true;
  state.stones.push(stone); state.activeStone = stone;
  state.thrownThisEnd[team]++;
  state.phase = 'sliding'; state.preview = null;
  sfx.throwStone(); refreshHud();
}

function scheduleAi() {
  state.phase = 'ai-thinking'; refreshHud();
  setTimeout(() => {
    if (state.phase !== 'ai-thinking') return;
    const left = MATCH.stonesPerEnd - state.thrownThisEnd.blue;
    const shot = chooseAiShot(state.stones, 'blue', state.sun, state.difficulty, left);
    setMessage(shot.call + ' — watch the bend, it sweeps its own stone.');
    throwStone('blue', shot.angle, shot.power, shot.spin);
    state.aiSweep = shot.kind === 'draw';
  }, 850);
}

function settleThrow() {
  const thrown = state.activeStone;
  applySheetRules(state.stones, thrown);
  state.shotStone = state.stones.filter(s => !s.out && distToButton(s) <= SHEET.house.r)
    .sort((a, b) => distToButton(a) - distToButton(b))[0] || null;
  state.sweeping = false;
  if (state.challenge) {
    const won = state.challenge.test(state.stones);
    state.phase = 'match-over';
    setMessage(won ? `✅ Challenge cleared: ${state.challenge.name}! Pick another or start a match.`
                   : `❌ Not this time — ${state.challenge.goal}. Try the challenge again.`);
    won ? sfx.score() : sfx.lose(); refreshHud(); return;
  }
  const done = state.thrownThisEnd.red >= MATCH.stonesPerEnd &&
               state.thrownThisEnd.blue >= MATCH.stonesPerEnd;
  if (done) return finishEnd();
  state.turn = state.turn === 'red' ? 'blue' : 'red';
  state.phase = 'aim';
  const lead = scoreEnd(state.stones);
  setMessage(lead.team ? `${lead.team === 'red' ? 'You sit' : 'CPU sits'} ${lead.points} — ` +
             `${state.turn === 'red' ? 'your throw. Draw, guard, or take it out.' : 'CPU to throw.'}`
           : `House is empty. ${state.turn === 'red' ? 'Your throw — take the button.' : 'CPU to throw.'}`);
  refreshHud(); updatePreview();
  if (state.turn === 'blue') scheduleAi();
}

function finishEnd() {
  const result = scoreEnd(state.stones);
  if (result.team) {
    state.score[result.team] += result.points;
    // Scoring team throws first next end; the other side gains hammer.
    state.hammer = result.team === 'red' ? 'blue' : 'red';
    setMessage(`${result.team === 'red' ? '🔴 You score' : '🔵 CPU scores'} ${result.points} in end ${state.end}.`);
    result.team === 'red' ? sfx.score() : sfx.lose();
  } else {
    setMessage(`Blank end ${state.end} — hammer stays with ${state.hammer === 'red' ? 'you' : 'CPU'}.`);
  }
  refreshHud();
  if (state.end >= MATCH.ends) {
    state.phase = 'match-over';
    const won = state.score.red > state.score.blue, tied = state.score.red === state.score.blue;
    setMessage(tied ? `🤝 ${state.score.red}–${state.score.blue}. Honours even under the little sun.`
      : won ? `🏆 YOU WIN ${state.score.red}–${state.score.blue}! Champion of the perihelion sheet.`
            : `CPU wins ${state.score.blue}–${state.score.red}. The sun was unkind — run it back.`);
    $('next-end').textContent = '↻ New match';
  } else {
    state.phase = 'end-over';
    $('next-end').textContent = `▶ Start end ${state.end + 1}`;
  }
  $('next-end').style.display = '';
  refreshHud();
}

// ---- input -------------------------------------------------------------
$('throw').addEventListener('click', () => {
  if (state.phase === 'aim' && state.turn === 'red')
    throwStone('red', state.aim.angle, state.aim.power, state.aim.spin);
});
$('angle').addEventListener('input', e => { state.aim.angle = Number(e.target.value); refreshHud(); updatePreview(); });
$('power').addEventListener('input', e => { state.aim.power = Number(e.target.value); refreshHud(); updatePreview(); });
document.querySelectorAll('[data-spin]').forEach(b => b.addEventListener('click', () => {
  state.aim.spin = Number(b.dataset.spin); sfx.click(); refreshHud(); updatePreview();
}));
canvas.addEventListener('pointermove', e => {
  if (state.phase !== 'aim' || state.turn !== 'red') return;
  const r = canvas.getBoundingClientRect();
  const x = (e.clientX - r.left) * SHEET.width / r.width;
  const y = (e.clientY - r.top) * SHEET.height / r.height;
  state.aim.angle = Math.max(-16, Math.min(16,
    Math.atan2(y - SHEET.hack.y, Math.max(60, x - SHEET.hack.x)) * 180 / Math.PI));
  refreshHud(); updatePreview();
});
canvas.addEventListener('wheel', e => {
  e.preventDefault();
  state.aim.power = Math.max(20, Math.min(100, state.aim.power - Math.sign(e.deltaY) * 2));
  refreshHud(); updatePreview();
}, { passive: false });
const sweepOn = () => { if (state.phase === 'sliding') { state.sweeping = true; state.sweepTeam = state.turn; } };
const sweepOff = () => { state.sweeping = false; };
$('sweep').addEventListener('pointerdown', sweepOn);
addEventListener('pointerup', sweepOff);
addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); sweepOn(); }
  if (e.code === 'Enter' && state.phase === 'aim' && state.turn === 'red') $('throw').click();
  if (e.code === 'ArrowLeft') { state.aim.angle -= 0.5; refreshHud(); updatePreview(); }
  if (e.code === 'ArrowRight') { state.aim.angle += 0.5; refreshHud(); updatePreview(); }
  if (e.code === 'ArrowUp') { state.aim.power = Math.min(100, state.aim.power + 1); refreshHud(); updatePreview(); }
  if (e.code === 'ArrowDown') { state.aim.power = Math.max(20, state.aim.power - 1); refreshHud(); updatePreview(); }
  if (e.code === 'KeyA') { state.aim.spin = -1; refreshHud(); updatePreview(); }
  if (e.code === 'KeyD') { state.aim.spin = 1; refreshHud(); updatePreview(); }
  if (e.code === 'KeyS') { state.aim.spin = 0; refreshHud(); updatePreview(); }
});
addEventListener('keyup', e => { if (e.code === 'Space') sweepOff(); });
$('new-match').addEventListener('click', () => { $('next-end').style.display = 'none'; newMatch(); });
$('next-end').addEventListener('click', () => {
  $('next-end').style.display = 'none';
  if (state.phase === 'match-over') return newMatch();
  state.end++; startEnd(state.hammer === 'red' ? 'blue' : 'red');
});
$('difficulty').addEventListener('change', e => { state.difficulty = Number(e.target.value); });
$('sound').addEventListener('click', e => {
  const off = e.target.textContent.includes('🔊');
  setMuted(off); e.target.textContent = off ? '🔇 Sound off' : '🔊 Sound on';
});
CHALLENGES.forEach((c, i) => {
  const b = document.createElement('button');
  b.textContent = c.name; b.addEventListener('click', () => startChallenge(i));
  $('challenges').appendChild(b);
});

// ---- main loop -----------------------------------------------------------
let last = performance.now(), sweepSoundAt = 0, frameNo = 0;
function frame(now) {
  frameNo++;
  const dt = Math.min(0.033, (now - last) / 1000); last = now;
  if (state.phase === 'sliding') {
    // CPU sweeps its draws only when the stone will clearly stop short
    // of the house (remaining glide ≈ speed / friction coefficient).
    const glide = state.activeStone
      ? Math.hypot(state.activeStone.vx, state.activeStone.vy) / 0.52 : 0;
    if (state.turn === 'blue' && state.aiSweep && state.activeStone &&
        state.activeStone.x > SHEET.hogX &&
        state.activeStone.x + glide < SHEET.house.x - 30) {
      state.sweeping = true; state.sweepTeam = 'blue';
    } else if (state.turn === 'blue') state.sweeping = false;
    const hit = stepWorld(state.stones, dt, state.sun, state.sweeping ? state.sweepTeam : null);
    if (hit > 26) {
      sfx.hit(hit);
      for (let i = 0; i < 14; i++) state.particles.push({
        x: state.activeStone.x, y: state.activeStone.y,
        vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160,
        r: 1.5 + Math.random() * 2.5, life: 0.7 });
    }
    for (const s of state.stones) {
      if (!s.out && s.moving) {
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 220) s.trail.shift();
        if (state.sweeping && s.team === state.sweepTeam && frameNo % 3 === 0)
          state.brushMarks.push({ x1: s.x + 18, y1: s.y - 26, x2: s.x + 30, y2: s.y + 26, life: 1 });
      }
    }
    if (state.sweeping && now - sweepSoundAt > 180) { sfx.sweep(); sweepSoundAt = now; }
    if (!anyMoving(state.stones)) settleThrow();
  }
  for (const m of state.brushMarks) m.life -= dt * 0.02;
  state.brushMarks = state.brushMarks.filter(m => m.life > 0).slice(-420);
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  state.particles = state.particles.filter(p => p.life > 0);
  drawScene(ctx, state, now);
  requestAnimationFrame(frame);
}
newMatch();
requestAnimationFrame(frame);
