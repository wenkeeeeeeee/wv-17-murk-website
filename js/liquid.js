// how the liquid, the light and the camera behave. frame() turns a handful of numbers into everything scene.js draws.
import { V } from './gl.js';
import { OS } from './shade.js';
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, PI = Math.PI;
export const COLOURS = [                                              // floor when loud, glow, floor when quiet
  { name: 'Violet', wave: [.40, .27, 1], glow: [.72, .55, 1], night: [.105, .075, .235], ink: '#0b0a0a', dot: '#8f6bf2' },
  { name: 'Lime', wave: [.55, .88, .02], glow: [.93, 1, .62], night: [.075, .115, .030], ink: '#0b0a0a', dot: '#a9de0a' },
  { name: 'Red', wave: [1, .035, .10], glow: [1, .50, .55], night: [.215, .035, .065], ink: '#f6f1ff', dot: '#f0203c' }];
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const G = Array.from({ length: 256 }, () => { const z = rnd() * 2 - 1, a = rnd() * 2 * PI, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; }), Pm = Array.from({ length: 512 }, (_, i) => i & 255); for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0; [Pm[i], Pm[j]] = [Pm[j], Pm[i]]; } for (let i = 0; i < 256; i++) Pm[i + 256] = Pm[i];
function noise(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = x - X, g = y - Y, h = z - Z, s = t => t * t * t * (t * (t * 6 - 15) + 10), u = s(f), v = s(g), w = s(h); let r = 0;
  for (let k = 0; k < 8; k++) { const a = k & 1, b = k >> 1 & 1, c = k >> 2, q = G[Pm[(X + a & 255) + Pm[(Y + b & 255) + Pm[Z + c & 255]]]]; r += (a ? u : 1 - u) * (b ? v : 1 - v) * (c ? w : 1 - w) * (q[0] * (f - a) + q[1] * (g - b) + q[2] * (h - c)); } return r * 1.55; }
