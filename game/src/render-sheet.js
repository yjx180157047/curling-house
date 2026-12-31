// PERIHELION — canvas rendering: aurora ice, the little sun, house,
// stones with brush trails, aim preview and sweeping brooms.
import { SHEET, TEAMS } from './config.js';

const stars = Array.from({ length: 170 }, (_, i) => ({
  x: (i * 733) % SHEET.width, y: (i * 389) % SHEET.height,
  r: 0.6 + (i % 5) * 0.35, tw: i * 0.7,
}));
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const pebbles = Array.from({ length: 900 }, (_, i) => ({
  x: SHEET.ice.x + hash(i) * SHEET.ice.w, y: SHEET.ice.y + hash(i + 5000) * SHEET.ice.h,
}));

export function drawScene(ctx, state, time) {
  const { ice, house } = SHEET;
  // Night sky + aurora ribbons.
  const sky = ctx.createLinearGradient(0, 0, 0, SHEET.height);
  sky.addColorStop(0, '#071426'); sky.addColorStop(1, '#0a1f3a');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, SHEET.width, SHEET.height);
  for (const s of stars) {
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(time * 0.001 + s.tw);
    ctx.fillStyle = '#cfe8ff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let band = 0; band < 3; band++) {
    ctx.beginPath();
    for (let x = 0; x <= SHEET.width; x += 24) {
      const y = 26 + band * 17 + Math.sin(x * 0.008 + time * 0.0004 + band * 1.7) * 13;
      x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.strokeStyle = ['rgba(64,255,190,.20)', 'rgba(90,180,255,.16)', 'rgba(190,120,255,.13)'][band];
    ctx.lineWidth = 13 - band * 3; ctx.stroke();
  }
  // Ice sheet with pebble texture and boards.
  const iceGrad = ctx.createLinearGradient(ice.x, ice.y, ice.x + ice.w, ice.y + ice.h);
  iceGrad.addColorStop(0, '#dcefff'); iceGrad.addColorStop(0.55, '#b9dcf7'); iceGrad.addColorStop(1, '#e8f6ff');
  ctx.fillStyle = '#123a5e'; roundRect(ctx, ice.x - 12, ice.y - 12, ice.w + 24, ice.h + 24, 22); ctx.fill();
  ctx.fillStyle = iceGrad; roundRect(ctx, ice.x, ice.y, ice.w, ice.h, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  for (const p of pebbles) ctx.fillRect(p.x, p.y, 2, 2);
  // Sheet lines: hog, tee, back, centre.
  ctx.strokeStyle = 'rgba(20,80,140,.55)'; ctx.lineWidth = 3;
  line(ctx, SHEET.hogX, ice.y + 8, SHEET.hogX, ice.y + ice.h - 8);
  line(ctx, SHEET.backX, ice.y + 8, SHEET.backX, ice.y + ice.h - 8);
  ctx.strokeStyle = 'rgba(20,80,140,.30)'; ctx.lineWidth = 2;
  line(ctx, ice.x + 10, house.y, ice.x + ice.w - 10, house.y);
  line(ctx, SHEET.teeX, ice.y + 8, SHEET.teeX, ice.y + ice.h - 8);
  ctx.fillStyle = 'rgba(15,60,105,.75)'; ctx.font = '700 13px system-ui';
  ctx.fillText('HOG LINE', SHEET.hogX - 34, ice.y + 24);
  ctx.fillText('BACK LINE', SHEET.backX - 38, ice.y + 24);
  // Hack.
  ctx.fillStyle = '#23405e'; roundRect(ctx, SHEET.hack.x - 26, SHEET.hack.y - 7, 34, 14, 5); ctx.fill();
  drawHouse(ctx, house);
  drawSun(ctx, state.sun, time);
  // Brush trails + polished tracks.
  for (const mark of state.brushMarks) {
    ctx.globalAlpha = Math.max(0, mark.life) * 0.20;
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    line(ctx, mark.x1, mark.y1, mark.x2, mark.y2);
  }
  ctx.globalAlpha = 1;
  for (const s of state.stones) {
    if (s.out || !s.moving || Math.hypot(s.vx, s.vy) < 25 || s.trail.length < 2) continue;
    ctx.beginPath();
    s.trail.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.strokeStyle = TEAMS[s.team].glow; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.stroke();
  }
  // Aim preview (exact simulated path).
  if (state.preview && state.phase === 'aim') {
    ctx.setLineDash([2, 11]); ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,170,40,.95)'; ctx.beginPath();
    state.preview.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
    ctx.stroke(); ctx.setLineDash([]);
    const end = state.preview[state.preview.length - 1];
    if (end) { ctx.strokeStyle = '#ffaa28'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(end.x, end.y, SHEET.stoneR + 3, 0, 7); ctx.stroke(); }
  }
  for (const s of state.stones) if (!s.out) drawStone(ctx, s, state);
  if (state.sweeping) drawBrooms(ctx, state, time);
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = '#eaf7ff'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawHud(ctx, state);
}

