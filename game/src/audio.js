// PERIHELION — synthesized sound only (WebAudio, no audio files).
let ctx = null, muted = false;
export function setMuted(m) { muted = m; }
function ensure() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null) {
  if (muted) return;
  const ac = ensure(), o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  g.gain.setValueAtTime(gain, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + dur);
}
export const sfx = {
  throwStone() { tone(220, 0.35, 'triangle', 0.10, 90); },
  hit(strength) { tone(140 + Math.min(300, strength * 2), 0.16, 'square', Math.min(0.2, 0.05 + strength / 500)); },
  sweep() { tone(900, 0.08, 'sawtooth', 0.025, 600); },
  score() { [523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.12), i * 110)); },
  lose() { tone(320, 0.5, 'triangle', 0.1, 160); },
  click() { tone(660, 0.06, 'sine', 0.06); },
};