const N = 90, DROPS = Array.from({ length: N }, () => { const a = rnd() * 2 * PI; return { a, c: Math.cos(a), s: Math.sin(a), far: OS * .98 * (.75 + 1.35 * rnd()) * 1.05, z: .2 + 3.2 * rnd(), r: .010 + .085 * rnd() ** 3.2, q: 1 + .5 * rnd(), late: rnd() * .1, v: 2.6 + 2.9 * rnd(), p: rnd() * 7 }; });
const dropP = new Float32Array(N * 3), dropS = new Float32Array(N * 4);
export const SWEEP = .77;                                             // the ball rolls from the left end round the front to the right
export function camera(o, W, H) {                                    // el 0 = eye level, 90 = straight above; the word always reads upright
  const a = o.el * PI / 180, b = o.az * PI / 180, h = [Math.sin(b), -Math.cos(b), 0], z = [h[0] * Math.cos(a), h[1] * Math.cos(a), Math.sin(a)], up = [-h[0] * Math.sin(a), -h[1] * Math.sin(a), Math.cos(a)], x = V.unit(V.cross(up, z)), y = V.cross(z, x);
  const f = o.lens / 18, dist = o.wide * o.lens / 36, eye = V.add(o.look, z, dist), n = .4, r = 140, [sx, sy] = o.shift || [0, 0], as = W / H;
  const P = [f, 0, 0, 0, 0, f * as, 0, 0, -sx, -sy, -(r + n) / (r - n), -1, 0, 0, -2 * r * n / (r - n), 0], M = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, eye), -V.dot(y, eye), -V.dot(z, eye), 1], cam = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r_ = 0; r_ < 4; r_++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r_] * M[c * 4 + k]; cam[c * 4 + r_] = s; }
  return { cam, eye, px: 2 / (f * W), x, y, z };
}
export const project = (cam, p) => { const w = cam[3] * p[0] + cam[7] * p[1] + cam[11] * p[2] + cam[15]; return [(cam[0] * p[0] + cam[4] * p[1] + cam[8] * p[2] + cam[12]) / w * .5 + .5, .5 - (cam[1] * p[0] + cam[5] * p[1] + cam[9] * p[2] + cam[13]) / w * .5]; };
// s: { t, vol, front, dropT, dropB, up, base, wave, waveR, glow, beat, echo, cam, lift, magnet:[x,y,z,force], W, H }
export function frame(s, word, core, out = {}) {
  const { t, vol: v, beat: b, echo } = s, O = word.O, Tl = out.tall ||= new Float32Array(word.seeds), Tc = out.coreTall ||= new Float32Array(core.seeds), S = word.seed, D = word.dir, w = 2 * PI * t / 6, ox = 3.3 + .85 * Math.cos(w), oy = 1.2 + .85 * Math.sin(w), M = s.magnet;
  for (let i = 0; i < word.seeds; i++) { const x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], d = Math.max(0, Math.hypot(x - O[0], y - O[1]) - 1.019), a = clamp((s.front - d) / 1.768, 0, 6); if (a <= 0) { Tl[i] = 0; continue; }
    const got = clamp(1 - Math.exp(-a * 3.2) * Math.cos(a * 4.2), 0, 1.3), e = echo[Math.min(63, d * 4.2857 | 0)], pull = clamp((noise(x * 1.05 + ox, y * 1.05 + oy, z * 1.05 + 7) * 2.1 + .50) / .8);
    let h = pull ** 1.3 * (.36 + .98 * e); if (M && M[3] > .01) { const q = Math.exp(-((x - M[0]) ** 2 + (y - M[1]) ** 2) * 2.6) * M[3]; h = h * (1 - .5 * q) + q * (1.05 + .35 * e); } Tl[i] = S[i * 4 + 3] * D[i * 4 + 3] * 1.48 * got * h; }
  for (let i = 0; i < core.seeds; i++) { const x = core.seed[i * 4], y = core.seed[i * 4 + 1], z = core.seed[i * 4 + 2], pull = clamp((noise(x * 1.05 + ox + O[0], y * 1.05 + oy + O[1], z * 1.05 + 7) * 1.5 + 1.02) / .8); let h = (.35 + .65 * pull) * (.10 + .55 * v + (.18 + .55 * v) * b) * 1.45;
    if (s.lean) { const l = s.lean, q = clamp(core.dir[i * 4] * l[0] + core.dir[i * 4 + 1] * l[1] + core.dir[i * 4 + 2] * l[2]) ** 5 * l[3]; h += q * .95; } Tc[i] = core.seed[i * 4 + 3] * core.dir[i * 4 + 3] * h; }
  const an = PI * (1 + SWEEP * v), lift = s.lift || [0, 0, 0, 0]; let n = 0;
  if (s.dropT > 0 && s.dropB < 1) for (const q of DROPS) { const a = Math.max(0, s.dropT - q.late), k = (1 - Math.exp(-a * q.v)) * (1 + .05 * Math.min(a, 6)) * (1 - s.dropB), g = Math.min(1, a / .07) * (1 - s.dropB); if (g < .02) continue; const st = 1 + 1.6 * Math.exp(-a * 6), r = q.r * g, bob = .10 * Math.sin(t * .9 + q.p) * Math.min(1, a);
    dropP.set([O[0] + q.c * q.far * k * (word.wide ? 1.3 : 1) + bob, O[1] + q.s * q.far * k + .07 * Math.sin(t * .7 + q.p * 2) * Math.min(1, a) - .10 * Math.min(a * a, 4) * (1 - s.dropB), 1.02 * OS * .8 + (q.z - .3) * k + (.06 + .16 * b) * Math.min(1, a)], n * 3); dropS.set([r / Math.sqrt(q.q * st), r * q.q * st, r / Math.sqrt(q.q * st), q.a - PI / 2], n * 4); n++; }
  const c = camera(s.cam, s.W, s.H); c.px *= s.W / (s.pw || s.W);
  return Object.assign(out, { word, t, tall: Tl, coreTall: Tc, eye: c.eye, cam: c.cam, px: c.px, base: s.base, wave: s.wave, waveR: s.waveR, glow: s.glow, glowE: 13 * (.55 + .45 * v + 1.1 * v * b), innerE: 13 * .16 * (.55 + .45 * v + 1.6 * v * b), aura: 3.9 * (.62 + .1 * v + v * b), up: s.up,
    beat: b, echo, front: s.front, big: .90 + .10 * v + .05 * b, fat: s.fat ?? 1, lift, ball: [1.075 * Math.cos(an), 1.075 * Math.sin(an), .27 + (s.ballUp || 0)], shine: clamp(1.4 - s.cam.el / 45), arm: late => sm(-.52 + 5.2 * late, 1.04 + 5.2 * late, s.front), drops: n, dropP, dropS });
}
// ------------------------------------------------------------ the film's own six seconds, to compare the live picture with it
const K = [[0, 7, 17, 3.45, 50, 0], [.65, 9, 12, 3.35, 50, 0], [1.35, 38, 6, 4.3, 54, .5], [2.1, 81, 1, 5.3, 60, 1], [2.9, 86, -2, 5.15, 60, 1], [3.7, 60, -11, 5.5, 58, .95], [4.35, 33, -15, 5.3, 54, .72], [4.95, 21, -4, 4.7, 52, .45], [5.6, 10, 14, 3.6, 50, .05]];
export const beatAt = t => { const p = ((t % .5) + .5) % .5; return Math.exp(-p * 7.5) * sm(0, .03, p); };
export function monotone(keys, t, per) { const n = keys.length, g = k => { const q = keys[(k + n) % n]; return [q.slice(1), q[0] + per * Math.floor(k / n)]; }; let i = 0; while (i < n - 1 && keys[i + 1][0] <= t) i++; const [[p0, t0], [p1, t1], [p2, t2], [p3, t3]] = [g(i - 1), g(i), g(i + 1), g(i + 2)], h = t2 - t1, x = (t - t1) / h;
  const lim = (u, v, a, b) => u * v <= 0 ? 0 : 3 * (a + b) / ((2 * b + a) / u + (b + 2 * a) / v); return p1.map((_, j) => { const a = (p1[j] - p0[j]) / (t1 - t0), b = (p2[j] - p1[j]) / h, c = (p3[j] - p2[j]) / (t3 - t2), m1 = lim(a, b, t1 - t0, h), m2 = lim(b, c, h, t3 - t2); return (2 * x ** 3 - 3 * x * x + 1) * p1[j] + (x ** 3 - 2 * x * x + x) * h * m1 + (3 * x * x - 2 * x ** 3) * p2[j] + (x ** 3 - x * x) * h * m2; }); }
export function film(t, W, H, O) {
  const [el, az, wide, lens, mix] = monotone(K, t, 6), v = .1 + .9 * sm(.35, 1.95, t), k = t < 1.95 ? -1 : t < 2.95 ? 0 : t < 3.95 ? 1 : 2, C = COLOURS, at = 2 + k, R = k < 0 ? 0 : 16 * sm(-.05, .55, t - at) ** 1.25 + 60 * sm(.3, .85, t - at) ** 1.5, g = k < 0 ? 0 : sm(0, .12, t - at);
  return { t, vol: v, W, H, front: 5.2 * (t - 2), dropT: t - 2.02, dropB: 0, up: sm(1.98, 2.22, t), base: k > 0 ? C[k - 1].wave : C[0].night, wave: k < 0 ? C[0].night : C[k].wave, waveR: R, glow: k > 0 ? V.mix(C[k - 1].glow, C[k].glow, g) : C[0].glow, beat: beatAt(t), echo: Float32Array.from({ length: 64 }, (_, i) => beatAt(t - i / 4.2857 / 14)), cam: { el, az, wide, lens, look: V.mix(V.add(O, [0, 0, .92]), [0, 0, .3], mix) } };
}