// In-canvas HUD so end / hammer / score are always on screen (and in
// screenshots), not only in the page header above the canvas.
function drawHud(ctx, state) {
  const score = state.score || { red: 0, blue: 0 };
  const pill = (x, y, w, h) => {
    ctx.fillStyle = 'rgba(6,18,36,.78)'; roundRect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(159,196,232,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
  };
  pill(34, 12, 252, 46); pill(404, 12, 352, 46); pill(824, 12, 302, 46);
  ctx.fillStyle = '#ffb340'; ctx.beginPath(); ctx.arc(62, 35, 11, 0, 7); ctx.fill();
  ctx.fillStyle = '#eaf4ff'; ctx.font = '900 21px system-ui';
  ctx.fillText('PERIHELION', 82, 43);
  ctx.font = '800 17px system-ui'; ctx.fillStyle = '#ffd66e';
  ctx.fillText(`END ${state.end || 1} / 4`, 428, 43);
  ctx.fillStyle = '#eaf4ff'; ctx.font = '700 16px system-ui';
  ctx.fillText(`Hammer: ${state.hammer === 'blue' ? 'CPU' : 'YOU'}`, 528, 43);
  ctx.fillText(state.phase === 'aim' && state.turn === 'red' ? 'Your throw'
    : state.phase === 'sliding' ? 'Stone sliding…' : 'CPU throw', 656, 43);
  ctx.fillStyle = TEAMS.red.color; ctx.beginPath(); ctx.arc(848, 35, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#eaf4ff'; ctx.font = '800 17px system-ui';
  ctx.fillText(`EMBER ${score.red} — ${score.blue} GLACIER`, 866, 43);
  ctx.fillStyle = TEAMS.blue.color; ctx.beginPath(); ctx.arc(1096, 35, 9, 0, 7); ctx.fill();
  // Bottom strip: message + aim readout.
  pill(34, 582, 1092, 46);
  ctx.fillStyle = '#ffe1a8'; ctx.font = '650 16px system-ui';
  const msg = String(state.message || '').slice(0, 76);
  ctx.fillText(msg, 52, 611);
  if (state.phase === 'aim' && state.aim) {
    ctx.fillStyle = '#9fc4e8'; ctx.font = '800 15px system-ui';
    const curl = state.aim.spin < 0 ? 'LEFT CURL' : state.aim.spin > 0 ? 'RIGHT CURL' : 'STRAIGHT';
    ctx.fillText(`ANGLE ${state.aim.angle.toFixed(1)}°  POWER ${Math.round(state.aim.power)}%  ${curl}`,
                 772, 611);
  }
}

function drawHouse(ctx, house) {
  const rings = [[house.r, '#2b7fd4'], [house.r * 0.72, '#ffffff'],
                 [house.r * 0.46, '#e23b30'], [house.r * 0.2, '#ffffff']];
  for (const [r, color] of rings) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(house.x, house.y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(10,50,90,.35)'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.fillStyle = '#123a5e'; ctx.beginPath(); ctx.arc(house.x, house.y, 5, 0, 7); ctx.fill();
  ctx.font = '800 14px system-ui'; ctx.fillText('THE HOUSE', house.x - 42, house.y - house.r - 12);
}

function drawSun(ctx, sun, time) {
  // Gravity well: pulsing orbit rings so the bend is readable at a glance.
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.ellipse(sun.x, sun.y, sun.r + i * 34, (sun.r + i * 34) * 0.62, -0.35, 0, 7);
    ctx.strokeStyle = `rgba(255,170,40,${0.34 - i * 0.09 + 0.05 * Math.sin(time * 0.003 + i)})`;
    ctx.lineWidth = 2; ctx.setLineDash([7, 9]); ctx.stroke(); ctx.setLineDash([]);
  }
  const glow = ctx.createRadialGradient(sun.x, sun.y, 2, sun.x, sun.y, 74);
  glow.addColorStop(0, 'rgba(255,214,110,.95)'); glow.addColorStop(0.35, 'rgba(255,150,40,.55)');
  glow.addColorStop(1, 'rgba(255,120,20,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sun.x, sun.y, 74, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd66e'; ctx.beginPath(); ctx.arc(sun.x, sun.y, sun.r, 0, 7); ctx.fill();
  ctx.fillStyle = '#ff9a26'; ctx.beginPath(); ctx.arc(sun.x - 6, sun.y - 5, sun.r * 0.62, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a3c00'; ctx.font = '800 12px system-ui';
  ctx.fillText('☀ GRAVITY', sun.x - 34, sun.y + sun.r + 20);
}

function drawStone(ctx, s, state) {
  const t = TEAMS[s.team], r = SHEET.stoneR;
  ctx.fillStyle = 'rgba(10,40,80,.30)';
  ctx.beginPath(); ctx.ellipse(s.x + 4, s.y + 7, r, r * 0.72, 0, 0, 7); ctx.fill();
  const body = ctx.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, r + 2);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.45, '#cfdbe6'); body.addColorStop(1, '#7e93a8');
  ctx.fillStyle = body; ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = t.dark; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = t.color; ctx.beginPath(); ctx.arc(s.x, s.y, r * 0.62, 0, 7); ctx.fill();
  // Rotating handle shows the spin.
  ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
  ctx.fillStyle = '#17324e'; roundRect(ctx, -11, -3.5, 22, 7, 3.5); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(8, 0, 2.6, 0, 7); ctx.fill();
  ctx.restore();
  if (state.shotStone === s) {
    ctx.strokeStyle = '#ffaa28'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(s.x, s.y, r + 7, 0, 7); ctx.stroke(); ctx.setLineDash([]);
  }
}

function drawBrooms(ctx, state, time) {
  const s = state.stones.find(st => !st.out && st.moving && st.team === state.sweepTeam);
  if (!s) return;
  for (const side of [-1, 1]) {
    const bx = s.x + 26, by = s.y + side * 30 + Math.sin(time * 0.05 + side) * 7;
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    line(ctx, bx + 34, by + side * 26, bx, by);
    ctx.strokeStyle = '#ffd66e'; ctx.lineWidth = 8;
    line(ctx, bx - 8, by - 10, bx + 8, by + 10);
  }
  ctx.fillStyle = '#b35400'; ctx.font = '900 16px system-ui';
  ctx.fillText('SWEEP!', s.x + 44, s.y - 34);
}

function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
