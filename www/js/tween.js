// Mini sistema de tweens e esperas, com fator de velocidade (pular/acelerar animações).
const list = [];
export const TIME = { speed: 1, skipping: false, slow: 1 };
export const ease = {
  lin: t => t, inOut: t => t * t * (3 - 2 * t), out: t => 1 - (1 - t) ** 3, in: t => t * t * t,
  back: t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; },
};
export function tween(dur, fn, e = ease.inOut) {
  return new Promise(res => {
    if (TIME.skipping || dur <= 0) { fn(1); res(); return; }
    list.push({ t: 0, dur, fn, e, res });
  });
}
export function wait(sec) { return tween(sec, () => { }); }
export function stepTweens(dt) {
  const d = dt * TIME.speed * TIME.slow;
  for (let i = list.length - 1; i >= 0; i--) {
    const w = list[i]; w.t += d;
    const k = Math.min(1, w.t / w.dur); w.fn(w.e(k));
    if (k >= 1) { list.splice(i, 1); w.res(); }
  }
}
export function finishAll() { while (list.length) { const w = list.pop(); w.fn(1); w.res(); } }
